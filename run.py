import argparse
import sqlite3
from contextlib import closing
from pathlib import Path

from archive.importer import VERSION, build
from archive.server import server


def needs_index(content):
    path = content / "archive.sqlite"
    if not path.exists():
        return True
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        return db.execute("PRAGMA user_version").fetchone()[0] < VERSION


def main():
    parser = argparse.ArgumentParser(description="Instarchive — Browse local Instagram JSON exports")
    parser.add_argument(
        "--content", type=Path, default=Path(__file__).resolve().parent / "content"
    )
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument(
        "--rebuild", action="store_true", help="Reindex all snapshots before serving"
    )
    parser.add_argument("--index-only", action="store_true")
    args = parser.parse_args()
    if args.index_only or args.rebuild or needs_index(args.content):
        build(args.content)
    if not args.index_only:
        with server(args.content, args.port) as http:
            print(f"http://127.0.0.1:{http.server_port}", flush=True)
            try:
                http.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    main()
