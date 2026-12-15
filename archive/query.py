import json
import re
from collections import Counter


def rows(db, sql, *params):
    return [dict(row) for row in db.execute(sql, params)]


def catalog(db):
    return rows(
        db,
        """SELECT s.*,(SELECT count(*) FROM issues WHERE snapshot=s.id) missing,
        (SELECT count(*) FROM files WHERE snapshot=s.id) files FROM snapshots s ORDER BY account,day DESC,id DESC""",
    )


def latest_snapshot(db, sid):
    row = db.execute(
        """SELECT id FROM snapshots
        WHERE account=(SELECT account FROM snapshots WHERE id=?)
        ORDER BY day DESC,id DESC LIMIT 1""",
        (sid,),
    ).fetchone()
    if not row:
        raise ValueError("Unknown snapshot")
    return row[0]


def section_counts(db, sid, combined=False):
    if combined:
        cid = latest_snapshot(db, sid)
        return rows(
            db,
            """SELECT section,kind,count(*) total FROM items
            WHERE combined=? AND combined>0 GROUP BY section,kind ORDER BY total DESC""",
            cid,
        )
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


def scope(sid, merged):
    if not merged:
        return "items", []
    return (
        """(SELECT * FROM (SELECT i.*,row_number() OVER(PARTITION BY identity ORDER BY s.day DESC,s.id DESC) AS version
    FROM items i JOIN snapshots s ON s.id=i.snapshot JOIN snapshots target ON target.id=?
    WHERE s.account=target.account AND (s.day,s.id)<=(target.day,target.id) AND i.section='Messages') WHERE version=1)""",
        [sid],
    )


def chats(db, sid, args):
    if args.get("combined"):
        cid = latest_snapshot(db, sid)
        return rows(
            db,
            """WITH ranked AS (SELECT i.id,i.thread,i.snapshot,i.stamp,i.title,i.body,
        row_number() OVER(PARTITION BY i.thread ORDER BY i.stamp DESC,i.id DESC) AS n,
        count(*) OVER(PARTITION BY i.thread) AS total
        FROM items i WHERE i.combined=? AND i.combined>0 AND i.thread IS NOT NULL AND i.section='Messages'),
        meta AS (SELECT c.thread,c.name,c.people,c.folder,
        row_number() OVER(PARTITION BY c.thread ORDER BY s.day DESC,s.id DESC) AS cn
        FROM chats c JOIN snapshots s ON s.id=c.snapshot
        WHERE s.account=(SELECT account FROM snapshots WHERE id=?))
        SELECT r.*,m.name,m.people,m.folder FROM ranked r JOIN meta m ON m.thread=r.thread AND m.cn=1
        WHERE r.n=1 ORDER BY r.stamp DESC""",
            cid,
            cid,
        )
    source, params = scope(sid, args.get("merge"))
    where = "" if params else "AND i.snapshot=?"
    return rows(
        db,
        f"""WITH ranked AS (SELECT i.id,i.thread,i.snapshot,i.stamp,i.title,i.body,
    row_number() OVER(PARTITION BY i.thread ORDER BY i.stamp DESC,i.id DESC) AS n,
    count(*) OVER(PARTITION BY i.thread) AS total FROM {source} i WHERE i.section='Messages' {where})
    SELECT r.*,c.name,c.people,c.folder FROM ranked r JOIN chats c USING(snapshot,thread)
    WHERE n=1 ORDER BY stamp DESC""",
        sid,
    )


def items(db, sid, args):
    combined = bool(args.get("combined")) and not args.get("difference")
    merged = not combined and bool(args.get("merge")) and args.get("section") == "Messages"
    if combined:
        cid = latest_snapshot(db, sid)
        source, params = "items", [cid]
        where = ["i.combined=?", "i.combined>0"]
    else:
        source, params = scope(sid, merged)
        where = ["1"] if merged else ["i.snapshot=?"]
        if not merged:
            params.append(sid)
    for key in ("section", "kind", "thread", "id"):
        if args.get(key):
            if key == "thread" and combined:
                where.append("i.thread IS NOT NULL")
            where.append(f"i.{key}=?")
            params.append(args[key])
    if args.get("requests"):
        if combined:
            where.append(
                """(SELECT c.folder FROM chats c JOIN snapshots s ON s.id=c.snapshot
                WHERE s.account=(SELECT account FROM snapshots WHERE id=?) AND c.thread=i.thread
                ORDER BY s.day DESC,s.id DESC LIMIT 1)='message_requests'"""
            )
            params.append(cid)
        else:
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
            where.append("i.id IN (SELECT rowid FROM search WHERE search MATCH ?)")
            params.append(phrase)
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
        db.create_function("creator", 2, creator)
        where.append("lower(creator(i.title,i.body))=lower(?)")
        params.append(args["creator"])
    total = None
    if args.get("summary"):
        total = db.execute(
            f"SELECT count(*) FROM {source} i WHERE {' AND '.join(where)}", params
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
        base = f"FROM {source} i WHERE {' AND '.join(where)}"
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
    media_join = (
        "LEFT JOIN resolved_media rm ON rm.item=i.id" if (combined or merged) else ""
    )
    media_col = ",rm.data AS resolved_media" if (combined or merged) else ""
    sql = f"""SELECT i.*,c.name AS chat,r.data AS reactions{media_col} FROM {source} i
    {media_join}
    LEFT JOIN chats c ON c.snapshot=i.snapshot AND c.thread=i.thread
    LEFT JOIN reactions r ON r.item=i.id
    WHERE {" AND ".join(where)} ORDER BY i.stamp DESC,i.id DESC LIMIT ? OFFSET ?"""
    result = rows(db, sql, *params, limit + 1, offset)
    for item in result:
        resolved = item.pop("resolved_media", None)
        if resolved:
            item["media"] = resolved
        for key in ("links", "media"):
            item[key] = json.loads(item[key])
        item["reactions"] = json.loads(item["reactions"] or "[]")
        item.pop("identity")
        item.pop("combined", None)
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
        FROM items i WHERE i.snapshot=? AND (i.section IN ('Gallery','Messages') OR
        (i.section='Connections' AND i.kind IN ('followers','following','close_friends','blocked_profiles')) OR
        (i.section='Activity' AND i.kind IN ('saved_posts','liked_posts','post_comments')))
        AND EXISTS (SELECT 1 FROM files f WHERE f.snapshot=? AND f.section=i.section AND f.kind=i.kind)
        AND NOT EXISTS (SELECT 1 FROM items b WHERE b.snapshot=? AND b.identity=i.identity)
        GROUP BY i.section,i.kind""",
                label,
                current,
                other,
                other,
            )
        )
    return result


def insights(db, sid, args):
    combined = bool(args.get("combined"))
    target = latest_snapshot(db, sid) if combined else sid
    params = [target, args["section"], args["kind"]]
    scope = (
        "combined=? AND combined>0 AND section=? AND kind=? AND stamp>0"
        if combined
        else "snapshot=? AND section=? AND kind=? AND stamp>0"
    )
    months = rows(
        db,
        f"""SELECT strftime('%Y-%m',stamp/1000,'unixepoch','localtime') month,
        count(*) total FROM items WHERE {scope} GROUP BY month ORDER BY month""",
        *params,
    )
    year = args.get("year", "")
    if year and year in {r["month"][:4] for r in months}:
        scope += (
            " AND stamp>=unixepoch(?, 'utc')*1000 AND stamp<unixepoch(?, 'utc')*1000"
        )
        params.extend([year + "-01-01", str(int(year) + 1) + "-01-01"])
    hours = rows(
        db,
        f"""SELECT strftime('%w%H',stamp/1000,'unixepoch','localtime') slot,
        count(*) total FROM items WHERE {scope} GROUP BY slot""",
        *params,
    )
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
    return {"months": months, "hours": hours, "chats": chats}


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


def activity(db, sid, combined=False):
    target = latest_snapshot(db, sid) if combined else sid
    where = "combined=? AND combined>0" if combined else "snapshot=?"
    days = rows(
        db,
        f"""SELECT date(stamp/1000,'unixepoch','localtime') day,kind,count(*) total
        FROM items WHERE {where} AND section='Activity' AND stamp>0 GROUP BY day,kind ORDER BY day""",
        target,
    )
    by_year = {}
    for year, title, body in db.execute(
        f"""SELECT strftime('%Y',stamp/1000,'unixepoch','localtime'),title,body FROM items
            WHERE {where} AND section='Activity' AND kind='liked_posts' AND stamp>0""",
        (target,),
    ):
        user = creator(title, body)
        if user:
            by_year.setdefault(year, Counter())[user] += 1
    return {"days": days, "leaders": {k: v.most_common(5) for k, v in by_year.items()}}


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


def overview(db, sid, section, combined=False):
    target = latest_snapshot(db, sid) if combined else sid
    where = "combined=? AND combined>0" if combined else "snapshot=?"

    def records(group, kind):
        return db.execute(
            f"SELECT title,body,stamp FROM items WHERE {where} AND section=? AND kind=? ORDER BY stamp DESC,id DESC",
            (target, group, kind),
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
    combined = bool(args.get("combined"))
    if route == "overview":
        return overview(db, sid, args["section"], combined)
    if route == "connections":
        target = latest_snapshot(db, sid) if combined else sid
        where = "combined=? AND combined>0" if combined else "snapshot=?"
        return rows(
            db,
            f"""SELECT title,stamp,kind,links FROM items WHERE {where} AND section='Connections'
            AND kind IN ('followers','following') ORDER BY stamp DESC,id DESC""",
            target,
        )
    if route == "activity":
        return activity(db, sid, combined)
    if route == "collections":
        return collections(db, sid, combined)
    if route == "history":
        return history(db, sid)
    if route == "insights":
        return insights(db, sid, args)
    if route == "counts":
        return section_counts(db, sid, combined)
    if route == "chats":
        return chats(db, sid, args)
    if route == "items":
        return items(db, sid, args)
    if route == "compare":
        return compare(db, sid, int(args["older"]))
    if route == "months":
        target = latest_snapshot(db, sid) if combined else sid
        where = "combined=? AND combined>0" if combined else "snapshot=?"
        return rows(
            db,
            f"""SELECT strftime('%Y-%m',stamp/1000,'unixepoch','localtime') month,count(*) total
        FROM items WHERE {where} AND section=? AND kind=? AND stamp>0 GROUP BY month ORDER BY month DESC""",
            target,
            args["section"],
            args["kind"],
        )
    raise ValueError("Unknown request")
