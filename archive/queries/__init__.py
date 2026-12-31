from . import insights, items, overview
from .snapshots import catalog, compare, history, rows, section_counts


def query(db, route, args):
    if route == "catalog":
        return catalog(db)
    sid = int(args["sid"])
    if route == "overview":
        return overview.overview(db, sid, args["section"])
    if route == "connections":
        return rows(
            db,
            """SELECT title,stamp,kind,links FROM items WHERE snapshot=? AND section='Connections'
            AND kind IN ('followers','following') ORDER BY stamp DESC,id DESC""",
            sid,
        )
    if route == "activity":
        return insights.activity(db, sid)
    if route == "collections":
        return insights.collections(db, sid)
    if route == "history":
        return history(db, sid)
    if route == "insights":
        return insights.insights(db, sid, args)
    if route == "counts":
        return section_counts(db, sid)
    if route == "chats":
        return items.chats(db, sid, args)
    if route == "items":
        return items.items(db, sid, args)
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
