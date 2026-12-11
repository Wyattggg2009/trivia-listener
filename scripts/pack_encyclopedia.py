"""Split a verified expanded snapshot into same-origin static assets under 25 MiB each."""
import argparse
import gzip
import json
import shutil
import sqlite3
import tempfile
from pathlib import Path

PART_BYTES = 20 * 1024 * 1024

def pack(source: Path, destination: Path):
    with tempfile.TemporaryDirectory() as d:
        raw = Path(d) / "encyclopedia.sqlite"
        with gzip.open(source, "rb") as packed, raw.open("wb") as unpacked:
            shutil.copyfileobj(packed, unpacked)
        raw_bytes = raw.stat().st_size
        if raw_bytes > 180 * 1024 * 1024:
            raise ValueError("Encyclopedia exceeds the browser memory cap")
        with sqlite3.connect(f"{raw.as_uri()}?mode=ro", uri=True) as db:
            meta = dict(db.execute("SELECT key,value FROM metadata"))
            assert db.execute("PRAGMA quick_check").fetchone() == ("ok",)
            assert db.execute("SELECT count(*) FROM article").fetchone()[0] == int(meta["topics"])
            assert int(meta["topics"]) > 100_000
    destination.mkdir(parents=True, exist_ok=True)
    parts = []
    with source.open("rb") as packed:
        for i, part in enumerate(iter(lambda: packed.read(PART_BYTES), b"")):
            name = f"encyclopedia-{i:02}.part"
            (destination / name).write_bytes(part)
            parts.append(name)
    manifest = {
        "snapshot": meta["snapshot"],
        "topics": int(meta["topics"]),
        "facts": int(meta["facts"]),
        "rawBytes": raw_bytes,
        "compressedBytes": source.stat().st_size,
        "parts": parts,
    }
    for stale in destination.glob("encyclopedia-*.part"):
        if stale.name not in parts:
            stale.unlink()
    (destination / "catalog.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    pack(args.source, args.destination)
