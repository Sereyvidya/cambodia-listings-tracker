"""Copy listings hidden on the published site into listings.db.

The site's hide service (worker/) keeps {listing id: hidden?}. This sets
listings.hidden to match for those ids, so they're left out of the next
publish (family site and clean site). An undone hide (false) un-hides.
Ids that were never touched on the site are left alone, so listings hidden
from the local dashboard stay hidden.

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

    hide = [int(i) for i, v in changes.items() if v]
    unhide = [int(i) for i, v in changes.items() if not v]
    with db.get_conn() as conn:
        n_hide = sum(conn.execute("UPDATE listings SET hidden = 1 WHERE id = ? AND hidden = 0", (i,)).rowcount
                     for i in hide)
        n_unhide = sum(conn.execute("UPDATE listings SET hidden = 0 WHERE id = ? AND hidden = 1", (i,)).rowcount
                       for i in unhide)
    print(f"Web hides: {len(hide)} hidden on the site ({n_hide} new), {n_unhide} un-hidden")


if __name__ == "__main__":
    main()
