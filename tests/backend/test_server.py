import threading
from http.client import HTTPConnection

from archive.queries.items import items
from archive.server import server

from .fixtures import ArchiveCase


class ServerTest(ArchiveCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.http = server(cls.root, 0)
        cls.thread = threading.Thread(target=cls.http.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown()
        cls.thread.join()
        cls.http.server_close()
        super().tearDownClass()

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

    def request(self, path, headers=None):
        conn = HTTPConnection("127.0.0.1", self.http.server_port)
        try:
            conn.request("GET", path, headers=headers or {})
            response = conn.getresponse()
            return response.status, response.read()
        finally:
            conn.close()

    def test_static_subdirectories(self):
        for path in (
            "/pages/gallery.js",
            "/components/viewer.js",
            "/styles/pages/messages.css",
            "/assets/icons/mark.svg",
            "/assets/fonts/hanken-grotesk.woff2",
        ):
            with self.subTest(path=path):
                status, body = self.request(path)
                self.assertEqual(status, 200)
                self.assertTrue(body)
        for path in ("/pages/../app.js", "/pages/%2e%2e/app.js", "/pages/missing.js"):
            with self.subTest(path=path):
                self.assertEqual(self.request(path)[0], 404)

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
