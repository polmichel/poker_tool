"""
Player tracking use case (Elegant Objects).

Encapsulates: reading raw hand histories through the HandHistorySource
port, parsing them into WinamaxHand objects and aggregating per-player
stats with the PlayerTracker. The only injected dependency is the port.
"""

from ..interfaces.hand_history_source import HandHistorySource
from ..objects.tracking.hand_history_parser import WinamaxHandParser
from ..objects.tracking.player_tracker import PlayerTracker
from ..objects.tracking.winamax_hand import WinamaxHand
from .errors import PlayerNotFound


class PlayerTracking:
    """Expose player tracking stats computed from local hand histories."""

    def __init__(self, source: HandHistorySource) -> None:
        self._source = source
        self._parser = WinamaxHandParser()

    def players(self) -> list[str]:
        """Return the sorted list of player names seen in the histories."""
        names: list[str] = []
        for hand in self._hands():
            for player in hand.players:
                if player not in names:
                    names.append(player)
        return sorted(names, key=str.lower)

    def stats(self, player: str) -> dict:
        """Return the tracking stats of one player.

        Raises PlayerNotFound if the player never appears in the histories.
        """
        stats = PlayerTracker().stats_for(player, self._hands())
        if stats.hands_played == 0:
            raise PlayerNotFound(player)
        return stats.to_dict()

    def _hands(self) -> list[WinamaxHand]:
        hands: list[WinamaxHand] = []
        for text in self._source.hand_histories():
            hands.extend(self._parser.parse(text))
        return hands
