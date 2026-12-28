"""Delete listings that were deleted on the published site from listings.db.

The site's Delete button service (worker/) keeps {listing id: deleted?}.
Every id marked true is deleted from listings.db for good (dad's wish) and
remembered in deleted_listings, so the same post is never fetched back in.
Undo on the site only works until this runs. Listings hidden the old way
(listings.hidden = 1, e.g. from the local dashboard) are deleted too.

Run by scheduled/update.sh before publishing. The service address is read
from docs/assets/hide.js (const API); if it's empty, this does nothing.

Usage:
    python3 apply_web_hides.py
"""

import re
import sys
from pathlib import Path

import requests

import db

HIDE_JS = Path(__file__).parent / "docs" / "assets" / "hide.js"


def api_url():
    m = re.search(r'const API = "([^"]*)"', HIDE_JS.read_text())
    return m.group(1).rstrip("/") if m else ""


def main():
    api = api_url()
    if not api:
        print("Web hides: no hide service set (docs/assets/hide.js); skipping")
        return
    try:
        resp = requests.get(api + "/hidden", timeout=20)
        resp.raise_for_status()
        changes = resp.json().get("changes") or {}
    except (requests.RequestException, ValueError) as e:
        sys.exit(f"Web hides: couldn't reach {api}: {e}")

    gone = [int(i) for i, v in changes.items() if v]
    with db.get_conn() as conn:
        old_hidden = [r[0] for r in conn.execute("SELECT id FROM listings WHERE hidden = 1")]
        n = db.delete_listings(conn, gone + old_hidden, "deleted on the site")
    print(f"Web deletes: {len(gone)} deleted on the site, {n} removed from the database now")

if __name__ == "__main__":
    main()
