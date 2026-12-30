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

# One run at a time touches Telegram, the database's publish steps and git.
# The lock holds the owner's PID, so a lock left by a crash (owner gone) is
# cleared, while a long run on a sleepy laptop keeps its lock.
LOCK="/tmp/cambodia-listings-update.lock"
HAVE_LOCK=0
take_lock() {
  if [ -d "$LOCK" ]; then
    owner=$(cat "$LOCK/pid" 2>/dev/null)
    if [ -z "$owner" ] || ! kill -0 "$owner" 2>/dev/null; then rm -rf "$LOCK"; fi
  fi
  mkdir "$LOCK" 2>/dev/null || return 1
  echo $$ > "$LOCK/pid"; HAVE_LOCK=1
}
drop_lock() { if [ "$HAVE_LOCK" = 1 ]; then rm -rf "$LOCK"; HAVE_LOCK=0; fi; }
# Wait up to $1 minutes for the lock.
wait_lock() { for _ in $(seq 1 "$1"); do take_lock && return 0; sleep 60; done; return 1; }
trap drop_lock EXIT

step() { echo "--- $*"; caffeinate -i "$@" || { echo "FAILED: $*"; FAILED=1; }; }
FAILED=0

publish() {
  # Listings dad deleted on the site (worker/) are deleted from the data before publishing.
  step python3 apply_web_hides.py
  # Publish even if one source failed, so the others still go out.
  step python3 sync.py
  step python3 publish_static.py

  SIZE_MB=$(du -sm docs | cut -f1)
  if [ "$SIZE_MB" -ge 950 ]; then
    echo "NOT PUSHED: docs/ is ${SIZE_MB} MB (GitHub Pages limit is 1 GB)"
    FAILED=1; return
  fi
  git add docs
  if git diff --cached --quiet; then
    echo "no changes to publish"
  else
    git commit -q -m "Scheduled update ($MODE) $(date '+%Y-%m-%d %H:%M')" \
      && git push -q && echo "pushed"
  fi
}

case "$MODE" in
  fast)
    if ! take_lock; then echo "another update is running; skipping"; exit 0; fi
    # 2 days back, so runs missed while the laptop slept are still covered.
    step python3 listener.py backfill --only "$FAST_CHANNELS" --days 2
    publish
    ;;
  full)
    wait_lock 60 || { echo "another update kept running for an hour; skipping"; exit 0; }
    # 5 days back covers Fri -> Tue (4 days) with a day to spare.
    step python3 listener.py backfill --days 5
    publish
    # The websites take hours on a sleepy laptop and only write to the
    # database at the end, so they run without the lock: the 3-hourly
    # fast runs keep publishing meanwhile.
    drop_lock
    step python3 scrape_pointer.py --days 181 --commit
    step python3 scrape_aps.py --days 181 --commit
    step python3 scrape_ips.py --days 730 --commit --include-undated
    wait_lock 180 || { echo "couldn't get the lock to publish the websites; the next run will"; exit 1; }
    publish
    ;;
  *)
    echo "usage: update.sh fast|full"; exit 2 ;;
esac

[ "$FAILED" = 0 ] && echo "DONE" || echo "DONE WITH FAILURES (see above)"
