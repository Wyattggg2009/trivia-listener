"""Read-only search over the bundled trivia database."""

import re
import sqlite3
import unicodedata
from contextlib import closing
from pathlib import Path
from urllib.parse import quote

_SENTENCE = re.compile(r"(?<!\b[A-Za-z]\.)(?<!\bDr\.)(?<!\bMr\.)(?<!\bMs\.)(?<!\bSt\.)(?<=[.!?])\s+(?=[A-Z0-9])")
_SUBJECT = re.compile(r"^(?:what (?:is|are|causes?)|who (?:is|was|were)|where (?:is|are)|define|tell me about)\s+(.+)$", re.I)
_EXPLANATION_SUBJECT = re.compile(r"^(?:what does (.+) stand for|how (?:does|do) (.+) work)$", re.I)
_WORDS_TO_SKIP = frozenset("""
a an and are as at be by can could did do does for from had has have how i in is it its
happen happened known many me more name occur occurred of on or please say tell than that
the their then there these they this to was were what when where which who why will with would you your year
""".split())
_CAUSE = re.compile(r"\b(?:because|due to|caused by|comes? from|results? from|produced by|result of)\b", re.I)
_LOCATION = re.compile(
    r"\b(?i:located|situated|lies|runs|flows|stretches|spans|crosses|borders)\b"
    r"|\b(?i:in|at|near|through)\s+(?:(?i:the)\s+)?[A-Z][\w-]+"
)
_YEAR = re.compile(r"\b[1-9]\d{2,3}\b")
_RELATION_CUES = {
    "P17": _LOCATION,
    "P19": re.compile(r"\bborn (?:in|at|near)\b", re.I),
    "P27": re.compile(r"\b(?:citizen|nationality)\b", re.I),
    "P36": re.compile(r"\bcapital\b", re.I),
    "P37": re.compile(r"\b(?:official language|spoken in)\b", re.I),
    "P38": re.compile(r"\bcurrency\b", re.I),
    "P50": re.compile(r"\b(?:written by|author|authored|wrote)\b", re.I),
    "P57": re.compile(r"\b(?:directed by|director)\b", re.I),
    "P58": re.compile(r"\b(?:screenplay|written by|screenwriter)\b", re.I),
    "P61": re.compile(r"\b(?:invented|discovered|inventor|discoverer)\b", re.I),
    "P86": re.compile(r"\b(?:composed by|composer|composed)\b", re.I),
    "P106": re.compile(r"\b(?:worked as|known as|occupation|profession)\b", re.I),
    "P112": re.compile(r"\b(?:founded|established|founder)\b", re.I),
    "P136": re.compile(r"\b(?:genre|science fiction|comedy|horror|fantasy|thriller|drama|rock|jazz)\b", re.I),
    "P159": re.compile(r"\b(?:headquartered|headquarters)\b", re.I),
    "P170": re.compile(r"\b(?:created|painted|sculpted|artist)\b", re.I),
    "P246": re.compile(r"\b(?:symbol|chemical symbol)\b", re.I),
    "P569": re.compile(r"\bborn\b.*\b[1-9]\d{2,3}\b", re.I),
    "P570": re.compile(r"\bdied\b.*\b[1-9]\d{2,3}\b", re.I),
    "P571": re.compile(r"\b(?:founded|formed|established)\b.*\b[1-9]\d{2,3}\b", re.I),
    "P577": re.compile(r"\b(?:published|released)\b.*\b[1-9]\d{2,3}\b", re.I),
    "P1086": re.compile(r"\batomic number\b", re.I),
    "P1346": re.compile(r"\b(?:won|winner|champion)\b", re.I),
    "P2093": re.compile(r"\b(?:written by|author|authored|wrote)\b", re.I),
}


def normalize(text):
    text = unicodedata.normalize("NFKD", text.casefold())
    return " ".join(re.findall(r"[^\W_]+", "".join(c for c in text if not unicodedata.combining(c))))


def sentences(text):
    start = 0
    parts = []
    for boundary in _SENTENCE.finditer(text):
        part = text[start:boundary.start()].strip()
        if part.count("(") > part.count(")") or part.count("[") > part.count("]"):
            continue
        parts.append(part)
        start = boundary.end()
    parts.append(text[start:].strip())
    return parts


def connect(database):
    uri = Path(database).resolve().as_uri()
    db = sqlite3.connect(f"{uri}?mode=ro&immutable=1", uri=True)
    db.row_factory = sqlite3.Row
    return closing(db)


def database_info(database):
    with connect(database) as db:
        counts = dict(db.execute("SELECT key, value FROM metadata"))
    return {"topics": int(counts["topics"]), "facts": int(counts["facts"]), "snapshot": counts["snapshot"]}


def _fact(db, entity, properties, year_only):
    key = normalize(entity).removeprefix("the ")
    for prop in properties:
        matches = db.execute(
            "SELECT qid, value FROM fact WHERE entity_key = ? AND property = ? ORDER BY value LIMIT 6",
            (key, prop),
        ).fetchall()
        if not matches or len(matches) > 5 or len({row["qid"] for row in matches}) != 1:
            continue
        values = [row["value"] for row in matches]
        if year_only and prop in {"P569", "P570", "P571", "P577"}:
            values = list(dict.fromkeys(_YEAR.findall(" ".join(values))))
            if not values:
                continue
        combined = ", ".join(values[:-1]) + " and " + values[-1] if len(values) > 1 else values[0]
        text = combined if combined.endswith((".", "!", "?")) else f"{combined}."
        return {
            "text": text,
            "label": "Wikidata",
            "url": f"https://www.wikidata.org/wiki/{matches[0]['qid']}#{prop}",
        }
    return None


def _article_quote(row, sentence):
    title = quote(row["title"].replace(" ", "_"), safe="()")
    return {
        "text": sentence,
        "label": "Simple English Wikipedia",
        "url": f"https://simple.wikipedia.org/wiki/{title}?oldid={row['revision']}",
        "excerpt": True,
    }


def _article_by_title(db, subject):
    key = normalize(subject)
    for variant in dict.fromkeys((key, re.sub(r"^(?:a|an|the) ", "", key))):
        rows = db.execute(
            "SELECT title, summary, revision FROM article WHERE title_key = ? LIMIT 2", (variant,)
        ).fetchall()
        if len(rows) == 1:
            return rows[0]
        if not rows:
            rows = db.execute(
                """SELECT a.title, a.summary, a.revision
                   FROM alias r JOIN article a ON a.id = r.article_id WHERE r.alias_key = ? LIMIT 2""",
                (variant,),
            ).fetchall()
            if len(rows) == 1:
                return rows[0]
    return None


def _keyword_search(db, words):
    if len(words) < 2:
        return []
    search = " AND ".join(f'"{word}"' for word in words)
    return db.execute(
        """SELECT a.title, a.summary, a.revision
           FROM article_index i JOIN article a ON a.id = i.rowid
           WHERE article_index MATCH ? ORDER BY bm25(article_index, 5.0, 1.0) LIMIT 12""",
        (search,),
    ).fetchall()


def _topic(db, question, entity, properties):
    raw = question.strip().rstrip("?.!")
    subject = _SUBJECT.match(raw)
    explanation = _EXPLANATION_SUBJECT.match(raw)
    target = entity or (subject[1] if subject else "")
    if not target and explanation:
        target = explanation[1] or explanation[2]
    exact = _article_by_title(db, target) if target else None
    cues = [_RELATION_CUES[prop] for prop in properties]
    question_cue = None
    if question.lower().startswith(("why ", "what causes ")):
        question_cue = _CAUSE
    elif question.lower().startswith("where "):
        question_cue = _LOCATION
    elif question.lower().startswith(("when ", "what year ", "in what year ")):
        question_cue = _YEAR
    words = list(dict.fromkeys(
        word for word in normalize(question).split() if word not in _WORDS_TO_SKIP and len(word) > 1
    ))[:8]
    term_set = set(words)
    options = [exact] if exact is not None else _keyword_search(db, words)
    for row in options:
        title_words = set(normalize(row["title"]).split())
        for line in sentences(row["summary"]):
            if not 20 <= len(line) <= 325 or not line.endswith((".", "!", "?")):
                continue
            main_clause = re.sub(r"\([^()]*\)", "", line)
            if cues and not any(cue.search(main_clause if cue is _LOCATION else line) for cue in cues):
                continue
            if question_cue and not cues and not question_cue.search(main_clause if question_cue is _LOCATION else line):
                continue
            if exact is None:
                line_words = set(normalize(line).split())
                covered = term_set.intersection(title_words | line_words)
                if not term_set.intersection(title_words) or len(covered) < max(2, len(term_set) - 1):
                    continue
            if properties and exact is None and target:
                if f" {normalize(target).removeprefix('the ')} " not in f" {normalize(row['title'] + ' ' + line)} ":
                    continue
            return _article_quote(row, line)
    return None


def lookup(database, question, entity="", properties=(), year_only=False):
    properties = tuple(dict.fromkeys(prop for prop in properties if prop in _RELATION_CUES))
    with connect(database) as db:
        direct = _fact(db, entity, properties, year_only) if entity and properties else None
        return direct or _topic(db, question, entity, properties)
