import hashlib
import json
import re
from datetime import date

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


def thread_key(thread):
    match = re.search(r"_(\d+)$", thread or "")
    return match[1] if match else thread
