import sqlite3
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path

from archive.importer import build
from archive.queries import (
    activity,
    chats,
    collections,
    insights,
    items,
    query,
    section_counts,
)
from archive.server import server
from demo import sample, write


class CombinedTest(unittest.TestCase):
    def test_combined_dedupe_media_fallback_and_single_snapshot(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            old = sample(root, "maya", new=False)
            new = sample(root, "maya", new=True)
            sample(root, "zora", new=False)

            # Gallery: overlapping story (missing file in new -> fallback to old),
            # deleted-later story (only in old), and carousel partial fallback
            (old / "media").mkdir(exist_ok=True)
            (new / "media").mkdir(exist_ok=True)
            (old / "media/shared.png").write_bytes(b"\x89PNGoldshared")
            (old / "media/deleted.png").write_bytes(b"\x89PNGdeleted")
            (old / "media/slide2.png").write_bytes(b"\x89PNGslide2")
            (new / "media/slide1.png").write_bytes(b"\x89PNGslide1")
            (old / "media/slide1.png").write_bytes(b"\x89PNGslide1old")

            write(
                old,
                "your_instagram_activity/media/stories.json",
                {
                    "ig_stories": [
                        {
                            "title": "Shared story",
                            "creation_timestamp": 1767200000,
                            "uri": "media/shared.png",
                        },
                        {
                            "title": "Deleted later story",
                            "creation_timestamp": 1767100000,
                            "uri": "media/deleted.png",
                        },
                    ]
                },
            )
            write(
                new,
                "your_instagram_activity/media/stories.json",
                {
                    "ig_stories": [
                        {
                            "title": "Shared story",
                            "creation_timestamp": 1767200000,
                            "uri": "media/shared.png",
                        },
                    ]
                },
            )
            write(
                old,
                "your_instagram_activity/media/posts_1.json",
                [
                    {
                        "title": "Trip carousel",
                        "media": [
                            {
                                "uri": "media/slide1.png",
                                "creation_timestamp": 1767300000,
                            },
                            {
                                "uri": "media/slide2.png",
                                "creation_timestamp": 1767300000,
                            },
                        ],
                    }
                ],
            )
            write(
                new,
                "your_instagram_activity/media/posts_1.json",
                [
                    {
                        "title": "Trip carousel",
                        "media": [
                            {
                                "uri": "media/slide1.png",
                                "creation_timestamp": 1767300000,
                            },
                            {
                                "uri": "media/slide2.png",
                                "creation_timestamp": 1767300000,
                            },
                        ],
                    }
                ],
            )

            # Activity: cross-format liked_posts + deleted-later like + saved_collections merge
            write(
                old,
                "your_instagram_activity/likes/liked_posts.json",
                [
                    {
                        "title": "creator1",
                        "string_list_data": [
                            {"href": "https://example.org/p/1", "timestamp": 1735862400}
                        ],
                    },
                    {
                        "title": "creator_old",
                        "string_list_data": [
                            {
                                "href": "https://example.org/p/old",
                                "timestamp": 1735800000,
                            }
                        ],
                    },
                ],
            )
            write(
                new,
                "your_instagram_activity/likes/liked_posts.json",
                [
                    {
                        "timestamp": 1735862400,
                        "label_values": [
                            {
                                "label": "URL",
                                "value": "https://example.org/p/1",
                                "href": "https://example.org/p/1",
                            },
                            {"label": "Caption", "value": "New caption field"},
                            {"label": "Username", "value": "creator1"},
                        ],
                    }
                ],
            )
            write(
                old,
                "your_instagram_activity/saved/saved_collections.json",
                {
                    "saved_saved_collections": [
                        {
                            "title": "Collection",
                            "string_map_data": {"Name": {"value": "Trips"}},
                        },
                        {
                            "string_map_data": {
                                "Name": {
                                    "value": "shared_spot",
                                    "href": "https://example.org/s/1",
                                },
                                "Added Time": {"timestamp": 1735862600},
                            }
                        },
                        {
                            "string_map_data": {
                                "Name": {
                                    "value": "old_spot",
                                    "href": "https://example.org/s/old",
                                },
                                "Added Time": {"timestamp": 1735862500},
                            }
                        },
                        {
                            "title": "Collection",
                            "string_map_data": {"Name": {"value": "Removed folder"}},
                        },
                        {
                            "string_map_data": {
                                "Name": {
                                    "value": "gone",
                                    "href": "https://example.org/s/gone",
                                },
                                "Added Time": {"timestamp": 1735862400},
                            }
                        },
                    ]
                },
            )
            write(
                new,
                "your_instagram_activity/saved/saved_collections.json",
                {
                    "saved_saved_collections": [
                        {
                            "title": "Collection",
                            "string_map_data": {"Name": {"value": "Trips"}},
                        },
                        {
                            "string_map_data": {
                                "Name": {
                                    "value": "shared_spot",
                                    "href": "https://example.org/s/1",
                                },
                                "Added Time": {"timestamp": 1735862600},
                            }
                        },
                    ]
                },
            )

            # Account profile_changes case change dedupe
            write(
                old,
                "personal_information/personal_information/profile_changes.json",
                [
                    {
                        "string_map_data": {
                            "Changed": {"value": "Bio"},
                            "New Value": {"value": "Hikes", "timestamp": 1768000000},
                        }
                    }
                ],
            )
            write(
                new,
                "personal_information/personal_information/profile_changes.json",
                [
                    {
                        "string_map_data": {
                            "Changed": {"value": "Bio"},
                            "New value": {"value": "Hikes", "timestamp": 1768000000},
                        }
                    }
                ],
            )

            # Messages: renamed thread folder + expired share body at same ms
            write(
                old,
                "your_instagram_activity/messages/inbox/alex_999/message_1.json",
                {
                    "title": "Alex Old",
                    "participants": [{"name": "Alex Old"}, {"name": "maya"}],
                    "messages": [
                        {
                            "sender_name": "Alex",
                            "timestamp_ms": 1768300000000,
                            "content": "Alex sent an attachment.",
                            "share": {
                                "link": "https://example.org/reel/1",
                                "share_text": "Cool reel",
                            },
                        },
                        {
                            "sender_name": "Alex",
                            "timestamp_ms": 1768300010000,
                            "content": "Deleted message in renamed chat",
                        },
                    ],
                },
            )
            write(
                new,
                "your_instagram_activity/messages/inbox/alex_new_999/message_1.json",
                {
                    "title": "Alex New",
                    "participants": [{"name": "Alex New"}, {"name": "maya"}],
                    "messages": [
                        {
                            "sender_name": "Alex",
                            "timestamp_ms": 1768300000000,
                            "content": "Alex sent an attachment.",
                        }
                    ],
                },
            )

            build(root)
            db = sqlite3.connect(root / "archive.sqlite")
            db.row_factory = sqlite3.Row
            http = server(root, 0)
            thread = threading.Thread(target=http.serve_forever, daemon=True)
            thread.start()
            try:
                # 1. Gallery combined: 2 stories (deduped shared + deleted-later)
                stories = items(
                    db, 2, {"combined": "1", "section": "Gallery", "kind": "stories"}
                )["items"]
                self.assertEqual(len(stories), 2)
                shared = next(s for s in stories if s["title"] == "Shared story")
                deleted = next(
                    s for s in stories if s["title"] == "Deleted later story"
                )
                self.assertEqual(shared["snapshot"], 2)
                self.assertEqual(shared["copies"], 2)
                self.assertEqual(deleted["snapshot"], 1)
                self.assertEqual(deleted["copies"], 1)

                # 2. Media fallback: missing in snapshot 2 alone, resolved from snapshot 1 in combined
                s2_shared = items(db, 2, {"section": "Gallery", "kind": "stories"})[
                    "items"
                ][0]
                self.assertEqual(s2_shared["media"][0]["type"], "missing")
                self.assertEqual(shared["media"][0]["type"], "image")
                conn = HTTPConnection("127.0.0.1", http.server_port)
                try:
                    conn.request("GET", f"/asset/{shared['media'][0]['id']}")
                    resp = conn.getresponse()
                    self.assertEqual(
                        (resp.status, resp.read()), (200, b"\x89PNGoldshared")
                    )
                finally:
                    conn.close()

                # Carousel partial fallback: slide1 from new, slide2 from old
                post = items(
                    db, 2, {"combined": "1", "section": "Gallery", "kind": "posts"}
                )["items"][0]
                self.assertEqual([m["type"] for m in post["media"]], ["image", "image"])
                conn = HTTPConnection("127.0.0.1", http.server_port)
                try:
                    conn.request("GET", f"/asset/{post['media'][0]['id']}")
                    self.assertEqual(conn.getresponse().read(), b"\x89PNGslide1")
                    conn.request("GET", f"/asset/{post['media'][1]['id']}")
                    self.assertEqual(conn.getresponse().read(), b"\x89PNGslide2")
                finally:
                    conn.close()

                # 3. Messages: renamed thread merged into 1 chat, expired share deduped, deleted preserved
                chat_list = chats(db, 2, {"combined": "1"})
                self.assertEqual(len(chat_list), 2)  # nara_123 and alex_new_999
                alex = next(c for c in chat_list if c["thread"] == "alex_new_999")
                self.assertEqual(alex["name"], "Alex New")
                self.assertEqual(alex["total"], 2)
                nara = next(c for c in chat_list if c["thread"] == "nara_123")
                self.assertEqual(nara["total"], 3)

                # Insights combined merges top chats by thread across snapshots
                ins = insights(
                    db, 2, {"combined": "1", "section": "Messages", "kind": "messages"}
                )
                self.assertEqual(sum(m["total"] for m in ins["months"]), 5)
                self.assertEqual(ins["chats"][0]["total"], 3)

                # 4. Activity cross-format dedupe + deleted-later item + collections merge
                likes = items(
                    db,
                    2,
                    {"combined": "1", "section": "Activity", "kind": "liked_posts"},
                )["items"]
                self.assertEqual(len(likes), 2)
                self.assertEqual(sum(1 for l in likes if l["snapshot"] == 1), 1)
                act = activity(db, 2, True)
                self.assertEqual(
                    sum(d["total"] for d in act["days"]),
                    sum(
                        1
                        for row in items(
                            db, 2, {"combined": "1", "section": "Activity"}
                        )["items"]
                        if row["stamp"] > 0
                    ),
                )

                cols = collections(db, 2, True)
                self.assertEqual([c["name"] for c in cols], ["Trips", "Removed folder"])
                self.assertEqual(len(cols[0]["items"]), 2)
                self.assertEqual(cols[0]["items"][1]["snapshot"], 1)
                self.assertEqual(len(cols[1]["items"]), 1)

                # 5. Profile changes case-insensitive dedupe
                changes_rows = items(
                    db,
                    2,
                    {"combined": "1", "section": "Account", "kind": "profile_changes"},
                )["items"]
                self.assertEqual(len(changes_rows), 1)

                # 6. Connections NOT unioned in combined view (latest snapshot only: nara + adi, NOT rio)
                conns = query(db, "connections", {"sid": "2", "combined": "1"})
                self.assertEqual(sorted(c["title"] for c in conns), ["adi", "nara"])

                # 7. Search finds deleted-later items across snapshots without duplicates
                hits = items(db, 2, {"combined": "1", "q": "Deleted"})["items"]
                self.assertEqual(len(hits), 2)  # deleted story + deleted message

                # 8. Single-snapshot account (zora, sid=3) unchanged
                self.assertEqual(
                    section_counts(db, 3, False), section_counts(db, 3, True)
                )
                self.assertEqual(chats(db, 3, {}), chats(db, 3, {"combined": "1"}))
            finally:
                http.shutdown()
                thread.join()
                http.server_close()
                db.close()
