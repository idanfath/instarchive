import sqlite3
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path

from archive.index import build, decode
from archive.query import (
    activity,
    catalog,
    chats,
    collections,
    compare,
    creator,
    history,
    insights,
    items,
    query,
    section_counts,
)
from archive.server import server
from demo import sample, write


class ArchiveTest(unittest.TestCase):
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
        cls.http = server(cls.root, 0)
        cls.thread = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.thread.join()
        cls.http.server_close()
        cls.db.close()
        cls.temp.cleanup()

    def test_immutable(self):
        self.assertEqual(
            self.before,
            {
                p: p.read_bytes()
                for p in self.root.rglob("*")
                if p.is_file() and p.name != "archive.sqlite"
            },
        )

    def test_accounts_and_chunks(self):
        self.assertEqual(
            [s["account"] for s in catalog(self.db)], ["maya", "maya", "zora"]
        )
        self.assertEqual(chats(self.db, 2, {})[0]["total"], 77)
        self.assertEqual(chats(self.db, 3, {})[0]["total"], 2)
        self.assertEqual(
            next(
                s["total"]
                for s in section_counts(self.db, 2)
                if s["kind"] == "followers"
            ),
            3,
        )

    def test_insights_scope(self):
        args = {"section": "Messages", "kind": "messages"}
        all_time = insights(self.db, 2, args)
        self.assertEqual(sum(m["total"] for m in all_time["months"]), 77)
        self.assertEqual(sum(h["total"] for h in all_time["hours"]), 77)
        self.assertEqual(all_time["chats"][0]["total"], 77)
        period = insights(self.db, 2, {**args, "year": "2026"})
        self.assertEqual(sum(h["total"] for h in period["hours"]), 2)
        self.assertEqual(period["chats"][0]["total"], 2)
        self.assertEqual(insights(self.db, 3, args)["chats"][0]["total"], 2)
        self.assertEqual(
            insights(self.db, 2, {"section": "Gallery", "kind": "stories"}),
            {"hours": [], "months": [], "chats": []},
        )

    def test_date_jump_and_history_scope(self):
        args = {"section": "Messages", "thread": "nara_123", "merge": "1"}
        result = items(self.db, 2, {**args, "at": "1020"})
        selected = next(row for row in result["items"] if row["id"] == result["target"])
        self.assertEqual(selected["stamp"], 1020)
        self.assertIsNone(items(self.db, 2, {**args, "at": "2000000000000"})["target"])
        self.assertEqual(items(self.db, 2, {**args, "only": "media"})["items"], [])
        self.assertEqual({r["id"] for r in history(self.db, 2)}, {1, 2})
        self.assertEqual({r["id"] for r in history(self.db, 3)}, {3})

    def test_activity_creators(self):
        self.assertEqual(creator("Username: Example.1", ""), "example.1")
        self.assertEqual(
            creator("URL: https://example.org/", "Name: Maya\nUsername: Maya_1\nOwner"),
            "maya_1",
        )
        self.assertEqual(creator("URL: https://example.org/", ""), "")

    def test_history(self):
        changes = {(c["kind"], c["change"]): c["total"] for c in compare(self.db, 2, 1)}
        self.assertEqual(
            changes,
            {
                ("followers", "Added"): 2,
                ("followers", "Missing"): 1,
                ("messages", "Added"): 76,
                ("messages", "Missing"): 1,
            },
        )
        self.assertEqual(
            items(self.db, 1, {"difference": 2, "kind": "followers"})["items"][0][
                "title"
            ],
            "rio",
        )
        self.assertEqual(chats(self.db, 2, {"merge": "1"})[0]["total"], 78)
        self.assertEqual(
            items(self.db, 2, {"merge": "1", "section": "Messages", "q": "sunri"})[
                "items"
            ][0]["snapshot"],
            1,
        )
        with self.assertRaises(ValueError):
            compare(self.db, 3, 1)
        with self.assertRaises(ValueError):
            compare(self.db, 1, 2)

    def test_paging_and_search(self):
        args = {"section": "Messages", "thread": "nara_123"}
        page = items(self.db, 2, args)
        self.assertTrue(page["more"])
        last = items(self.db, 2, {**args, "offset": 60})
        self.assertEqual(len(last["items"]), 17)
        target = last["items"][-1]["id"]
        context = items(self.db, 2, {**args, "jump": target})
        self.assertIn(target, [x["id"] for x in context["items"]])
        self.assertEqual(len(items(self.db, 2, {"q": "cafe"})["items"]), 1)
        self.assertFalse(items(self.db, 3, {"q": "cafe"})["items"])
        hits = items(
            self.db,
            2,
            {**args, "q": '"Old notes"', "body_only": 1, "limit": 1, "summary": 1},
        )
        self.assertEqual(hits["total"], 75)
        self.assertTrue(hits["more"])
        self.assertEqual(len(hits["items"]), 1)
        self.assertFalse(items(self.db, 2, {**args, "q": '"notes Old"'})["items"])
        self.assertFalse(
            items(self.db, 2, {**args, "q": "Nara", "body_only": 1})["items"]
        )
        self.assertEqual(decode("🌻 café"), "🌻 café")
        self.assertEqual(decode("café".encode().decode("latin1")), "café")

    def request(self, path, headers=None):
        conn = HTTPConnection("127.0.0.1", self.http.server_port)
        try:
            conn.request("GET", path, headers=headers or {})
            response = conn.getresponse()
            return response.status, response.read()
        finally:
            conn.close()

    def test_serving(self):
        self.assertEqual(self.request("/")[0], 200)
        self.assertEqual(self.request("/content/archive.sqlite")[0], 404)
        self.assertEqual(self.request("/../run.py")[0], 404)
        self.assertEqual(self.request("/api/catalog", {"Host": "example.org"})[0], 403)
        self.assertEqual(
            self.request("/api/catalog", {"Sec-Fetch-Site": "cross-site"})[0], 403
        )
        media = items(self.db, 2, {"kind": "posts"})["items"][0]["media"]
        self.assertEqual([a["type"] for a in media], ["image", "missing", "missing"])
        path = f"/asset/{media[0]['id']}"
        self.assertEqual(self.request(path, {"Range": "bytes=1-2"}), (206, b"\xd8\xff"))
        self.assertEqual(self.request(path, {"Range": "bytes=-2"}), (206, b"\x11\x22"))
        self.assertEqual(self.request(path, {"Range": "bytes=20-"})[0], 416)

    def test_failed_rebuild_preserves_index(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            folder = sample(root)
            build(root)
            before = (root / "archive.sqlite").read_bytes()
            (folder / "broken.json").write_text("{")
            with self.assertRaises(ValueError):
                build(root)
            self.assertEqual((root / "archive.sqlite").read_bytes(), before)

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
                            {"uri": "media/slide1.png", "creation_timestamp": 1767300000},
                            {"uri": "media/slide2.png", "creation_timestamp": 1767300000},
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
                            {"uri": "media/slide1.png", "creation_timestamp": 1767300000},
                            {"uri": "media/slide2.png", "creation_timestamp": 1767300000},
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
                            {"href": "https://example.org/p/old", "timestamp": 1735800000}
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
                                "Name": {"value": "shared_spot", "href": "https://example.org/s/1"},
                                "Added Time": {"timestamp": 1735862600},
                            }
                        },
                        {
                            "string_map_data": {
                                "Name": {"value": "old_spot", "href": "https://example.org/s/old"},
                                "Added Time": {"timestamp": 1735862500},
                            }
                        },
                        {
                            "title": "Collection",
                            "string_map_data": {"Name": {"value": "Removed folder"}},
                        },
                        {
                            "string_map_data": {
                                "Name": {"value": "gone", "href": "https://example.org/s/gone"},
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
                                "Name": {"value": "shared_spot", "href": "https://example.org/s/1"},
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
                stories = items(db, 2, {"combined": "1", "section": "Gallery", "kind": "stories"})["items"]
                self.assertEqual(len(stories), 2)
                shared = next(s for s in stories if s["title"] == "Shared story")
                deleted = next(s for s in stories if s["title"] == "Deleted later story")
                self.assertEqual(shared["snapshot"], 2)
                self.assertEqual(shared["copies"], 2)
                self.assertEqual(deleted["snapshot"], 1)
                self.assertEqual(deleted["copies"], 1)

                # 2. Media fallback: missing in snapshot 2 alone, resolved from snapshot 1 in combined
                s2_shared = items(db, 2, {"section": "Gallery", "kind": "stories"})["items"][0]
                self.assertEqual(s2_shared["media"][0]["type"], "missing")
                self.assertEqual(shared["media"][0]["type"], "image")
                conn = HTTPConnection("127.0.0.1", http.server_port)
                try:
                    conn.request("GET", f"/asset/{shared['media'][0]['id']}")
                    resp = conn.getresponse()
                    self.assertEqual((resp.status, resp.read()), (200, b"\x89PNGoldshared"))
                finally:
                    conn.close()

                # Carousel partial fallback: slide1 from new, slide2 from old
                post = items(db, 2, {"combined": "1", "section": "Gallery", "kind": "posts"})["items"][0]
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
                ins = insights(db, 2, {"combined": "1", "section": "Messages", "kind": "messages"})
                self.assertEqual(sum(m["total"] for m in ins["months"]), 5)
                self.assertEqual(ins["chats"][0]["total"], 3)

                # 4. Activity cross-format dedupe + deleted-later item + collections merge
                likes = items(db, 2, {"combined": "1", "section": "Activity", "kind": "liked_posts"})["items"]
                self.assertEqual(len(likes), 2)
                self.assertEqual(sum(1 for l in likes if l["snapshot"] == 1), 1)
                act = activity(db, 2, True)
                self.assertEqual(sum(d["total"] for d in act["days"] if d["kind"] == "liked_posts"), 2)

                cols = collections(db, 2, True)
                self.assertEqual([c["name"] for c in cols], ["Trips", "Removed folder"])
                self.assertEqual(len(cols[0]["items"]), 2)
                self.assertEqual(cols[0]["items"][1]["snapshot"], 1)
                self.assertEqual(len(cols[1]["items"]), 1)

                # 5. Profile changes case-insensitive dedupe
                changes_rows = items(db, 2, {"combined": "1", "section": "Account", "kind": "profile_changes"})["items"]
                self.assertEqual(len(changes_rows), 1)

                # 6. Connections NOT unioned in combined view (latest snapshot only: nara + adi, NOT rio)
                conns = query(db, "connections", {"sid": "2", "combined": "1"})
                self.assertEqual(sorted(c["title"] for c in conns), ["adi", "nara"])

                # 7. Search finds deleted-later items across snapshots without duplicates
                hits = items(db, 2, {"combined": "1", "q": "Deleted"})["items"]
                self.assertEqual(len(hits), 2)  # deleted story + deleted message

                # 8. Single-snapshot account (zora, sid=3) unchanged
                self.assertEqual(section_counts(db, 3, False), section_counts(db, 3, True))
                self.assertEqual(chats(db, 3, {}), chats(db, 3, {"combined": "1"}))
            finally:
                http.shutdown()
                thread.join()
                http.server_close()
                db.close()
