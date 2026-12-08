"""
Player tracker: aggregates tracking stats over parsed hands (Elegant Objects).

Pure domain object: computes VPIP, PFR, aggression factor and winrate
from WinamaxHand objects. No I/O.
"""

from collections.abc import Iterable

from .player_stats import PlayerStats
from .winamax_hand import WinamaxHand

_POSTFLOP_STREETS = ("FLOP", "TURN", "RIVER")


def _hand_sort_key(hand: WinamaxHand) -> tuple:
    """Chronological sort key: timestamp first, then hand id."""
    hand_id = hand.hand_id
    numeric = int(hand_id) if hand_id.isdigit() else 0
    return (hand.played_at or "", hand_id.isdigit(), numeric, hand_id)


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
        hands_won = 0
        wtsd_count = 0
        w_sd_count = 0
        per_hand: list[tuple[WinamaxHand, float]] = []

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
            won = hand.winnings_for(player)
            total_won += won
            per_hand.append((hand, won))
            if won > 0:
                hands_won += 1
            if hand.went_to_showdown(player):
                wtsd_count += 1
                if won > 0:
                    w_sd_count += 1
            if hand.big_blind > 0:
                blinds_known = True
                bb_won += won / hand.big_blind

        if calls > 0:
            aggression_factor: float | None = aggressive / calls
        else:
            aggression_factor = None if aggressive > 0 else 0.0
        winrate = bb_won / total * 100 if blinds_known else None
        wtsd = 100.0 * wtsd_count / total
        w_sd = 100.0 * w_sd_count / wtsd_count if wtsd_count > 0 else None

        timeline: list[dict] = []
        cumulative = 0.0
        for hand, won in sorted(per_hand, key=lambda item: _hand_sort_key(item[0])):
            cumulative += won
            timeline.append(
                {
                    "hand_id": hand.hand_id,
                    "played_at": hand.played_at,
                    "won": won,
                    "cumulative": cumulative,
                }
            )

        return PlayerStats(
            player=player,
            hands_played=total,
            vpip=100.0 * vpip_count / total,
            pfr=100.0 * pfr_count / total,
            aggression_factor=aggression_factor,
            total_won=total_won,
            winrate_bb_per_100=winrate,
            hands_won=hands_won,
            winrate_hands_percent=100.0 * hands_won / total,
            avg_won_per_hand=total_won / total,
            biggest_win=max((won for _, won in per_hand), default=0.0),
            wtsd_percent=wtsd,
            w_sd_percent=w_sd,
            winnings_timeline=timeline,
        )
