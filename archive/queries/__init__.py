from .insights import activity, collections, insights
from .items import chats, items
from .overview import overview
from .snapshots import catalog, compare, history, latest_snapshot, rows, section_counts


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
