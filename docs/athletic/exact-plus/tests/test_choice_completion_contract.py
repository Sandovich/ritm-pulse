"""CHOICE completion contract against actual SQL and choices.operate.

The finish callback belongs to core; these tests assert the contract used by the
UI flow without making network calls or sending invitations to real people.
"""
import importlib.util
from pathlib import Path
import sqlite3
import unittest

BASE = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("social_choices", BASE / "choices.py")
choices = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(choices)


class ChoiceCompletionContract(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""
            PRAGMA foreign_keys=ON;
            CREATE TABLE people(id TEXT PRIMARY KEY, name TEXT, goal TEXT);
            CREATE TABLE seasons(person TEXT PRIMARY KEY, plan TEXT);
            CREATE TABLE actions(id TEXT PRIMARY KEY, at REAL NOT NULL);
            CREATE TABLE events(person TEXT, kind TEXT, at REAL);
            CREATE TABLE games(id TEXT PRIMARY KEY);
            CREATE TABLE push_subs(endpoint TEXT PRIMARY KEY, person TEXT);
        """)
        self.db.executescript(choices.SCHEMA)
        self.db.executemany("INSERT INTO people VALUES(?,?,?)", [
            ("author", "Саша", "Прогулки"),
            ("friend", "Лена", "Прогулки"),
            ("other", "Макс", "Прогулки"),
        ])
        self.calls = []

    def tearDown(self):
        self.db.close()

    def run_action(self, person, verb, body, at, finish=None):
        def log(db, actor, timestamp, kind, **unused):
            db.execute("INSERT INTO events VALUES(?,?,?)", (actor, kind, timestamp))

        def new_completion(kind, minutes, choice_id):
            self.calls.append((kind, minutes, choice_id))
            action_id = "choice:" + choice_id
            self.db.execute("INSERT OR IGNORE INTO actions VALUES(?,?)", (action_id, at))
            return action_id

        return choices.operate(self.db, person, verb, body, at,
                               log=log, day=lambda t: int(t // 86400),
                               finish=finish or new_completion,
                               minutes_allowed=(5, 10, 20, 30, 60))["choice"]

    def invitation(self, created=100, voted=110, voter="friend"):
        item = self.run_action("author", "choice_create",
                               {"options": ["walk", "move"], "minutes": 10}, created)
        self.run_action(voter, "choice_vote",
                        {"token": item["token"], "option": "walk"}, voted)
        return item

    def test_new_same_day_completion_passes_choice_id_and_is_idempotent(self):
        self.db.execute("INSERT INTO actions VALUES('earlier-walk',90)")
        item = self.invitation()
        completed = self.run_action("author", "choice_complete", {"id": item["id"]}, 120)
        again = self.run_action("author", "choice_complete", {"id": item["id"]}, 130)
        self.assertEqual(self.calls, [("walk", 10, item["id"])])
        self.assertEqual(completed["completed"], 120)
        self.assertEqual(again["completed"], 120)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM actions").fetchone()[0], 2)

    def test_pre_vote_result_is_rejected_without_inventing_a_tomorrow_rule(self):
        self.db.execute("INSERT INTO actions VALUES('old',90)")
        item = self.invitation()
        with self.assertRaisesRegex(ValueError, "Нужен новый результат после выбора друга"):
            self.run_action("author", "choice_complete", {"id": item["id"]}, 120,
                            finish=lambda kind, minutes, cid: "old")
        row = self.db.execute("SELECT completed,action FROM choices WHERE id=?", (item["id"],)).fetchone()
        self.assertIsNone(row["completed"])
        self.assertIsNone(row["action"])
        # A newly performed action in the same day can still complete this choice.
        self.assertEqual(self.run_action("author", "choice_complete", {"id": item["id"]}, 121)["completed"], 121)

    def test_one_result_cannot_complete_two_choices(self):
        first = self.invitation()
        self.run_action("author", "choice_complete", {"id": first["id"]}, 120)
        second = self.invitation(created=101, voted=111, voter="other")
        with self.assertRaisesRegex(ValueError, "уже связан с другим приглашением"):
            self.run_action("author", "choice_complete", {"id": second["id"]}, 130,
                            finish=lambda kind, minutes, cid: "choice:" + first["id"])
        self.assertIsNone(self.db.execute("SELECT completed FROM choices WHERE id=?", (second["id"],)).fetchone()[0])

    def test_friend_cannot_mark_authors_action(self):
        item = self.invitation()
        with self.assertRaisesRegex(ValueError, "Действие недоступно"):
            self.run_action("friend", "choice_complete", {"id": item["id"]}, 120)
        self.assertEqual(self.calls, [])


if __name__ == "__main__":
    unittest.main()
