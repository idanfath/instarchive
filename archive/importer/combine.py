import json

from .records import thread_key

POINT_IN_TIME = """(
    section IN ('Connections', 'Insights')
    OR (section = 'Threads' AND kind IN ('followers', 'following'))
    OR (section = 'Account' AND kind != 'profile_changes')
)"""


def combine(db, snapshot_assets=None, missing_refs=None):
    snapshot_assets = snapshot_assets or {}
    missing_refs = missing_refs or {}
    db.execute("CREATE INDEX comparison ON items(snapshot,identity,section,kind)")
    accounts = {}
    for sid, account in db.execute(
        "SELECT id, account FROM snapshots ORDER BY account, day DESC, id DESC"
    ):
        accounts.setdefault(account, []).append(sid)
    for account, sids in accounts.items():
        latest = sids[0]
        if len(sids) == 1:
            db.execute("UPDATE items SET combined=? WHERE snapshot=?", (latest, latest))
            continue
        # Canonicalize renamed message thread folder names across snapshots using numeric thread id
        canonical = {}
        for sid in sids:
            snap_threads = [
                r[0]
                for r in db.execute(
                    "SELECT thread FROM chats WHERE snapshot=?", (sid,)
                ).fetchall()
            ]
            existing = set(snap_threads)
            remap = []
            for t in snap_threads:
                tk = thread_key(t)
                target_t = canonical.setdefault(tk, t)
                if target_t != t and target_t not in existing:
                    remap.append((t, target_t))
                    existing.add(target_t)
            if remap:
                db.executemany(
                    "UPDATE chats SET thread=? WHERE snapshot=? AND thread=?",
                    [(new_t, sid, old_t) for old_t, new_t in remap],
                )
                db.execute(
                    "CREATE TEMP TABLE _remap(old_t TEXT PRIMARY KEY, new_t TEXT)"
                )
                db.executemany("INSERT INTO _remap VALUES(?,?)", remap)
                db.execute(
                    """UPDATE items
                    SET thread=(SELECT new_t FROM _remap WHERE old_t=items.thread)
                    WHERE snapshot=? AND section='Messages'
                    AND thread IN (SELECT old_t FROM _remap)""",
                    (sid,),
                )
                db.execute("DROP TABLE _remap")
        db.execute(
            f"UPDATE items SET combined=? WHERE snapshot=? AND {POINT_IN_TIME}",
            (latest, latest),
        )
        db.execute("CREATE TEMP TABLE _win(id INTEGER PRIMARY KEY, copies INTEGER)")
        db.execute(
            f"""INSERT INTO _win
            SELECT id, copies FROM (
                SELECT i.id,
                    row_number() OVER(PARTITION BY i.identity ORDER BY s.day DESC, s.id DESC) AS rn,
                    count(*) OVER(PARTITION BY i.identity) AS copies
                FROM items i JOIN snapshots s ON s.id=i.snapshot
                WHERE s.account=? AND NOT {POINT_IN_TIME}
            ) WHERE rn=1""",
            (account,),
        )
        db.execute(
            """UPDATE items
            SET combined=?, copies=(SELECT copies FROM _win WHERE _win.id=items.id)
            WHERE id IN (SELECT id FROM _win)""",
            (latest,),
        )
        db.execute("DROP TABLE _win")
        by_uri = {}
        for sid in sids:
            for uri, info in snapshot_assets.get(sid, {}).items():
                if info.get("id"):
                    by_uri.setdefault(uri, info)
        placeholders = ",".join("?" * len(sids))
        for item_id, identity, media_json in db.execute(
            """SELECT id, identity, media FROM items
            WHERE combined=? AND instr(media,'"missing"')>0""",
            (latest,),
        ).fetchall():
            media = json.loads(media_json)
            changed = False
            for (other_json,) in db.execute(
                f"""SELECT i.media FROM items i JOIN snapshots s ON s.id=i.snapshot
                WHERE i.snapshot IN ({placeholders}) AND i.identity=? AND i.id!=?
                ORDER BY s.day DESC, s.id DESC""",
                (*sids, identity, item_id),
            ):
                other = json.loads(other_json)
                for idx, entry in enumerate(media):
                    if (
                        entry.get("type") == "missing"
                        and idx < len(other)
                        and other[idx].get("id")
                    ):
                        media[idx] = other[idx]
                        changed = True
            for idx, uri in missing_refs.get(item_id, ()):
                if media[idx].get("type") == "missing" and uri in by_uri:
                    media[idx] = by_uri[uri]
                    changed = True
            if changed:
                db.execute(
                    "INSERT INTO resolved_media VALUES(?,?)",
                    (item_id, json.dumps(media)),
                )
