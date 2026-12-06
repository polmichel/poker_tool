"""
Player tracker: aggregates tracking stats over parsed hands (Elegant Objects).

Pure domain object: computes VPIP, PFR, aggression factor and winrate
from WinamaxHand objects. No I/O.
"""

from collections.abc import Iterable

from .player_stats import PlayerStats
from .winamax_hand import WinamaxHand

_POSTFLOP_STREETS = ("FLOP", "TURN", "RIVER")


class PlayerTracker:
    """Compute per-player statistics from a collection of hands."""

    def stats_for(self, player: str, hands: Iterable[WinamaxHand]) -> PlayerStats:
        """Aggregate the tracking stats of one player over the given hands."""
        played = [h for h in hands if h.has_player(player)]
        total = len(played)
        if total == 0:
            return PlayerStats(player=player)

        vpip_count = 0
        pfr_count = 0
        aggressive = 0
        calls = 0
        total_won = 0.0
        bb_won = 0.0
        blinds_known = False

        for hand in played:
            for action in hand.actions_for(player):
                if action.street == "PREFLOP":
                    if action.verb in ("call", "bet", "raise"):
                        vpip_count += 1
                    if action.verb == "raise":
                        pfr_count += 1
                elif action.street in _POSTFLOP_STREETS:
                    if action.verb in ("bet", "raise"):
                        aggressive += 1
                    elif action.verb == "call":
                        calls += 1
            total_won += hand.winnings_for(player)
            if hand.big_blind > 0:
                blinds_known = True
                bb_won += hand.winnings_for(player) / hand.big_blind

        if calls > 0:
            aggression_factor: float | None = aggressive / calls
        else:
            aggression_factor = None if aggressive > 0 else 0.0
        winrate = bb_won / total * 100 if blinds_known else None

        return PlayerStats(
            player=player,
            hands_played=total,
            vpip=100.0 * vpip_count / total,
            pfr=100.0 * pfr_count / total,
            aggression_factor=aggression_factor,
            total_won=total_won,
            winrate_bb_per_100=winrate,
        )
