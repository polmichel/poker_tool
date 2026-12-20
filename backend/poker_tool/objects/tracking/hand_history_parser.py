"""
Parser for Winamax hand history text (Elegant Objects).

Pure domain object: no I/O. Turns the raw text of one hand history file
(which may contain several hands) into immutable WinamaxHand objects.
"""

import re

from .winamax_hand import PlayerAction, WinamaxHand

_HEADER_RE = re.compile(r"^Winamax Poker - .*HandId: #(?P<hand_id>\d+)")
_TABLE_RE = re.compile(r"^Table: '(?P<table>.*)'(?: (?P<size>\d+)-max)?(?:.*Seat #(?P<button>\d+) is the button)?\s*$")
_SEAT_RE = re.compile(r"^Seat (?P<seat>\d+): (?P<name>.+?) \([\d.,]+\)\s*$")
_BLIND_RE = re.compile(r"\((?P<sb>\d+(?:[.,]\d+)?)/(?P<bb>\d+(?:[.,]\d+)?)[^)]*\)")
_SUMMARY_SEAT_RE = re.compile(
    r"^Seat \d+: (?P<name>.+?)(?: \(.*?\))?(?: (?P<showed>showed) \[.*?\])?(?: and)? (?P<result>won|lost)"
    r"(?:\s*\(?(?P<amount>[\d.,]+)\)?)?(?:\s.*)?$"
)
_ACTION_RE = re.compile(
    r"^(?P<player>.+?) (?P<verb>folds|checks|calls [\d.,]+|bets [\d.,]+|raises [\d.,]+ to [\d.,]+|posts .+?)"
    r"(?: and is all-in)?\s*$"
)
_NUMBER_RE = re.compile(r"[\d.,]+")

_STREET_PREFIXES = (
    ("*** HOLE CARDS ***", "HOLE_CARDS"),
    ("*** PRE-FLOP ***", "PREFLOP"),
    ("*** FLOP ***", "FLOP"),
    ("*** TURN ***", "TURN"),
    ("*** RIVER ***", "RIVER"),
    ("*** SHOW DOWN ***", "SHOWDOWN"),
    ("*** SUMMARY ***", "SUMMARY"),
)

_ACTION_STREETS = ("PREFLOP", "FLOP", "TURN", "RIVER")


def _to_float(raw: str) -> float:
    return float(raw.replace(",", "."))


def _normalize_verb(verb: str) -> str:
    if verb.startswith("raises"):
        return "raise"
    if verb.startswith("calls"):
        return "call"
    if verb.startswith("bets"):
        return "bet"
    if verb.startswith("posts"):
        return "post"
    if verb == "folds":
        return "fold"
    if verb == "checks":
        return "check"
    return verb


def _verb_amount(verb: str, normalized: str) -> float | None:
    numbers = _NUMBER_RE.findall(verb)
    if not numbers:
        return None
    raw = numbers[-1] if normalized == "raise" else numbers[0]
    return _to_float(raw)


class WinamaxHandParser:
    """Parse Winamax hand history text into WinamaxHand objects."""

    def parse(self, text: str) -> list[WinamaxHand]:
        """Parse every hand contained in the given raw text."""
        hands: list[WinamaxHand] = []
        current: list[str] = []
        for line in text.splitlines():
            if _HEADER_RE.match(line.strip()):
                if current:
                    hand = self._parse_hand(current)
                    if hand is not None:
                        hands.append(hand)
                current = [line]
            elif current:
                current.append(line)
        if current:
            hand = self._parse_hand(current)
            if hand is not None:
                hands.append(hand)
        return hands

    def _parse_hand(self, lines: list[str]) -> WinamaxHand | None:
        header = lines[0].strip()
        header_match = _HEADER_RE.match(header)
        if not header_match:
            return None
        hand_id = header_match.group("hand_id")

        table = ""
        table_size = 0
        button_seat: int | None = None
        small_blind = 0.0
        big_blind = 0.0
        players: list[str] = []
        seats: dict[str, int] = {}
        actions: list[PlayerAction] = []
        winnings: dict[str, float] = {}
        showed: list[str] = []
        street: str | None = None

        blinds = _BLIND_RE.search(header)
        if blinds:
            small_blind = _to_float(blinds.group("sb"))
            big_blind = _to_float(blinds.group("bb"))

        for raw_line in lines[1:]:
            line = raw_line.strip()
            if not line:
                continue
            matched_street = None
            for prefix, name in _STREET_PREFIXES:
                if line.startswith(prefix):
                    matched_street = name
                    break
            if matched_street is not None:
                street = matched_street
                continue
            if street in _ACTION_STREETS:
                action = self._parse_action(line, street)
                if action is not None:
                    actions.append(action)
            elif street is None:
                table_match = _TABLE_RE.match(line)
                if table_match:
                    table = table_match.group("table")
                    if table_match.group("size"):
                        table_size = int(table_match.group("size"))
                    if table_match.group("button"):
                        button_seat = int(table_match.group("button"))
                    continue
                seat_match = _SEAT_RE.match(line)
                if seat_match:
                    players.append(seat_match.group("name"))
                    seats[seat_match.group("name")] = int(seat_match.group("seat"))
            elif street == "SUMMARY":
                summary_match = _SUMMARY_SEAT_RE.match(line)
                if summary_match:
                    if summary_match.group("showed"):
                        showed.append(summary_match.group("name"))
                    if summary_match.group("result") == "won":
                        amount = summary_match.group("amount")
                        if amount:
                            winnings[summary_match.group("name")] = _to_float(amount)

        return WinamaxHand(
            hand_id=hand_id,
            table=table,
            table_size=table_size,
            button_seat=button_seat,
            small_blind=small_blind,
            big_blind=big_blind,
            players=players,
            seats=seats,
            actions=actions,
            winnings=winnings,
            showed_players=showed,
        )

    def _parse_action(self, line: str, street: str) -> PlayerAction | None:
        match = _ACTION_RE.match(line)
        if not match:
            return None
        verb = _normalize_verb(match.group("verb"))
        return PlayerAction(
            player=match.group("player"),
            street=street,
            verb=verb,
            amount=_verb_amount(match.group("verb"), verb),
        )
