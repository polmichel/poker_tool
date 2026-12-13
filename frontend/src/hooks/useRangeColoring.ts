import { useCallback, useEffect, useState } from 'react';
import { useAuthContext } from '../auth/AuthContext';
import { useColorSlots } from '../contexts';
import { ColorSlot } from '../types';

/**
 * Coloriage client-side d'une range (outil de révision). Persistance locale
 * (localStorage) : seules les cellules colorées sont persistées par range et
 * par utilisateur, tandis que le set de couleurs (slots) est partagé entre
 * toutes les ranges via ColorSlotsContext — même approche de stockage que
 * useRangeFolders, évite une migration backend.
 */

const storageKey = (userId: number | undefined, rangeId: number) =>
  `poker_tool_coloring_${userId ?? 'anon'}_${rangeId}`;

// Charge les cellules d'une range. Accepte l'ancien format { slots, cells }
// (les slots y étaient persistés par range) comme le nouveau (record simple
// main -> ids de slots).
const loadCells = (userId: number | undefined, rangeId: number): Record<string, string[]> => {
  try {
    const raw = localStorage.getItem(storageKey(userId, rangeId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const cells =
      'cells' in parsed && parsed.cells && typeof parsed.cells === 'object' ? parsed.cells : parsed;
    const out: Record<string, string[]> = {};
    for (const [hand, slotIds] of Object.entries(cells)) {
      if (Array.isArray(slotIds)) {
        out[hand] = slotIds.filter((id): id is string => typeof id === 'string');
      }
    }
    return out;
  } catch {
    return {};
  }
};

const saveCells = (
  cells: Record<string, string[]>,
  userId: number | undefined,
  rangeId: number,
) => {
  try {
    localStorage.setItem(storageKey(userId, rangeId), JSON.stringify(cells));
  } catch {
    // ignore quota / serialization errors
  }
};

/**
 * Hook gérant le coloriage d'une range + persistance localStorage des cellules.
 * Les slots (couleurs + libellés) proviennent du set partagé global
 * (useColorSlots) : identiques pour toutes les ranges.
 * @param rangeId ID de la range coloriée (null = aucune range sélectionnée).
 */
export function useRangeColoring(rangeId: number | null) {
  const { user } = useAuthContext();
  const userId = user?.id;
  const {
    slots,
    setSlots: setSharedSlots,
    updateSlot,
    addSlot,
    removeSlot: removeSharedSlot,
  } = useColorSlots();

  const [cells, setCells] = useState<Record<string, string[]>>({});
  // Clé (user:range) pour laquelle l'état courant a été hydraté depuis le
  // stockage : évite d'écraser le localStorage avec l'état vide initial.
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);

  const key = rangeId == null ? null : `${userId ?? 'anon'}:${rangeId}`;

  // Recharge les cellules quand l'utilisateur ou la range change.
  useEffect(() => {
    setCells(key === null ? {} : loadCells(userId, rangeId!));
    setHydratedKey(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Persiste les cellules à chaque changement, une fois l'hydratation faite.
  useEffect(() => {
    if (rangeId == null || hydratedKey !== key) return;
    saveCells(cells, userId, rangeId);
  }, [cells, userId, rangeId, hydratedKey, key]);

  // Retire des cellules les slots dont les ids sont donnés.
  const purgeCells = useCallback((removedIds: Set<string>) => {
    setCells((prev) => {
      const next: Record<string, string[]> = {};
      for (const [hand, slotIds] of Object.entries(prev)) {
        const kept = slotIds.filter((id) => !removedIds.has(id));
        if (kept.length > 0) next[hand] = kept;
      }
      return next;
    });
  }, []);

  // Remplace toute la liste des slots (mode édition de la palette) : le set
  // est partagé, on nettoie aussi les cellules des slots supprimés.
  const setSlots = useCallback(
    (next: ColorSlot[]) => {
      setCells((prev) => {
        const nextIds = new Set(next.map((s) => s.id));
        const cleaned: Record<string, string[]> = {};
        for (const [hand, slotIds] of Object.entries(prev)) {
          const kept = slotIds.filter((id) => nextIds.has(id));
          if (kept.length > 0) cleaned[hand] = kept;
        }
        return cleaned;
      });
      setSharedSlots(next);
    },
    [setSharedSlots],
  );

  const removeSlot = useCallback(
    (slotId: string) => {
      purgeCells(new Set([slotId]));
      removeSharedSlot(slotId);
    },
    [purgeCells, removeSharedSlot],
  );

  // Ajoute les slots donnés à une main (union, sans doublons). Une main sans
  // couleur restante est retirée de la map.
  const paint = useCallback((hand: string, slotIds: string[]) => {
    if (slotIds.length === 0) return;
    setCells((prev) => {
      const current = prev[hand] ?? [];
      const next = Array.from(new Set([...current, ...slotIds]));
      const cells = { ...prev };
      if (next.length > 0) {
        cells[hand] = next;
      } else {
        delete cells[hand];
      }
      return cells;
    });
  }, []);

  const clearCell = useCallback((hand: string) => {
    setCells((prev) => {
      if (!(hand in prev)) return prev;
      const next = { ...prev };
      delete next[hand];
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    setCells({});
  }, []);

  return {
    slots,
    cells,
    updateSlot,
    addSlot,
    removeSlot,
    setSlots,
    paint,
    clearCell,
    clearAll,
  };
}
