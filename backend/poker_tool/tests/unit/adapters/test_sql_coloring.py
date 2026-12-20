"""
Unit tests for the SqlColoring adapter (real in-memory SQLite).
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))))

from flask import Flask

from poker_tool.adapters.sqlalchemy import init_sqlalchemy
from poker_tool.adapters.sqlalchemy.coloring import SqlColoring
from poker_tool.adapters.sqlalchemy.models import UserModel, db
from poker_tool.interfaces.coloring import ColoringStorage

SLOTS = [
    {"id": "c1", "color": "#f43f5e", "label": "À revoir"},
    {"id": "c2", "color": "#f59e0b", "label": "Doute"},
]
CELLS = {"AA": ["c1"], "AKs": ["c1", "c2"]}


class TestSqlColoring(unittest.TestCase):
    """Tests for SqlColoring against an in-memory SQLite database."""

    def setUp(self):
        self.app = Flask(__name__)
        self.app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///:memory:"
        self.app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
        init_sqlalchemy(self.app)
        self.storage = SqlColoring()
        with self.app.app_context():
            db.create_all()
            db.session.add(UserModel(username="alice", email="a@t.com", password_hash="x"))
            db.session.add(UserModel(username="bob", email="b@t.com", password_hash="x"))
            db.session.commit()

    def test_implements_port(self):
        self.assertTrue(issubclass(SqlColoring, ColoringStorage))

    def test_slots_roundtrip_and_order(self):
        with self.app.app_context():
            self.assertEqual(self.storage.slots_for_user(1), [])
            saved = self.storage.save_slots(1, SLOTS)
            self.assertEqual(saved, SLOTS)
            self.assertEqual(self.storage.slots_for_user(1), SLOTS)

    def test_save_slots_replaces_and_keeps_order(self):
        with self.app.app_context():
            self.storage.save_slots(1, SLOTS)
            self.storage.save_slots(1, [SLOTS[1], SLOTS[0]])
            self.assertEqual(self.storage.slots_for_user(1), [SLOTS[1], SLOTS[0]])

    def test_slots_scoped_per_user(self):
        with self.app.app_context():
            self.storage.save_slots(1, SLOTS)
            self.assertEqual(self.storage.slots_for_user(2), [])

    def test_cells_roundtrip(self):
        with self.app.app_context():
            self.assertEqual(self.storage.cells_for_user(1, "1"), {})
            saved = self.storage.save_cells(1, "1", CELLS)
            self.assertEqual(saved, CELLS)
            self.assertEqual(self.storage.cells_for_user(1, "1"), CELLS)

    def test_cells_scoped_per_user_and_range_key(self):
        with self.app.app_context():
            self.storage.save_cells(1, "1", CELLS)
            self.storage.save_cells(1, "-1", {"QQ": ["c2"]})
            self.storage.save_cells(2, "1", {"KK": ["c1"]})
            self.assertEqual(self.storage.cells_for_user(1, "1"), CELLS)
            self.assertEqual(self.storage.cells_for_user(1, "-1"), {"QQ": ["c2"]})
            self.assertEqual(self.storage.cells_for_user(2, "1"), {"KK": ["c1"]})
            self.assertEqual(self.storage.cells_for_user(1, "0"), {})

    def test_save_cells_drops_empty_slot_lists(self):
        with self.app.app_context():
            self.storage.save_cells(1, "1", {"AA": ["c1"], "KK": []})
            self.assertEqual(self.storage.cells_for_user(1, "1"), {"AA": ["c1"]})


if __name__ == "__main__":
    unittest.main()
