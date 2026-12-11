"""Prepare a static-hosting artifact. Runs on GitHub's build machine, not the Chromebook."""
from pathlib import Path
import gzip
import shutil
import sqlite3
import subprocess
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
SOURCES = ("index.html", "styles.css", "app.js", "facts.js", "facts-data.js",
           "speech.js", "knowledge-client.js", "questions.js", "local-ai.js",
           "narrator.js", "answer-audio.js", "extra-facts.js", "event-facts.js", "math-answer.js", "practical-answer.js", "glossary.js", "browser-snapshot.js", "snapshot-worker.js",
           "snapshot-lookup.js", "voice.js", "voice-worker.js", "README.md")
PACKAGE = "@sqlite.org/sqlite-wasm@3.54.1-build1"

def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for name in SOURCES:
        source = ROOT / name
        if source.exists():
            shutil.copy2(source, OUT / name)
        elif name != "narrator.js":
            raise FileNotFoundError(source)
    shutil.copytree(ROOT / "vendor" / "pico", OUT / "vendor" / "pico")
    shutil.copytree(ROOT / "data", OUT / "data", ignore=shutil.ignore_patterns("*.sqlite"))
    (OUT / ".nojekyll").touch()
    with tempfile.TemporaryDirectory() as directory:
        temp = Path(directory)
        subprocess.run(["npm", "install", "--prefix", str(temp), "--ignore-scripts", "--no-audit", "--no-fund", PACKAGE], check=True)
        package = temp / "node_modules" / "@sqlite.org" / "sqlite-wasm"
        target = OUT / "vendor" / "sqlite"
        shutil.copytree(package / "dist", target)
        for name in ("LICENSE", "LICENSE.md", "README.md"):
            if (package / name).is_file():
                shutil.copy2(package / name, target / name)
        assert (target / "index.mjs").is_file()
        assert (target / "sqlite3.wasm").is_file()
        raw = temp / "knowledge.sqlite"
        with gzip.open(OUT / "data" / "knowledge.sqlite.gz", "rb") as source, raw.open("wb") as dest:
            shutil.copyfileobj(source, dest)
        if raw.stat().st_size > 180 * 1024 * 1024:
            raise ValueError("Snapshot exceeds browser safety limit")
        with sqlite3.connect(raw) as db:
            assert db.execute("PRAGMA integrity_check").fetchone() == ("ok",)
            assert db.execute("SELECT COUNT(*) FROM article").fetchone()[0] == int(db.execute("SELECT value FROM metadata WHERE key='topics'").fetchone()[0])
            print("Snapshot:", dict(db.execute("SELECT key,value FROM metadata")), "bytes:", raw.stat().st_size)
    with zipfile.ZipFile(ROOT / "trivia-listener-browser.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(OUT.rglob("*")):
            if path.is_file():
                archive.write(path, path.relative_to(OUT))
    print("Static site prepared in", OUT)

if __name__ == "__main__":
    main()
