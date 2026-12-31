import sqlite3
import tempfile
from pathlib import Path

from archive.importer import build
from archive.importer.records import creator, decode
from archive.queries.insights import insights
from archive.queries.items import chats, items
from archive.queries.snapshots import catalog, compare, history, section_counts
from demo import sample, write

from .fixtures import ArchiveCase


class QueryTest(ArchiveCase):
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
