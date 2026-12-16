import hashlib
import json
import re
import sqlite3
import tempfile
from collections import Counter
from datetime import date
from pathlib import Path

from .query import creator

VERSION = 2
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
SCHEMA = f"""
PRAGMA user_version={VERSION};
CREATE TABLE reactions(item INTEGER PRIMARY KEY, data TEXT);
CREATE TABLE snapshots(id INTEGER PRIMARY KEY, account TEXT, name TEXT, bio TEXT, folder TEXT UNIQUE, day TEXT, source TEXT,
    rank INTEGER, first INTEGER, last INTEGER);
CREATE TABLE files(snapshot INTEGER, section TEXT, kind TEXT, path TEXT, count INTEGER);
CREATE TABLE items(id INTEGER PRIMARY KEY, snapshot INTEGER, section TEXT, kind TEXT, thread TEXT,
    stamp INTEGER, title TEXT, body TEXT, links TEXT, media TEXT, identity INTEGER, creator TEXT, until INTEGER);
CREATE TABLE assets(id INTEGER PRIMARY KEY, snapshot INTEGER, path TEXT, UNIQUE(snapshot,path));
CREATE TABLE chats(snapshot INTEGER, thread TEXT, name TEXT, people TEXT, folder TEXT, PRIMARY KEY(snapshot,thread));
CREATE TABLE issues(snapshot INTEGER, path TEXT, reason TEXT);
"""
# Item ids are contiguous within a snapshot, which lets text search skip the others.
# `until` is the rank of the next snapshot of the account that repeats a message. In a
# merged view up to rank N, the newest copy of each message is the one with until > N.
INDEXES = """
UPDATE snapshots SET rank=r.rank FROM
    (SELECT id,row_number() OVER(ORDER BY day,id) rank FROM snapshots) r WHERE r.id=snapshots.id;
UPDATE snapshots SET first=r.first,last=r.last FROM
    (SELECT snapshot,min(id) first,max(id) last FROM items GROUP BY snapshot) r WHERE r.snapshot=snapshots.id;
UPDATE items SET until=r.until FROM
    (SELECT i.id,lead(s.rank,1,1<<40) OVER(PARTITION BY s.account,i.identity ORDER BY s.rank) until
    FROM items i JOIN snapshots s ON s.id=i.snapshot WHERE i.section='Messages') r WHERE r.id=items.id;
CREATE INDEX timeline ON items(snapshot,section,kind,stamp DESC,id DESC);
CREATE INDEX conversation ON items(snapshot,thread,stamp DESC,id DESC);
CREATE INDEX merged ON items(thread,stamp DESC,id DESC,snapshot,until) WHERE thread IS NOT NULL;
CREATE INDEX comparison ON items(snapshot,identity,section,kind);
CREATE INDEX creators ON items(snapshot,kind,creator,stamp) WHERE creator!='';
CREATE VIRTUAL TABLE search USING fts5(title,body,chat,tokenize='unicode61 remove_diacritics 2',prefix='1 2');
INSERT INTO search(rowid,title,body,chat) SELECT i.id,i.title,i.body,c.name FROM items i
LEFT JOIN chats c ON c.snapshot=i.snapshot AND i.thread=c.thread;
ANALYZE;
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


def fingerprint(parts):
    return hashlib.blake2b(
        json.dumps(parts, ensure_ascii=False).encode(), digest_size=16
    ).digest()


class Importer:
    def __init__(self, db, folder):
        self.db = db
        self.folder = folder
        self.assets = {}
        self.seen = Counter()
        profile = read(folder / IDENTITY)["profile_user"][0]["string_map_data"]

        def field(key):
            return decode(profile.get(key, {}).get("value", ""))

        self.user = field("Username").strip().lower()
        if not self.user:
            raise ValueError(f"No username in {folder.name}")
        self.sid = db.execute(
            "INSERT INTO snapshots VALUES(NULL,?,?,?,?,?,?,NULL,NULL,NULL)",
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
        media = [self.asset(p) for p in paths if p]
        if section == "Connections":
            key = (section, kind, title.casefold())
        elif section == "Gallery" and paths:
            key = (section, kind, stamp, Path(paths[0]).stem)
        else:
            key = (
                section,
                kind,
                thread,
                stamp,
                title,
                body,
                links,
                [Path(p).name for p in paths if p],
            )
        digest = fingerprint(key)
        self.seen[digest] += 1
        identity = int.from_bytes(
            hashlib.blake2b(
                digest + self.seen[digest].to_bytes(4), digest_size=8
            ).digest(),
            signed=True,
        )
        return self.db.execute(
            "INSERT INTO items VALUES(NULL,?,?,?,?,?,?,?,?,?,?,?,NULL)",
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
                creator(title, body) if section == "Activity" else None,
            ),
        ).lastrowid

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


def build(content):
    content = content.resolve()
    content.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=content) as temp:
        target = Path(temp) / "archive.sqlite"
        db = sqlite3.connect(target)
        try:
            db.executescript(SCHEMA)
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
                Importer(db, folder).run()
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
