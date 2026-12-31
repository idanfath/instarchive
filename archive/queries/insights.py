import json
import time
from collections import Counter, defaultdict

from .snapshots import latest_snapshot, rows


def local_times(db, where, *params, group="NULL"):
    """Yield (local time, total, group). Dates are counted per quarter hour, which every
    UTC offset is a multiple of, so only a fraction of the records need converting."""
    for quarter, value, total in db.execute(
        f"""SELECT stamp/900000 quarter,{group} value,count(*) FROM items
        WHERE {where} AND stamp>0 GROUP BY quarter,value ORDER BY quarter""",
        params,
    ):
        yield time.localtime(quarter * 900), total, value


def insights(db, sid, args):
    combined = bool(args.get("combined"))
    target = latest_snapshot(db, sid) if combined else sid
    params = [target, args["section"], args["kind"]]
    scope = (
        "combined=? AND combined>0 AND section=? AND kind=? AND stamp>0"
        if combined
        else "snapshot=? AND section=? AND kind=? AND stamp>0"
    )
    months, hours = defaultdict(int), {}
    for at, total, _ in local_times(db, scope, *params):
        months[at[:2]] += total
        year, _, _, hour, _, _, weekday, _, _ = at
        if year not in hours:
            hours[year] = Counter()
        hours[year][weekday, hour] += total
    year = args.get("year", "")
    if year.isdigit() and int(year) in hours:
        slots = hours[int(year)]
        scope += (
            " AND stamp>=unixepoch(?, 'utc')*1000 AND stamp<unixepoch(?, 'utc')*1000"
        )
        params.extend([year + "-01-01", str(int(year) + 1) + "-01-01"])
    else:
        slots = sum(hours.values(), Counter())
    chats = []
    if args["section"] == "Messages":
        if combined:
            chats = rows(
                db,
                f"""WITH meta AS (SELECT c.thread,c.name,
            row_number() OVER(PARTITION BY c.thread ORDER BY s.day DESC,s.id DESC) AS cn
            FROM chats c JOIN snapshots s ON s.id=c.snapshot
            WHERE s.account=(SELECT account FROM snapshots WHERE id=?))
            SELECT ranked.thread,ranked.total,m.name FROM (
            SELECT thread,count(*) total FROM items WHERE {scope} AND thread IS NOT NULL
            GROUP BY thread ORDER BY total DESC,thread LIMIT 5
            ) ranked JOIN meta m ON m.thread=ranked.thread AND m.cn=1
            ORDER BY ranked.total DESC,ranked.thread""",
                target,
                *params,
            )
        else:
            chats = rows(
                db,
                f"""SELECT ranked.thread,ranked.total,c.name FROM (
            SELECT snapshot,thread,count(*) total FROM items WHERE {scope}
            GROUP BY snapshot,thread ORDER BY total DESC,thread LIMIT 5
            ) ranked JOIN chats c USING(snapshot,thread) ORDER BY ranked.total DESC,ranked.thread""",
                *params,
            )
    return {
        "months": [
            {"month": f"{y:04}-{m:02}", "total": n}
            for (y, m), n in sorted(months.items())
        ],
        # Slots count weekdays from Sunday, Python from Monday.
        "hours": sorted(
            (
                {"slot": f"{(weekday + 1) % 7}{hour:02}", "total": n}
                for (weekday, hour), n in slots.items()
            ),
            key=lambda row: row["slot"],
        ),
        "chats": chats,
    }


def activity(db, sid, combined=False):
    sid = latest_snapshot(db, sid) if combined else sid
    scope = "combined=? AND combined>0" if combined else "snapshot=?"
    days, leaders = defaultdict(int), {}
    for at, total, _ in local_times(db, scope + " AND section='Activity'", sid):
        days[at[:3]] += total
    likes = scope + " AND kind='liked_posts' AND creator!=''"
    for at, total, user in local_times(db, likes, sid, group="creator"):
        if at[0] not in leaders:
            leaders[at[0]] = Counter()
        leaders[at[0]][user] += total
    return {
        "days": [
            {"day": f"{y:04}-{m:02}-{d:02}", "total": n}
            for (y, m, d), n in sorted(days.items())
        ],
        "leaders": {year: users.most_common(5) for year, users in leaders.items()},
    }


def collections(db, sid, combined=False):
    if not combined:
        groups = []
        for row in rows(
            db,
            """SELECT title,body,links,stamp FROM items WHERE snapshot=? AND section='Activity'
            AND kind='saved_collections' ORDER BY id""",
            sid,
        ):
            if row["title"] == "Collection":
                groups.append({"name": row["body"].removeprefix("Name: "), "items": []})
            else:
                if not groups:
                    groups.append({"name": "Other saved items", "items": []})
                row["links"] = json.loads(row["links"])
                groups[-1]["items"].append(row)
        return groups
    sids = [
        r[0]
        for r in db.execute(
            """SELECT id FROM snapshots
            WHERE account=(SELECT account FROM snapshots WHERE id=?)
            ORDER BY day DESC,id DESC""",
            (sid,),
        )
    ]
    groups = {}
    seen = set()
    for snap_id in sids:
        current = None
        for row in rows(
            db,
            """SELECT title,body,links,stamp,snapshot,identity,copies FROM items
            WHERE snapshot=? AND section='Activity' AND kind='saved_collections' ORDER BY id""",
            snap_id,
        ):
            if row["title"] == "Collection":
                name = row["body"].removeprefix("Name: ")
                current = groups.setdefault(name, {"name": name, "items": []})
            else:
                if current is None:
                    current = groups.setdefault(
                        "Other saved items", {"name": "Other saved items", "items": []}
                    )
                key = (current["name"], row.pop("identity"))
                if key in seen:
                    continue
                seen.add(key)
                row["links"] = json.loads(row["links"])
                current["items"].append(row)
    return list(groups.values())
