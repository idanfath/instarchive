import hashlib
import json
import re
import sqlite3
import tempfile
from collections import Counter
from datetime import date
from pathlib import Path

IDENTITY = "personal_information/personal_information/personal_information.json"
GALLERY = {"stories", "posts", "archived_posts", "recently_deleted_content", "reels"}
EXTENSIONS = {
    ".jpg",
    ".jpeg",
    ".webp",
    ".png",
    ".gif",
    ".heic",
    ".mp4",
    ".mov",
    ".m4v",
    ".aac",
    ".mp3",
    ".ogg",
    ".m4a",
    ".wav",
}
SCHEMA = """
PRAGMA user_version=2;
CREATE TABLE reactions(item INTEGER PRIMARY KEY, data TEXT);
CREATE TABLE resolved_media(item INTEGER PRIMARY KEY, data TEXT);
CREATE TABLE snapshots(id INTEGER PRIMARY KEY, account TEXT, name TEXT, bio TEXT, folder TEXT UNIQUE, day TEXT, source TEXT);
CREATE TABLE files(snapshot INTEGER, section TEXT, kind TEXT, path TEXT, count INTEGER);
CREATE TABLE items(id INTEGER PRIMARY KEY, snapshot INTEGER, section TEXT, kind TEXT, thread TEXT,
    stamp INTEGER, title TEXT, body TEXT, links TEXT, media TEXT, identity TEXT,
    combined INTEGER NOT NULL DEFAULT 0, copies INTEGER NOT NULL DEFAULT 1);
CREATE TABLE assets(id INTEGER PRIMARY KEY, snapshot INTEGER, path TEXT, UNIQUE(snapshot,path));
CREATE TABLE chats(snapshot INTEGER, thread TEXT, name TEXT, people TEXT, folder TEXT, PRIMARY KEY(snapshot,thread));
CREATE TABLE issues(snapshot INTEGER, path TEXT, reason TEXT);
"""
POINT_IN_TIME = """(
    section IN ('Connections', 'Insights')
    OR (section = 'Threads' AND kind IN ('followers', 'following'))
    OR (section = 'Account' AND kind != 'profile_changes')
)"""
INDEXES = """
CREATE INDEX timeline ON items(snapshot,section,kind,stamp DESC,id DESC);
CREATE INDEX conversation ON items(snapshot,thread,stamp DESC,id DESC);
CREATE INDEX combined_timeline ON items(combined,section,kind,stamp DESC,id DESC) WHERE combined>0;
CREATE INDEX combined_conversation ON items(combined,thread,stamp DESC,id DESC) WHERE combined>0 AND thread IS NOT NULL;
CREATE VIRTUAL TABLE search USING fts5(title,body,chat,tokenize='unicode61 remove_diacritics 2');
INSERT INTO search(rowid,title,body,chat) SELECT i.id,i.title,i.body,c.name FROM items i
LEFT JOIN chats c ON c.snapshot=i.snapshot AND i.thread=c.thread;
"""


def decode(value):
    if not isinstance(value, str) or value.isascii():
        return value
    try:
        return value.encode("latin1").decode("utf8")
    except UnicodeError:
        return value


def read(path):
    return json.loads(path.read_text(encoding="utf-8-sig"))


def records(data):
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        if len(data) == 1 and isinstance(next(iter(data.values())), list):
            return next(iter(data.values()))
        return [data]
    raise ValueError("Expected an object or list")


def export_day(folder):
    match = re.search(r"-(\d{4}-\d{2}-\d{2})(?:-|$)", folder.name)
    if match:
        return date.fromisoformat(match[1]).isoformat(), "folder"
    requests = (
        folder
        / "your_instagram_activity/other_activity/your_information_download_requests.json"
    )
    if requests.exists():
        stamps = [
            v["timestamp_value"]
            for row in records(read(requests))
            for v in row.get("label_values", [])
            if v.get("label") == "Request completion time" and v.get("timestamp_value")
        ]
        if stamps:
            return date.fromtimestamp(max(stamps)).isoformat(), "request"
    return date.fromtimestamp(
        (folder / IDENTITY).stat().st_mtime
    ).isoformat(), "file time"


def section_for(path, kind):
    if path.parts[0] == "connections":
        return "Connections"
    if "threads" in path.parts:
        return "Threads"
    if path.parent.name == "media" and kind in GALLERY:
        return "Gallery"
    if path.parts[0] in ("ads_information", "apps_and_websites_off_of_instagram"):
        return "Ads"
    if path.parts[0] == "security_and_login_information":
        return "Security"
    if path.parts[0] in ("preferences", "personal_information"):
        return "Account"
    if "insights" in str(path):
        return "Insights"
    return "Activity"


def flatten(row):
    lines, links, times, paths = [], [], [], []

    def visit(value, label=""):
        if isinstance(value, list):
            for item in value:
                visit(item, label)
        elif isinstance(value, dict):
            label = decode(value.get("label") or label)
            for key, v in value.items():
                if (
                    key in ("timestamp", "creation_timestamp", "timestamp_value")
                    and isinstance(v, (int, float))
                    and v
                ):
                    times.append(int(v))
                elif (
                    key in ("href", "link", "url")
                    and isinstance(v, str)
                    and v.startswith(("https://", "http://"))
                ):
                    links.append(v)
                elif key == "uri" and v:
                    paths.append(v)
                elif key not in (
                    "label",
                    "fbid",
                    "media_metadata",
                    "media_variants",
                    "cross_post_source",
                    "dubbing_info",
                ):
                    visit(
                        v,
                        label
                        if key
                        in (
                            "value",
                            "title",
                            "string_map_data",
                            "string_list_data",
                            "label_values",
                            "media",
                            "media_list_data",
                        )
                        else key.replace("_", " "),
                    )
        elif value is not None and value != "":
            text = decode(str(value))
            lines.append(f"{label}: {text}" if label else text)

    visit(row)
    return (
        list(dict.fromkeys(lines)),
        list(dict.fromkeys(links)),
        next(iter(times), 0),
        paths,
    )


def extract_creator(title, body):
    match = re.search(
        r"(?:^|\n)Username: ([a-zA-Z0-9._]+)(?:\n|$)", title + "\n" + body
    )
    if match:
        return match[1].lower()
    return title.lower() if re.fullmatch(r"[a-zA-Z0-9._]+", title) else ""


def thread_key(thread):
    match = re.search(r"_(\d+)$", thread or "")
    return match[1] if match else thread


def fingerprint(parts):
    return hashlib.blake2b(
        json.dumps(parts, ensure_ascii=False).encode(), digest_size=16
    ).hexdigest()


class Importer:
    def __init__(self, db, folder):
        self.db = db
        self.folder = folder
        self.assets = {}
        self.missing_refs = {}
        self.seen = Counter()
        profile = read(folder / IDENTITY)["profile_user"][0]["string_map_data"]

        def field(key):
            return decode(profile.get(key, {}).get("value", ""))

        self.user = field("Username").strip().lower()
        if not self.user:
            raise ValueError(f"No username in {folder.name}")
        self.sid = db.execute(
            "INSERT INTO snapshots VALUES(NULL,?,?,?,?,?,?)",
            (self.user, field("Name"), field("Bio"), folder.name, *export_day(folder)),
        ).lastrowid

    def asset(self, uri):
        if uri in self.assets:
            return self.assets[uri]
        path = self.folder / uri
        ext = path.suffix.lower()
        local = path.resolve().is_relative_to(self.folder) and path.is_file()
        if local and not ext:
            with path.open("rb") as stream:
                if stream.read(3) == bytes.fromhex("ffd8ff"):
                    ext = ".jpg"
        if not local or ext not in EXTENSIONS:
            result = {"type": "missing"}
        else:
            key = self.db.execute(
                "INSERT INTO assets VALUES(NULL,?,?)", (self.sid, uri)
            ).lastrowid
            kind = (
                "video"
                if ext in (".mp4", ".mov", ".m4v")
                else "audio"
                if ext in (".aac", ".ogg", ".mp3", ".wav", ".m4a")
                else "image"
            )
            result = {"id": key, "type": kind, "ext": ext}
        self.assets[uri] = result
        return result

    def add(self, section, kind, stamp, title, body, links, paths, thread=None):
        paths = [p for p in paths if p]
        media = [self.asset(p) for p in paths]
        if section == "Connections":
            key = (section, kind, title.casefold())
        elif section == "Gallery" and paths:
            key = (section, kind, stamp, Path(paths[0]).stem)
        elif section == "Messages":
            key = (section, kind, thread_key(thread), stamp, title)
        elif section == "Account" and kind == "profile_changes":
            key = (section, kind, stamp, title.casefold(), body.casefold())
        elif section == "Activity" and stamp and kind in (
            "story_likes",
            "polls",
            "quizzes",
            "emoji_sliders",
        ):
            who = extract_creator(title, body)
            key = (
                (section, kind, stamp, who)
                if who
                else (section, kind, stamp, title, body)
            )
        elif section == "Activity" and stamp and links and kind in (
            "liked_posts",
            "saved_posts",
            "reposts",
            "link_history",
            "saved_music",
        ):
            key = (section, kind, stamp, links[0])
        else:
            key = (
                section,
                kind,
                thread,
                stamp,
                title,
                body,
                links,
                [Path(p).name for p in paths],
            )
        digest = fingerprint(key)
        self.seen[digest] += 1
        identity = f"{digest}.{self.seen[digest]}"
        item_id = self.db.execute(
            "INSERT INTO items VALUES(NULL,?,?,?,?,?,?,?,?,?,?,0,1)",
            (
                self.sid,
                section,
                kind,
                thread,
                stamp,
                title,
                body,
                json.dumps(links),
                json.dumps(media),
                identity,
            ),
        ).lastrowid
        missing = [
            (idx, uri)
            for idx, (entry, uri) in enumerate(zip(media, paths))
            if entry["type"] == "missing" and not uri.startswith(("http://", "https://"))
        ]
        if missing:
            self.missing_refs[item_id] = missing
        return item_id

    def messages(self, path, data):
        thread = path.parent.name
        people = [decode(p.get("name", "")) for p in data.get("participants", [])]
        name = (
            decode(data.get("title"))
            or ", ".join(p for p in people if p != self.user)
            or thread
        )
        self.db.execute(
            "INSERT OR IGNORE INTO chats VALUES(?,?,?,?,?)",
            (self.sid, thread, name, ", ".join(people), path.parent.parent.name),
        )
        for m in data["messages"]:
            share = m.get("share") or {}
            text = [
                decode(v)
                for v in (
                    m.get("content"),
                    share.get("original_content_owner"),
                    share.get("share_text"),
                    share.get("profile_share_name"),
                )
                if v
            ]
            if "call_duration" in m:
                text.append(f"Call · {m['call_duration']}s")
            if m.get("is_unsent"):
                text.append("Unsent message")
            reactions = [
                {
                    "emoji": decode(r.get("reaction", "")),
                    "actor": decode(r.get("actor", "")),
                }
                for r in m.get("reactions", [])
            ]
            paths = [
                a.get("uri")
                for k in ("photos", "videos", "audio_files", "gifs", "files")
                for a in m.get(k, [])
            ]
            links = [
                v
                for v in [
                    share.get("link"),
                    *(
                        a.get("uri")
                        for a in share.get("media", [])
                        if isinstance(a, dict)
                    ),
                ]
                if isinstance(v, str) and v.startswith(("https://", "http://"))
            ]
            item = self.add(
                "Messages",
                "messages",
                int(m["timestamp_ms"]),
                decode(m.get("sender_name", "")),
                "\n".join(text),
                links,
                paths,
                thread,
            )
            if reactions:
                self.db.execute(
                    "INSERT INTO reactions VALUES (?,?)", (item, json.dumps(reactions))
                )
        return len(data["messages"])

    def load(self, path, data):
        kind = re.sub(r"_\d+$", "", path.stem)
        if "messages" in path.parts and re.fullmatch("message_[0-9]+", path.stem):
            count = self.messages(path, data)
            section, kind = "Messages", "messages"
        else:
            section = section_for(path, kind)
            rows = records(data)
            count = len(rows)
            for row in rows:
                lines, links, stamp, paths = flatten(row)
                if section == "Connections" and isinstance(row, dict):
                    values = row.get("string_list_data") or [{}]
                    title = decode(row.get("title") or values[0].get("value") or "")
                    if not title and links:
                        title = links[0].rstrip("/").split("/")[-1]
                    lines = [title] + [v for v in lines if v != title]
                title = lines.pop(0) if lines else ""
                self.add(
                    section, kind, stamp * 1000, title, "\n".join(lines), links, paths
                )
        self.db.execute(
            "INSERT INTO files VALUES(?,?,?,?,?)",
            (self.sid, section, kind, str(path), count),
        )

    def run(self):
        for file in sorted(self.folder.rglob("*.json")):
            path = file.relative_to(self.folder)
            if not file.resolve().is_relative_to(self.folder):
                raise ValueError("Export contains a link outside its folder")
            try:
                self.load(path, read(file))
            except (ValueError, KeyError, TypeError, AttributeError, IndexError) as exc:
                raise ValueError(f"Cannot index {path}: {exc}") from exc
        for uri, asset in self.assets.items():
            if asset["type"] == "missing":
                self.db.execute(
                    "INSERT INTO issues VALUES(?,?,?)",
                    (
                        self.sid,
                        uri[:100] if not uri.startswith("http") else "External media",
                        "Unavailable offline",
                    ),
                )


def combine(db, snapshot_assets=None, missing_refs=None):
    snapshot_assets = snapshot_assets or {}
    missing_refs = missing_refs or {}
    db.execute("CREATE INDEX IF NOT EXISTS comparison ON items(snapshot,identity)")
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


def build(content):
    content = content.resolve()
    content.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=content) as temp:
        target = Path(temp) / "archive.sqlite"
        db = sqlite3.connect(target)
        try:
            db.executescript(SCHEMA)
            snapshot_assets = {}
            missing_refs = {}
            for folder in sorted(content.iterdir()):
                if (
                    not folder.is_dir()
                    or folder == Path(temp)
                    or folder.name.startswith(".")
                ):
                    continue
                if (
                    folder.is_symlink()
                    or not (folder / IDENTITY).is_file()
                    or not (folder / IDENTITY).resolve().is_relative_to(folder)
                ):
                    raise ValueError(
                        f"Expected an extracted Instagram JSON export in {folder.name}"
                    )
                print(f"Indexing {folder.name}", flush=True)
                importer = Importer(db, folder)
                importer.run()
                snapshot_assets[importer.sid] = importer.assets
                missing_refs.update(importer.missing_refs)
            combine(db, snapshot_assets, missing_refs)
            db.executescript(INDEXES)
            db.commit()
            print(
                db.execute("SELECT count(*) FROM items").fetchone()[0],
                "records",
                flush=True,
            )
        finally:
            db.close()
        target.replace(content / "archive.sqlite")
