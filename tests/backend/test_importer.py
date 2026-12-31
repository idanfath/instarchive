import tempfile
from pathlib import Path

from archive.importer import build
from demo import sample

from .fixtures import ArchiveCase


class ImportTest(ArchiveCase):
    def test_immutable(self):
        self.assertEqual(
            self.before,
            {
                p: p.read_bytes()
                for p in self.root.rglob("*")
                if p.is_file() and p.name != "archive.sqlite"
            },
        )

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
