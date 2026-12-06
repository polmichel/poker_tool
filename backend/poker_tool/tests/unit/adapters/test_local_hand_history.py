"""
Unit tests for the local filesystem hand history adapter.
"""

import tempfile
import unittest
from pathlib import Path

from poker_tool.adapters.filesystem.hand_history import LocalDirectoryHandHistory
from poker_tool.interfaces.hand_history_source import HandHistorySource


class TestLocalDirectoryHandHistory(unittest.TestCase):
    """Tests for LocalDirectoryHandHistory."""

    def test_implements_port(self):
        """The adapter is a HandHistorySource."""
        self.assertTrue(issubclass(LocalDirectoryHandHistory, HandHistorySource))

    def test_reads_txt_files_sorted(self):
        """Every .txt file of the directory is returned, sorted by name."""
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "b.txt").write_text("second", encoding="utf-8")
            (root / "a.txt").write_text("first", encoding="utf-8")
            (root / "ignored.md").write_text("nope", encoding="utf-8")

            texts = LocalDirectoryHandHistory(root).hand_histories()

        self.assertEqual(texts, ["first", "second"])

    def test_missing_directory_yields_no_histories(self):
        """A missing directory yields an empty list instead of raising."""
        source = LocalDirectoryHandHistory("/nonexistent/handhistory/dir")
        self.assertEqual(source.hand_histories(), [])

    def test_unreadable_bytes_are_replaced(self):
        """Non-UTF8 bytes do not crash the reader."""
        with tempfile.TemporaryDirectory() as tmp:
            file = Path(tmp) / "raw.txt"
            file.write_bytes(b"Winamax \xff\xfe hand")
            texts = LocalDirectoryHandHistory(tmp).hand_histories()
        self.assertEqual(len(texts), 1)
        self.assertIn("Winamax", texts[0])


if __name__ == "__main__":
    unittest.main()
