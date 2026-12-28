"""
Exports a static, shareable snapshot of the qualifying listings (visible,
see db._PUBLISH_GATE_SQL -- same set that goes to Sheets/Telegram/Earth)
into docs/, ready for GitHub Pages. No backend involved: docs/index.html
and docs/map.html are plain static pages that fetch docs/listings.json
and filter it client-side in the browser. Each listing carries a
"pin_tier" field ("real_link" or "sangkat_khan") plus a "pin_basis" ("real_link",
"site_coordinate" or "sangkat_khan", for wording the precision label) so the map page can
color pins by precision.

Run with:
    python3 publish_static.py
Then commit and push docs/ to publish the update -- see README.md's
"Sharing a live link" section for the one-time GitHub Pages setup.
"""

import hashlib
import json
import re
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import db

ROOT = Path(__file__).parent
PHOTOS_DIR = ROOT / "photos"
DOCS_DIR = ROOT / "docs"
DOCS_PHOTOS_DIR = DOCS_DIR / "photos"

# GitHub Pages caps a site at 1 GB, so the published copies are shrunk.
# The originals in photos/ are left untouched.
PHOTO_MAX_PX = 540
PHOTO_QUALITY = 55


def publish_photo(src, dest):
    """Copy src to dest shrunk to PHOTO_MAX_PX (longest side); skip if already done."""
    if dest.exists() and dest.stat().st_mtime >= src.stat().st_mtime:
        return
    result = subprocess.run(
        ["sips", "-Z", str(PHOTO_MAX_PX), "-s", "formatOptions", str(PHOTO_QUALITY),
         str(src), "--out", str(dest)],
        capture_output=True,
    )
    if result.returncode != 0:  # sips unavailable or failed: fall back to a plain copy
        shutil.copy2(src, dest)


def stamp_assets():
    """Add ?v=<content hash> to the pages' assets/*.js|css links, so browsers
    (Safari especially) fetch a changed file instead of reusing an old copy."""
    def version(m):
        path = DOCS_DIR / "assets" / m.group(1)
        if not path.exists():
            return m.group(0)
        return f"assets/{m.group(1)}?v={hashlib.sha1(path.read_bytes()).hexdigest()[:8]}"
    for page in ("index.html", "map.html"):
        f = DOCS_DIR / page
        f.write_text(re.sub(r"assets/([\w.-]+\.(?:js|css))(?:\?v=\w+)?", version, f.read_text()))


def export():
    db.init_db()
    with db.get_conn() as conn:
        rows = db.query_listings(conn, has_pin="yes", limit=50000)
        # Dad's keep-everything channels go out in full, pinned or not
        # (unpinned ones show in the list only).
        seen = {r["id"] for r in rows}
        for name in db.KEEP_ALL_CHANNELS:
            rows += [r for r in db.query_listings(conn, source_name=name, limit=50000)
                     if r["id"] not in seen]
        rows.sort(key=lambda r: r["posted_at"] or r["fetched_at"] or "", reverse=True)

    DOCS_PHOTOS_DIR.mkdir(parents=True, exist_ok=True)
    listings = []
    for row in rows:
        tier, link = db.pin_info(row)
        d = dict(row)
        photo_paths = json.loads(d.pop("photo_paths") or "[]")
        copied = []
        for name in photo_paths:
            src = PHOTOS_DIR / name
            if src.exists():
                publish_photo(src, DOCS_PHOTOS_DIR / name)
                copied.append(name)
        d["photo_paths"] = copied
        # The published site should link to whichever is the right link
        # for this tier -- the poster's own real link, or (only when
        # there isn't one) our sangkat-centroid coordinate-search link.
        d["maps_link"] = link
        d["pin_tier"] = tier
        d["pin_basis"] = db.pin_basis(row)
        listings.append(d)

    (DOCS_DIR / "listings.json").write_text(json.dumps(listings))
    stamp_assets()

    # Remove photos left over from listings that no longer qualify (e.g.
    # excluded as a duplicate/reused map link since the last publish) --
    # otherwise docs/photos/ only ever grows.
    still_needed = {name for l in listings for name in l["photo_paths"]}
    removed = 0
    for existing in DOCS_PHOTOS_DIR.iterdir():
        if existing.name not in still_needed:
            existing.unlink()
            removed += 1

    # The pages show this as "Updated ..." so anyone can tell how fresh the data is.
    (DOCS_DIR / "meta.json").write_text(json.dumps(
        {"updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"), "count": len(listings)}))
    print(f"Exported {len(listings)} listings and their photos to {DOCS_DIR} ({removed} stale photo(s) removed)")


if __name__ == "__main__":
    export()
