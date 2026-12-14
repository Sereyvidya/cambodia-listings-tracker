"""
Re-reads the price and plot size of every saved Telegram post with the
current extract.py rules and updates those columns in place (nothing else).

Use after changing how prices are read (e.g. the 2026-12 per-m² fix), or
after merging an older database. Website rows are left alone: their
scrapers set the price from the site's own fields.

    python3 reprocess_prices.py          # dry run: show what would change
    python3 reprocess_prices.py --commit # write the changes
"""

import sys
from collections import Counter

import db
import extract


def main(commit):
    db.init_db()
    changed = Counter()
    with db.get_conn() as conn:
        rows = conn.execute(
            "SELECT id, raw_text, size_text, location, property_type, price_value, "
            "price_per_sqm, price_basis FROM listings WHERE source_type = 'telegram'"
        ).fetchall()
        for r in rows:
            size = extract.extract_size(r["raw_text"] or "")
            p = extract.extract_price_details(r["raw_text"] or "", size)
            if (p["price_value"], p["price_per_sqm"], p["price_basis"], size) == \
               (r["price_value"], r["price_per_sqm"], r["price_basis"], r["size_text"]):
                continue
            changed[p["price_basis"] or "no price"] += 1
            if commit:
                conn.execute(
                    "UPDATE listings SET price_value = ?, price_currency = ?, price_raw = ?, "
                    "price_per_sqm = ?, price_basis = ?, size_text = ?, dedup_hash = ? WHERE id = ?",
                    (p["price_value"], p["price_currency"], p["price_raw"], p["price_per_sqm"],
                     p["price_basis"], size,
                     extract.make_dedup_hash(p["price_value"], r["location"], r["property_type"], r["raw_text"] or ""),
                     r["id"]),
                )
        if not commit:
            conn.rollback()
    print(f"{len(rows)} Telegram rows checked; {sum(changed.values())} "
          f"{'updated' if commit else 'would change'}: {dict(changed)}")


if __name__ == "__main__":
    main("--commit" in sys.argv)
