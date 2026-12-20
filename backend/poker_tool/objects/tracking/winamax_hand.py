"""
Immutable value objects for a parsed Winamax hand (Elegant Objects).
"""


class PlayerAction:
    """One action performed by a player during a street of a hand."""

    def __init__(self, player: str, street: str, verb: str, amount: float | None = None):
        self._player = player
        self._street = street
        self._verb = verb
        self._amount = amount

    @property
    def player(self) -> str:
        """Name of the player who performed the action."""
        return self._player

    @property
    def street(self) -> str:
        """Street of the action (PREFLOP, FLOP, TURN, RIVER)."""
        return self._street

    @property
    def verb(self) -> str:
        """Normalized verb (fold, check, call, bet, raise, post)."""
        return self._verb

    @property
    def amount(self) -> float | None:
        """Amount involved in the action, if any."""
        return self._amount

    def __eq__(self, other: object) -> bool:
        """Equality comparison."""
        if not isinstance(other, PlayerAction):
            return False
        return (
            self._player == other._player
            and self._street == other._street
            and self._verb == other._verb
            and self._amount == other._amount
        )

    def __hash__(self) -> int:
        """Hash for use in sets/dicts."""
        return hash((self._player, self._street, self._verb, self._amount))


class WinamaxHand:
    """Immutable parsed Winamax hand."""

    def __init__(
        self,
        hand_id: str,
        table: str,
        small_blind: float,
        big_blind: float,
        players: list[str],
        actions: list[PlayerAction],
        winnings: dict[str, float],
        table_size: int = 0,
        button_seat: int | None = None,
        seats: dict[str, int] | None = None,
        showed_players: list[str] | None = None,
    ):
        self._hand_id = hand_id
        self._table = table
        self._table_size = table_size
        self._button_seat = button_seat
        self._small_blind = small_blind
        self._big_blind = big_blind
        self._players = tuple(players)
        self._seats = dict(seats or {})
        self._actions = tuple(actions)
        self._winnings = dict(winnings)
        self._showed_players = tuple(showed_players or [])

    @property
    def hand_id(self) -> str:
        """Winamax hand identifier."""
        return self._hand_id

    @property
    def table(self) -> str:
        """Table name."""
        return self._table

    @property
    def table_size(self) -> int:
        """Number of seats at the table (0 if unknown)."""
        return self._table_size

    @property
    def button_seat(self) -> int | None:
        """Seat number of the button, if known."""
        return self._button_seat

    @property
    def small_blind(self) -> float:
        """Small blind amount."""
        return self._small_blind

    @property
    def big_blind(self) -> float:
        """Big blind amount."""
        return self._big_blind

    @property
    def players(self) -> tuple[str, ...]:
        """Names of the seated players."""
        return self._players

    @property
    def actions(self) -> tuple[PlayerAction, ...]:
        """All actions of the hand, in order."""
        return self._actions

    @property
    def winnings(self) -> dict[str, float]:
        """Chips won per player at showdown/summary."""
        return dict(self._winnings)

    def has_player(self, player: str) -> bool:
        """Whether the player was seated in this hand (case-insensitive)."""
        needle = player.strip().lower()
        return any(p.lower() == needle for p in self._players)

    def actions_for(self, player: str) -> tuple[PlayerAction, ...]:
        """All actions of the given player (case-insensitive)."""
        needle = player.strip().lower()
        return tuple(a for a in self._actions if a.player.lower() == needle)

    def winnings_for(self, player: str) -> float:
        """Chips won by the given player in this hand (0 if none)."""
        needle = player.strip().lower()
        for name, amount in self._winnings.items():
            if name.lower() == needle:
                return amount
        return 0.0

    def seat_of(self, player: str) -> int | None:
        """Seat number of the player, if known (case-insensitive)."""
        needle = player.strip().lower()
        for name, seat in self._seats.items():
            if name.lower() == needle:
                return seat
        return None

    def showed(self, player: str) -> bool:
        """Whether the player showed cards at showdown (case-insensitive)."""
        needle = player.strip().lower()
        return any(p.lower() == needle for p in self._showed_players)

    def position_offset(self, player: str) -> int | None:
        """Position relative to the button: 0=SB, 1=BB, last=button."""
        seat = self.seat_of(player)
        if seat is None or self._button_seat is None or self._table_size <= 0:
            return None
        return (seat - self._button_seat - 1) % self._table_size
