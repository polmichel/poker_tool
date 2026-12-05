#!/usr/bin/env python3
"""Audit the exact preflop equity table (data/equity_table.json).

Run from the backend/ directory:

    uv run python scripts/audit_equity_table.py

Checks performed:

1. Structural integrity: 169x169 entries, win+tie+lose == 100, symmetry
   A|B == reversed B|A, board counts are multiples of C(48,5).
2. Independent exact re-enumeration (all disjoint combo-pairs, all C(48,5)
   boards each, phevaluator engine) of a sample of pairings, compared against
   the shipped table. A shipped table generated with a single representative
   combo-pair per pairing shows deviations up to ~0.8 points here.
3. Reference values against literature (PokerStove/Equilab-class exact values):
   pairwise matchups and hand-vs-random equities aggregated from the table.

Exit code is 0 when everything is within tolerance, 1 otherwise.
"""

import json
import multiprocessing.pool
import os
import sys
from itertools import combinations
from multiprocessing import Pool

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from phevaluator import Card, evaluate_cards

from poker_tool.objects.equity import available_combos
from poker_tool.objects.hand import RANKS, generate_all_hands

SUITS = ["s", "h", "d", "c"]
CARD_IDS = {f"{r}{s}": int(Card(f"{r}{s}")) for r in RANKS for s in SUITS}
C48_5 = 1712304  # C(48, 5) boards per disjoint combo-pair

TABLE_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "equity_table.json")

# Sample of pairings re-enumerated exactly (includes rank-sharing and
# same-hand pairings, where suit symmetry does not hold).
SAMPLE_PAIRS = ["AA|22", "AA|KK", "AA|AA", "AKs|QQ", "AKo|QQ", "TT|AKs", "72o|72o", "72o|AKs", "AA|72o"]

# Literature reference values (exact, PokerStove/Equilab-class), win% / tie%.
REFERENCE_PAIRS = {
    "AKs|QQ": (45.83, 0.43),  # equity 46.05% (CardFight), QQ ~54.0% (BeyondGTO)
    "AA|KK": (81.71, 0.46),  # equity ~81.9%
    "AA|22": (81.95, 0.54),  # equity ~82.2%
}
# Literature hand-vs-random equities (win + tie/2), e.g. pokermathcoach/pokerqz charts.
REFERENCE_VS_RANDOM = {
    "AA": 85.2,
    "KK": 82.4,
    "QQ": 79.9,
    "AKs": 67.0,
    "AKo": 65.3,
    "22": 50.3,
    "72o": 34.6,
    "32o": 32.3,
}

TOL_PAIR = 0.05  # percentage points
TOL_RANDOM = 0.3


def _all_combos(hand_str: str) -> list[tuple[str, str]]:
    r1, r2 = hand_str[0], hand_str[1]
    if len(hand_str) == 2:
        return [(f"{r1}{SUITS[i]}", f"{r1}{SUITS[j]}") for i in range(4) for j in range(i + 1, 4)]
    suited = len(hand_str) == 3 and hand_str[2].lower() == "s"
    if suited:
        return [(f"{r1}{s}", f"{r2}{s}") for s in SUITS]
    return [(f"{r1}{SUITS[i]}", f"{r2}{SUITS[j]}") for i in range(4) for j in range(4) if i != j]


def _enum_combo_pair(hero_combo: tuple[str, str], opp_combo: tuple[str, str]) -> tuple[int, int, int]:
    (hc1, hc2), (oc1, oc2) = hero_combo, opp_combo
    hi = (CARD_IDS[hc1], CARD_IDS[hc2])
    oi = (CARD_IDS[oc1], CARD_IDS[oc2])
    used = {hc1, hc2, oc1, oc2}
    remaining = [CARD_IDS[f"{r}{s}"] for r in RANKS for s in SUITS if f"{r}{s}" not in used]
    wins = ties = losses = 0
    for board in combinations(remaining, 5):
        he = evaluate_cards(hi[0], hi[1], board[0], board[1], board[2], board[3], board[4])
        oe = evaluate_cards(oi[0], oi[1], board[0], board[1], board[2], board[3], board[4])
        if he < oe:
            wins += 1
        elif he == oe:
            ties += 1
        else:
            losses += 1
    return wins, ties, losses


def exact_pair(hero: str, opp: str, pool: multiprocessing.pool.Pool) -> tuple[float, float, float]:
    """Exact win/tie/lose % over ALL disjoint combo-pairs."""
    jobs = []
    for hc in _all_combos(hero):
        used = set(hc)
        for oc in _all_combos(opp):
            if oc[0] not in used and oc[1] not in used:
                jobs.append((hc, oc))
    res = pool.starmap(_enum_combo_pair, jobs, chunksize=1)
    wins = sum(r[0] for r in res)
    ties = sum(r[1] for r in res)
    losses = sum(r[2] for r in res)
    total = wins + ties + losses
    return 100 * wins / total, 100 * ties / total, 100 * losses / total


def check_integrity(table: dict) -> list[str]:
    problems = []
    if len(table) != 169 * 169:
        problems.append(f"expected {169 * 169} entries, got {len(table)}")
    for key, v in table.items():
        if abs(v["win"] + v["tie"] + v["lose"] - 100.0) > 1e-6:
            problems.append(f"{key}: win+tie+lose != 100")
        if v.get("boards", 0) % C48_5 != 0:
            problems.append(f"{key}: boards not a multiple of C(48,5)")
        hero, opp = key.split("|")
        rev = table.get(f"{opp}|{hero}")
        if rev is None or abs(v["win"] - rev["lose"]) > 1e-6 or abs(v["tie"] - rev["tie"]) > 1e-6:
            problems.append(f"{key}: asymmetry vs {opp}|{hero}")
    return problems


def vs_random_equity(table: dict, hero: str) -> float:
    """Aggregate the table over all 169 hands (available-combos weighting)."""
    hero_cards = {f"{hero[0]}{SUITS[0]}", f"{hero[1]}{SUITS[0] if len(hero) == 3 and hero[2] == 's' else SUITS[1]}"}
    total_w = 0.0
    total_weight = 0
    for h in generate_all_hands():
        opp = str(h)
        w = available_combos(h.rank1, h.rank2, h.suited, hero_cards)
        entry = table.get(f"{hero}|{opp}")
        if w == 0 or entry is None:
            continue
        total_w += (entry["win"] + entry["tie"] / 2) * w
        total_weight += w
    return total_w / total_weight


def main() -> int:
    with open(TABLE_PATH, encoding="utf-8") as f:
        table = json.load(f)
    failures = 0

    print("== 1. structural integrity ==")
    problems = check_integrity(table)
    print(f"   {len(problems)} problems")
    for p in problems[:10]:
        print(f"   - {p}")
    failures += len(problems)

    print("== 2. exact re-enumeration of sample pairings vs shipped table ==")
    with Pool(os.cpu_count() or 1) as pool:
        for pair in SAMPLE_PAIRS:
            hero, opp = pair.split("|")
            w, t, lose = exact_pair(hero, opp, pool)
            tw = table[pair]
            d = abs(tw["win"] - w)
            status = "OK" if d <= TOL_PAIR else "DEVIATION"
            print(
                f"   {pair:9} table={tw['win']:.4f}/{tw['tie']:.4f}/{tw['lose']:.4f}"
                f"  exact={w:.4f}/{t:.4f}/{lose:.4f}  |dWin|={d:.4f}  {status}"
            )
            if d > TOL_PAIR:
                failures += 1

    print("== 3. literature references ==")
    with Pool(os.cpu_count() or 1) as pool:
        for pair, (rw, rt) in REFERENCE_PAIRS.items():
            hero, opp = pair.split("|")
            w, t, _ = exact_pair(hero, opp, pool)
            d = abs(w - rw)
            status = "OK" if d <= TOL_PAIR else "DEVIATION"
            print(f"   {pair:9} exact={w:.4f}/{t:.4f}  literature~{rw}/{rt}  |dWin|={d:.4f}  {status}")
            if d > TOL_PAIR:
                failures += 1
    for hero, ref in REFERENCE_VS_RANDOM.items():
        got = vs_random_equity(table, hero)
        d = abs(got - ref)
        status = "OK" if d <= TOL_RANDOM else "DEVIATION"
        print(f"   {hero:4} vs random: table={got:.2f}  literature~{ref}  |d|={d:.2f}  {status}")
        if d > TOL_RANDOM:
            failures += 1

    print(f"\n{'AUDIT PASSED' if failures == 0 else f'AUDIT FAILED: {failures} check(s) out of tolerance'}")
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
