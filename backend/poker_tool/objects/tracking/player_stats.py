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
        three_bet: float | None = None,
        fold_to_three_bet: float | None = None,
        cbet: float | None = None,
        fold_to_cbet: float | None = None,
        wtsd: float | None = None,
        won_at_showdown: float | None = None,
        steal: float | None = None,
    ):
        self._player = player
        self._hands_played = hands_played
        self._vpip = vpip
        self._pfr = pfr
        self._aggression_factor = aggression_factor
        self._total_won = total_won
        self._winrate_bb_per_100 = winrate_bb_per_100
        self._three_bet = three_bet
        self._fold_to_three_bet = fold_to_three_bet
        self._cbet = cbet
        self._fold_to_cbet = fold_to_cbet
        self._wtsd = wtsd
        self._won_at_showdown = won_at_showdown
        self._steal = steal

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
        """Net chips won (winnings minus chips invested)."""
        return self._total_won

    @property
    def winrate_bb_per_100(self) -> float | None:
        """Net winrate in big blinds per 100 hands; None if blinds unknown."""
        return self._winrate_bb_per_100

    @property
    def three_bet(self) -> float | None:
        """3-bet preflop percentage; None when never facing an open raise."""
        return self._three_bet

    @property
    def fold_to_three_bet(self) -> float | None:
        """Fold to a preflop 3-bet percentage; None when never facing one."""
        return self._fold_to_three_bet

    @property
    def cbet(self) -> float | None:
        """Flop continuation bet percentage as preflop aggressor."""
        return self._cbet

    @property
    def fold_to_cbet(self) -> float | None:
        """Fold to a flop c-bet percentage; None when never facing one."""
        return self._fold_to_cbet

    @property
    def wtsd(self) -> float | None:
        """Went to showdown percentage over all hands played."""
        return self._wtsd

    @property
    def won_at_showdown(self) -> float | None:
        """Won at showdown percentage; None when never went to showdown."""
        return self._won_at_showdown

    @property
    def steal(self) -> float | None:
        """Steal attempts over hands played from SB/BTN/CO; None if never in those seats."""
        return self._steal

    @staticmethod
    def _round(value: float | None, digits: int) -> float | None:
        return round(value, digits) if value is not None else None

    def to_dict(self) -> dict:
        """Serialize to a JSON-safe dictionary."""
        return {
            "player": self._player,
            "hands_played": self._hands_played,
            "vpip": round(self._vpip, 1),
            "pfr": round(self._pfr, 1),
            "aggression_factor": self._round(self._aggression_factor, 2),
            "total_won": round(self._total_won, 2),
            "winrate_bb_per_100": self._round(self._winrate_bb_per_100, 2),
            "three_bet": self._round(self._three_bet, 1),
            "fold_to_three_bet": self._round(self._fold_to_three_bet, 1),
            "cbet": self._round(self._cbet, 1),
            "fold_to_cbet": self._round(self._fold_to_cbet, 1),
            "wtsd": self._round(self._wtsd, 1),
            "won_at_showdown": self._round(self._won_at_showdown, 1),
            "steal": self._round(self._steal, 1),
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
            and self._three_bet == other._three_bet
            and self._fold_to_three_bet == other._fold_to_three_bet
            and self._cbet == other._cbet
            and self._fold_to_cbet == other._fold_to_cbet
            and self._wtsd == other._wtsd
            and self._won_at_showdown == other._won_at_showdown
            and self._steal == other._steal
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
                self._three_bet,
                self._fold_to_three_bet,
                self._cbet,
                self._fold_to_cbet,
                self._wtsd,
                self._won_at_showdown,
                self._steal,
            )
        )
