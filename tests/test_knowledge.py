import gzip
import shutil
import tempfile
import unittest
from pathlib import Path

from knowledge import connect, database_info, lookup

ROOT = Path(__file__).resolve().parents[1]


class KnowledgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        directory = tempfile.TemporaryDirectory()
        cls.addClassCleanup(directory.cleanup)
        cls.database = Path(directory.name) / "knowledge.sqlite"
        with gzip.open(ROOT / "data" / "knowledge.sqlite.gz", "rb") as archive:
            with cls.database.open("wb") as target:
                shutil.copyfileobj(archive, target)

    def test_contents_are_readable_and_broad(self):
        info = database_info(self.database)
        self.assertEqual(info["topics"], 100_000)
        self.assertGreater(info["facts"], 5_000)
        with connect(self.database) as db:
            self.assertEqual(db.execute("PRAGMA quick_check").fetchone()[0], "ok")

    def test_direct_wikidata_lookups(self):
        for question, subject, prop, expected in [
            ("Who directed Inception?", "Inception", "P57", "Christopher Nolan."),
            ("What currency does Kenya use?", "Kenya", "P38", "Kenyan shilling."),
            ("What is the official language of Brazil?", "Brazil", "P37", "Portuguese."),
        ]:
            with self.subTest(question=question):
                answer = lookup(self.database, question, subject, [prop])
                self.assertEqual(answer["text"], expected)
                self.assertEqual(answer["label"], "Wikidata")
                self.assertTrue(answer["url"].endswith(f"#{prop}"))

    def test_definitions_and_question_variants(self):
        for question, expected in [
            ("What is a quasar?", "galactic"),
            ("How does photosynthesis work?", "sunlight"),
            ("What does DNA stand for?", "deoxyribonucleic acid"),
            ("Who was Harriet Tubman?", "anti-slavery"),
            ("Where is the Amazon River?", "South America"),
        ]:
            with self.subTest(question=question):
                answer = lookup(self.database, question)
                self.assertIn(expected, answer["text"])
                self.assertTrue(answer["excerpt"])
                self.assertIn("?oldid=", answer["url"])

    def test_unrelated_queries_do_not_get_a_nearby_answer(self):
        self.assertIsNone(lookup(self.database, "Why does the moon smell like oranges?"))
        self.assertIsNone(lookup(self.database, "Who directed Inception?", "unknown subject", ["P57"]))
