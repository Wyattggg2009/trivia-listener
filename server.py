"""Serve Trivia Listener and its read-only SQLite knowledge database."""

import argparse
import gzip
import json
import shutil
import sqlite3
import tempfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

from knowledge import database_info, lookup

ROOT = Path(__file__).resolve().parent
STATIC_FILES = frozenset({
    "/", "/index.html", "/styles.css", "/app.js", "/facts.js", "/facts-data.js", "/speech.js",
    "/knowledge-client.js", "/questions.js", "/local-ai.js", "/narrator.js", "/browser-snapshot.js", "/snapshot-worker.js", "/snapshot-lookup.js", "/voice.js", "/voice-worker.js", "/trivia-listener.zip",
    "/vendor/pico/svoxpico.js", "/vendor/pico/svoxpico.wasm.gz",
    "/vendor/pico/en-US_lh0_sg.bin.gz", "/vendor/pico/en-US_ta.bin.gz",
})


class TriviaHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def setup(self):
        super().setup()
        self.connection.settimeout(10)

    def _json(self, value, status=200):
        data = json.dumps(value, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def _get(self):
        path = unquote(urlsplit(self.path).path)
        if path == "/api/knowledge":
            self._json(self.server.info)
        elif path == "/knowledge.sqlite":
            self.send_response(200)
            self.send_header("Content-Type", "application/vnd.sqlite3")
            self.send_header("Content-Length", str(self.server.database.stat().st_size))
            self.send_header("Content-Disposition", 'attachment; filename="trivia-listener.sqlite"')
            self.end_headers()
            if self.command == "GET":
                with self.server.database.open("rb") as file:
                    shutil.copyfileobj(file, self.wfile)
        elif path in STATIC_FILES:
            if self.command == "HEAD":
                super().do_HEAD()
            else:
                super().do_GET()
        else:
            self.send_error(404)

    do_GET = _get
    do_HEAD = _get

    def do_POST(self):
        if urlsplit(self.path).path != "/api/answer":
            self.send_error(404)
            return
        try:
            length = int(self.headers.get("Content-Length", 0))
            if not 1 <= length <= 4096:
                raise ValueError
            request = json.loads(self.rfile.read(length))
            question = request["question"]
            entity = request.get("entity", "")
            props = request.get("properties", [])
            year_only = request.get("yearOnly", False)
            if not (
                isinstance(question, str) and 1 <= len(question.strip()) <= 280
                and isinstance(entity, str) and len(entity) <= 280
                and isinstance(props, list) and len(props) <= 5 and all(isinstance(prop, str) for prop in props)
                and isinstance(year_only, bool)
            ):
                raise ValueError
        except (KeyError, AttributeError, TypeError, ValueError):
            self._json({"error": "Invalid question"}, 400)
            return

        try:
            answer = lookup(self.server.database, question, entity, props, year_only)
        except sqlite3.Error:
            self._json({"error": "Knowledge lookup unavailable"}, 503)
            return
        self._json({"answer": answer})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bind", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=3000)
    parser.add_argument("--database", type=Path, default=ROOT / "data" / "knowledge.sqlite.gz")
    args = parser.parse_args()
    if not args.database.is_file():
        parser.error(f"Knowledge database file not found at {args.database}")

    with tempfile.TemporaryDirectory(prefix="trivia-listener-") as directory:
        database = args.database.resolve()
        if database.name.endswith(".gz"):
            with gzip.open(database, "rb") as packed:
                database = Path(directory) / "knowledge.sqlite"
                with database.open("wb") as unpacked:
                    shutil.copyfileobj(packed, unpacked)
        with ThreadingHTTPServer((args.bind, args.port), TriviaHandler) as server:
            server.database = database
            server.info = database_info(database)
            print(f"Trivia Listener on http://{args.bind}:{server.server_port} ({server.info['topics']:,} topics)", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass


if __name__ == "__main__":
    main()
