"""
Unit tests for the PlayerTracking use case.
"""

import unittest

from poker_tool.use_cases.errors import PlayerNotFound
from poker_tool.use_cases.player_tracking import PlayerTracking

from ..objects.tracking.test_hand_history_parser import SAMPLE_HISTORY
from .fakes import FakeHandHistorySource


class TestPlayerTracking(unittest.TestCase):
    """Tests for PlayerTracking."""

    def test_players_lists_names_sorted(self):
        """All seated player names are listed, sorted case-insensitively."""
        tracking = PlayerTracking(FakeHandHistorySource([SAMPLE_HISTORY]))
        self.assertEqual(tracking.players(), ["Hero", "Villain1", "Villain2"])

    def test_stats_returns_aggregated_dict(self):
        """stats() aggregates the sample history for Hero."""
        tracking = PlayerTracking(FakeHandHistorySource([SAMPLE_HISTORY]))
        stats = tracking.stats("Hero")
        self.assertEqual(stats["player"], "Hero")
        self.assertEqual(stats["hands_played"], 2)
        self.assertEqual(stats["vpip"], 100.0)
        self.assertEqual(stats["pfr"], 50.0)
        self.assertIsNone(stats["aggression_factor"])
        self.assertEqual(stats["total_won"], 185.25)
        self.assertEqual(stats["winrate_bb_per_100"], 926.25)
        self.assertEqual(stats["hands_won"], 1)
        self.assertEqual(stats["winrate_hands_percent"], 50.0)
        self.assertEqual(stats["avg_won_per_hand"], 92.62)
        self.assertEqual(len(stats["winnings_timeline"]), 2)
        self.assertEqual(stats["winnings_timeline"][-1]["cumulative"], 185.25)

    def test_stats_merges_multiple_files(self):
        """Hands from every file of the source are aggregated."""
        tracking = PlayerTracking(FakeHandHistorySource([SAMPLE_HISTORY, SAMPLE_HISTORY]))
        stats = tracking.stats("Hero")
        self.assertEqual(stats["hands_played"], 4)

    def test_stats_is_case_insensitive(self):
        """The player name lookup is case-insensitive."""
        tracking = PlayerTracking(FakeHandHistorySource([SAMPLE_HISTORY]))
        self.assertEqual(tracking.stats("hero")["hands_played"], 2)

    def test_unknown_player_raises_player_not_found(self):
        """Asking stats for an absent player raises PlayerNotFound."""
        tracking = PlayerTracking(FakeHandHistorySource([SAMPLE_HISTORY]))
        with self.assertRaises(PlayerNotFound):
            tracking.stats("Nobody")

    def test_empty_source_yields_no_players(self):
        """An empty source yields an empty player list."""
        tracking = PlayerTracking(FakeHandHistorySource([]))
        self.assertEqual(tracking.players(), [])
        with self.assertRaises(PlayerNotFound):
            tracking.stats("Hero")


if __name__ == "__main__":
    unittest.main()
