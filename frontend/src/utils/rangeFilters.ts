// Filtres et tris purs appliqués aux ranges dans le gestionnaire (page Ranges).
// Fonctions sans état, testables unitairement, utilisées par la barre de
// filtres : recherche texte, position, stack effectif, type de range, tri.

import { Position, Range, RangeType } from '../types';

// Ordre des positions de la table pour le tri (de la plus précoce à la plus tardive)
export const POSITION_SORT_ORDER: Position[] = [
  'UTG',
  'UTG+1',
  'LJ',
  'HJ',
  'CO',
  'BTN',
  'SB',
  'BB',
  'undefined',
];

export type RangeSortKey = 'name' | 'position' | 'stack' | 'hands';

export interface RangeFilterOptions {
  query?: string;
  position?: Position | 'all';
  stackBB?: number | 'all';
  rangeType?: RangeType | 'all';
}

/** Filtre les ranges selon la recherche texte et les critères position/stack/type. */
export function filterRanges(ranges: Range[], filters: RangeFilterOptions): Range[] {
  const query = (filters.query ?? '').trim().toLowerCase();
  return ranges.filter((range) => {
    if (filters.position && filters.position !== 'all' && range.position !== filters.position) {
      return false;
    }
    if (
      filters.stackBB !== undefined &&
      filters.stackBB !== 'all' &&
      (range.effective_stack_bb ?? null) !== filters.stackBB
    ) {
      return false;
    }
    if (
      filters.rangeType &&
      filters.rangeType !== 'all' &&
      range.range_type !== filters.rangeType
    ) {
      return false;
    }
    if (query) {
      const haystack = [range.name, range.description ?? '', range.range_type, range.position];
      if (!haystack.some((field) => field.toLowerCase().includes(query))) {
        return false;
      }
    }
    return true;
  });
}

const positionRank = (position: Position): number => {
  const index = POSITION_SORT_ORDER.indexOf(position);
  return index === -1 ? POSITION_SORT_ORDER.length : index;
};

/**
 * Trie les ranges selon la clé demandée. Les stacks non définis restent
 * toujours en fin de liste, quelle que soit la direction du tri.
 */
export function sortRanges(
  ranges: Range[],
  sortBy: RangeSortKey,
  ascending: boolean = true,
): Range[] {
  const dir = ascending ? 1 : -1;
  return [...ranges].sort((a, b) => {
    let cmp: number;
    if (sortBy === 'stack') {
      const stackA = a.effective_stack_bb ?? null;
      const stackB = b.effective_stack_bb ?? null;
      if (stackA === null && stackB !== null) return 1;
      if (stackB === null && stackA !== null) return -1;
      cmp = stackA === null ? 0 : stackA - (stackB as number);
      if (cmp !== 0) return cmp * dir;
    } else if (sortBy === 'position') {
      cmp = positionRank(a.position) - positionRank(b.position);
    } else if (sortBy === 'hands') {
      cmp = Object.keys(a.hands).length - Object.keys(b.hands).length;
    } else {
      cmp = a.name.localeCompare(b.name);
    }
    if (cmp === 0) return a.name.localeCompare(b.name);
    return cmp * dir;
  });
}
