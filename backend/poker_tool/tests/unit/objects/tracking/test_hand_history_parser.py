"""
Unit tests for the Winamax hand history parser.
"""

import unittest

from poker_tool.objects.tracking.hand_history_parser import WinamaxHandParser

SAMPLE_HISTORY = """Winamax Poker - CashGame - HandId: #1000000001-1 - Hold'em no limit (5/10) - 2024/06/01 20:00:00 CET
Table: 'Iowa' 6-max Seat #2 is the button
Seat 1: Hero (500)
Seat 2: Villain1 (320)
Seat 3: Villain2 (410)
*** HOLE CARDS ***
Dealt to Hero [Ah Kd]
*** PRE-FLOP ***
Villain2 folds
Hero raises 15 to 30
Villain1 calls 20
*** FLOP *** [2h 7c Qd]
Villain1 checks
Hero bets 45
Villain1 calls 45
*** TURN *** [2h 7c Qd] [5s]
Villain1 checks
Hero bets 120
Villain1 folds
*** SHOW DOWN ***
*** SUMMARY ***
Total pot 195 | Rake 9.75
Seat 1: Hero won (185.25)
Board [2h 7c Qd 5s]
Winamax Poker - CashGame - HandId: #1000000002-1 - Hold'em no limit (5/10) - 2024/06/01 20:05:00 CET
Table: 'Iowa' 6-max Seat #2 is the button
Seat 1: Hero (685.25)
Seat 2: Villain1 (290)
Seat 3: Villain2 (410)
*** HOLE CARDS ***
Dealt to Hero [9c 8c]
*** PRE-FLOP ***
Villain2 calls 10
Hero calls 10
Villain1 calls 10
*** FLOP *** [2h 7c Qd]
Villain1 checks
Villain2 checks
Hero checks
*** TURN *** [2h 7c Qd] [5s]
Villain1 bets 30
Villain2 folds
Hero folds
*** RIVER *** [2h 7c Qd] [5s] [Jh]
*** SHOW DOWN ***
*** SUMMARY ***
Total pot 60 | Rake 3
Seat 2: Villain1 showed [Qh 8c] and won (57)
Board [2h 7c Qd 5s Jh]
"""


class TestWinamaxHandParser(unittest.TestCase):
    """Tests for WinamaxHandParser."""

    def setUp(self):
        """Parse the sample history once per test."""
        self.hands = WinamaxHandParser().parse(SAMPLE_HISTORY)

    def test_parses_every_hand_in_file(self):
        """A file containing two hands yields two parsed hands."""
        self.assertEqual(len(self.hands), 2)
        self.assertEqual(self.hands[0].hand_id, "1000000001")
        self.assertEqual(self.hands[1].hand_id, "1000000002")

    def test_parses_header_fields(self):
        """Hand id, table and blinds come from the header line."""
        hand = self.hands[0]
        self.assertEqual(hand.table, "Iowa")
        self.assertEqual(hand.small_blind, 5.0)
        self.assertEqual(hand.big_blind, 10.0)

    def test_parses_seated_players(self):
        """Seat lines give the player names."""
        self.assertEqual(self.hands[0].players, ("Hero", "Villain1", "Villain2"))

    def test_parses_actions_per_street(self):
        """Actions are parsed with normalized verbs and streets."""
        hand = self.hands[0]
        preflop = [a for a in hand.actions if a.street == "PREFLOP"]
        self.assertEqual(
            [(a.player, a.verb) for a in preflop],
            [("Villain2", "fold"), ("Hero", "raise"), ("Villain1", "call")],
        )
        self.assertEqual(preflop[1].amount, 30.0)
        flop = [a for a in hand.actions if a.street == "FLOP"]
        self.assertEqual(
            [(a.player, a.verb) for a in flop],
            [("Villain1", "check"), ("Hero", "bet"), ("Villain1", "call")],
        )

    def test_ignores_non_action_lines(self):
        """'Dealt to ...' and board lines are not actions."""
        verbs = {a.verb for a in self.hands[0].actions}
        self.assertNotIn("dealt", verbs)
        self.assertEqual(len(self.hands[0].actions), 9)

    def test_parses_winnings_from_summary(self):
        """Summary 'won' lines give per-player winnings."""
        self.assertEqual(self.hands[0].winnings, {"Hero": 185.25})
        self.assertEqual(self.hands[1].winnings, {"Villain1": 57.0})
        self.assertEqual(self.hands[1].winnings_for("Hero"), 0.0)

    def test_parses_winnings_without_parentheses_and_with_hand_description(self):
        """Summary lines like 'and won 3370 with One pair : 2' give winnings."""
        text = (
            "Winamax Poker - CashGame - HandId: #2000000001-1 - Hold'em no limit (5/10) - 2024/06/02 20:00:00 CET\n"
            "Table: 'Iowa' 6-max Seat #1 is the button\n"
            "Seat 1: LeL0be (500)\n"
            "Seat 5: JeanManchsec (320)\n"
            "*** PRE-FLOP ***\n"
            "JeanManchsec calls 10\n"
            "LeL0be raises 20 to 30\n"
            "JeanManchsec calls 20\n"
            "*** SUMMARY ***\n"
            "Total pot 3370 | No rake\n"
            "Board: [2d 8d 5c Ah 2c]\n"
            "Seat 1: LeL0be (small blind) showed [Kc Th] and won 3370 with One pair : 2\n"
            "Seat 5: JeanManchsec showed [Jd Td] and lost with One pair : 2\n"
        )
        hands = WinamaxHandParser().parse(text)
        self.assertEqual(len(hands), 1)
        self.assertEqual(hands[0].winnings, {"LeL0be": 3370.0})
        self.assertEqual(hands[0].winnings_for("leL0be"), 3370.0)
        self.assertEqual(hands[0].winnings_for("JeanManchsec"), 0.0)

    def test_parses_seats_button_and_table_size(self):
        """Seat numbers, button seat and table size come from the header."""
        hand = self.hands[0]
        self.assertEqual(hand.table_size, 6)
        self.assertEqual(hand.button_seat, 2)
        self.assertEqual(hand.seat_of("Hero"), 1)
        self.assertEqual(hand.seat_of("villain2"), 3)
        self.assertIsNone(hand.seat_of("Nobody"))
        # Seat 1 with button on seat 2 at a 6-max table is the cutoff.
        self.assertEqual(hand.position_offset("Hero"), 4)
        self.assertEqual(hand.position_offset("Villain1"), 5)

    def test_parses_showed_players_from_summary(self):
        """Players who showed cards at showdown are recorded."""
        self.assertTrue(self.hands[1].showed("Villain1"))
        self.assertFalse(self.hands[1].showed("Hero"))
        self.assertFalse(self.hands[0].showed("Hero"))

    def test_parses_tournament_level_blinds(self):
        """Tournament headers expose blinds via the Level clause."""
        text = (
            'Winamax Poker - Tournament "Sunday" buy-in 1+0.10 - Level III (25/50, ante 0) - HandId: #42-1\n'
            "Table: 'T1' 9-max Seat #1 is the button\n"
            "Seat 1: Hero (1000)\n"
            "*** PRE-FLOP ***\n"
            "Hero folds\n"
            "*** SUMMARY ***\n"
            "Total pot 50 | Rake 0\n"
        )
        hands = WinamaxHandParser().parse(text)
        self.assertEqual(len(hands), 1)
        self.assertEqual(hands[0].big_blind, 50.0)

    def test_empty_text_yields_no_hands(self):
        """Empty input yields an empty list."""
        self.assertEqual(WinamaxHandParser().parse(""), [])
        self.assertEqual(WinamaxHandParser().parse("not a hand history\n"), [])

    def test_case_insensitive_player_lookup(self):
        """has_player / actions_for / winnings_for are case-insensitive."""
        hand = self.hands[0]
        self.assertTrue(hand.has_player("hero"))
        self.assertFalse(hand.has_player("Nobody"))
        self.assertEqual(len(hand.actions_for("HERO")), 3)
        self.assertEqual(hand.winnings_for("hErO"), 185.25)

    def test_invested_and_net_on_sample_hands(self):
        """Invested is rebuilt from action amounts; net = winnings - invested."""
        first, second = self.hands
        # Hero: raise to 30 + bet 45 + bet 120 = 195 invested, won 185.25.
        self.assertAlmostEqual(first.invested_for("Hero"), 195.0)
        self.assertAlmostEqual(first.net_for("Hero"), 185.25 - 195.0)
        # Hero: called 10 and folded on the turn.
        self.assertAlmostEqual(second.invested_for("Hero"), 10.0)
        self.assertAlmostEqual(second.net_for("Hero"), -10.0)
        # Villain1: call 20 + call 45 on hand 1, call 10 + bet 30 on hand 2.
        self.assertAlmostEqual(first.invested_for("Villain1"), 65.0)
        self.assertAlmostEqual(first.net_for("Villain1"), -65.0)
        self.assertAlmostEqual(second.invested_for("Villain1"), 40.0)
        self.assertAlmostEqual(second.net_for("Villain1"), 17.0)

    def test_invested_counts_only_the_marginal_part_of_a_raise(self):
        """A raise 'to X' after a blind post invests X minus what was already in."""
        text = (
            "Winamax Poker - CashGame - HandId: #3000000001-1 - Hold'em no limit (5/10) - 2024/06/02 20:00:00 CET\n"
            "Table: 'Iowa' 6-max Seat #1 is the button\n"
            "Seat 4: Hero (500)\n"
            "Seat 5: Villain1 (320)\n"
            "*** PRE-FLOP ***\n"
            "Hero posts small blind 5\n"
            "Villain1 posts big blind 10\n"
            "Hero raises 20 to 30\n"
            "Villain1 folds\n"
            "*** SUMMARY ***\n"
            "Total pot 30 | Rake 1\n"
            "Seat 4: Hero won (29)\n"
        )
        hand = WinamaxHandParser().parse(text)[0]
        # Hero invested 30 total (5 posted + 25 marginal on the raise), not 5 + 30.
        self.assertAlmostEqual(hand.invested_for("Hero"), 30.0)
        self.assertAlmostEqual(hand.net_for("Hero"), 29.0 - 30.0)
        self.assertAlmostEqual(hand.invested_for("Villain1"), 10.0)
        self.assertAlmostEqual(hand.net_for("Villain1"), -10.0)


if __name__ == "__main__":
    unittest.main()
