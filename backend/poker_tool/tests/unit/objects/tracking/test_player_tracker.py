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
        """Hero's net is -19.75 chips (195 invested and 185.25 won on hand 1, 10 lost on hand 2)."""
        self.assertAlmostEqual(self.hero.total_won, -19.75)
        self.assertAlmostEqual(self.hero.winrate_bb_per_100, -19.75 / 10 / 2 * 100)

    def test_villain_stats(self):
        """Villain1 called preflop twice, called once and bet once post-flop."""
        villain = PlayerTracker().stats_for("Villain1", self.hands)
        self.assertEqual(villain.hands_played, 2)
        self.assertEqual(villain.vpip, 100.0)
        self.assertEqual(villain.pfr, 0.0)
        self.assertAlmostEqual(villain.aggression_factor, 1.0)
        self.assertAlmostEqual(villain.total_won, -48.0)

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
                "total_won": -19.75,
                "winrate_bb_per_100": -98.75,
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

    def test_fold_to_three_bet_counts_calls_as_opportunities(self):
        """Calling a 3-bet is an opportunity too: fold to 3-bet is 0%, not 100%."""
        text = (
            "Winamax Poker - CashGame - HandId: #4000000010-1 - Hold'em no limit (5/10) - 2024/06/03 21:00:00 CET\n"
            "Table: 'Iowa' 6-max Seat #6 is the button\n"
            "Seat 4: Hero (500)\n"
            "Seat 5: Villain1 (320)\n"
            "Seat 6: Villain2 (410)\n"
            "*** PRE-FLOP ***\n"
            "Villain1 raises 20 to 30\n"
            "Villain2 raises 60 to 90\n"
            "Hero calls 80\n"
            "Villain1 folds\n"
            "*** FLOP *** [2h 7c Qd]\n"
            "Hero checks\n"
            "Villain2 bets 100\n"
            "Hero folds\n"
            "*** SUMMARY ***\n"
            "Total pot 270 | Rake 13\n"
        )
        hands = WinamaxHandParser().parse(text)
        hero = PlayerTracker().stats_for("Hero", hands)
        self.assertEqual(hero.fold_to_three_bet, 0.0)

    def test_fold_to_three_bet_mixed_fold_and_call(self):
        """One fold to 3-bet and one call to 3-bet give 50%, not 100%."""
        hand_template = (
            "Winamax Poker - CashGame - HandId: #{hand_id}-1 - Hold'em no limit (5/10) - 2024/06/03 21:00:00 CET\n"
            "Table: 'Iowa' 6-max Seat #6 is the button\n"
            "Seat 4: Hero (500)\n"
            "Seat 5: Villain1 (320)\n"
            "Seat 6: Villain2 (410)\n"
            "*** PRE-FLOP ***\n"
            "Villain1 raises 20 to 30\n"
            "Hero calls 20\n"
            "Villain2 raises 60 to 90\n"
            "Hero {response}\n"
            "*** SUMMARY ***\n"
            "Total pot 90 | Rake 4\n"
        )
        text = hand_template.format(hand_id=4000000011, response="folds") + hand_template.format(
            hand_id=4000000012, response="calls 60"
        )
        hands = WinamaxHandParser().parse(text)
        hero = PlayerTracker().stats_for("Hero", hands)
        self.assertEqual(hero.fold_to_three_bet, 50.0)

    def test_fold_to_cbet_counts_calls_as_opportunities(self):
        """Calling a c-bet is an opportunity: fold to c-bet 0% (fold) / 50% mixed, not 100%."""
        hand_template = (
            "Winamax Poker - CashGame - HandId: #{hand_id}-1 - Hold'em no limit (5/10) - 2024/06/03 21:10:00 CET\n"
            "Table: 'Iowa' 6-max Seat #6 is the button\n"
            "Seat 4: Hero (500)\n"
            "Seat 5: Villain1 (320)\n"
            "Seat 6: Villain2 (410)\n"
            "*** PRE-FLOP ***\n"
            "Villain1 raises 20 to 30\n"
            "Hero calls 20\n"
            "*** FLOP *** [2h 7c Qd]\n"
            "Villain1 bets 45\n"
            "Hero {response}\n"
            "*** SUMMARY ***\n"
            "Total pot 120 | Rake 6\n"
        )
        text = hand_template.format(hand_id=4000000013, response="folds") + hand_template.format(
            hand_id=4000000014, response="calls 45"
        )
        hands = WinamaxHandParser().parse(text)
        hero = PlayerTracker().stats_for("Hero", hands)
        self.assertEqual(hero.fold_to_cbet, 50.0)
        self.assertEqual(hero.cbet, None)

    def test_vpip_pfr_counted_once_per_hand(self):
        """A player who raises then calls a 3-bet has VPIP/PFR of 100%, not 200%."""
        text = (
            "Winamax Poker - CashGame - HandId: #4000000002-1 - Hold'em no limit (5/10) - 2024/06/03 20:10:00 CET\n"
            "Table: 'Iowa' 6-max Seat #6 is the button\n"
            "Seat 4: Hero (500)\n"
            "Seat 5: Villain1 (320)\n"
            "Seat 6: Villain2 (410)\n"
            "*** PRE-FLOP ***\n"
            "Villain1 raises 20 to 30\n"
            "Hero raises 60 to 90\n"
            "Villain1 calls 60\n"
            "*** SUMMARY ***\n"
            "Total pot 270 | Rake 13\n"
        )
        hands = WinamaxHandParser().parse(text)
        hero = PlayerTracker().stats_for("Hero", hands)
        self.assertEqual(hero.hands_played, 1)
        self.assertEqual(hero.vpip, 100.0)
        self.assertEqual(hero.pfr, 100.0)
        self.assertEqual(hero.three_bet, 100.0)

    def test_three_bet_opportunity_counted_when_folding_to_open_raise(self):
        """Folding to an open raise is a 3-bet opportunity (3-bet% = 0/1)."""
        text = (
            "Winamax Poker - CashGame - HandId: #4000000003-1 - Hold'em no limit (5/10) - 2024/06/03 20:20:00 CET\n"
            "Table: 'Iowa' 6-max Seat #6 is the button\n"
            "Seat 4: Hero (500)\n"
            "Seat 5: Villain1 (320)\n"
            "Seat 6: Villain2 (410)\n"
            "*** PRE-FLOP ***\n"
            "Villain1 raises 20 to 30\n"
            "Hero folds\n"
            "*** SUMMARY ***\n"
            "Total pot 30 | Rake 1\n"
        )
        hands = WinamaxHandParser().parse(text)
        hero = PlayerTracker().stats_for("Hero", hands)
        self.assertEqual(hero.three_bet, 0.0)
        self.assertIsNone(hero.fold_to_three_bet)

    def test_steal_uses_hands_from_steal_positions_as_denominator(self):
        """Steal% = steals / hands played from SB/BTN/CO, not / total hands."""
        base = (
            "Winamax Poker - CashGame - HandId: #{hand_id}-1 - Hold'em no limit (5/10) - 2024/06/03 20:00:00 CET\n"
            "Table: 'Iowa' 6-max Seat #{button} is the button\n"
            "Seat 1: Hero (500)\n"
            "Seat 2: Villain1 (320)\n"
            "Seat 3: Villain2 (410)\n"
            "Seat 4: Villain3 (410)\n"
            "Seat 5: Villain4 (410)\n"
            "Seat 6: Villain5 (410)\n"
            "*** PRE-FLOP ***\n"
            "{action}\n"
            "*** SUMMARY ***\n"
            "Total pot 10 | Rake 0\n"
        )
        # Hand 1: button seat 6 -> Hero (seat 1) is the small blind, Hero opens (steal).
        # Hand 2: button seat 4 -> Hero (seat 1) is early position (not a steal seat), Hero folds.
        text = base.format(hand_id=4000000004, button=6, action="Hero raises 20 to 30") + base.format(
            hand_id=4000000005, button=4, action="Hero folds"
        )
        hands = WinamaxHandParser().parse(text)
        hero = PlayerTracker().stats_for("Hero", hands)
        self.assertEqual(hero.hands_played, 2)
        self.assertEqual(hero.steal, 100.0)

    def test_winrate_uses_net_result_and_known_blinds_only(self):
        """Losses are subtracted and hands without blinds are excluded from the winrate."""
        with_blinds = (
            "Winamax Poker - CashGame - HandId: #4000000006-1 - Hold'em no limit (5/10) - 2024/06/03 20:30:00 CET\n"
            "Table: 'Iowa' 6-max Seat #6 is the button\n"
            "Seat 4: Hero (500)\n"
            "Seat 5: Villain1 (320)\n"
            "*** PRE-FLOP ***\n"
            "Hero raises 20 to 30\n"
            "Villain1 calls 20\n"
            "*** FLOP *** [2h 7c Qd]\n"
            "Villain1 checks\n"
            "Hero bets 45\n"
            "Villain1 folds\n"
            "*** SUMMARY ***\n"
            "Total pot 75 | Rake 3\n"
            "Seat 4: Hero won (72)\n"
        )
        without_blinds = (
            "Winamax Poker - CashGame - HandId: #4000000007-1 - Hold'em no limit - 2024/06/03 20:40:00 CET\n"
            "Table: 'Iowa' 6-max Seat #6 is the button\n"
            "Seat 4: Hero (500)\n"
            "Seat 5: Villain1 (320)\n"
            "*** PRE-FLOP ***\n"
            "Hero folds\n"
            "*** SUMMARY ***\n"
            "Total pot 0 | Rake 0\n"
        )
        hands = WinamaxHandParser().parse(with_blinds + without_blinds)
        hero = PlayerTracker().stats_for("Hero", hands)
        # Hand 1 net: 72 won - 75 invested = -3. Hand 2 net: 0 (no blinds parsed -> no bb).
        self.assertAlmostEqual(hero.total_won, -3.0)
        self.assertAlmostEqual(hero.winrate_bb_per_100, -3.0 / 10 * 100)


if __name__ == "__main__":
    unittest.main()
