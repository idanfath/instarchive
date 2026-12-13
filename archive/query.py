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


def section_counts(db, sid):
    return rows(
        db,
        "SELECT section,kind,sum(count) total FROM files WHERE snapshot=? GROUP BY section,kind ORDER BY total DESC",
        sid,
    )


def search_phrase(q):
    words = re.findall(r"\w+", q, flags=re.UNICODE)
    if not words:
        return '""'
    return " AND ".join(f'"{word}"*' for word in words[:12])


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
    merged = args.get("merge") and args.get("section") == "Messages"
    source, params = scope(sid, merged)
    where = ["1"] if merged else ["i.snapshot=?"]
    if not merged:
        params.append(sid)
    for key in ("section", "kind", "thread", "id"):
        if args.get(key):
            where.append(f"i.{key}=?")
            params.append(args[key])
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
        where.append("i.id IN (SELECT rowid FROM search WHERE search MATCH ?)")
        params.append(search_phrase(args["q"]))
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
    offset = max(0, int(args.get("offset", 0)))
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
    sql = f"""SELECT i.*,c.name AS chat,r.data AS reactions FROM {source} i LEFT JOIN chats c ON c.snapshot=i.snapshot AND c.thread=i.thread
    LEFT JOIN reactions r ON r.item=i.id
    WHERE {" AND ".join(where)} ORDER BY i.stamp DESC,i.id DESC LIMIT 61 OFFSET ?"""
    result = rows(db, sql, *params, offset)
    for item in result:
        for key in ("links", "media"):
            item[key] = json.loads(item[key])
        item["reactions"] = json.loads(item["reactions"] or "[]")
        item.pop("identity")
    return {
        "target": target[1] if target else None,
        "items": result[:60],
        "more": len(result) > 60,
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
    params = [sid, args["section"], args["kind"]]
    scope = "snapshot=? AND section=? AND kind=? AND stamp>0"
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


def activity(db, sid):
    days = rows(
        db,
        """SELECT date(stamp/1000,'unixepoch','localtime') day,kind,count(*) total
        FROM items WHERE snapshot=? AND section='Activity' AND stamp>0 GROUP BY day,kind ORDER BY day""",
        sid,
    )
    by_year = {}
    for year, title, body in db.execute(
        """SELECT strftime('%Y',stamp/1000,'unixepoch','localtime'),title,body FROM items
            WHERE snapshot=? AND section='Activity' AND kind='liked_posts' AND stamp>0""",
        (sid,),
    ):
        user = creator(title, body)
        if user:
            by_year.setdefault(year, Counter())[user] += 1
    return {"days": days, "leaders": {k: v.most_common(5) for k, v in by_year.items()}}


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


def query(db, route, args):
    if route == "catalog":
        return catalog(db)
    sid = int(args["sid"])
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
