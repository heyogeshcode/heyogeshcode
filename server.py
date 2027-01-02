#!/usr/bin/env python3
"""Tiny zero-dependency preview server for the portfolio and Wing Dash.

Serves the repository root on http://0.0.0.0:8000 by default.

    python3 server.py
    python3 server.py --port 8080 --bind 127.0.0.1

Standard library only: handy on any machine with Python 3 installed.
"""

from __future__ import annotations

import argparse
import os
import posixpath
import urllib.parse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent

EXTRA_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".htm": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".ttf": "font/ttf",
    ".otf": "font/otf",
    ".txt": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".xml": "application/xml; charset=utf-8",
}


class PreviewHandler(SimpleHTTPRequestHandler):
    """Static handler with explicit MIME types and no-cache for fresh edits."""

    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        **EXTRA_TYPES,
        "": "application/octet-stream",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, fmt, *args):  # keep the console quiet but useful
        if self.command in ("GET", "HEAD"):
            print("%s - %s" % (self.address_string(), fmt % args))

    def send_head(self):
        # Let the parent class do the work, but make sure directory URLs
        # (e.g. /wing-dash) redirect to a trailing slash so relative links work.
        path = self.translate_path(self.path)
        if os.path.isdir(path) and not self.path.split("?", 1)[0].endswith("/"):
            parts = urllib.parse.urlsplit(self.path)
            self.send_response(301)
            self.send_header(
                "Location",
                posixpath.join(parts.path, "") + (("?" + parts.query) if parts.query else ""),
            )
            self.end_headers()
            return None
        return super().send_head()


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve the portfolio from the repo root.")
    parser.add_argument("--bind", default="0.0.0.0", help="interface to bind (default: 0.0.0.0)")
    parser.add_argument("--port", type=int, default=8000, help="port to listen on (default: 8000)")
    args = parser.parse_args()

    handler = partial(PreviewHandler, directory=str(ROOT))
    server = ThreadingHTTPServer((args.bind, args.port), handler)
    print("Serving %s at http://%s:%d/ (Ctrl+C to stop)" % (ROOT, args.bind, args.port))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping server.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
