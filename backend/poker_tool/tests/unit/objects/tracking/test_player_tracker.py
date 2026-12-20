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
        """to_dict rounds floats and keeps None for undefined stats."""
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
                "three_bet": None,
                "fold_to_three_bet": None,
                "cbet": 100.0,
                "fold_to_cbet": None,
                "wtsd": 0.0,
                "won_at_showdown": None,
                "steal": 50.0,
            },
        )

    def test_extended_stats_on_sample(self):
        """Hero c-bets 100% as preflop aggressor, steals 50%, never shows down."""
        self.assertEqual(self.hero.cbet, 100.0)
        self.assertEqual(self.hero.steal, 50.0)
        self.assertEqual(self.hero.wtsd, 0.0)
        self.assertIsNone(self.hero.won_at_showdown)
        villain = PlayerTracker().stats_for("Villain1", self.hands)
        self.assertEqual(villain.wtsd, 50.0)
        self.assertEqual(villain.won_at_showdown, 100.0)
        self.assertEqual(villain.three_bet, 0.0)

    def test_three_bet_and_fold_to_three_bet(self):
        """Hero calls an open raise then folds to the 3-bet."""
        text = (
            "Winamax Poker - CashGame - HandId: #4000000001-1 - Hold'em no limit (5/10) - 2024/06/03 20:00:00 CET\n"
            "Table: 'Iowa' 6-max Seat #6 is the button\n"
            "Seat 4: Hero (500)\n"
            "Seat 5: Villain1 (320)\n"
            "Seat 6: Villain2 (410)\n"
            "*** PRE-FLOP ***\n"
            "Villain1 raises 20 to 30\n"
            "Villain2 raises 60 to 90\n"
            "Hero calls 60\n"
            "Villain1 folds\n"
            "Villain2 folds\n"
            "Hero folds\n"
            "*** SUMMARY ***\n"
            "Total pot 90 | Rake 4\n"
        )
        hands = WinamaxHandParser().parse(text)
        hero = PlayerTracker().stats_for("Hero", hands)
        self.assertEqual(hero.three_bet, 0.0)
        self.assertEqual(hero.fold_to_three_bet, 100.0)
        villain2 = PlayerTracker().stats_for("Villain2", hands)
        self.assertEqual(villain2.three_bet, 100.0)


if __name__ == "__main__":
    unittest.main()
