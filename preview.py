#!/usr/bin/env python3
"""Serve the built website locally, using the existing public AI guide."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

PUBLIC = Path(__file__).resolve().parent / "public"
SITE = "https://perceptionreflected.pages.dev"


class Preview(SimpleHTTPRequestHandler):
    def do_POST(self):
        host = self.headers.get("Host")
        if (host not in (f"127.0.0.1:{self.server.server_port}",
                         f"localhost:{self.server.server_port}")
                or self.headers.get("Origin") != f"http://{host}"):
            self.send_error(403)
            return
        if self.path != "/api/ask":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if not 0 < length <= 16_384 or self.headers.get_content_type() != "application/json":
            self.send_error(400)
            return
        self.connection.settimeout(40)
        request = Request(SITE + self.path, data=self.rfile.read(length),
                          headers={"Content-Type": "application/json", "Origin": SITE,
                                   "User-Agent": "PerceptionReflectedLocalPreview/1.0"})
        try:
            with urlopen(request, timeout=35) as upstream:
                status, response = upstream.status, upstream.read(65_536)
        except HTTPError as error:
            with error:
                status, response = error.code, error.read(65_536)
        except (URLError, OSError):
            self.send_error(502, "The hosted guide is unavailable")
            return
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(response)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(response)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    if not (PUBLIC / "index.html").is_file():
        parser.error("Build the site first with sh publish.sh")
    handler = partial(Preview, directory=PUBLIC)
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Perception Reflected preview: http://127.0.0.1:{server.server_port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
