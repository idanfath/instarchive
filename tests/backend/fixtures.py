import sqlite3
import tempfile
import unittest
from pathlib import Path

from archive.importer import build
from demo import sample, write


class ArchiveCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.root = Path(cls.temp.name)
        cls.old = sample(cls.root)
        cls.new = sample(cls.root, new=True)
        sample(cls.root, "zora")
        write(
            cls.new,
            "connections/followers_and_following/followers_2.json",
            [{"string_list_data": [{"value": "Téo"}]}],
        )
        write(
            cls.old,
            "connections/followers_and_following/following.json",
            {"relationships_following": [{"title": "omitted"}]},
        )
        write(
            cls.new,
            "your_instagram_activity/messages/inbox/nara_123/message_2.json",
            {
                "messages": [
                    {
                        "timestamp_ms": 1000 + i,
                        "sender_name": "Nara",
                        "content": "Old notes",
                    }
                    for i in range(75)
                ]
            },
        )
        (cls.new / "photo").write_bytes(bytes.fromhex("ffd8ff001122"))
        write(
            cls.new,
            "your_instagram_activity/media/posts_2.json",
            [
                {
                    "media": [
                        {"uri": "photo"},
                        {"uri": "../outside.jpg"},
                        {"uri": "https://example.org/image.jpg"},
                    ],
                    "title": "Café 🌻",
                }
            ],
        )
        (cls.root / "outside.jpg").write_bytes(b"external")
        cls.before = {p: p.read_bytes() for p in cls.root.rglob("*") if p.is_file()}
        build(cls.root)
        cls.db = sqlite3.connect(cls.root / "archive.sqlite")
        cls.db.row_factory = sqlite3.Row

    @classmethod
    def tearDownClass(cls):
        cls.db.close()
        cls.temp.cleanup()
