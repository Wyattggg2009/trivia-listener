"""Build the read-only SQLite snapshot from Wikimedia data."""

import argparse
import bz2
import gzip
import json
import re
import shutil
import sqlite3
import tempfile
import xml.etree.ElementTree as ET
from contextlib import closing
from pathlib import Path

import mwparserfromhell

from knowledge import normalize, sentences

SCHEMA = """
CREATE TABLE article(
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    title_key TEXT NOT NULL,
    summary TEXT NOT NULL,
    revision INTEGER NOT NULL
);
CREATE INDEX title_lookup ON article(title_key);
CREATE TABLE alias(
    alias_key TEXT NOT NULL,
    article_id INTEGER NOT NULL REFERENCES article(id),
    PRIMARY KEY(alias_key, article_id)
) WITHOUT ROWID;
CREATE TABLE fact(
    entity_key TEXT NOT NULL,
    property TEXT NOT NULL,
    qid TEXT NOT NULL,
    value TEXT NOT NULL,
    entity TEXT NOT NULL,
    PRIMARY KEY(entity_key, property, qid, value)
) WITHOUT ROWID;
CREATE TABLE metadata(key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID;
"""
_SECTION = re.compile(r"^={2,}\s*[^=]", re.M)
_SKIP = ("list of ", "timeline of ", "index of ", "outline of ", "glossary of ")


def clean_lead(wikitext, summary_limit=650):
    lead = _SECTION.split(wikitext, maxsplit=1)[0][:18000]
    code = mwparserfromhell.parse(lead)
    for link in code.filter_wikilinks(recursive=False):
        if str(link.title).strip().lower().startswith(("file:", "image:", "category:")):
            code.remove(link)
    for tag in code.filter_tags(recursive=False):
        if str(tag.tag).lower() in {"ref", "gallery", "table", "math", "div", "source", "syntaxhighlight"}:
            code.remove(tag)
    if any(str(t.name).strip().lower() in {"disambig", "disambiguation", "dab", "hndis"}
           for t in code.filter_templates(recursive=False)):
        return ""
    text = code.strip_code()
    paragraphs = []
    for paragraph in re.split(r"\n\s*\n", text):
        line = " ".join(paragraph.split()).strip()
        if line and line[0].isalnum() and not line.startswith(("{", "http")):
            paragraphs.append(line)
    summary = []
    size = 0
    for line in paragraphs[:2]:
        for fragment in sentences(line):
            if not 20 <= len(fragment) <= summary_limit or not fragment.endswith((".", "?", "!")):
                continue
            if size + len(fragment) > summary_limit:
                break
            summary.append(fragment)
            size += len(fragment) + 1
            if len(summary) == 4:
                break
        if len(summary) == 4:
            break
    return " ".join(summary) if size >= 48 else ""


def read_articles(db, dump, limit, summary_limit=650):
    articles = 0
    redirects = []
    with bz2.open(dump) as stream:
        events = ET.iterparse(stream, events=("start", "end"))
        _, root = next(events)
        namespace = root.tag.partition("}")[0] + "}"
        page = f"{namespace}page"
        for event, item in events:
            if event != "end" or item.tag != page:
                continue
            if item.findtext(f"{namespace}ns") == "0":
                title = item.findtext(f"{namespace}title", "")
                redirect = item.find(f"{namespace}redirect")
                title_key = normalize(title)
                if redirect is not None and title_key:
                    target = normalize(redirect.get("title", "").split("#")[0])
                    if target:
                        redirects.append((title_key, target))
                elif articles < limit and title_key and not title_key.startswith(_SKIP):
                    rev = item.find(f"{namespace}revision")
                    if rev is not None:
                        summary = clean_lead(rev.findtext(f"{namespace}text", ""), summary_limit)
                        if summary:
                            db.execute(
                                "INSERT INTO article(title, title_key, summary, revision) VALUES (?, ?, ?, ?)",
                                (title, title_key, summary, int(rev.findtext(f"{namespace}id"))),
                            )
                            articles += 1
                            if articles % 20000 == 0:
                                print(f"Read {articles:,} topics", flush=True)
            root.clear()
    db.execute("CREATE TEMP TABLE redirects(alias_key TEXT, target_key TEXT)")
    db.executemany("INSERT INTO redirects VALUES (?, ?)", redirects)
    db.execute(
        """INSERT OR IGNORE INTO alias(alias_key, article_id)
           SELECT r.alias_key, a.id FROM redirects r JOIN article a ON r.target_key = a.title_key
           WHERE r.alias_key != r.target_key"""
    )


def import_facts(db, sources):
    for source in sources:
        results = json.loads(source.read_text(encoding="utf-8"))["results"]["bindings"]
        for row in results:
            qid = row["item"]["value"].rsplit("/", 1)[-1]
            prop = row["prop"]["value"].rsplit("/", 1)[-1]
            entity, value = (row[key]["value"].strip() for key in ("itemLabel", "valueLabel"))
            if not re.fullmatch(r"Q\d+", qid) or not re.fullmatch(r"P\d+", prop):
                continue
            if not entity or not value or re.fullmatch(r"Q\d+", entity) or re.fullmatch(r"Q\d+", value):
                continue
            key = normalize(entity).removeprefix("the ")
            db.execute("INSERT OR IGNORE INTO fact VALUES (?, ?, ?, ?, ?)", (key, prop, qid, value, entity))


def build(args):
    with tempfile.TemporaryDirectory() as directory:
        raw = Path(directory) / "knowledge.sqlite"
        with closing(sqlite3.connect(raw)) as db:
            db.executescript(SCHEMA)
            read_articles(db, args.wikipedia_dump, args.limit, args.summary_limit)
            if args.reuse_facts:
                original = Path(directory) / "source.sqlite"
                with gzip.open(args.reuse_facts, "rb") as packed, original.open("wb") as unpacked:
                    shutil.copyfileobj(packed, unpacked)
                db.execute("ATTACH DATABASE ? AS source", (str(original),))
                db.execute("INSERT OR IGNORE INTO fact SELECT entity_key,property,qid,value,entity FROM source.fact")
            import_facts(db, args.wikidata)
            db.executescript("""
                CREATE VIRTUAL TABLE article_index USING fts5(
                    title, summary, content='article', content_rowid='id',
                    tokenize='porter unicode61 remove_diacritics 2'
                );
                INSERT INTO article_index(article_index) VALUES ('rebuild');
                INSERT INTO metadata VALUES ('topics', (SELECT COUNT(*) FROM article));
                INSERT INTO metadata VALUES ('facts', (SELECT COUNT(*) FROM fact));
            """)
            db.execute("INSERT INTO metadata VALUES ('snapshot', ?)", (args.snapshot,))
            db.commit()
            db.execute("VACUUM")
            print(dict(db.execute("SELECT key, value FROM metadata")))
            assert db.execute("PRAGMA integrity_check").fetchone() == ("ok",)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        with raw.open("rb") as source, args.output.open("wb") as packed:
            with gzip.GzipFile(filename="", mode="wb", fileobj=packed, mtime=0) as archive:
                shutil.copyfileobj(source, archive)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--wikipedia-dump", type=Path, required=True)
    parser.add_argument("--wikidata", type=Path, nargs="*", default=[])
    parser.add_argument("--snapshot", required=True, help="Date of the Simple English Wikipedia dump")
    parser.add_argument("--reuse-facts", type=Path, help="Copy existing CC0 Wikidata fact rows from a gzip snapshot")
    parser.add_argument("--summary-limit", type=int, default=650, choices=range(200, 1001), metavar="CHARS")
    parser.add_argument("--limit", type=int, default=100000)
    parser.add_argument("--output", type=Path, default=Path("data/knowledge.sqlite.gz"))
    build(parser.parse_args())
