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

    def test_winnings_stats(self):
        """Hero won one hand out of two, for an average of 92.62 per hand."""
        self.assertEqual(self.hero.hands_won, 1)
        self.assertAlmostEqual(self.hero.winrate_hands_percent, 50.0)
        self.assertAlmostEqual(self.hero.avg_won_per_hand, 185.25 / 2)
        self.assertAlmostEqual(self.hero.biggest_win, 185.25)

    def test_showdown_stats(self):
        """Hero never showed down; Villain1 showed once and won it."""
        self.assertAlmostEqual(self.hero.wtsd_percent, 0.0)
        self.assertIsNone(self.hero.w_sd_percent)
        villain = PlayerTracker().stats_for("Villain1", self.hands)
        self.assertAlmostEqual(villain.wtsd_percent, 50.0)
        self.assertAlmostEqual(villain.w_sd_percent, 100.0)

    def test_winnings_timeline_is_chronological_and_cumulative(self):
        """The timeline follows hand dates and accumulates winnings."""
        timeline = self.hero.winnings_timeline
        self.assertEqual([p["hand_id"] for p in timeline], ["1000000001", "1000000002"])
        self.assertEqual(timeline[0]["played_at"], "2024-06-01T20:00:00")
        self.assertEqual(timeline[0]["won"], 185.25)
        self.assertEqual(timeline[1]["won"], 0.0)
        self.assertEqual(timeline[1]["cumulative"], 185.25)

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
                "hands_won": 1,
                "winrate_hands_percent": 50.0,
                "avg_won_per_hand": 92.62,
                "biggest_win": 185.25,
                "wtsd_percent": 0.0,
                "w_sd_percent": None,
                "winnings_timeline": [
                    {
                        "hand_id": "1000000001",
                        "played_at": "2024-06-01T20:00:00",
                        "won": 185.25,
                        "cumulative": 185.25,
                    },
                    {
                        "hand_id": "1000000002",
                        "played_at": "2024-06-01T20:05:00",
                        "won": 0.0,
                        "cumulative": 185.25,
                    },
                ],
            },
        )


if __name__ == "__main__":
    unittest.main()
