import sqlite3
import tempfile
from pathlib import Path

from .records import IDENTITY
from .schema import INDEXES, SCHEMA
from .schema import VERSION as VERSION
from .snapshot import Importer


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
