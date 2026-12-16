import sqlite3
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from pathlib import Path

from archive.index import build, decode
from archive.query import (
    catalog,
    chats,
    compare,
    creator,
    history,
    insights,
    items,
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

    def test_merged_versions(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            texts = [["kept", "early"], ["kept"], ["kept", "early", "late"]]
            # Folder order differs from date order, so ids cannot stand in for dates.
            for name, day, lines in zip("cab", ("01", "02", "03"), texts):
                folder = sample(root).rename(root / f"{name}-2026-{day}-14")
                write(
                    folder,
                    "your_instagram_activity/messages/inbox/nara_123/message_1.json",
                    {
                        "messages": [
                            {"timestamp_ms": i + 1, "sender_name": "N", "content": t}
                            for i, t in enumerate(lines)
                        ]
                    },
                )
            build(root)
            db = sqlite3.connect(root / "archive.sqlite")
            db.row_factory = sqlite3.Row
            ids = {row["day"][5:7]: row["id"] for row in catalog(db)}
            args = {"section": "Messages", "thread": "nara_123", "merge": "1"}

            def versions(month):
                found = items(db, ids[month], args)["items"]
                return {(row["body"], row["snapshot"]) for row in found}

            first, second, third = ids["01"], ids["02"], ids["03"]
            self.assertEqual(versions("01"), {("kept", first), ("early", first)})
            self.assertEqual(versions("02"), {("kept", second), ("early", first)})
            self.assertEqual(
                versions("03"), {(text, third) for text in ("kept", "early", "late")}
            )
            self.assertEqual(chats(db, second, {"merge": "1"})[0]["total"], 2)
            self.assertEqual(
                items(db, second, {**args, "q": "early"})["items"][0]["snapshot"], first
            )
            db.close()

    def test_caching_and_reuse(self):
        conn = HTTPConnection("127.0.0.1", self.http.server_port)
        try:
            conn.request("GET", "/app.js")
            response = conn.getresponse()
            response.read()
            tag = response.headers["ETag"]
            socket = conn.sock
            conn.request("GET", "/app.js", headers={"If-None-Match": tag})
            response = conn.getresponse()
            self.assertEqual((response.status, response.read()), (304, b""))
            conn.request("GET", "/api/catalog")
            response = conn.getresponse()
            response.read()
            self.assertEqual(response.headers["Cache-Control"], "no-store")
            self.assertIsNotNone(socket)
            self.assertIs(conn.sock, socket)
        finally:
            conn.close()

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
