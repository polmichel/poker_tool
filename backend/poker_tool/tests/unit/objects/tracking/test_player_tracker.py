"""
Unit tests for the PlayerTracker domain object.
"""

import unittest

from poker_tool.objects.tracking.hand_history_parser import WinamaxHandParser
from poker_tool.objects.tracking.player_stats import PlayerStats
from poker_tool.objects.tracking.player_tracker import PlayerTracker

from .test_hand_history_parser import SAMPLE_HISTORY


class TestPlayerTracker(unittest.TestCase):
    """Tests for PlayerTracker.stats_for."""

    def setUp(self):
        """Parse the sample history and compute stats for Hero."""
        self.hands = WinamaxHandParser().parse(SAMPLE_HISTORY)
        self.hero = PlayerTracker().stats_for("Hero", self.hands)

    def test_hands_played(self):
        """Hero was dealt both hands."""
        self.assertEqual(self.hero.hands_played, 2)

    def test_vpip_and_pfr(self):
        """Hero voluntarily entered both pots and raised once."""
        self.assertEqual(self.hero.vpip, 100.0)
        self.assertEqual(self.hero.pfr, 50.0)

    def test_aggression_factor_infinite_is_none(self):
        """Hero bet twice post-flop without ever calling -> AF undefined."""
        self.assertIsNone(self.hero.aggression_factor)

    def test_total_won_and_winrate(self):
        """Hero won 185.25 chips on a 10 BB big blind over 2 hands."""
        self.assertAlmostEqual(self.hero.total_won, 185.25)
        self.assertAlmostEqual(self.hero.winrate_bb_per_100, 185.25 / 10 / 2 * 100)

    def test_villain_stats(self):
        """Villain1 called preflop twice, called once and bet once post-flop."""
        villain = PlayerTracker().stats_for("Villain1", self.hands)
        self.assertEqual(villain.hands_played, 2)
        self.assertEqual(villain.vpip, 100.0)
        self.assertEqual(villain.pfr, 0.0)
        self.assertAlmostEqual(villain.aggression_factor, 1.0)
        self.assertAlmostEqual(villain.total_won, 57.0)

    def test_unknown_player_gets_zero_stats(self):
        """A player absent from the histories gets zeroed stats."""
        stats = PlayerTracker().stats_for("Nobody", self.hands)
        self.assertEqual(stats, PlayerStats(player="Nobody"))
        self.assertEqual(stats.to_dict()["hands_played"], 0)

    def test_player_stats_to_dict_is_json_safe(self):
        """to_dict rounds floats and keeps None for undefined AF."""
        data = self.hero.to_dict()
        self.assertEqual(
            data,
            {
                "player": "Hero",
                "hands_played": 2,
                "vpip": 100.0,
                "pfr": 50.0,
                "aggression_factor": None,
                "total_won": 185.25,
                "winrate_bb_per_100": 926.25,
            },
        )


if __name__ == "__main__":
    unittest.main()
