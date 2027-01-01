"""
Player tracker: aggregates tracking stats over parsed hands (Elegant Objects).

Pure domain object: computes VPIP, PFR, 3-bet, c-bet, WTSD, steal,
aggression factor, net result and winrate from WinamaxHand objects. No I/O.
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
        hands_with_blinds = 0
        three_bet_opp = 0
        three_bet_made = 0
        fold_to_3bet_opp = 0
        fold_to_3bet = 0
        cbet_opp = 0
        cbet_made = 0
        fold_to_cbet_opp = 0
        fold_to_cbet = 0
        wtsd_count = 0
        wsd_won = 0
        steal_opp = 0
        steal_count = 0

        for hand in played:
            player_preflop = hand.actions_for(player)
            if any(a.street == "PREFLOP" and a.verb in ("call", "bet", "raise") for a in player_preflop):
                vpip_count += 1
            if any(a.street == "PREFLOP" and a.verb == "raise" for a in player_preflop):
                pfr_count += 1
            for action in player_preflop:
                if action.street in _POSTFLOP_STREETS:
                    if action.verb in ("bet", "raise"):
                        aggressive += 1
                    elif action.verb == "call":
                        calls += 1
            total_won += hand.net_for(player)
            if hand.big_blind > 0:
                hands_with_blinds += 1
                bb_won += hand.net_for(player) / hand.big_blind

            preflop = [a for a in hand.actions if a.street == "PREFLOP"]
            raises = 0
            invested = False
            player_acted = False
            player_folded_preflop = False
            for action in preflop:
                is_player = action.player.strip().lower() == player.strip().lower()
                if action.verb == "raise":
                    if is_player:
                        if not player_acted and raises >= 1:
                            three_bet_opp += 1
                        if raises >= 1:
                            three_bet_made += 1
                        if raises == 0:
                            offset = hand.position_offset(player)
                            if (
                                offset is not None
                                and hand.table_size > 0
                                and offset
                                in (
                                    0,
                                    hand.table_size - 2,
                                    hand.table_size - 1,
                                )
                            ):
                                steal_count += 1
                        invested = True
                        player_acted = True
                    raises += 1
                elif is_player:
                    if action.verb in ("call", "bet"):
                        if not player_acted and raises >= 1:
                            three_bet_opp += 1
                        invested = True
                    elif action.verb == "fold":
                        if not player_acted and raises >= 1:
                            three_bet_opp += 1
                        if invested and raises >= 2:
                            fold_to_3bet_opp += 1
                            fold_to_3bet += 1
                        player_folded_preflop = True
                    player_acted = True
            if invested and not player_folded_preflop and raises >= 2:
                fold_to_3bet_opp += 1

            offset = hand.position_offset(player)
            if offset is not None and hand.table_size > 0 and offset in (0, hand.table_size - 2, hand.table_size - 1):
                steal_opp += 1

            last_raiser = next((a.player for a in reversed(preflop) if a.verb == "raise"), None)

            flop = [a for a in hand.actions if a.street == "FLOP"]
            if flop and last_raiser is not None:
                is_aggressor = last_raiser.strip().lower() == player.strip().lower()
                aggressor_flop = next(
                    (a for a in flop if a.player.strip().lower() == last_raiser.strip().lower()),
                    None,
                )
                if is_aggressor:
                    cbet_opp += 1
                    first = next(
                        (a for a in flop if a.player.strip().lower() == player.strip().lower()),
                        None,
                    )
                    if first is not None and first.verb == "bet":
                        cbet_made += 1
                elif aggressor_flop is not None and aggressor_flop.verb == "bet" and not player_folded_preflop:
                    fold_to_cbet_opp += 1
                    if any(a.verb == "fold" for a in flop if a.player.strip().lower() == player.strip().lower()):
                        fold_to_cbet += 1

            if hand.showed(player):
                wtsd_count += 1
                if hand.winnings_for(player) > 0:
                    wsd_won += 1

        if calls > 0:
            aggression_factor: float | None = aggressive / calls
        else:
            aggression_factor = None if aggressive > 0 else 0.0
        winrate = bb_won / hands_with_blinds * 100 if hands_with_blinds > 0 else None

        def percent(part: int, whole: int) -> float | None:
            return 100.0 * part / whole if whole > 0 else None

        return PlayerStats(
            player=player,
            hands_played=total,
            vpip=100.0 * vpip_count / total,
            pfr=100.0 * pfr_count / total,
            aggression_factor=aggression_factor,
            total_won=total_won,
            winrate_bb_per_100=winrate,
            three_bet=percent(three_bet_made, three_bet_opp),
            fold_to_three_bet=percent(fold_to_3bet, fold_to_3bet_opp),
            cbet=percent(cbet_made, cbet_opp),
            fold_to_cbet=percent(fold_to_cbet, fold_to_cbet_opp),
            wtsd=percent(wtsd_count, total),
            won_at_showdown=percent(wsd_won, wtsd_count),
            steal=percent(steal_count, steal_opp),
        )
