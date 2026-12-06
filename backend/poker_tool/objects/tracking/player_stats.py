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
    ):
        self._player = player
        self._hands_played = hands_played
        self._vpip = vpip
        self._pfr = pfr
        self._aggression_factor = aggression_factor
        self._total_won = total_won
        self._winrate_bb_per_100 = winrate_bb_per_100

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
            )
        )
