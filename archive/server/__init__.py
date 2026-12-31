from http.server import ThreadingHTTPServer

from .handler import Handler


def server(content, port):
    http = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    http.content = content.resolve()
    return http
