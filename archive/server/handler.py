import json
import mimetypes
import re
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

from ..queries import query
from .thumbnails import thumbnail

WEB = Path(__file__).resolve().parents[2] / "web"


class Handler(BaseHTTPRequestHandler):
    # Reuse connections, and send headers and body without waiting for an ACK between them.
    protocol_version = "HTTP/1.1"
    disable_nagle_algorithm = True
    cache = "no-store"

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
        )
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cache-Control", self.cache)
        super().end_headers()

    def do_GET(self):
        self.cache = "no-store"
        try:
            self.serve()
        except (BrokenPipeError, ConnectionResetError):
            self.close_connection = True
        except (FileNotFoundError, NotADirectoryError):
            self.send_error(404)
        except (KeyError, ValueError, OverflowError, sqlite3.Error):
            self.send_error(400)

    def serve(self):
        host = self.headers.get("Host", "").lower()
        if host not in (
            f"127.0.0.1:{self.server.server_port}",
            f"localhost:{self.server.server_port}",
        ) or self.headers.get("Sec-Fetch-Site") in ("cross-site", "same-site"):
            return self.send_error(403)
        url = urlsplit(self.path)
        path = url.path
        if path == "/":
            return self.static("index.html")
        if re.fullmatch(r"/(?:[a-z-]+/)*[a-z-]+\.(css|js|svg|woff2)", path):
            return self.static(path[1:])
        root = self.server.content
        with closing(
            sqlite3.connect((root / "archive.sqlite").as_uri() + "?mode=ro", uri=True)
        ) as db:
            db.row_factory = sqlite3.Row
            if path.startswith("/api/"):
                data = json.dumps(
                    query(db, path[5:], dict(parse_qsl(url.query)))
                ).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            match = re.fullmatch("/(asset|thumb|original)/([0-9]+)", path)
            if match:
                mode, key = match.groups()
                row = db.execute(
                    "SELECT folder,path FROM assets JOIN snapshots ON snapshot=snapshots.id WHERE assets.id=?",
                    (key,),
                ).fetchone()
                if row:
                    folder = root / row["folder"]
                    asset = (folder / row["path"]).resolve()
                    if (
                        not folder.is_symlink()
                        and asset.is_relative_to(folder)
                        and asset.is_file()
                    ):
                        if mode == "thumb" or (
                            mode == "asset" and asset.suffix.lower() == ".heic"
                        ):
                            asset = thumbnail(asset, root / ".cache", mode == "asset")
                        return self.file(asset, mode == "original")
        self.send_error(404)

    def static(self, name):
        """Let the browser keep the app's own files. Archive data stays uncached."""
        path = (WEB / name).resolve()
        if not path.is_relative_to(WEB) or not path.is_file():
            return self.send_error(404)
        stat = path.stat()
        tag = f'"{stat.st_mtime_ns:x}-{stat.st_size:x}"'
        self.cache = "no-cache"
        if self.headers.get("If-None-Match") == tag:
            self.send_response(304)
            self.send_header("ETag", tag)
            return self.end_headers()
        return self.file(path, tag=tag)

    def file(self, path, download=False, tag=None):
        length = path.stat().st_size
        start, end = 0, length - 1
        interval = self.headers.get("Range")
        if interval:
            match = re.fullmatch(r"bytes=(\d*)-(\d*)", interval)
            if not match or not any(match.groups()):
                return self.send_error(416)
            first, last = match.groups()
            if first:
                start = int(first)
                if last:
                    end = min(end, int(last))
            else:
                start = max(0, length - int(last))
            if start > end:
                return self.send_error(416)
        self.send_response(206 if interval else 200)
        if interval:
            self.send_header("Content-Range", f"bytes {start}-{end}/{length}")
        if tag:
            self.send_header("ETag", tag)
        if download:
            self.send_header("Content-Disposition", "attachment")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header(
            "Content-Type", mimetypes.guess_type(str(path))[0] or "image/jpeg"
        )
        remaining = end - start + 1
        self.send_header("Content-Length", str(remaining))
        self.end_headers()
        with path.open("rb") as stream:
            stream.seek(start)
            while remaining > 0:
                chunk = stream.read(min(remaining, 131072))
                if not chunk:
                    self.close_connection = True
                    break
                self.wfile.write(chunk)
                remaining -= len(chunk)
