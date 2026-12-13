import argparse
from pathlib import Path

from archive.index import build
from archive.server import server


def main():
    parser = argparse.ArgumentParser(description="Browse local Instagram JSON exports")
    parser.add_argument(
        "--content", type=Path, default=Path(__file__).resolve().parent / "content"
    )
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument(
        "--rebuild", action="store_true", help="Reindex all snapshots before serving"
    )
    parser.add_argument("--index-only", action="store_true")
    args = parser.parse_args()
    if (
        args.index_only
        or args.rebuild
        or not (args.content / "archive.sqlite").exists()
    ):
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
