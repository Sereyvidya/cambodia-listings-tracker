"""
Telegram listener for the Cambodia listings tracker.

What it does:
  1. Logs into Telegram using YOUR account (via Telethon) -- first run
     will ask for your phone's login code interactively, then caches a
     session file so future runs don't need that again.
  2. For each group in config.yaml, backfills recent history (once)
     and then can run continuously, printing/storing new messages as
     they arrive.
  3. Runs every message through extract.parse_message(), keeps the
     ones that look like listings, downloads photos, and writes to
     listings.db (see db.py).

Usage:
    python listener.py backfill     # one-time pull of recent history for all groups
    python listener.py listen       # stay running, store new messages as they arrive
    python listener.py backfill listen   # do both, one after another

Run this as a long-lived process (e.g. under `tmux`, `screen`, `nohup`,
or a systemd/launchd service) if you want it to keep collecting new
listings while you're not watching it -- it does nothing while it's
not running, it doesn't schedule itself.
"""

import asyncio
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from telethon import TelegramClient, events, functions
from telethon.tl.types import PeerChat

import db
import extract
from config import load_config

PHOTOS_DIR = Path(__file__).parent / "photos"


async def _sender_display_name(message):
    """Who actually posted the message in the group (distinct from any
    phone/handle mentioned in the ad text itself, which extract.py
    captures separately as `contact`)."""
    try:
        sender = await message.get_sender()
    except Exception:
        return None
    if sender is None:
        return None
    if getattr(sender, "username", None):
        return f"@{sender.username}"
    name = " ".join(filter(None, [getattr(sender, "first_name", None), getattr(sender, "last_name", None)]))
    return name or None


async def store_message(conn, cfg, group_label, message, migrated=False):
    """migrated=True: the message is from the basic group this supergroup was
    upgraded from. Its ids restart at 1, so it's stored under a negative id,
    and it has no t.me link of its own, so it links to the group instead."""
    msg_id = -message.id if migrated else message.id
    if db.is_deleted(conn, group_label, msg_id):
        return False  # deleted on purpose (Delete button or a repeat copy)
    text = message.message or ""
    # Links hidden behind words ("ទីតាំង Google Maps") live in the message's
    # entities, not its text: add them so map links like that are found.
    hidden = [e.url for e in (message.entities or []) if getattr(e, "url", None)]
    hidden = [u for u in dict.fromkeys(hidden) if u not in text]
    if hidden:
        text += "\n" + "\n".join(hidden)
    parsed = extract.parse_message(text)
    if db.keeps_everything(group_label):
        # Dad wants every post from these channels, listing-like or not; only
        # skip a post with nothing in it (an album's extra photos are skipped
        # by the callers: the caption's message stands for the whole album).
        if not text.strip() and not message.photo:
            return False
    elif not extract.looks_like_listing(text, parsed):
        return False

    photo_paths = []
    if cfg["settings"].get("download_photos") and message.photo:
        PHOTOS_DIR.mkdir(exist_ok=True)
        dest = PHOTOS_DIR / f"{group_label}_{'m' if migrated else ''}{message.id}.jpg"
        try:
            await message.download_media(file=str(dest))
            photo_paths.append(dest.name)  # dashboard.py serves these from /photos/<name>
        except Exception as e:
            print(f"  (photo download failed for {group_label}/{message.id}: {e})")

    posted_at = message.date.astimezone(timezone.utc).isoformat() if message.date else None
    if group_label.startswith("+"):
        link = None
    elif migrated:
        link = f"https://t.me/{group_label}"
    else:
        link = f"https://t.me/{group_label}/{message.id}"
    posted_by = await _sender_display_name(message)

    listing = {
        "source_type": "telegram",
        "source_name": group_label,
        "message_id": msg_id,
        "message_link": link,
        "posted_at": posted_at,
        "fetched_at": datetime.now(timezone.utc).isoformat(),
        "raw_text": text,
        "photo_paths": photo_paths,
        "posted_by": posted_by,
        **parsed,
    }
    db.insert_listing(conn, listing)
    return True


async def backfill(client, cfg, only=None, days_override=None):
    ongoing_days = cfg["settings"].get("backfill_days", 14)
    if days_override is not None:
        ongoing_days = days_override
    first_time_days = cfg["settings"].get("first_time_backfill_days", ongoing_days)
    failed = []
    groups = [g for g in cfg["groups"] if not only or g.lower() in only]

    with db.get_conn() as conn:
        for group in groups:
            seen_before = db.has_backfilled_before(conn, group)
            days = ongoing_days if seen_before else first_time_days
            since = datetime.now(timezone.utc) - timedelta(days=days)

            label = "ongoing" if seen_before else "first-time"
            print(f"Backfilling '{group}' (last {days} days, {label})...")
            # One unreachable channel (renamed, removed, rate-limited) must not
            # take the others down with it -- and everything already pulled
            # is committed per channel, not lost with the failing one.
            try:
                entity = await client.get_entity(group)
                kept = 0
                seen = 0
                async for message in client.iter_messages(entity, offset_date=None):
                    if message.date and message.date < since:
                        break
                    seen += 1
                    if message.message or (message.photo and not message.grouped_id):
                        if await store_message(conn, cfg, group, message):
                            kept += 1
                # A group upgraded to a supergroup keeps its older posts in the
                # original basic group; Telegram apps show both as one chat.
                if getattr(entity, "megagroup", False):
                    full = await client(functions.channels.GetFullChannelRequest(entity))
                    old_id = full.full_chat.migrated_from_chat_id
                    if old_id:
                        async for message in client.iter_messages(PeerChat(old_id)):
                            if message.date and message.date < since:
                                break
                            seen += 1
                            if message.message or (message.photo and not message.grouped_id):
                                if await store_message(conn, cfg, group, message, migrated=True):
                                    kept += 1
                print(f"  scanned {seen} messages, kept {kept} as listing candidates")
                db.mark_backfilled(conn, group)
                conn.commit()
            except Exception as e:
                conn.rollback()
                failed.append(group)
                print(f"  !! COULD NOT PULL '{group}': {type(e).__name__}: {e}")

    if failed:
        print(f"FAILED CHANNELS ({len(failed)}): {', '.join(failed)}")


async def listen(client, cfg):
    group_labels = set(cfg["groups"])
    entities = {g: await client.get_entity(g) for g in group_labels}
    label_by_id = {e.id: label for label, e in entities.items()}

    @client.on(events.NewMessage(chats=list(entities.values())))
    async def handler(event):
        label = label_by_id.get(event.chat_id, str(event.chat_id))
        with db.get_conn() as conn:
            kept = await store_message(conn, cfg, label, event.message)
        if kept:
            print(f"[{datetime.now().strftime('%H:%M:%S')}] new listing from {label}: "
                  f"{(event.message.message or '')[:80]!r}")

    print("Listening for new messages... (Ctrl+C to stop)")
    await client.run_until_disconnected()


async def main():
    cfg = load_config()
    db.init_db()

    # Options (used by the scheduled updates in scheduled/):
    #   --only a,b   only these channels (names as in config.yaml)
    #   --days N     look back N days for already-pulled channels
    #                (overrides settings.backfill_days)
    args = sys.argv[1:]
    only, days_override = None, None
    if "--only" in args:
        i = args.index("--only")
        only = {g.strip().lower() for g in args[i + 1].split(",") if g.strip()}
        del args[i:i + 2]
    if "--days" in args:
        i = args.index("--days")
        days_override = float(args[i + 1])
        del args[i:i + 2]
    modes = set(args) or {"backfill", "listen"}
    if not modes & {"backfill", "listen"} or modes - {"backfill", "listen"}:
        sys.exit("Usage: python listener.py [backfill] [listen] [--only a,b] [--days N]")

    tg = cfg["telegram"]
    client = TelegramClient(tg["session_name"], tg["api_id"], tg["api_hash"])
    await client.start(phone=tg["phone"])

    if "backfill" in modes:
        await backfill(client, cfg, only=only, days_override=days_override)
    if "listen" in modes:
        await listen(client, cfg)

    await client.disconnect()


if __name__ == "__main__":
    asyncio.run(main())
