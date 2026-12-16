import json
import re
import time
from collections import Counter, defaultdict


def rows(db, sql, *params):
    return [dict(row) for row in db.execute(sql, params)]


def catalog(db):
    return rows(
        db,
        """SELECT s.id,s.account,s.name,s.bio,s.folder,s.day,s.source,(SELECT count(*) FROM issues WHERE snapshot=s.id) missing,
        (SELECT count(*) FROM files WHERE snapshot=s.id) files FROM snapshots s ORDER BY account,day DESC,id DESC""",
    )


def section_counts(db, sid):
    return rows(
        db,
        "SELECT section,kind,sum(count) total FROM files WHERE snapshot=? GROUP BY section,kind ORDER BY total DESC",
        sid,
    )


def search_phrase(q):
    terms = []
    for phrase, word in re.findall(r'"([^"]+)"|([^\W_]+)', q):
        if phrase:
            words = re.findall(r"[^\W_]+", phrase)
            if words:
                terms.append('"' + " ".join(words) + '"')
        else:
            terms.append(f'"{word}"*')
    return " AND ".join(terms[:24])


def scope(db, sid, merged):
    """Conditions selecting one snapshot, or the newest copy of every message up to it."""
    if not merged:
        return ["i.snapshot=?"], [sid]
    account, rank = db.execute(
        "SELECT account,rank FROM snapshots WHERE id=?", (sid,)
    ).fetchone() or ("", 0)
    ids = [
        row[0]
        for row in db.execute(
            "SELECT id FROM snapshots WHERE account=? AND rank<=?", (account, rank)
        )
    ]
    # The unary plus keeps the planner on the thread-first index, already in date order.
    return (
        [
            f"+i.snapshot IN ({','.join('?' * len(ids))})",
            "i.until>?",
            "i.thread IS NOT NULL",
        ],
        [*ids, rank],
    )


def chats(db, sid, args):
    where, params = scope(db, sid, args.get("merge"))
    where = " AND ".join([*where, "i.thread IS NOT NULL"])
    return rows(
        db,
        f"""WITH threads AS (SELECT i.thread,count(*) total FROM items i WHERE {where} GROUP BY i.thread)
    SELECT m.id,m.thread,m.snapshot,m.stamp,m.title,m.body,t.total,c.name,c.people,c.folder
    FROM threads t JOIN items m ON m.id=(SELECT i.id FROM items i WHERE i.thread=t.thread AND {where}
    ORDER BY i.stamp DESC,i.id DESC LIMIT 1)
    JOIN chats c ON c.snapshot=m.snapshot AND c.thread=m.thread ORDER BY m.stamp DESC""",
        *params,
        *params,
    )


def items(db, sid, args):
    merged = args.get("merge") and args.get("section") == "Messages"
    where, params = scope(db, sid, merged)
    for key in ("section", "kind", "thread", "id"):
        if args.get(key):
            where.append(f"i.{key}=?")
            params.append(args[key])
    if args.get("requests"):
        where.append(
            "EXISTS(SELECT 1 FROM chats c WHERE c.snapshot=i.snapshot AND c.thread=i.thread AND c.folder='message_requests')"
        )
    if args.get("difference"):
        other = int(args["difference"])
        if not db.execute(
            "SELECT 1 FROM snapshots a JOIN snapshots b ON a.account=b.account WHERE a.id=? AND b.id=?",
            (sid, other),
        ).fetchone():
            raise ValueError("Use snapshots of the same account")
        where.append(
            "NOT EXISTS (SELECT 1 FROM items b WHERE b.snapshot=? AND b.identity=i.identity)"
        )
        params.append(other)
    if args.get("q"):
        text = args["q"].strip()
        phrase = search_phrase(text)
        if phrase:
            if args.get("body_only"):
                phrase = f"body : ({phrase})"
            span = db.execute(
                "SELECT first,last FROM snapshots WHERE id=?", (sid,)
            ).fetchone()
            if merged or not span:
                where.append("i.id IN (SELECT rowid FROM search WHERE search MATCH ?)")
                params.append(phrase)
            else:
                where.append(
                    "i.id IN (SELECT rowid FROM search WHERE search MATCH ? AND rowid BETWEEN ? AND ?)"
                )
                params.extend([phrase, *span])
        else:
            where.append(
                "instr(i.body,?)>0"
                if args.get("body_only")
                else "instr(i.title || ' ' || i.body,?)>0"
            )
            params.append(text)
    if args.get("rank") and args.get("kind") in ("ads_viewed", "login_activity"):
        db.create_function("rank_name", 3, rank_name)
        where.append("rank_name(i.kind,i.title,i.body)=?")
        params.append(args["rank"])
    if args.get("field"):
        where.append("instr(char(10)||i.title||char(10)||i.body||char(10),?)>0")
        params.append("\nChanged: " + args["field"] + "\n")
    if args.get("memory"):
        where.append("strftime('%m-%d',i.stamp/1000,'unixepoch','localtime')=?")
        params.append(args["memory"])
    for key, op in [("before", "<"), ("after", ">=")]:
        if args.get(key):
            where.append(f"i.stamp{op}?")
            params.append(int(args[key]))
    if args.get("only") == "media":
        where.append("i.media!='[]'")
    if args.get("only") == "links":
        where.append("i.links!='[]'")
    if args.get("creator"):
        where.append("i.creator=?")
        params.append(args["creator"].lower())
    total = None
    if args.get("summary"):
        total = db.execute(
            f"SELECT count(*) FROM items i WHERE {' AND '.join(where)}", params
        ).fetchone()[0]
    offset = max(0, int(args.get("offset", 0)))
    limit = min(60, max(1, int(args.get("limit", 60))))
    target = None
    if args.get("thread") and (args.get("jump") or args.get("at")):
        if args.get("jump"):
            condition = "i.id=?"
            pivot = int(args["jump"])
        else:
            condition = "i.stamp>=?"
            pivot = int(args["at"])
        base = f"FROM items i WHERE {' AND '.join(where)}"
        target = db.execute(
            f"SELECT i.stamp,i.id {base} AND {condition} ORDER BY i.stamp,i.id LIMIT 1",
            (*params, pivot),
        ).fetchone()
        if target:
            offset = max(
                0,
                db.execute(
                    f"SELECT count(*) {base} AND (i.stamp,i.id)>(?,?)",
                    (*params, *target),
                ).fetchone()[0]
                - 18,
            )
    sql = f"""SELECT i.*,c.name AS chat,r.data AS reactions FROM items i LEFT JOIN chats c ON c.snapshot=i.snapshot AND c.thread=i.thread
    LEFT JOIN reactions r ON r.item=i.id
    WHERE {" AND ".join(where)} ORDER BY i.stamp DESC,i.id DESC LIMIT ? OFFSET ?"""
    result = rows(db, sql, *params, limit + 1, offset)
    for item in result:
        for key in ("links", "media"):
            item[key] = json.loads(item[key])
        item["reactions"] = json.loads(item["reactions"] or "[]")
        for key in ("identity", "creator", "until"):
            item.pop(key)
    return {
        "target": target[1] if target else None,
        "total": total,
        "items": result[:limit],
        "more": len(result) > limit,
        "offset": offset,
    }


def compare(db, sid, older):
    if not db.execute(
        """SELECT 1 FROM snapshots a JOIN snapshots b ON a.account=b.account
        WHERE a.id=? AND b.id=? AND (a.day,a.id)<(b.day,b.id)""",
        (older, sid),
    ).fetchone():
        raise ValueError("Choose an earlier snapshot of this account")
    result = []
    for current, other, label in [(sid, older, "Added"), (older, sid, "Missing")]:
        result.extend(
            rows(
                db,
                """SELECT i.section,i.kind,? change,count(*) total
        FROM items i INDEXED BY comparison WHERE i.snapshot=?
        AND NOT EXISTS (SELECT 1 FROM items b WHERE b.snapshot=? AND b.identity=i.identity)
        AND (i.section IN ('Gallery','Messages') OR
        (i.section='Connections' AND i.kind IN ('followers','following','close_friends','blocked_profiles')) OR
        (i.section='Activity' AND i.kind IN ('saved_posts','liked_posts','post_comments')))
        AND (i.section,i.kind) IN (SELECT section,kind FROM files WHERE snapshot=?)
        GROUP BY i.section,i.kind""",
                label,
                current,
                other,
                other,
            )
        )
    return result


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
    params = [sid, args["section"], args["kind"]]
    scope = "snapshot=? AND section=? AND kind=?"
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
        chats = rows(
            db,
            f"""SELECT ranked.thread,ranked.total,c.name FROM (
        SELECT snapshot,thread,count(*) total FROM items WHERE {scope} AND stamp>0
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


def creator(title, body):
    match = re.search(
        r"(?:^|\n)Username: ([a-zA-Z0-9._]+)(?:\n|$)", title + "\n" + body
    )
    return (
        match[1].lower()
        if match
        else title.lower()
        if re.fullmatch(r"[a-zA-Z0-9._]+", title)
        else ""
    )


def activity(db, sid):
    days, leaders = defaultdict(int), {}
    for at, total, _ in local_times(db, "snapshot=? AND section='Activity'", sid):
        days[at[:3]] += total
    likes = "snapshot=? AND kind='liked_posts' AND creator!=''"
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


def collections(db, sid):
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


def history(db, sid):
    return rows(
        db,
        """SELECT s.id,s.day,s.folder,f.section,f.kind,sum(f.count) total
        FROM snapshots s JOIN files f ON f.snapshot=s.id
        WHERE s.account=(SELECT account FROM snapshots WHERE id=?)
        AND ((f.section='Connections' AND f.kind IN ('followers','following','close_friends','blocked_profiles'))
        OR f.section IN ('Gallery','Messages') OR (f.section='Activity' AND f.kind IN ('saved_posts','liked_posts','post_comments')))
        GROUP BY s.id,f.section,f.kind ORDER BY s.day,s.id""",
        sid,
    )


def fields(row):
    return {
        key.lower(): value
        for line in (row[0] + "\n" + row[1]).splitlines()
        for key, sep, value in [line.partition(": ")]
        if sep
    }


def rank_name(kind, title, body):
    values = fields((title, body))
    if kind == "ads_viewed":
        return values.get("username") or values.get("name")
    ua = values.get("user agent", "").lower()
    return next(
        (
            s
            for s in ["Android", "iPhone", "iPad", "Windows", "Mac", "Linux"]
            if s.lower() in ua
        ),
        "Other" if ua else "Unknown",
    )


def overview(db, sid, section):
    def records(group, kind):
        return db.execute(
            "SELECT title,body,stamp FROM items WHERE snapshot=? AND section=? AND kind=? ORDER BY stamp DESC,id DESC",
            (sid, group, kind),
        )

    if section == "Account":
        changes = Counter(
            fields(r).get("changed", "Other")
            for r in records("Account", "profile_changes")
        )
        signup = next(records("Security", "signup_details"), None)
        return {"changes": changes, "joined": signup[2] if signup else None}
    if section == "Security":
        devices = Counter(
            rank_name("login_activity", row[0], row[1])
            for row in records(section, "login_activity")
        )
        places = []
        for row in records(section, "last_known_location"):
            values = fields(row)
            for key in ("imprecise", "precise"):
                try:
                    lat = float(values[key + " latitude"])
                    lon = float(values[key + " longitude"])
                except (KeyError, ValueError):
                    continue
                if -90 <= lat <= 90 and -180 <= lon <= 180:
                    places.append(
                        {"lat": round(lat, 2), "lon": round(lon, 2), "stamp": row[2]}
                    )
                    break
        return {"devices": devices.most_common(), "places": places}
    if section == "Ads":
        topics = [
            fields(row).get("name") for row in records("Account", "recommended_topics")
        ]
        ads = Counter()
        for row in records(section, "ads_viewed"):
            name = rank_name("ads_viewed", row[0], row[1])
            if name:
                ads[name] += 1
        return {"topics": [t for t in topics if t], "ads": ads.most_common(6)}
    raise ValueError("Unknown section")


def query(db, route, args):
    if route == "catalog":
        return catalog(db)
    sid = int(args["sid"])
    if route == "overview":
        return overview(db, sid, args["section"])
    if route == "connections":
        return rows(
            db,
            """SELECT title,stamp,kind,links FROM items WHERE snapshot=? AND section='Connections'
            AND kind IN ('followers','following') ORDER BY stamp DESC,id DESC""",
            sid,
        )
    if route == "activity":
        return activity(db, sid)
    if route == "collections":
        return collections(db, sid)
    if route == "history":
        return history(db, sid)
    if route == "insights":
        return insights(db, sid, args)
    if route == "counts":
        return section_counts(db, sid)
    if route == "chats":
        return chats(db, sid, args)
    if route == "items":
        return items(db, sid, args)
    if route == "compare":
        return compare(db, sid, int(args["older"]))
    if route == "months":
        return rows(
            db,
            """SELECT strftime('%Y-%m',stamp/1000,'unixepoch','localtime') month,count(*) total
        FROM items WHERE snapshot=? AND section=? AND kind=? AND stamp>0 GROUP BY month ORDER BY month DESC""",
            sid,
            args["section"],
            args["kind"],
        )
    raise ValueError("Unknown request")
