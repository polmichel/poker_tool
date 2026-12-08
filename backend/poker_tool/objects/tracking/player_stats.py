"""
Immutable player tracking stats value object (Elegant Objects).
"""


class PlayerStats:
    """Aggregated tracking statistics for one player over a set of hands."""

    def __init__(
        self,
        player: str,
        hands_played: int = 0,
        vpip: float = 0.0,
        pfr: float = 0.0,
        aggression_factor: float | None = None,
        total_won: float = 0.0,
        winrate_bb_per_100: float | None = None,
        hands_won: int = 0,
        winrate_hands_percent: float = 0.0,
        avg_won_per_hand: float = 0.0,
        biggest_win: float = 0.0,
        wtsd_percent: float | None = None,
        w_sd_percent: float | None = None,
        winnings_timeline: list[dict] | None = None,
    ):
        self._player = player
        self._hands_played = hands_played
        self._vpip = vpip
        self._pfr = pfr
        self._aggression_factor = aggression_factor
        self._total_won = total_won
        self._winrate_bb_per_100 = winrate_bb_per_100
        self._hands_won = hands_won
        self._winrate_hands_percent = winrate_hands_percent
        self._avg_won_per_hand = avg_won_per_hand
        self._biggest_win = biggest_win
        self._wtsd_percent = wtsd_percent
        self._w_sd_percent = w_sd_percent
        self._winnings_timeline = list(winnings_timeline) if winnings_timeline else []

    @property
    def player(self) -> str:
        """Player name."""
        return self._player

    @property
    def hands_played(self) -> int:
        """Number of hands the player was dealt."""
        return self._hands_played

    @property
    def vpip(self) -> float:
        """Voluntarily put money in pot, in percent (0-100)."""
        return self._vpip

    @property
    def pfr(self) -> float:
        """Pre-flop raise, in percent (0-100)."""
        return self._pfr

    @property
    def aggression_factor(self) -> float | None:
        """Post-flop (bets+raises)/calls; None when undefined (infinite)."""
        return self._aggression_factor

    @property
    def total_won(self) -> float:
        """Total chips won."""
        return self._total_won

    @property
    def winrate_bb_per_100(self) -> float | None:
        """Net winrate in big blinds per 100 hands; None if blinds unknown."""
        return self._winrate_bb_per_100

    @property
    def hands_won(self) -> int:
        """Number of hands the player won."""
        return self._hands_won

    @property
    def winrate_hands_percent(self) -> float:
        """Percentage of played hands won (0-100)."""
        return self._winrate_hands_percent

    @property
    def avg_won_per_hand(self) -> float:
        """Average chips won per played hand."""
        return self._avg_won_per_hand

    @property
    def biggest_win(self) -> float:
        """Largest single-hand win."""
        return self._biggest_win

    @property
    def wtsd_percent(self) -> float | None:
        """Went to showdown, in percent (0-100)."""
        return self._wtsd_percent

    @property
    def w_sd_percent(self) -> float | None:
        """Won at showdown, in percent of showdowns; None if never shown down."""
        return self._w_sd_percent

    @property
    def winnings_timeline(self) -> list[dict]:
        """Per-hand winnings in chronological order, with cumulative total."""
        return [dict(point) for point in self._winnings_timeline]

    def to_dict(self) -> dict:
        """Serialize to a JSON-safe dictionary."""
        return {
            "player": self._player,
            "hands_played": self._hands_played,
            "vpip": round(self._vpip, 1),
            "pfr": round(self._pfr, 1),
            "aggression_factor": round(self._aggression_factor, 2) if self._aggression_factor is not None else None,
            "total_won": round(self._total_won, 2),
            "winrate_bb_per_100": round(self._winrate_bb_per_100, 2) if self._winrate_bb_per_100 is not None else None,
            "hands_won": self._hands_won,
            "winrate_hands_percent": round(self._winrate_hands_percent, 1),
            "avg_won_per_hand": round(self._avg_won_per_hand, 2),
            "biggest_win": round(self._biggest_win, 2),
            "wtsd_percent": round(self._wtsd_percent, 1) if self._wtsd_percent is not None else None,
            "w_sd_percent": round(self._w_sd_percent, 1) if self._w_sd_percent is not None else None,
            "winnings_timeline": [
                {
                    "hand_id": point["hand_id"],
                    "played_at": point.get("played_at"),
                    "won": round(point["won"], 2),
                    "cumulative": round(point["cumulative"], 2),
                }
                for point in self._winnings_timeline
            ],
        }

    def __eq__(self, other: object) -> bool:
        """Equality comparison."""
        if not isinstance(other, PlayerStats):
            return False
        return (
            self._player == other._player
            and self._hands_played == other._hands_played
            and self._vpip == other._vpip
            and self._pfr == other._pfr
            and self._aggression_factor == other._aggression_factor
            and self._total_won == other._total_won
            and self._winrate_bb_per_100 == other._winrate_bb_per_100
            and self._hands_won == other._hands_won
            and self._winrate_hands_percent == other._winrate_hands_percent
            and self._avg_won_per_hand == other._avg_won_per_hand
            and self._biggest_win == other._biggest_win
            and self._wtsd_percent == other._wtsd_percent
            and self._w_sd_percent == other._w_sd_percent
            and self._winnings_timeline == other._winnings_timeline
        )

    def __hash__(self) -> int:
        """Hash for use in sets/dicts."""
        return hash(
            (
                self._player,
                self._hands_played,
                self._vpip,
                self._pfr,
                self._aggression_factor,
                self._total_won,
                self._winrate_bb_per_100,
                self._hands_won,
                self._winrate_hands_percent,
                self._avg_won_per_hand,
                self._biggest_win,
                self._wtsd_percent,
                self._w_sd_percent,
            )
        )
