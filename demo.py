import json
import math
import struct
import tempfile
import zlib
from pathlib import Path

from archive.importer import IDENTITY, build
from archive.server import server


def write(folder, name, data):
    path = folder / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data), encoding="utf8")


def landscape(seed):
    def chunk(kind, body):
        return (
            struct.pack(">I", len(body))
            + kind
            + body
            + struct.pack(">I", zlib.crc32(kind + body))
        )

    w, h = 216, 360
    sky = [(221, 97, 79), (92, 120, 197), (57, 149, 158), (148, 103, 173)][seed % 4]
    pixels = bytearray()
    ridges = [
        [
            int(
                170
                + layer * 47
                + 28 * math.sin(x / 45 + seed + layer)
                + 13 * math.cos(x / 26 + layer * 4)
            )
            for x in range(w)
        ]
        for layer in range(4)
    ]
    for y in range(h):
        pixels.append(0)
        gradient = bytes(int(c + (240 - c) * y / h) for c in sky)
        for x in range(w):
            color = gradient
            if (x - (50 + seed * 29 % 120)) ** 2 + (y - 105) ** 2 < 32**2:
                color = b"\xff\xf0\xcf"
            for layer, line in enumerate(ridges):
                if y > line[x]:
                    color = bytes((90 - layer * 24, 94 - layer * 21, 140 - layer * 25))
            pixels.extend(color)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
        + chunk(b"IDAT", zlib.compress(pixels))
        + chunk(b"IEND", b"")
    )


def sample(root, username="maya", new=False):
    folder = root / f"instagram-{username}-2026-0{2 if new else 1}-14-example"
    write(
        folder,
        IDENTITY,
        {
            "profile_user": [
                {
                    "string_map_data": {
                        "Username": {"value": username},
                        "Name": {"value": username.title()},
                        "Bio": {"value": "Weekend hikes and night trains"},
                    }
                }
            ]
        },
    )
    followers = ["nara", "adi" if new else "rio"]
    write(
        folder,
        "connections/followers_and_following/followers_1.json",
        [{"string_list_data": [{"value": n}]} for n in followers],
    )
    messages = [
        {
            "sender_name": "Nara",
            "timestamp_ms": 1768200000000,
            "content": "Sunrise hike on Sunday?",
        },
        {
            "sender_name": username,
            "timestamp_ms": 1768200060000,
            "content": "I’ll bring coffee ☕",
        },
    ]
    if new:
        messages.pop(0)
        messages.append(
            {
                "sender_name": "Nara",
                "timestamp_ms": 1770230000000,
                "content": "Next stop, Bandung!",
            }
        )
    write(
        folder,
        "your_instagram_activity/messages/inbox/nara_123/message_1.json",
        {
            "title": "Nara",
            "messages": messages,
            "participants": [{"name": "Nara"}, {"name": username}],
        },
    )
    return folder


def extra_data(folder, new):
    base = "connections/followers_and_following/"
    names = (
        ["nara", "adi", "putri", "bayu", "sari", "hana", "dina"]
        if new
        else ["nara", "rio", "putri", "bayu", "sari"]
    )
    write(
        folder,
        base + "followers_1.json",
        [
            {
                "string_list_data": [
                    {"value": name, "timestamp": 1642500000 + i * 18900000}
                ]
            }
            for i, name in enumerate(names)
        ],
    )
    write(
        folder,
        base + "following.json",
        {
            "relationships_following": [
                {
                    "title": name,
                    "string_list_data": [{"timestamp": 1642000000 + i * 22400000}],
                }
                for i, name in enumerate(["nara", "putri", "sari", "dimas", "raka"])
            ]
        },
    )
    path = "your_instagram_activity/messages/inbox/nara_123/message_1.json"
    thread = json.loads((folder / path).read_text())
    coffee = next(m for m in thread["messages"] if "coffee" in m["content"])
    coffee["reactions"] = [{"actor": "Nara", "reaction": "❤️"}]
    coffee["photos"] = [{"uri": "media/hike2.png"}]
    coffee["share"] = {"link": "https://example.org/trails"}
    write(folder, path, thread)
    for source, entries in {
        "personal_information/profile_changes": [
            {"Changed": "Username", "New Value": "maya.trails"},
            {
                "Changed": "Profile Bio Text",
                "New Value": "Weekend hikes and night trains",
            },
        ],
        "preferences/recommended_topics": [
            {"Name": t} for t in ["Hiking", "Photography", "Travel", "Illustration"]
        ],
        "security_and_login_information/login_activity": [
            {"User Agent": os} for os in ["Android", "Windows", "Android"]
        ],
        "security_and_login_information/last_known_location": [
            {"Imprecise Latitude": "-6.9", "Imprecise Longitude": "107.6"}
        ],
        "ads_information/ads_viewed": [
            {"Username": name} for name in ["trailclub", "hilltop", "trailclub"]
        ],
        "your_instagram_activity/threads/threads_and_replies": [
            {"title": "First hike of the season!", "in_reply_to_username": "nara"}
        ],
    }.items():
        write(
            folder,
            source + ".json",
            [{"timestamp": 1768200060 + i, **entry} for i, entry in enumerate(entries)],
        )
    posts = [
        {
            "timestamp": 1735862400 + i * 270000,
            "label_values": [
                {
                    "label": "Username",
                    "value": ["nara", "trails", "nara", "hilltop", "sunrise"][i % 5],
                    "href": f"https://example.org/p/{i}",
                }
            ],
        }
        for i in range(128 if new else 119)
    ]
    if not new:
        posts.insert(
            0,
            {
                "timestamp": 1735800000,
                "label_values": [
                    {
                        "label": "Username",
                        "value": "nara",
                        "href": "https://example.org/p/removed",
                    }
                ],
            },
        )
    write(folder, "your_instagram_activity/likes/liked_posts.json", posts)
    saved_items = [
        {
            "title": "Collection",
            "string_map_data": {
                "Name": {"value": "Trail ideas"},
                "Creation Time": {"timestamp": 1735862400},
            },
        },
        {
            "string_map_data": {
                "Name": {
                    "value": "trails",
                    "href": "https://example.org/trails",
                },
                "Added Time": {"timestamp": 1735862600},
            }
        },
    ]
    if not new:
        saved_items.append(
            {
                "string_map_data": {
                    "Name": {
                        "value": "old_camp",
                        "href": "https://example.org/old-camp",
                    },
                    "Added Time": {"timestamp": 1735862500},
                }
            }
        )
    write(
        folder,
        "your_instagram_activity/saved/saved_collections.json",
        {"saved_saved_collections": saved_items},
    )


def generate(root):
    pictures = [landscape(i) for i in range(13)]
    for new in [False, True]:
        folder = sample(root, new=new)
        extra_data(folder, new)
        (folder / "media").mkdir()
        stories = []
        if not new:
            uri = "media/hike_old.png"
            (folder / uri).write_bytes(pictures[12])
            stories.append(
                {
                    "title": "Trail diary, earlier trip",
                    "creation_timestamp": 1767100000,
                    "uri": uri,
                }
            )
        for n, data in enumerate(pictures[: 12 if new else 9]):
            uri = f"media/hike{n}.png"
            if not (new and n == 0):
                (folder / uri).write_bytes(data)
            stories.append(
                {
                    "title": f"Trail diary, day {n + 1}",
                    "creation_timestamp": 1767211200 + n * 114000,
                    "uri": uri,
                }
            )
        write(
            folder,
            "your_instagram_activity/media/stories.json",
            {"ig_stories": stories},
        )
    build(root)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        root = Path(temp)
        generate(root)
        with server(root, 0) as http:
            print(f"http://127.0.0.1:{http.server_port}", flush=True)
            try:
                http.serve_forever()
            except KeyboardInterrupt:
                pass
