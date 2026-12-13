/**
 * ColorSlotsContext - set de couleurs partagé par toute l'application.
 *
 * Une seule liste de « slots » (id + couleur + libellé) persistée par
 * utilisateur dans le localStorage, partagée entre toutes les ranges et
 * utilisée à la fois par la création de range (couleurs des actions) et par
 * le coloriste. Les actions de la grille sont adossées à des slots dont
 * l'id est la clé d'action : modifier la couleur d'une action ici se
 * répercute partout.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuthContext } from '../auth/AuthContext';
import { ActionType, ColorSlot } from '../types';
import { COLOR_SLOT_CYCLE, defaultColorSlots } from '../utils/constants';
import { getActionColor, getActionLabel } from '../utils/helpers';

const storageKey = (userId: number | undefined) => `poker_tool_color_slots_${userId ?? 'anon'}`;

const legacyPrefix = (userId: number | undefined) => `poker_tool_coloring_${userId ?? 'anon'}_`;

// Garantit qu'une slot existe pour chaque clé d'action : les actions sans slot
// retombaient sur les vieilles ACTION_COLORS (couleurs/labels par défaut), ce
// qui faisait apparaître les anciennes couleurs dans la légende de la grille et
// après sauvegarde/rechargement d'une range. Les slots personnalisées (c…)
// existantes sont conservées telles quelles.
const withActionSlots = (slots: ColorSlot[]): ColorSlot[] => {
  const ids = new Set(slots.map((s) => s.id));
  const missing = defaultColorSlots().filter((s) => !ids.has(s.id));
  return [...slots, ...missing];
};

// Charge les slots globaux ; si absents, migre ceux d'une ancienne entrée de
// coloriage par range (les slots étaient persistés par range avant d'être
// partagés), sinon part des défauts.
const loadSlots = (userId: number | undefined): ColorSlot[] => {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return withActionSlots(parsed);
    }
    const prefix = legacyPrefix(userId);
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        const legacy = JSON.parse(localStorage.getItem(key) ?? 'null');
        if (legacy && Array.isArray(legacy.slots)) return withActionSlots(legacy.slots);
      }
    }
  } catch {
    // ignore
  }
  return defaultColorSlots();
};

export interface ColorSlotsContextType {
  slots: ColorSlot[];
  setSlots: (next: ColorSlot[]) => void;
  updateSlot: (slotId: string, patch: Partial<Pick<ColorSlot, 'color' | 'label'>>) => void;
  addSlot: () => void;
  removeSlot: (slotId: string) => void;
  getSlot: (slotId: string) => ColorSlot | undefined;
  actionColor: (action: ActionType) => string;
  actionLabel: (action: ActionType) => string;
}

// Valeur par défaut (hors provider) : aucune slot personnalisée, les couleurs
// d'actions retombent sur les constantes par défaut.
const ColorSlotsContext = createContext<ColorSlotsContextType>({
  slots: [],
  setSlots: () => {},
  updateSlot: () => {},
  addSlot: () => {},
  removeSlot: () => {},
  getSlot: () => undefined,
  actionColor: (action) => getActionColor(action),
  actionLabel: (action) => getActionLabel(action),
});

export const ColorSlotsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuthContext();
  const userId = user?.id;
  const key = String(userId ?? 'anon');

  const [slots, setSlotsState] = useState<ColorSlot[]>(() => loadSlots(userId));
  // Clé pour laquelle l'état courant a été hydraté : évite d'écraser le
  // localStorage avec l'état initial avant le chargement.
  const [hydratedKey, setHydratedKey] = useState<string>(key);

  useEffect(() => {
    setSlotsState(loadSlots(userId));
    setHydratedKey(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    if (hydratedKey !== key) return;
    try {
      localStorage.setItem(storageKey(userId), JSON.stringify(slots));
    } catch {
      // ignore quota / serialization errors
    }
  }, [slots, userId, hydratedKey, key]);

  const setSlots = useCallback((next: ColorSlot[]) => setSlotsState(next), []);

  const updateSlot = useCallback(
    (slotId: string, patch: Partial<Pick<ColorSlot, 'color' | 'label'>>) => {
      setSlotsState((prev) => prev.map((s) => (s.id === slotId ? { ...s, ...patch } : s)));
    },
    [],
  );

  const addSlot = useCallback(() => {
    setSlotsState((prev) => [
      ...prev,
      {
        id: `c${Date.now()}`,
        color: COLOR_SLOT_CYCLE[prev.length % COLOR_SLOT_CYCLE.length],
        label: 'Nouvelle couleur',
      },
    ]);
  }, []);

  const removeSlot = useCallback((slotId: string) => {
    setSlotsState((prev) => prev.filter((s) => s.id !== slotId));
  }, []);

  const getSlot = useCallback((slotId: string) => slots.find((s) => s.id === slotId), [slots]);

  const actionColor = useCallback((action: ActionType) => getActionColor(action, slots), [slots]);

  const actionLabel = useCallback((action: ActionType) => getActionLabel(action, slots), [slots]);

  const value = useMemo(
    () => ({ slots, setSlots, updateSlot, addSlot, removeSlot, getSlot, actionColor, actionLabel }),
    [slots, setSlots, updateSlot, addSlot, removeSlot, getSlot, actionColor, actionLabel],
  );

  return <ColorSlotsContext.Provider value={value}>{children}</ColorSlotsContext.Provider>;
};

export const useColorSlots = () => useContext(ColorSlotsContext);
