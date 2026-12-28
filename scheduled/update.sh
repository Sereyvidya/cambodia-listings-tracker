#!/bin/bash
# Scheduled site update, run by launchd (see scheduled/README.md).
#
#   update.sh fast   every 3 hours: only the channels in FAST_CHANNELS
#   update.sh full   Tue + Fri mornings: every channel and the 3 websites
#
# Both then sync, publish docs/ and push, but only commit when docs/ changed.
# Uses no Claude: it just runs the project's own scripts.

FAST_CHANNELS="VaVireakProperties,MeanSambathProperties"

set -u
MODE="${1:-}"
cd "$(dirname "$0")/.." || exit 1
export PATH="/Library/Frameworks/Python.framework/Versions/3.13/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
mkdir -p logs
LOG="logs/update-$MODE.log"
exec >>"$LOG" 2>&1
echo
echo "===== $(date '+%Y-%m-%d %H:%M:%S') $MODE ====="

# One run at a time: a fast run that fires during a full run just skips.
LOCK="/tmp/cambodia-listings-update.lock"
# A lock older than 8 hours is left over from a crash.
if [ -d "$LOCK" ] && [ -n "$(find "$LOCK" -maxdepth 0 -mmin +480)" ]; then rmdir "$LOCK"; fi
if ! mkdir "$LOCK" 2>/dev/null; then
  echo "another update is running; skipping"
  exit 0
fi
trap 'rmdir "$LOCK"' EXIT

step() { echo "--- $*"; caffeinate -i "$@" || { echo "FAILED: $*"; FAILED=1; }; }
FAILED=0

case "$MODE" in
  fast)
    # 6 hours back, so a run missed while the laptop slept is still covered.
    step python3 listener.py backfill --only "$FAST_CHANNELS" --days 2
    ;;
  full)
    # 5 days back covers Fri -> Tue (4 days) with a day to spare.
    step python3 listener.py backfill --days 5
    step python3 scrape_pointer.py --days 181 --commit
    step python3 scrape_aps.py --days 181 --commit
    step python3 scrape_ips.py --days 730 --commit --include-undated
    ;;
  *)
    echo "usage: update.sh fast|full"; exit 2 ;;
esac

# Listings dad deleted on the site (worker/) are deleted from the data before publishing.
step python3 apply_web_hides.py
# Publish even if one source failed, so the others still go out.
step python3 sync.py
step python3 publish_static.py

SIZE_MB=$(du -sm docs | cut -f1)
if [ "$SIZE_MB" -ge 950 ]; then
  echo "NOT PUSHED: docs/ is ${SIZE_MB} MB (GitHub Pages limit is 1 GB)"
  exit 1
fi
git add docs
if git diff --cached --quiet; then
  echo "no changes to publish"
else
  git commit -q -m "Scheduled update ($MODE) $(date '+%Y-%m-%d %H:%M')" \
    && git push -q && echo "pushed"
fi
[ "$FAILED" = 0 ] && echo "DONE" || echo "DONE WITH FAILURES (see above)"
