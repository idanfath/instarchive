def rows(db, sql, *params):
    return [dict(row) for row in db.execute(sql, params)]


def catalog(db):
    return rows(
        db,
        """SELECT s.id,s.account,s.name,s.bio,s.folder,s.day,s.source,(SELECT count(*) FROM issues WHERE snapshot=s.id) missing,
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
