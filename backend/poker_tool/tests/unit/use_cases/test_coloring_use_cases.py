"""
Unit tests for the coloring use cases (in-memory fakes).
"""

import unittest

from poker_tool.use_cases.coloring import (
    GetColoringCells,
    GetColorSlots,
    SaveColoringCells,
    SaveColorSlots,
)
from poker_tool.use_cases.errors import UserRequired
from poker_tool.use_cases.register_user import RegisterUser
from poker_tool.use_cases.resolve_user import ResolveUser

from .fakes import FakeAuth, FakeColoringStorage, FakeUsers

SLOTS = [
    {"id": "c1", "color": "#f43f5e", "label": "À revoir"},
    {"id": "open", "color": "#4CAF50", "label": "Ouvrir"},
]
CELLS = {"AA": ["c1"], "AKs": ["c1", "open"]}


class TestColoringUseCases(unittest.TestCase):
    def setUp(self):
        self.users = FakeUsers()
        self.auth = FakeAuth()
        RegisterUser(self.users, self.auth).register("alice", "a@t.com", "p")
        self.alice = self.users.user_by_username("alice")
        self.auth.set_current_user(self.alice)
        self.resolve_user = ResolveUser(self.users, self.auth)
        self.storage = FakeColoringStorage()
        self.get_slots = GetColorSlots(self.storage, self.resolve_user)
        self.save_slots = SaveColorSlots(self.storage, self.resolve_user)
        self.get_cells = GetColoringCells(self.storage, self.resolve_user)
        self.save_cells = SaveColoringCells(self.storage, self.resolve_user)

    def test_get_slots_empty_by_default(self):
        self.assertEqual(self.get_slots.get(), [])

    def test_save_and_get_slots_roundtrip(self):
        saved = self.save_slots.save(SLOTS)
        self.assertEqual(saved, SLOTS)
        self.assertEqual(self.get_slots.get(), SLOTS)

    def test_save_slots_replaces_previous_set(self):
        self.save_slots.save(SLOTS)
        self.save_slots.save([SLOTS[0]])
        self.assertEqual(self.get_slots.get(), [SLOTS[0]])

    def test_slots_are_scoped_per_user(self):
        self.save_slots.save(SLOTS)
        RegisterUser(self.users, self.auth).register("bob", "b@t.com", "p")
        self.auth.set_current_user(self.users.user_by_username("bob"))
        self.assertEqual(self.get_slots.get(), [])

    def test_save_and_get_cells_roundtrip(self):
        saved = self.save_cells.save("1", CELLS)
        self.assertEqual(saved, CELLS)
        self.assertEqual(self.get_cells.get("1"), CELLS)

    def test_cells_are_scoped_per_range_key(self):
        self.save_cells.save("1", CELLS)
        self.assertEqual(self.get_cells.get("0"), {})
        self.assertEqual(self.get_cells.get("-1"), {})

    def test_save_cells_drops_empty_slot_lists(self):
        self.save_cells.save("1", {"AA": ["c1"], "KK": []})
        self.assertEqual(self.get_cells.get("1"), {"AA": ["c1"]})

    def test_use_cases_require_a_user(self):
        self.auth.set_current_user(None)
        with self.assertRaises(UserRequired):
            self.get_slots.get()
        with self.assertRaises(UserRequired):
            self.save_slots.save(SLOTS)
        with self.assertRaises(UserRequired):
            self.get_cells.get("1")
        with self.assertRaises(UserRequired):
            self.save_cells.save("1", CELLS)


if __name__ == "__main__":
    unittest.main()
