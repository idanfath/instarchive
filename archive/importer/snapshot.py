import hashlib
import json
import re
from collections import Counter
from pathlib import Path

from .records import (
    EXTENSIONS,
    IDENTITY,
    creator,
    decode,
    export_day,
    fingerprint,
    flatten,
    read,
    records,
    section_for,
    thread_key,
)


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
        elif (
            section == "Activity"
            and stamp
            and kind
            in (
                "story_likes",
                "polls",
                "quizzes",
                "emoji_sliders",
            )
        ):
            who = creator(title, body)
            key = (
                (section, kind, stamp, who)
                if who
                else (section, kind, stamp, title, body)
            )
        elif (
            section == "Activity"
            and stamp
            and links
            and kind
            in (
                "liked_posts",
                "saved_posts",
                "reposts",
                "link_history",
                "saved_music",
            )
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
        identity = int.from_bytes(
            hashlib.blake2b(
                digest + self.seen[digest].to_bytes(4), digest_size=8
            ).digest(),
            signed=True,
        )
        item_id = self.db.execute(
            "INSERT INTO items VALUES(NULL,?,?,?,?,?,?,?,?,?,?,?,NULL,0,1)",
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
        missing = [
            (idx, uri)
            for idx, (entry, uri) in enumerate(zip(media, paths))
            if entry["type"] == "missing"
            and not uri.startswith(("http://", "https://"))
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
