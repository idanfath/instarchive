from collections import Counter

from .snapshots import latest_snapshot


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
