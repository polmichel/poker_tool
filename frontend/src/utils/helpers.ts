// Fonctions utilitaires pour l'application

import { ActionType, ColorSlot, RangeGridCell, Rank, Hand } from '../types';
import { RANKS, ACTION_COLORS, ACTION_LABELS } from './constants';

// Générer une grille 13x13 pour une range donnée
export function generateRangeGrid(rangeHands: Record<string, ActionType>): RangeGridCell[][] {
  const grid: RangeGridCell[][] = [];

  for (let i = 0; i < RANKS.length; i++) {
    const row: RangeGridCell[] = [];
    for (let j = 0; j < RANKS.length; j++) {
      let handStr: string;
      if (i < j) {
        handStr = `${RANKS[i]}${RANKS[j]}s`; // Suited
      } else if (i > j) {
        handStr = `${RANKS[j]}${RANKS[i]}o`; // Offsuit
      } else {
        handStr = `${RANKS[i]}${RANKS[j]}`; // Pair
      }

      const action = rangeHands[handStr] || 'fold';
      row.push({
        hand: handStr,
        action,
        color: ACTION_COLORS[action] || '#FFFFFF',
      });
    }
    grid.push(row);
  }

  return grid;
}

// Générer toutes les mains possibles (169 combinaisons)
export function generateAllHands(): Hand[] {
  const hands: Hand[] = [];
  for (let i = 0; i < RANKS.length; i++) {
    for (let j = 0; j < RANKS.length; j++) {
      if (i < j) {
        hands.push({
          rank1: RANKS[i],
          rank2: RANKS[j],
          suited: true,
          notation: `${RANKS[i]}${RANKS[j]}s`,
        });
        hands.push({
          rank1: RANKS[i],
          rank2: RANKS[j],
          suited: false,
          notation: `${RANKS[i]}${RANKS[j]}o`,
        });
      } else if (i === j) {
        hands.push({
          rank1: RANKS[i],
          rank2: RANKS[j],
          suited: false,
          is_pair: true,
          notation: `${RANKS[i]}${RANKS[j]}`,
        });
      }
    }
  }
  return hands;
}

// Générer une grille 13x13 pour l'affichage (notations de mains)
export function generateHandGrid(): string[][] {
  const grid: string[][] = [];
  for (const rank1 of RANKS) {
    const row: string[] = [];
    for (const rank2 of RANKS) {
      const i = RANKS.indexOf(rank1);
      const j = RANKS.indexOf(rank2);
      if (i < j) {
        row.push(`${rank1}${rank2}s`);
      } else if (i > j) {
        row.push(`${rank2}${rank1}o`);
      } else {
        row.push(`${rank1}${rank2}`);
      }
    }
    grid.push(row);
  }
  return grid;
}

// Convertir une notation de main en objet Hand
export function handFromString(handStr: string): Hand {
  const upperHand = handStr.toUpperCase();
  let suited = false;
  let handStrClean = upperHand;
  if (handStrClean.endsWith('S')) {
    suited = true;
    handStrClean = handStrClean.slice(0, -1);
  } else if (handStrClean.endsWith('O')) {
    suited = false;
    handStrClean = handStrClean.slice(0, -1);
  }
  if (handStrClean.length === 2) {
    const rank1 = handStrClean[0] as Rank;
    const rank2 = handStrClean[1] as Rank;
    const isPair = rank1 === rank2;
    return { rank1, rank2, suited, is_pair: isPair, notation: upperHand };
  }
  throw new Error(`Invalid hand string: ${handStr}`);
}

// Convertir une grille en objet hands (pour sauvegarde)
export function gridToHands(grid: RangeGridCell[][]): Record<string, ActionType> {
  const hands: Record<string, ActionType> = {};

  for (const row of grid) {
    for (const cell of row) {
      hands[cell.hand] = cell.action;
    }
  }

  return hands;
}

// Inverser une grille (pour l'affichage en miroir)
export function reverseGrid(grid: RangeGridCell[][]): RangeGridCell[][] {
  return [...grid].reverse().map((row) => [...row].reverse());
}

// Obtenir le nom complet d'une main (ex: "AKs" -> "As Ks")
export function getHandFullName(handStr: string): string {
  if (handStr.length === 2) {
    // Pair (ex: "AA")
    return `${handStr[0]}${handStr[1]}`;
  } else if (handStr.length === 3) {
    // Main suited ou offsuit (ex: "AKs", "JTo")
    const suited = handStr[2] === 's';
    return `${handStr[0]}${handStr[1]}${suited ? 's' : 'o'}`;
  }
  return handStr;
}

// Obtenir la couleur de fond en fonction de l'action. Si des slots de
// couleur partagés sont fournis et contiennent une slot pour cette action
// (id = clé d'action), sa couleur (éditable) a priorité sur la constante.
export function getActionColor(action: ActionType, slots?: ColorSlot[]): string {
  return slots?.find((s) => s.id === action)?.color || ACTION_COLORS[action] || '#FFFFFF';
}

// Obtenir le label de l'action en français. Même priorité : le libellé du
// slot partagé (éditable) s'il existe, sinon ACTION_LABELS.
export function getActionLabel(action: ActionType, slots?: ColorSlot[]): string {
  return slots?.find((s) => s.id === action)?.label || ACTION_LABELS[action] || action;
}

// Vérifier si une main est une paire
export function isPair(handStr: string): boolean {
  if (handStr.length === 2) {
    return handStr[0] === handStr[1];
  }
  return false;
}

// Vérifier si une main est suited
export function isSuited(handStr: string): boolean {
  return handStr.endsWith('s');
}

// Obtenir les ranks d'une main
export function getHandRanks(handStr: string): { rank1: string; rank2: string } {
  if (handStr.length === 2) {
    return { rank1: handStr[0], rank2: handStr[1] };
  } else if (handStr.length === 3) {
    return { rank1: handStr[0], rank2: handStr[1] };
  }
  return { rank1: '', rank2: '' };
}

// Comparer deux mains (pour le tri)
export function compareHands(a: string, b: string): number {
  const rankIndex = (rank: string): number => RANKS.indexOf(rank as any);

  const aRanks = getHandRanks(a);
  const bRanks = getHandRanks(b);

  const aRank1 = rankIndex(aRanks.rank1);
  const aRank2 = rankIndex(aRanks.rank2);
  const bRank1 = rankIndex(bRanks.rank1);
  const bRank2 = rankIndex(bRanks.rank2);

  // Comparer par le rank le plus haut
  const aHigh = Math.min(aRank1, aRank2);
  const bHigh = Math.min(bRank1, bRank2);

  if (aHigh !== bHigh) {
    return aHigh - bHigh;
  }

  // Comparer par le rank le plus bas
  const aLow = Math.max(aRank1, aRank2);
  const bLow = Math.max(bRank1, bRank2);

  if (aLow !== bLow) {
    return aLow - bLow;
  }

  // Si même ranks, les paires viennent avant les mains suited, qui viennent avant les mains offsuit
  if (aRanks.rank1 === aRanks.rank2 && bRanks.rank1 === bRanks.rank2) {
    return 0;
  } else if (aRanks.rank1 === aRanks.rank2) {
    return -1;
  } else if (bRanks.rank1 === bRanks.rank2) {
    return 1;
  } else if (a.endsWith('s') && !b.endsWith('s')) {
    return -1;
  } else if (!a.endsWith('s') && b.endsWith('s')) {
    return 1;
  }

  return 0;
}

// Filtrer les mains par action
export function filterHandsByAction(
  hands: Record<string, ActionType>,
  action: ActionType,
): Record<string, ActionType> {
  const filtered: Record<string, ActionType> = {};
  for (const [hand, handAction] of Object.entries(hands)) {
    if (handAction === action) {
      filtered[hand] = handAction;
    }
  }
  return filtered;
}

// Calculer les statistiques d'une range
export function calculateRangeStats(hands: Record<string, ActionType>): {
  total: number;
  byAction: Record<ActionType, number>;
  percentage: number;
} {
  const total = Object.keys(hands).length;
  const byAction: Record<ActionType, number> = {
    open: 0,
    defense: 0,
    defense_3bet: 0,
    defense_4bet: 0,
    call: 0,
    raise: 0,
    all_in: 0,
    fold: 0,
    check: 0,
    undefined: 0,
  };

  for (const action of Object.values(hands)) {
    byAction[action] = (byAction[action] || 0) + 1;
  }

  return {
    total,
    byAction,
    percentage: (total / 169) * 100,
  };
}

// Générer un nom unique pour une range
export function generateUniqueRangeName(existingNames: string[]): string {
  let counter = 1;
  let name = `Ma Range ${counter}`;

  while (existingNames.includes(name)) {
    counter++;
    name = `Ma Range ${counter}`;
  }

  return name;
}

// Formater le temps en minutes et secondes
export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

// Formater un pourcentage
export function formatPercentage(value: number): string {
  return `${Math.round(value * 100) / 100}%`;
}

// Générer une couleur aléatoire (pour les statistiques)
export function getRandomColor(): string {
  const colors = [
    '#FF6384',
    '#36A2EB',
    '#FFCE56',
    '#4BC0C0',
    '#9966FF',
    '#FF9F40',
    '#8AC24A',
    '#607D8B',
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

// Vérifier si une main est valide
export function isValidHand(handStr: string): boolean {
  if (!handStr || handStr.length < 2 || handStr.length > 3) {
    return false;
  }

  const upperHand = handStr.toUpperCase();
  const ranks = upperHand.slice(0, 2);
  const suit = upperHand.slice(2);

  // Vérifier les ranks
  for (const rank of ranks) {
    if (!RANKS.includes(rank as any)) {
      return false;
    }
  }

  // Vérifier le suit (s'il est présent)
  if (suit && !['S', 'O', ''].includes(suit)) {
    return false;
  }

  return true;
}

// Obtenir une main aléatoire
export function getRandomHand(): string {
  const ranks = [...RANKS];
  const i = Math.floor(Math.random() * ranks.length);
  const j = Math.floor(Math.random() * ranks.length);
  const suited = Math.random() > 0.5;

  if (i === j) {
    return `${ranks[i]}${ranks[j]}`;
  } else if (i < j) {
    return `${ranks[i]}${ranks[j]}${suited ? 's' : 'o'}`;
  } else {
    return `${ranks[j]}${ranks[i]}${suited ? 's' : 'o'}`;
  }
}

// Obtenir une action aléatoire
export function getRandomAction(): ActionType {
  const actions: ActionType[] = ['open', 'call', 'raise', 'all_in', 'fold', 'check'];
  return actions[Math.floor(Math.random() * actions.length)];
}

// Compresse une liste de mains suited (ou offsuit) en tokens de notation :
// "+" sur le rank haut quand tous les kickers jusqu'au meilleur sont pris,
// tiret sur les kickers (même haut) ou sur les hauts (même bas) sinon.
function compressBySuitedness(hands: string[], suffix: 's' | 'o'): string[] {
  const remaining = new Set(hands);
  const tokens: string[] = [];

  const byHigh = new Map<string, number[]>();
  for (const hand of hands) {
    const kickers = byHigh.get(hand[0]) ?? [];
    kickers.push(RANKS.indexOf(hand[1] as Rank));
    byHigh.set(hand[0], kickers);
  }
  for (const [high, kickerIdxs] of byHigh) {
    const highIdx = RANKS.indexOf(high as Rank);
    const sorted = [...new Set(kickerIdxs)].sort((a, b) => a - b);
    if (sorted.length < 2) continue;
    const contiguous = sorted.every((idx, i) => idx === sorted[0] + i);
    if (!contiguous) continue;
    const worst = sorted[sorted.length - 1];
    if (sorted[0] === highIdx + 1) {
      tokens.push(`${high}${RANKS[worst]}${suffix}+`);
    } else {
      tokens.push(`${high}${RANKS[sorted[0]]}${suffix}-${high}${RANKS[worst]}${suffix}`);
    }
    for (const idx of sorted) remaining.delete(`${high}${RANKS[idx]}${suffix}`);
  }

  const byLow = new Map<string, number[]>();
  for (const hand of remaining) {
    const highs = byLow.get(hand[1]) ?? [];
    highs.push(RANKS.indexOf(hand[0] as Rank));
    byLow.set(hand[1], highs);
  }
  for (const [low, highIdxs] of byLow) {
    const sorted = [...new Set(highIdxs)].sort((a, b) => a - b);
    if (sorted.length < 2) continue;
    const contiguous = sorted.every((idx, i) => idx === sorted[0] + i);
    if (!contiguous) continue;
    const worst = sorted[sorted.length - 1];
    tokens.push(`${RANKS[sorted[0]]}${low}${suffix}-${RANKS[worst]}${low}${suffix}`);
    for (const idx of sorted) remaining.delete(`${RANKS[idx]}${low}${suffix}`);
  }

  tokens.push(...remaining);
  return tokens;
}

// Convertir une liste de notations de mains (ex. ["AA", "AKs"]) en notation de
// range compacte style PokerStove ("QQ+, ATs+, KTs-JTs, AKo"), dédupliquée et
// triée. Chaque token émis est accepté tel quel par le parseur backend.
export function handsToRangeNotation(hands: string[]): string {
  // Déduplique (insensible à la casse) et canonicalise : ranks en majuscule,
  // suffixe suited/offsuit en minuscule (ex. "aks" -> "AKs").
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const raw of hands) {
    const key = raw.trim().toUpperCase();
    if (!isValidHand(key) || seen.has(key)) continue;
    seen.add(key);
    unique.push(key.length === 3 ? `${key.slice(0, 2)}${key[2].toLowerCase()}` : key);
  }
  unique.sort(compareHands);
  if (unique.length === 0) return '';

  const pairs = unique.filter((h) => h.length === 2);
  const suited = unique.filter((h) => h.endsWith('s'));
  const offsuit = unique.filter((h) => h.endsWith('o'));

  const tokens: string[] = [];

  const pairIdxs = pairs.map((p) => RANKS.indexOf(p[0] as Rank)).sort((a, b) => a - b);
  if (pairIdxs.length > 0 && pairIdxs[0] === 0 && pairIdxs.every((idx, i) => idx === i)) {
    const worst = pairIdxs[pairIdxs.length - 1];
    tokens.push(`${RANKS[worst]}${RANKS[worst]}+`);
  } else {
    tokens.push(...pairs);
  }

  tokens.push(...compressBySuitedness(suited, 's'));
  tokens.push(...compressBySuitedness(offsuit, 'o'));

  return tokens.join(', ');
}
