# Sources and exclusion log

One place that records, for every website / Telegram channel on your dad's
list, **what we collect, what we leave out, and why**. Update the relevant
section whenever a source is processed or a rule changes -- the point is
that nobody has to re-derive "why isn't X in the map?" later.

Counts are from the last run (2026-10-07) and will drift as listings age. Totals then: 3,630 published pins: 678 green real-link, 1,211 blue approximate, 1,741 yellow "date unknown" (IPS bulk-dated, see below).

## Rules that apply to everything

| Rule | Where it's enforced | Why |
|---|---|---|
| Only listings updated in the **last ~6 months** (`--days 183` for websites; `first_time_backfill_days: 180` once per new Telegram channel, then `backfill_days: 10`) | scrapers / `listener.py` | Dad: use the latest posts; started at 1 year, then "just the latest 6 months for now" |
| **Land only**, in Phnom Penh, Kandal, Takeo, Kampong Speu, Kampot, Kep, Sihanoukville, Kampong Chhnang, Siem Reap, Mondulkiri | website scrapers (`webscrape.PROVINCES`) | Dad's criteria for the new list. Earlier Telegram channels were collected before this rule existed and aren't limited to these provinces; most are overwhelmingly land, but e.g. Ramborealestate is mostly houses (filter by type in the dashboard) |
| **Telegram property type** comes from the earliest type keyword in the post (`extract.extract_property_type`), now including warehouse (ឃ្លាំង), factory (រោងចក្រ), building (អគារ) and hotel/guesthouse; a structure word right after "near / facing / and / area of" (ជិត, មុខ, និង, តំបន់ ...) is ignored | `extract.py` | Warehouses and buildings were being tagged "land" because "ទំហំដី" (land size) appeared in their text. 128 stored rows were re-typed on 2026-10-06 (45 land->warehouse, 33 land->building, etc.). Land posts that merely mention neighboring factories/warehouses stay land |
| **IPS bulk-dated listings are kept but drawn yellow** (`date_unknown`) | `scrape_ips.py --include-undated` | The site gives them only a bulk migration date, so the 6-month rule can't be verified; dad chose to include them with a distinct color rather than leave them out |
| **Not "land with a building"** ("Land and Building", "Land with House and Warehouse", "Land and Warehouse") | `webscrape.has_structures()` | Dad asked for plain land. "Land with Title" and similar are kept |
| **A listing is only published if it has a pin**: real Google Maps link from the post (green), or both sangkat AND khan named (blue), or a coordinate supplied by the listing site (blue) | `db._PUBLISH_GATE_SQL` | Dad: only properties with a map link; relaxed to sangkat + khan, and later to site-supplied coordinates. A khan alone or a sangkat alone doesn't qualify |
| Site coordinates must fall **inside the listing's own province** (distance from the province centre) | `webscrape.coordinate_plausible()` | Catches placeholder / wrong coordinates (see APS Kep, IPS below); the listing falls back to commune + district geocoding or gets no pin |
| **Telegram pins outside the 10 target provinces are kept** | -- (no filter) | 2026-10-07 decision: 5 published pins fall outside the target provinces (3 near Svay Rieng from somtola007, 1 Svay Rieng from sokhunKAT, 1 Kampong Cham area from KoytryPropNexKH). They were left on the map on purpose rather than hidden; revisit if dad objects |
| **Duplicates**: the same property reposted collapses to its newest copy; a map link reused across several different prices excludes the whole group | `dedupe_keep_newest()` (websites), `db.compute_duplicate_link_exclusions` (Telegram) | Dad: avoid duplicates, avoid reused reference links |
| Scraping is **polite**: robots.txt respected, honest User-Agent, 1 request/second, no bot-protection workarounds | `webscrape.fetch()` | Family project; we don't circumvent Cloudflare etc. |

"Excluded" below means *not stored or hidden*. A listing can also be stored
but unpublished (no pin) -- it stays in the local dashboard under "no map pin".

## Websites

### realestate.com.kh -- skipped
Dad's list included it, but it has its own map, so there's nothing for us to
add. Revisit only if he wants it merged into this view.

### khpropertyhub.com -- skipped (blocked)
Cloudflare bot challenge on every page. We don't work around that. Its
listings use the same property IDs as Pointer (pointerasia.com), so they're
covered indirectly through the Pointer scraper.

### aps.com.kh -- done (`scrape_aps.py`) -- 33 kept, 30 published
- **Pin source:** each page's "Open in google map" link is `?q=<lon>,<lat>`
  (longitude first, rounded to ~1 km) -- not a real pin, but a usable
  approximate coordinate after un-swapping. Blue.
- **Excluded:**
  - 41 pages older than 6 months.
  - 6 pages outside the target provinces.
  - 4 pages that don't parse as a listing (old "-2" duplicate URLs for
    hectare-sized plots near the Vietnamese border, returning an empty page).
  - 3 "Land and Building" / "Land and Warehouse" listings (hidden after the
    structures rule was added -- they'd slipped through the first run).
  - 1 site coordinate rejected: a Kep listing whose coordinate
    (11.47, 105.13) is ~130 km away in Kandal; it's stored without a
    site-coordinate pin.
- **Kept but unpinned:** the few listings with neither a plausible
  coordinate nor both commune + district (e.g. "Chrouy Changva" on its own).

### pointerasia.com -- done (`scrape_pointer.py`) -- 111 kept, 103 published
- **URLs:** Pointer's own sitemap, only `/property/land-...` slugs naming a
  target province (388 pages). robots.txt disallows `/api/` and `/_next/`;
  those are never touched.
- **Pin source:** the page's "preview location" -- a deliberately blurred
  point with a 70-500 m boundary circle (500 m typical). Blue / approximate.
- **Excluded:**
  - 270 pages updated more than 6 months ago.
  - 5 "land with house/warehouse/factory/villa" titles.
  - 1 archived/inactive listing.
  - 1 repost (same price, size, commune, province) -- newest kept.
  - Other provinces (e.g. Battambang) are never fetched: the slug names a
    province we don't collect.
- **Kept but unpinned (8):** no site coordinate and the commune couldn't be
  found by the geocoder.
- Both sale and rent are kept (39 rent, 72 sale); dad's rule says "land",
  not "sale only".

### ips-cambodia.com -- done (`scrape_ips.py`) -- 1,923 stored (1,773 yellow), 1,888 published (1,741 yellow)
- **URLs:** `sitemap_index.xml` -> the area sitemaps for target provinces
  (62 of them; ~1,950 land URLs). `?page=` / `?listing_page=` pagination is
  disallowed in robots.txt and never used.
- **Pin source:** `data-lat` / `data-lng` behind the page's "radius map" --
  blurred by the site, so blue / approximate.
- **Bulk-dated listings -> imported, drawn YELLOW (decision 2026-10-07).**
  The site stamped ~1,790 listings with just two dates (sitemap lastmod
  2026-05-19 and 2026-06-23), a migration or bulk update, so their real age
  is unknowable and the "last 6 months" rule can't be checked. Dad's call:
  include them but mark them. They're stored with `date_unknown = 1`, drawn
  **yellow** on the map (legend "date unknown"), tagged "date unknown" in the
  list, and shown as "date unknown" instead of a date. Import:
  `python3 scrape_ips.py --include-undated --commit`
  (~1 hour: ~1,800 pages + photos at 1 request/s; a second pass picked up
  the ~40 pages that timed out). About 1,780 imported, 10 duplicates (same
  price/size/commune) dropped, 40 pages that didn't parse as a listing, 1
  outside the target provinces; ~32 stored but unpinned (no usable
  coordinate or commune + district) so not published. **Caveat: some of these may
  be old or already sold.** Photos for these are shrunk to 720 px (~75 KB
  instead of ~350 KB) so `docs/photos` doesn't blow past GitHub Pages' 1 GB
  limit (it's now ~575 MB; listings.json is ~8 MB).
- **Mix:** the bulk-dated set is **86% Siem Reap** (1,492 of 1,741; Phnom Penh
  157, Kandal 58, Kampot 13, Sihanoukville 10, Kep 5, Kampong Speu 4, Takeo 2),
  so Siem Reap now dominates the map.
- **Excluded:**
  - ~21 URLs whose slug says building / warehouse / factory / "-with-"
    (+ a few "Land and House" titles found on the page and hidden).
  - Page "Property Type" must contain "land" (e.g. "Commercial Land" is OK).
  - 54 site coordinates rejected as implausible -- most are a shared
    placeholder point (12.5657, 104.9910) that appears across Phnom Penh,
    Siem Reap and Kandal listings. Those listings were pinned from commune +
    district instead where both are named, or left unpinned.
  - A handful of photos failed to download (~24 timeouts), so those cards
    have no picture.
- Prices: when a page only gave a per-sqm price, the scraper used to store
  that number as the total ("$700" for a 1,260 sqm plot). Fixed 2026-10-07:
  total = per-sqm x area (shown as "$882,000 ($700/sqm)"), or left blank
  (card shows "$110/sqm") when no area is known. 121 stored IPS/APS rows were
  repaired and 6 blanked.
- Listing dates use the page's `dateModified` (falling back to
  `datePublished`); the sitemap's `lastmod` matches it.
- Re-runs fetch only pages that are new or whose sitemap `lastmod` is newer
  than when they were stored.

## Telegram channels

All collected with `listener.py` (Telethon user session, per-channel
180-day first backfill, then 10 days). Every channel here is Khmer-language
(nearly all posts are Khmer text), posted by the channel itself, with
photos on most posts. A Telegram listing is published only if it has a
real map link or both sangkat + khan, and isn't a reused/duplicate link.

| Channel | Collected | Published | What it posts / quirks |
|---|---|---|---|
| poekhachrealestate | 884 | 197 | On dad's list. ~94% land, all for sale. 45% of posts have a real map link, almost none name sangkat + khan. 220 rows flagged as duplicate/reused map links; 28 more links are place-name searches (see below) |
| Ramborealestate | 382 | 48 | **Mostly houses** (252 house / 101 land / 26 villa), so few qualify as land. 9% real links, 9% sangkat + khan |
| diamond_property | 348 | 308 | First channel we tried. ~99% land. Rarely includes a map link (4%) but 87% of posts name sangkat + khan, so it publishes as blue pins |
| hotsales061702070 | 274 | 188 | ~95% land; 23% real links, 54% sangkat + khan; a handful of rentals |
| sokthon2024 | 150 | 108 | Added at your request. ~97% land; 89% have a real map link (the best green-pin source) |
| kimhong_kps_realestate | 37 | 30 | Land only, 92% real map links, never names sangkat + khan. Looked weak at first (5 published) only because its link lookups had failed -- see "Map-link resolution" below |
| Land_Home168 | 7 | 1 | On dad's list (a group). Tiny: 7 posts since 2026-09-15 (6 land, 1 house), all for sale, 100% Khmer, photos on 14%. 6 of the 7 are the same land-and-weekend-house post (Vealsbov, $600/m²) reposted over a week; that property was also posted in Land_investment_Good, whose newer copy is the one published, so these 6 are flagged duplicates. The 7th, a house in Kampot (real link), is the one pin |
| Properties_Mall | 96 | 41 | On dad's list. Land-heavy (84 land / 8 building / 2 villa / 1 warehouse / 1 house), 69 sale and 22 rent, 100% Khmer, photos on 99%, almost no reposts. 22 posts have a real map link and 21 name sangkat + khan, so 21 green + 20 blue publish (Phnom Penh 39, Kampong Speu 1, Kandal 1; 33 land, 5 building, 1 each warehouse/house/villa). 34 unpublished only name a khan or sangkat, 14 only an area, 6 no location, 1 reused link |
| Percentage_Realty | 17 | 1 | On dad's list. Tiny and weak: 9 land / 5 house / 1 each building, warehouse, villa; 14 sale, 2 rent; 100% Khmer; photos on only 47%. 3 posts have a real link (2 reuse a link already used), none name sangkat + khan, 9 only a khan or sangkat, 5 no location. Published: 1 green pin (a house in Phnom Penh) |
| sokthon2023 | 167 | 99 | On dad's list; the older sister of sokthon2024 and **cross-posts heavily with it**: 128 of its 167 posts have text that also appears in sokthon2024. 157 land / 8 warehouse / 1 building, 158 sale, 98% Khmer, photos on 90%. 143 posts carry a real map link (almost all) and 77 name sangkat + khan; 104 rows are flagged as duplicate/reused links (59 real-link posts excluded), 32 text reposts, 5 name only a khan or sangkat, 3 no location. Published: 61 blue + 38 green (Phnom Penh 97, Sihanoukville 1, Kampong Chhnang 1). Because the dedup keeps the newest copy of a repost, adding it replaced or dropped ~13 previously published pins from other channels, so the net gain was smaller than 99 |
| Land_outskirts | 4 | 0 | On dad's list but nearly empty: 5 messages in 180 days, 4 kept (all land, 3 sale / 1 rent, photos on all). 3 have no location and the one real link is reused, so nothing is published. Probably a dead channel |
| propnexcambodiarealestate | 20 | 6 | On dad's list. PropNex agency channel; small and mixed (5 land / 3 villa / 3 room / 3 house / 3 building / 1 condo), 11 sale and 7 rent, 90% Khmer with English alongside, **photos on only 10%**. Much of it is condo/project marketing and "deals closed" announcements. 5 posts have a real map link and 2 name sangkat + khan; 7 have no location, 5 only a khan or sangkat. Published: 5 green + 1 blue, all Phnom Penh (3 land, 2 house, 1 building) |
| pointerproperty | 8 | 1 | On dad's list; the Telegram channel of the same agency as the Pointer website, but not the same feed -- only 41 messages in 6 months, 8 kept. Mostly developer project updates (ODOM tower progress) and for-sale land posts with **masked prices** ("$1,xxx/m²"). Only 1 post has a real map link (the one published pin, land in Chroy Changvar); 4 name no location. Overlap with the Pointer website listings was not checked |
| kanalmao168 | 86 | 33 | On dad's list. Land-focused (69 land / 10 house / 4 warehouse / 2 villa / 1 building), all for sale, 98% Khmer, photos on 98%. 40 posts carry a real map link (the most of any channel by share) and 9 name sangkat + khan, so 25 green + 8 blue publish (Phnom Penh 31, Kandal 1, Kampong Speu 1). 13 reuse a link already used (excluded), 25 have no location, 14 name only a khan or sangkat, 1 is a place-name search link; 13 text reposts |
| SevenDaysRealEstate | 39 | 18 | On dad's list. Small (39 posts), land-focused (36 land / 2 house / 1 villa), 33 sale and 6 rent, 100% Khmer, photos on 97%. Every post has a usable location one way or another: 13 real links + 11 sangkat + khan, so 11 green + 7 blue publish, all Phnom Penh. 19 unpublished only name a khan or a sangkat; 2 reuse a link; no text reposts |
| Land_South_City | 251 | 10 | On dad's list. Land and warehouses (205 land / 40 warehouse / 3 house / 2 factory / 1 villa), a rental-heavy channel (178 sale, 71 rent), 100% Khmer, photos on 97%. **Almost no usable location**: 198 of 251 posts name none, 27 only a khan or sangkat, 11 only an area; 15 have a real map link (5 reuse a link). 46 text reposts. Published: 10 green, all land (Kandal 8, Phnom Penh 2) |
| DreamPropertySolution | 60 | 15 | On dad's list. Small and land-focused (53 land / 4 house / 3 villa), 59 for sale, 100% Khmer, photos on 83%. 13 posts name sangkat + khan and 7 carry a real map link, so 12 blue + 3 green publish (Phnom Penh 13, Kampong Speu 2). 30 name only a khan or sangkat, 12 have no location, 3 reuse a link; 8 text reposts |
| leng_enghuo99 | 219 | 165 | On dad's list. **Biggest yield so far.** 191 land / 20 warehouse / 5 house / 3 villa, 208 for sale, 100% Khmer, photos on 98%. 158 posts name sangkat + khan and 45 carry a real map link, so 157 blue + 8 green publish (163 in Phnom Penh). Unpublished: 22 reuse a link already used, 18 name only a khan or sangkat, 14 have no location; 41 text reposts |
| somtola007 | 284 | 40 | On dad's list. Land-heavy (215 land / 18 villa / 13 warehouse / 10 building / 10 apartment), 263 for sale, 95% Khmer (15 English-only), photos on 92%. **Heavy reposting: 124 of 284 posts are text repeats.** 68 posts have a real map link but 28 reuse a link already used (excluded); none name sangkat + khan, 182 have no location, 34 only a khan or sangkat. Published: 40 green, all land (Phnom Penh 23, Kampong Speu 6, Kandal 3, Sihanoukville 3, Kampong Chhnang 1, Takeo 1) -- plus 3 pins at ~11.04, 106.08 (Svay Rieng border area), outside the target provinces |
| Sensoklandpricecenter | 121 | 50 | On dad's list. Land-focused (105 land, 5 untyped, 4 house, 4 villa, 3 building), 107 sale, 100% Khmer, photos on 87%. Names sangkat + khan on 37 posts (it's a Sen Sok-area channel, all 50 published pins are in Phnom Penh) and carries a real link on 21. Published: 16 green + 34 blue. Unpublished: 52 name only a khan or only a sangkat, 16 have no location, 3 reuse a link; 18 text reposts |
| onelandrealestate168 | 24 | 1 | On dad's list. Small, almost all land (23 land, 1 house), all for sale, photos on every post, 2 English-only. Only 1 post has a real map link (the one pin) and none name sangkat + khan: 15 have no location, 6 only a khan or sangkat, 2 only an area name |
| dealcorecambodia | 80 | 52 | On dad's list. **Second-best new source** after infophnompenhland: 78 land, 1 building, almost nothing else; 94% Khmer (5 English-only), photos on 99% of posts. 57 of 80 posts carry a real map link and all 84 link lookups in this batch resolved. 51 green + 1 blue publish (40 in Phnom Penh, 10 Kampong Speu, 1 each Takeo and Kandal). 24 posts don't say sale or rent (listing kind blank); 15 name only an area, 6 reuse a link already used, 5 name only a khan or sangkat. Posts start 2026-07-01 (a younger channel, so the 180-day window found fewer) |
| SengHeng_Property | 97 | 14 | On dad's list. 61 land / 13 villa / 9 house / 7 building / 5 warehouse; 84 sale, 10 rent; 100% Khmer; photos on only 36% of posts. 27 posts have a real map link but 13 of those reuse a link already used by another post (flagged and excluded), none name sangkat + khan, 42 name only a khan or only a sangkat, 27 have no location, 17 are text reposts. Published: 14 green (13 land, 1 untyped; Phnom Penh 6, Kandal 5, Kampong Speu 2, Mondulkiri 1) |
| sokhunKAT | 163 | 7 | On dad's list. 75 land / 72 villa / 10 house / 5 warehouse-factory-building, almost all for sale, 99% Khmer, photos on 98% of posts. Only 11 posts have a real map link and none name sangkat + khan; 112 posts have no location and 36 name only a khan or only a sangkat. 4 reused links, 5 text reposts. Published: 7 green, all land. One of them is a 251 ha plot in Svay Rieng (outside the target provinces) |
| KoytryPropNexKH | 19 | 10 | On dad's list. Tiny channel (19 posts in 6 months): 12 land / 4 villa / 2 building / 1 house. 12 posts have a real map link (the highest share of any channel apart from kimhong/sokthon2024) but none name sangkat + khan, and only 32% have photos. 10 green pins publish; 3 of them only after the `/maps/search/lat,+lon` link format was added. One is a land plot near 11.98, 105.46 (outside the target provinces). 2 links are place-name searches, 1 reused |
| infophnompenhland | 142 | 110 | On dad's list. **Best new source**: 137 land / 3 house / 2 warehouse, 140 for sale, 100% Khmer. 89 posts have a real map link and 74 name sangkat + khan, so 69 green + 41 blue publish (107 in Phnom Penh, 1 each Kandal / Siem Reap / Kampong Chhnang). 20 rows flagged duplicate/reused links (16 of them have a real link), 11 posts with no location, 9 text reposts |
| chailinsearrealty | 75 | 6 | On dad's list. Mixed and mostly Phnom Penh: 34 land / 18 house / 10 building / 7 villa, 11 rentals. Only 8 posts have a real map link and 2 name sangkat + khan; 32 posts name no location and 30 only a khan or only a sangkat. 4 reused links, 2 unresolved links, 11 text reposts. Published: 4 green + 2 blue (2 land, 2 house, 1 building, 1 hotel) |
| Sakhom | 411 | 14 | On dad's list. Mixed: 188 land / 152 villa / 44 house, and 179 of 411 are rentals; 82% Khmer, 72 English-only posts. Only 34 posts have a real map link and none name sangkat + khan, so just 14 publish (all green; 10 land, in Phnom Penh, Kampong Speu and Kandal). 18 rows flagged duplicate/reused links, 3 place-name search links. The other ~135 geocoded rows are neighborhood guesses, not publishable |
| basacrealtycoltd | 226 | 24 | On dad's list. Mostly villas/houses (102 villa / 52 house / 66 land), 63 rentals; 99% Khmer. 6 real links but 19 posts name sangkat + khan, so 19 blue + 5 green publish (12 land, 12 villa/house/unknown; all Phnom Penh) |
| landforsell789 | 28 | 5 | On dad's list. 21% real links, no sangkat + khan, 7 posts with no clear sale/rent word |
| Land_investment_Good | 5 | 1 | Almost nothing posted |
| century21diamond | 104 | 0 | **Dropped** on your request ("stop considering"); rows hidden |
| AsiaRealEstateCambodia | 387 | 0 | **Dropped** on your request; rows hidden |

Why Telegram posts aren't published: no real Google Maps link and not both
sangkat + khan named; or the link is a reused one (same link on several
posts with different prices); or the link only names a place (below). Posts
with neither stay in the local dashboard ("no map pin") and are never
published.

## 2026-12-14 restart: new Telegram account, new channel list

The old Telegram account was locked out, so collection moved to a new
account (session `cambodia_listings_session2`) and **a new, clean
`listings.db`**. The old database is kept locally as
`listings_old_2026-12-14.db` (8,275 rows) and can be merged later if dad
wants; run `reprocess_prices.py` after any merge.

- **Channel list replaced** with dad's list of 60 (25 carried over, 35 new);
  2026-12-15 dad added @VaVireakProperties and @MeanSambathProperties (62).
- **Dropped** (not on the new list; their old rows stay in the old DB):
  @Properties_Mall (gone from Telegram), @propnexcambodiarealestate, @onelandrealestate168, @Land_outskirts, @Land_Home168, @Land_investment_Good.
- **Websites not yet re-scraped into the new DB** (APS, Pointer, IPS). IPS is
  the big one (1,939 rows, mostly "date unknown"); suggested plan: add it
  back with a way to hide date-unknown pins.
- Pull depth: started at 7 days, then 30, then 180 (2026-12-14/15).
- **Per-m² price fix (2026-12-14):** rates ("$850/m²", "/ម៉ែត្រ", "/ហិចតា")
  are stored in `price_per_sqm`; the total is the stated total, or rate x
  plot size (`price_basis = computed`, shown with "≈"), or none
  (`per_sqm_only`). Rates over $20k/m² are treated as the total (typos).

Per-channel snapshot (all rows collected so far, taken mid-way through the
180-day pull, so later channels have only 30 days; land = land or no type):

| Channel | Posts kept | Land | Real map link | Sangkat + khan | Pinned |
|---|---|---|---|---|---|
| @kimhong_kps_realestate | 71 | 94% | 90% | 0% | 13 |
| @somtola007 | 298 | 82% | 31% | 0% | 11 |
| @Honglyheng093 | 827 | 3% | 0% | 0% | 0 |
| @ADVANCEDPropertySale | 834 | 15% | 0% | 4% | 6 |
| @AsiaRealEstateCambodia | 3151 | 6% | 0% | 20% | 107 |
| @Sakhom | 116 | 53% | 28% | 1% | 2 |
| @MPlusRealestate | 160 | 69% | 4% | 9% | 4 |
| @Land_South_City | 294 | 84% | 7% | 0% | 3 |
| @c21goldenrealty | 11348 | 11% | 0% | 4% | 63 |
| @infophnompenhland | 145 | 97% | 39% | 55% | 13 |
| @Sensoklandpricecenter | 129 | 91% | 33% | 24% | 9 |
| @kproperty999 | 72 | 31% | 0% | 17% | 1 |
| @leng_enghuo99 | 224 | 88% | 17% | 66% | 30 |
| @viniyuk | 314 | 38% | 0% | 46% | 21 |
| @KAT_APPRAISAL | 1242 | 4% | 0% | 2% | 6 |
| @century21diamond | 821 | 31% | 0% | 0% | 0 |
| @amatakproperty | 224 | 47% | 2% | 6% | 3 |
| @kanalmao168 | 86 | 76% | 48% | 5% | 2 |
| @povbunthea | 57 | 58% | 12% | 0% | 0 |
| @chailinsearrealty | 81 | 53% | 10% | 4% | 1 |
| @cityrealtys | 225 | 91% | 0% | 74% | 45 |
| @ARCKhanResseykeo | 770 | 2% | 0% | 64% | 104 |
| @topgradeproperty | 128 | 75% | 0% | 16% | 7 |
| @IPSCambodia | 313 | 12% | 0% | 5% | 7 |
| @LANDS_MALL | 94 | 88% | 33% | 23% | 11 |
| @hotsales061702070 | 268 | 91% | 21% | 56% | 39 |
| @poekhachrealestate | 839 | 95% | 37% | 3% | 49 |
| @landforsell789 | 31 | 87% | 48% | 0% | 3 |
| @sokhunKAT | 166 | 36% | 7% | 0% | 2 |
| @diamond_property | 333 | 99% | 9% | 87% | 41 |
| @KoytryPropNexKH | 26 | 65% | 54% | 0% | 2 |
| @SengHeng_Property | 108 | 65% | 18% | 0% | 2 |
| @DreamPropertySolution | 51 | 88% | 10% | 16% | 0 |
| @basacrealtycoltd | 206 | 29% | 3% | 9% | 3 |
| @sokthon2023 | 152 | 93% | 84% | 45% | 16 |
| @sokthon2024 | 142 | 93% | 87% | 45% | 19 |
| @tt68officials | 5 | 100% | 0% | 0% | 0 |
| @dealcorecambodia | 84 | 99% | 69% | 2% | 0 |
| @hoklay089726372 | 25 | 80% | 40% | 16% | 7 |
| @pointerproperty | 13 | 77% | 15% | 0% | 0 |
| @a68info | 26 | 100% | 4% | 58% | 5 |
| @SevenDaysRealEstate | 33 | 94% | 36% | 24% | 0 |
| @LR_Kampot_Kep_Property | 0 | – | – | – | 0 |
| @EsaromRealEstate | 48 | 96% | 0% | 0% | 0 |
| @landandhousehotsales | 30 | 87% | 43% | 23% | 0 |
| @changpengleng | 2 | 50% | 0% | 0% | 0 |
| @Land_west_city | 6 | 83% | 17% | 17% | 0 |
| @gdrealty | 143 | 16% | 0% | 2% | 0 |
| @Percentage_Realty | 14 | 64% | 7% | 0% | 0 |
| @CB_Mperialrealty | 909 | 3% | 0% | 1% | 0 |
| @LGS_REALESTATE | 2717 | 6% | 0% | 0% | 0 |
| @Dara_channel22 | 383 | 25% | 4% | 14% | 9 |
| @Ramborealestate | 65 | 20% | 6% | 11% | 10 |
| @KEYRealEstatenetwork | 22 | 14% | 0% | 32% | 7 |
| @Apexcapital888_realestate | 16 | 6% | 0% | 0% | 0 |
| @heinvestment | 2 | 0% | 0% | 0% | 0 |
| @nvcityrealestate2022 | 20 | 5% | 0% | 0% | 0 |
| @Thecapitalrealestate | 159 | 13% | 0% | 8% | 13 |
| @sovannlandexpert | 22 | 5% | 0% | 5% | 1 |
| @darapich168 | 210 | 50% | 10% | 12% | 38 |
| @VaVireakProperties | 0 | – | – | – | 0 |
| @MeanSambathProperties | 0 | – | – | – | 0 |

Channels with ~0 pins post without a map link or a full sangkat + khan, so
the pin rules leave them off the map; that is expected, not an error.
Language: almost all channels post in Khmer, a few add English.

### Map-link resolution (a bug we found and fixed)
Real map links (`maps.app.goo.gl/...`) are followed to get coordinates.
Until 2026-10-02 `sync.py` marked a link "resolved" even when the lookup
failed, so transient network failures permanently dropped listings from the
map -- about 215 listings with real links had no pin (kimhong_kps_realestate
had 29 of 34 affected). Failed lookups are now stored as `failed:<time>` and
retried every 3 days (`db.RESOLVE_RETRY_DAYS`). Re-running resolved 273 of
305 queued links.

A second gap was found on 2026-10-06: links that resolve to
`google.com/maps/search/<lat>,+<lon>` weren't recognized (3 of KoytryPropNexKH's
5 "failures"); that pattern is now handled and every failed link was retried
(+4 pins). The 41 that still fail (poekhachrealestate 31, sokthon2024 3,
KoytryPropNexKH 2, chailinsearrealty 2, one each for Ramborealestate, Sakhom
and kimhong_kps_realestate) are **place-name search links** (`google.com/maps?q=<Khmer
place name>`): they carry text, not coordinates, so there's no pin to read.
They stay unpublished. **Open question for dad:** should those be geocoded
from the place text and shown as blue (approximate) pins?

### Landmark / borey pins -- investigated, on hold (2026-10-06)
Many unpinned posts name a borey, mall, market or wat instead of a sangkat +
khan (662 of 1,521 unpinned Telegram rows name one). We looked at pinning
those and **held off**, because there's no reliable free source for the
coordinates:
- **OSM/Nominatim doesn't know most boreys.** Peng Huoth Boeung Snor, all
  the Chip Mong boreys and New World returned nothing; only a few exist
  (The Flora, the AEON malls, markets like ផ្សារឈូកមាស, big landmarks like
  Techo airport).
- **We can't learn them from our own data**: the channels that name boreys
  (Sakhom, basacrealtycoltd) almost never include a map link for them.
- **"Near AEON 2" is loose**: real-link posts that mention AEON 2 sit ~1.2 km
  from the mall at the median but up to ~6 km away.
- **Names repeat across the country** (many wats and markets share a name),
  so a name alone would often pin the wrong one.
- Boreys are mostly villas/houses, so under the land-only rule they matter
  little; only ~34 land posts name a specific AEON mall (24 AEON 2, 7 AEON
  3, 3 AEON 4) and ~256 name any landmark class.
If revisited: the most defensible version is a small hand-checked table
mapping each borey/mall to a sangkat + khan (so it follows dad's own
sangkat rule), not free-text geocoding.

### Still to do from dad's list (not yet collected)
Every entry with a @username is now collected (including the group
@Land_Home168). What's left was given by **title only**, and a Telegram
public search on 2026-10-07 found no confident match for any of them:

| Entry | Type | What the search found |
|---|---|---|
| សេវាអចលនទ្រព្យ | channel | No exact title. Loose matches only, e.g. "សេវាកម្មប្រឹក្សាទិញលក់ អចលនទ្រព្យ" (@stc851realestate, 32 members) and "សេវា អចលនទ្រព្យទូទៅ នៅកម្ពុជា" (@Networks_RealEstate, 2 members) -- **not confirmed** |
| ដីលក់ល្អៗ តម្លៃពិសេសៗ | channel | No exact title; only generic "ដីលក់..." channels (e.g. @Hot_Sale_Land, @OneLandRealestate) -- **not confirmed** |
| S.V Gold Realty Co.Ltd | group | Nothing relevant (search only returns gold-trading channels) |
| Camlink Properties | group | Nothing relevant (a few tiny unrelated "Camlink" chats) |
| សមាគមន៏ទីផ្សារដីធ្លី 25 ខេត្ត.ក្រុង | group | Nothing exact; closest is "ទីផ្សារដីធ្លីដាក់លក់ជួល" (@salerentpropertylisting, 45 members) -- **not confirmed** |

They are probably private (invite-only) or titled differently from the
list. **Next step:** get the @username or invite link (`t.me/+...`) for each
from dad -- on his phone, open the chat, tap its name, then Share / copy
invite link. Don't add the "closest" matches above without his OK: they're
guesses, and a wrong channel would add unrelated listings.

(@poekhachrealestate and @landforsell789 from the same list are already
collected, above. For each new channel, record its language, mix of land vs.
houses, how often it posts a real map link / sangkat + khan, and anything odd.)

Done so far: @basacrealtycoltd and @Sakhom (2026-10-02); @infophnompenhland, @chailinsearrealty, @KoytryPropNexKH, @sokhunKAT, @SengHeng_Property, @dealcorecambodia, @Sensoklandpricecenter, @onelandrealestate168, @somtola007, @leng_enghuo99, @Land_South_City, @DreamPropertySolution, @kanalmao168, @SevenDaysRealEstate, @pointerproperty, @propnexcambodiarealestate, @Land_outskirts, @sokthon2023, @Properties_Mall and @Percentage_Realty (2026-10-06); group @Land_Home168 (2026-10-07). Collected under the pin rules above; **not** restricted to land or to the target provinces, so villas/houses/warehouses/rentals from them are on the site. They're drawn **purple** on the map (and tagged purple in the list) so they stand out from land; the type filter separates them too. Decision (2026-10-06): keep non-land listings and mark them purple rather than restricting to land only.

Record each one above -- with what was excluded and why -- as it's processed.
