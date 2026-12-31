import json
import re

from .overview import rank_name
from .snapshots import latest_snapshot, rows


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
    if args.get("combined"):
        cid = latest_snapshot(db, sid)
        return rows(
            db,
            """WITH threads AS (
                SELECT thread,count(*) total FROM items
                WHERE combined=? AND combined>0 AND thread IS NOT NULL GROUP BY thread
            ), meta AS (
                SELECT c.*,row_number() OVER(PARTITION BY c.thread ORDER BY s.day DESC,s.id DESC) AS cn
                FROM chats c JOIN snapshots s ON s.id=c.snapshot
                WHERE s.account=(SELECT account FROM snapshots WHERE id=?)
            )
            SELECT m.id,m.thread,m.snapshot,m.stamp,m.title,m.body,t.total,c.name,c.people,c.folder
            FROM threads t JOIN items m ON m.id=(
                SELECT id FROM items WHERE thread=t.thread AND thread IS NOT NULL AND combined=? AND combined>0
                ORDER BY stamp DESC,id DESC LIMIT 1
            ) JOIN meta c ON c.thread=t.thread AND c.cn=1 ORDER BY m.stamp DESC""",
            cid,
            cid,
            cid,
        )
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
    combined = bool(args.get("combined")) and not args.get("difference")
    merged = (
        not combined and bool(args.get("merge")) and args.get("section") == "Messages"
    )
    if combined:
        cid = latest_snapshot(db, sid)
        params = [cid]
        where = ["i.combined=?", "i.combined>0"]
    else:
        where, params = scope(db, sid, merged)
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
            span = db.execute(
                "SELECT first,last FROM snapshots WHERE id=?", (sid,)
            ).fetchone()
            if combined or merged or not span:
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
    media_join = (
        "LEFT JOIN resolved_media rm ON rm.item=i.id" if (combined or merged) else ""
    )
    media_col = ",rm.data AS resolved_media" if (combined or merged) else ""
    sql = f"""SELECT i.*,c.name AS chat,r.data AS reactions{media_col} FROM items i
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
        for key in ("identity", "creator", "until", "combined"):
            item.pop(key)
    return {
        "target": target[1] if target else None,
        "total": total,
        "items": result[:limit],
        "more": len(result) > limit,
        "offset": offset,
    }
