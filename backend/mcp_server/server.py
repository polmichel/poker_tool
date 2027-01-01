"""Serveur MCP poker_tool.

Expose les use cases du backend (package ``poker_tool``) comme tools MCP :
parsing de ranges, évaluation de mains (treys), simulation d'equity
Monte-Carlo, import/export de ranges et tracking de hand histories Winamax.

Lancer depuis ``backend/`` :

    uv run python -m mcp_server.server

Transport : stdio (par défaut), pour être branché dans un client MCP
(Vibe, Claude Desktop, ...).
"""

import json
import re
import threading
from pathlib import Path

import treys
from mcp.server.fastmcp import FastMCP

from poker_tool.adapters.treys.evaluator import TreysEvaluator
from poker_tool.objects.equity import hand_combos
from poker_tool.objects.hand import Hand
from poker_tool.objects.range import Range
from poker_tool.objects.range_io import parse_import, serialize_range
from poker_tool.objects.range_parser import parse_range as parse_range_notation
from poker_tool.objects.tracking.hand_history_parser import WinamaxHandParser
from poker_tool.objects.tracking.player_tracker import PlayerTracker
from poker_tool.use_cases.simulate_equity import SimulateEquity

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = Path(__file__).resolve().parents[1]
RANGES_DIR = REPO_ROOT / "ranges"
DATA_DIR = BACKEND_DIR / "data"
COLORING_FILE = DATA_DIR / "mcp_coloring.json"

MAX_ITERATIONS = 200_000

mcp = FastMCP(
    "poker-tool",
    instructions=(
        "Outils poker du projet poker_tool : parser/expanser des notations de ranges "
        "(ex '66+, A8s+, KTs-JTs'), évaluer la force d'une main, simuler l'equity "
        "Monte-Carlo d'une main contre une range, lire/exporter les ranges du dossier "
        "ranges/, colorier des grilles (palette de couleurs + cellules peintes), et "
        "parser des hand histories Winamax pour en extraire des stats "
        "(VPIP, PFR, AF, winrate...)."
    ),
)

_evaluator = TreysEvaluator()
_treys_evaluator = treys.Evaluator()

_CARD_RE = re.compile(r"[2-9TJQKA][SHDCshdc]")


def _parse_cards(raw: str) -> list[str]:
    """Extrait les cartes 2-char (ex 'Ah') d'une chaîne ('AhKd', 'Ah Kd', ...)."""
    cards = [c[0].upper() + c[1].lower() for c in _CARD_RE.findall(raw.upper())]
    if not cards:
        raise ValueError(f"Aucune carte reconnue dans : {raw!r}")
    return cards


@mcp.tool()
def parse_range(notation: str) -> dict:
    """Expanse une notation de range poker en liste de mains canoniques.

    Supporte 'AKs', 'QQ', '66+', 'ATs+', 'KTs-JTs', séparateurs : virgule,
    point-virgule, espace ou retour à la ligne.
    Retourne les mains triées, leur nombre et le nombre total de combos.
    """
    hands = parse_range_notation(notation)
    combos = sum(hand_combos(h.rank1, h.rank2, h.suited) for h in hands)
    return {
        "hands": sorted(str(h) for h in hands),
        "count": len(hands),
        "combos": combos,
    }


@mcp.tool()
def evaluate_hand(hole_cards: str, board: str = "") -> dict:
    """Évalue la force d'une main de Texas Hold'em (treys).

    ``hole_cards`` : 2 cartes, ex 'AhKd' ou 'Ah Kd'.
    ``board`` : 0 à 5 cartes, ex 'Qs Jh 2d 7c 3s'.
    Retourne le score treys (plus petit = mieux) et le nom de la combinaison.
    """
    hole = _parse_cards(hole_cards)
    if len(hole) != 2:
        raise ValueError(f"hole_cards doit contenir exactement 2 cartes, reçu {len(hole)}")
    cards = _parse_cards(board) if board.strip() else []
    if len(cards) > 5:
        raise ValueError(f"Le board fait 5 cartes max, reçu {len(cards)}")
    rank = _evaluator.evaluate(hole, cards)
    hand_class = _treys_evaluator.get_rank_class(rank)
    return {
        "hole_cards": hole,
        "board": cards,
        "rank": rank,
        "hand_class": hand_class,
        "hand_name": _treys_evaluator.class_to_string(hand_class),
    }


@mcp.tool()
def simulate_equity(hero: str, range_notation: str, iterations: int = 20000) -> dict:
    """Simule l'equity Monte-Carlo d'une main hero contre une range (preflop).

    ``hero`` : main canonique, ex 'AKs', 'TT', '72o'.
    ``range_notation`` : notation de range de l'adversaire, ex 'JJ+, AQs+'.
    ``iterations`` : nombre de donnes simulées (100 à 200000, défaut 20000).
    Retourne win/tie/lose en % (agrégé + détail par main adverse).
    """
    iterations = max(100, min(int(iterations), MAX_ITERATIONS))
    hands = [str(h) for h in parse_range_notation(range_notation)]
    if not hands:
        raise ValueError("La range adverse est vide")
    result = SimulateEquity(_evaluator).simulate(hero, hands, iterations)
    return result.to_dict()


def _range_from_lines(lines: str, name: str, position: str, range_type: str) -> Range:
    payload = parse_import(lines, fmt="text", name=name)
    payload["position"] = position
    payload["range_type"] = range_type
    return Range.from_dict(payload)


@mcp.tool()
def build_range(lines: str, name: str = "Range MCP", position: str = "UNDEFINED", range_type: str = "PREFLOP") -> dict:
    """Construit une range depuis des lignes 'mains: action'.

    Ex de ``lines`` : '66+, A8s+: open\\nKQo: call\\n72o: fold'.
    Actions : open, raise, call, fold, check, all_in, defense, defense_3bet,
    defense_4bet, undefined. ``position`` : UTG, UTG_PLUS_1, LJ, HJ, CO, BTN,
    SB, BB, UNDEFINED. ``range_type`` : PREFLOP, POSTFLOP...
    Retourne la range (dict), ses statistiques et sa grille 13x13.
    """
    range_obj = _range_from_lines(lines, name, position, range_type)
    out = range_obj.to_dict()
    out["statistics"] = range_obj.statistics()
    out["grid"] = range_obj.grid()
    return out


@mcp.tool()
def export_range(
    lines: str,
    fmt: str = "text",
    name: str = "Range MCP",
    position: str = "UNDEFINED",
    range_type: str = "PREFLOP",
) -> dict:
    """Sérialise une range (définie comme dans build_range) vers un format d'export.

    ``fmt`` : 'json', 'text' ou 'csv'.
    """
    range_obj = _range_from_lines(lines, name, position, range_type)
    return serialize_range(range_obj, fmt)


@mcp.tool()
def list_default_ranges() -> dict:
    """Liste les ranges par défaut du dépôt (dossier ranges/)."""
    if not RANGES_DIR.is_dir():
        return {"error": f"Dossier introuvable : {RANGES_DIR}"}
    files = []
    for path in sorted(RANGES_DIR.rglob("*")):
        if path.is_file():
            files.append(
                {
                    "path": str(path.relative_to(REPO_ROOT)),
                    "size_bytes": path.stat().st_size,
                }
            )
    return {"ranges_dir": str(RANGES_DIR), "files": files, "count": len(files)}


def _load_range_from_file(path: str) -> tuple[Range, str]:
    """Charge une Range depuis un fichier du dépôt; retourne (range, chemin relatif)."""
    target = (REPO_ROOT / path).resolve()
    if not str(target).startswith(str(REPO_ROOT)):
        raise ValueError(f"Chemin hors du dépôt refusé : {path}")
    if not target.is_file():
        raise ValueError(f"Fichier introuvable : {path}")
    content = target.read_text(encoding="utf-8")
    fmt = "json" if target.suffix.lower() == ".json" else "text"
    payload = parse_import(content, fmt=fmt, name=target.stem)
    return Range.from_dict(payload), str(target.relative_to(REPO_ROOT))


@mcp.tool()
def load_range_file(path: str, include_grid: bool = False) -> dict:
    """Charge une range depuis un fichier du dépôt (dossier ranges/).

    ``path`` : relatif à la racine du dépôt, ex 'ranges/preflop/btn-open.json'
    (les extensions .json et .txt/.text sont reconnues).
    ``include_grid`` : inclure la grille 13x13 complète.
    """
    range_obj, rel_path = _load_range_from_file(path)
    out = range_obj.to_dict()
    out["source_file"] = rel_path
    out["statistics"] = range_obj.statistics()
    if include_grid:
        out["grid"] = range_obj.grid()
    return out


# ---------------------------------------------------------------------------
# Coloring (palette de couleurs + cellules peintes), persisté en JSON local.
# ---------------------------------------------------------------------------

_DEFAULT_SLOTS = [
    {"id": "c1", "color": "#F44336", "label": "Value bet"},
    {"id": "c2", "color": "#2196F3", "label": "Bluff"},
    {"id": "c3", "color": "#4CAF50", "label": "Check/call"},
    {"id": "c4", "color": "#FF9800", "label": "Fold"},
    {"id": "c5", "color": "#9C27B0", "label": "All-in"},
    {"id": "c6", "color": "#607D8B", "label": "Info"},
]

_coloring_lock = threading.Lock()


def _load_coloring() -> dict:
    """Charge l'état coloring depuis le fichier JSON local."""
    if not COLORING_FILE.is_file():
        return {"slots": [dict(s) for s in _DEFAULT_SLOTS], "cells": {}}
    try:
        data = json.loads(COLORING_FILE.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return {"slots": [dict(s) for s in _DEFAULT_SLOTS], "cells": {}}
    slots = data.get("slots") or [dict(s) for s in _DEFAULT_SLOTS]
    cells = data.get("cells") or {}
    return {"slots": slots, "cells": cells}


def _save_coloring(data: dict) -> None:
    """Écrit l'état coloring dans le fichier JSON local (atomique)."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tmp = COLORING_FILE.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(COLORING_FILE)


def _slot_index(slots: list[dict]) -> dict[str, dict]:
    return {str(s["id"]): s for s in slots}


def _normalize_hand_key(hand: str) -> str:
    """Normalise une main ('aks' -> 'AKs', '66' -> '66'); lève ValueError si invalide."""
    try:
        return str(Hand.from_string(hand.strip()))
    except (ValueError, IndexError) as exc:
        raise ValueError(f"Main invalide : {hand!r}") from exc


@mcp.tool()
def get_color_slots() -> dict:
    """Retourne la palette de couleurs (color slots) utilisée pour peindre les grilles.

    Chaque slot : {"id": str, "color": str (hex '#RRGGBB'), "label": str}.
    """
    with _coloring_lock:
        return {"slots": _load_coloring()["slots"], "file": str(COLORING_FILE)}


@mcp.tool()
def save_color_slots(slots: list[dict]) -> dict:
    """Remplace toute la palette de couleurs.

    ``slots`` : liste de {"id": "c1", "color": "#FF0000", "label": "Bluff"}.
    Les ids doivent être uniques et non vides. Les cellules peintes qui référencent
    un id supprimé sont nettoyées.
    """
    if not isinstance(slots, list) or not slots:
        raise ValueError("slots doit être une liste non vide de {id, color, label}")
    cleaned = []
    seen = set()
    for s in slots:
        slot_id = str(s.get("id", "")).strip()
        color = str(s.get("color", "")).strip()
        label = str(s.get("label", "")).strip()
        if not slot_id:
            raise ValueError("Chaque slot doit avoir un 'id' non vide")
        if slot_id in seen:
            raise ValueError(f"id de slot en double : {slot_id!r}")
        if not re.fullmatch(r"#[0-9A-Fa-f]{6}", color):
            raise ValueError(f"color invalide pour {slot_id!r} : {color!r} (attendu '#RRGGBB')")
        seen.add(slot_id)
        cleaned.append({"id": slot_id, "color": color.upper(), "label": label})
    with _coloring_lock:
        data = _load_coloring()
        data["slots"] = cleaned
        valid_ids = seen
        data["cells"] = {
            key: {
                hand: [s for s in ids if s in valid_ids]
                for hand, ids in cells.items()
                if any(s in valid_ids for s in ids)
            }
            for key, cells in data["cells"].items()
        }
        _save_coloring(data)
        return {"slots": data["slots"], "file": str(COLORING_FILE)}


@mcp.tool()
def get_cells(range_key: str) -> dict:
    """Retourne les cellules peintes d'une grille de coloring.

    ``range_key`` : clé de la grille (ex 'ranges/preflop/btn-open.json' ou un nom
    de range). Retourne {hand: [slot_ids]}, ex {"AA": ["c1"]}.
    """
    with _coloring_lock:
        cells = _load_coloring()["cells"].get(range_key, {})
    return {"range_key": range_key, "cells": cells, "painted_hands": len(cells)}


@mcp.tool()
def paint_cells(range_key: str, cells: dict) -> dict:
    """Peint des cellules d'une grille (remplace les cellules existantes de range_key).

    ``range_key`` : clé de la grille, ex 'ranges/preflop/btn-open.json'.
    ``cells`` : {main: [slot_ids]}, ex {"AA": ["c1"], "AKs": ["c1", "c2"], "72o": []}.
    Les mains sont normalisées ('aks' -> 'AKs') et les slot ids doivent exister
    dans la palette (voir get_color_slots). Une liste vide retire la cellule.
    """
    if not range_key or not isinstance(cells, dict):
        raise ValueError("range_key non vide et cells = {main: [slot_ids]} requis")
    with _coloring_lock:
        data = _load_coloring()
        known = _slot_index(data["slots"])
        cleaned: dict[str, list[str]] = {}
        for hand, slot_ids in cells.items():
            key = _normalize_hand_key(hand)
            ids = [str(s) for s in slot_ids]
            unknown = [s for s in ids if s not in known]
            if unknown:
                raise ValueError(f"Slot(s) inconnu(s) {unknown} pour {key}. Palette : {sorted(known)}")
            if ids:
                cleaned[key] = ids
        data["cells"][range_key] = cleaned
        _save_coloring(data)
        return {"range_key": range_key, "cells": cleaned, "painted_hands": len(cleaned)}


@mcp.tool()
def clear_cells(range_key: str) -> dict:
    """Supprime toutes les cellules peintes d'une grille de coloring."""
    with _coloring_lock:
        data = _load_coloring()
        removed = len(data["cells"].get(range_key, {}))
        data["cells"].pop(range_key, None)
        _save_coloring(data)
    return {"range_key": range_key, "removed_hands": removed}


@mcp.tool()
def color_grid(range_key: str, source: str | None = None, lines: str | None = None, name: str = "Range MCP") -> dict:
    """Retourne la grille 13x13 d'une range fusionnée avec les cellules peintes.

    ``range_key`` : clé de coloring utilisée par paint_cells/get_cells.
    ``source`` : fichier range du dépôt (ex 'ranges/preflop/btn-open.json').
    ``lines`` : alternative à source, lignes 'mains: action' (voir build_range).
    Sans source ni lines : grille vide, seules les peintures apparaissent.
    Chaque cellule = {hand, action, color, painted: [{id, color, label}, ...]}.
    """
    if source:
        range_obj, rel = _load_range_from_file(source)
    elif lines:
        range_obj = _range_from_lines(lines, name, "UNDEFINED", "PREFLOP")
        rel = None
    else:
        range_obj = Range(name=range_key or name)
        rel = None
    with _coloring_lock:
        data = _load_coloring()
        slots = _slot_index(data["slots"])
        cells = data["cells"].get(range_key, {})
    grid = []
    for row in range_obj.grid():
        new_row = []
        for cell in row:
            # grid() écrit les paires 'AAs' alors que Hand normalise en 'AA'.
            painted_ids = cells.get(_normalize_hand_key(cell["hand"]), [])
            new_row.append({**cell, "painted": [slots[s] for s in painted_ids if s in slots]})
        grid.append(new_row)
    return {
        "range_key": range_key,
        "name": range_obj.name,
        "source_file": rel,
        "statistics": range_obj.statistics(),
        "slots": data["slots"],
        "painted_hands": len(cells),
        "grid": grid,
    }


def _hand_to_dict(hand) -> dict:
    return {
        "hand_id": hand.hand_id,
        "table": hand.table,
        "table_size": hand.table_size,
        "button_seat": hand.button_seat,
        "small_blind": hand.small_blind,
        "big_blind": hand.big_blind,
        "players": list(hand.players),
        "actions": [{"player": a.player, "street": a.street, "verb": a.verb, "amount": a.amount} for a in hand.actions],
        "winnings": hand.winnings,
    }


@mcp.tool()
def parse_hand_history(text: str) -> dict:
    """Parse une hand history Winamax (texte brut, peut contenir plusieurs mains).

    Retourne pour chaque main : id, table, blinds, joueurs, actions par street
    et gains.
    """
    hands = WinamaxHandParser().parse(text)
    return {"hands_count": len(hands), "hands": [_hand_to_dict(h) for h in hands]}


@mcp.tool()
def player_stats(text: str, player: str) -> dict:
    """Calcule les stats de tracking d'un joueur sur une hand history Winamax.

    ``text`` : hand history brute (une ou plusieurs mains).
    ``player`` : nom du joueur (insensible à la casse).
    Retourne VPIP, PFR, aggression factor, 3bet, cbet, WTSD, winrate bb/100...
    """
    hands = WinamaxHandParser().parse(text)
    if not hands:
        raise ValueError("Aucune main Winamax reconnue dans le texte fourni")
    stats = PlayerTracker().stats_for(player, hands)
    if stats.hands_played == 0:
        known = sorted({p for h in hands for p in h.players}, key=str.lower)
        raise ValueError(f"Joueur '{player}' introuvable. Joueurs vus : {', '.join(known)}")
    return stats.to_dict()


if __name__ == "__main__":
    mcp.run()
