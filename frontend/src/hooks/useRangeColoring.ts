import { useCallback, useEffect, useState } from 'react';
import { useAuthContext } from '../auth/AuthContext';
import { ColorSlot, RangeColoring } from '../types';
import { COLOR_SLOT_CYCLE, DEFAULT_COLOR_SLOTS } from '../utils/constants';

/**
 * Coloriage client-side d'une range (outil de révision). Persistance locale
 * (localStorage) cléée par utilisateur et par range — même approche que
 * useRangeFolders, évite une migration backend.
 */

const storageKey = (userId: number | undefined, rangeId: number) =>
  `poker_tool_coloring_${userId ?? 'anon'}_${rangeId}`;

const emptyColoring = (): RangeColoring => ({
  slots: DEFAULT_COLOR_SLOTS.map((s) => ({ ...s })),
  cells: {},
});

const load = (userId: number | undefined, rangeId: number): RangeColoring => {
  try {
    const raw = localStorage.getItem(storageKey(userId, rangeId));
    if (!raw) return emptyColoring();
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      !Array.isArray(parsed.slots) ||
      typeof parsed.cells !== 'object' ||
      parsed.cells === null
    ) {
      return emptyColoring();
    }
    return { slots: parsed.slots, cells: parsed.cells };
  } catch {
    return emptyColoring();
  }
};

const save = (coloring: RangeColoring, userId: number | undefined, rangeId: number) => {
  try {
    localStorage.setItem(storageKey(userId, rangeId), JSON.stringify(coloring));
  } catch {
    // ignore quota / serialization errors
  }
};

/**
 * Hook gérant le coloriage d'une range + persistance localStorage.
 * @param rangeId ID de la range coloriée (null = aucune range sélectionnée).
 */
export function useRangeColoring(rangeId: number | null) {
  const { user } = useAuthContext();
  const userId = user?.id;
  const [coloring, setColoring] = useState<RangeColoring>(emptyColoring);
  // Clé (user:range) pour laquelle l'état courant a été hydraté depuis le
  // stockage : évite d'écraser le localStorage avec l'état vide initial.
  const [hydratedKey, setHydratedKey] = useState<string | null>(null);

  const key = rangeId == null ? null : `${userId ?? 'anon'}:${rangeId}`;

  // Recharge le coloriage quand l'utilisateur ou la range change.
  useEffect(() => {
    setColoring(key === null ? emptyColoring() : load(userId, rangeId!));
    setHydratedKey(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Persiste à chaque changement, une fois l'hydratation faite.
  useEffect(() => {
    if (rangeId == null || hydratedKey !== key) return;
    save(coloring, userId, rangeId);
  }, [coloring, userId, rangeId, hydratedKey, key]);

  const updateSlot = useCallback(
    (slotId: string, patch: Partial<Pick<ColorSlot, 'color' | 'label'>>) => {
      setColoring((prev) => ({
        ...prev,
        slots: prev.slots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)),
      }));
    },
    [],
  );

  const addSlot = useCallback(() => {
    setColoring((prev) => {
      const id = `c${Date.now()}`;
      const color = COLOR_SLOT_CYCLE[prev.slots.length % COLOR_SLOT_CYCLE.length];
      return { ...prev, slots: [...prev.slots, { id, color, label: 'Nouvelle couleur' }] };
    });
  }, []);

  const removeSlot = useCallback((slotId: string) => {
    setColoring((prev) => {
      const cells: Record<string, string[]> = {};
      for (const [hand, slotIds] of Object.entries(prev.cells)) {
        const kept = slotIds.filter((id) => id !== slotId);
        if (kept.length > 0) cells[hand] = kept;
      }
      return { slots: prev.slots.filter((s) => s.id !== slotId), cells };
    });
  }, []);

  // Remplace toute la liste des slots (mode édition de la palette) et
  // nettoie les cellules des slots supprimés.
  const setSlots = useCallback((next: ColorSlot[]) => {
    setColoring((prev) => {
      const ids = new Set(next.map((s) => s.id));
      const cells: Record<string, string[]> = {};
      for (const [hand, slotIds] of Object.entries(prev.cells)) {
        const kept = slotIds.filter((id) => ids.has(id));
        if (kept.length > 0) cells[hand] = kept;
      }
      return { slots: next, cells };
    });
  }, []);

  // Ajoute les slots donnés à une main (union, sans doublons). Une main sans
  // couleur restante est retirée de la map.
  const paint = useCallback((hand: string, slotIds: string[]) => {
    if (slotIds.length === 0) return;
    setColoring((prev) => {
      const current = prev.cells[hand] ?? [];
      const next = Array.from(new Set([...current, ...slotIds]));
      const cells = { ...prev.cells };
      if (next.length > 0) {
        cells[hand] = next;
      } else {
        delete cells[hand];
      }
      return { ...prev, cells };
    });
  }, []);

  const clearCell = useCallback((hand: string) => {
    setColoring((prev) => {
      if (!(hand in prev.cells)) return prev;
      const cells = { ...prev.cells };
      delete cells[hand];
      return { ...prev, cells };
    });
  }, []);

  const clearAll = useCallback(() => {
    setColoring((prev) => ({ ...prev, cells: {} }));
  }, []);

  return {
    slots: coloring.slots,
    cells: coloring.cells,
    updateSlot,
    addSlot,
    removeSlot,
    setSlots,
    paint,
    clearCell,
    clearAll,
  };
}
