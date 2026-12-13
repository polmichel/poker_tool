import { useCallback, useState } from 'react';
import { useColorSlots } from '../contexts';
import { ColorSlot } from '../types';
import { COLOR_SLOT_CYCLE } from '../utils/constants';

/**
 * Mode édition de la palette de couleurs partagée : les modifications portent
 * sur un brouillon (draftSlots) et ne sont appliquées au set partagé
 * (persistance incluse) qu'au clic sur « Sauvegarder ». Utilisé à l'identique
 * par le coloriste et par la création de range.
 */
export function useColorSlotsEditor() {
  const { slots, setSlots } = useColorSlots();
  const [editing, setEditing] = useState(false);
  const [draftSlots, setDraftSlots] = useState<ColorSlot[]>([]);

  const startEditing = useCallback(() => {
    setDraftSlots(slots.map((s) => ({ ...s })));
    setEditing(true);
  }, [slots]);

  const saveEditing = useCallback(() => {
    setSlots(draftSlots);
    setEditing(false);
  }, [draftSlots, setSlots]);

  const cancelEditing = useCallback(() => {
    setEditing(false);
  }, []);

  const draftSlotChange = useCallback(
    (slotId: string, patch: Partial<Pick<ColorSlot, 'color' | 'label'>>) => {
      setDraftSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, ...patch } : s)));
    },
    [],
  );

  const draftAddSlot = useCallback(() => {
    setDraftSlots((prev) => [
      ...prev,
      {
        id: `c${Date.now()}`,
        color: COLOR_SLOT_CYCLE[prev.length % COLOR_SLOT_CYCLE.length],
        label: 'Nouvelle couleur',
      },
    ]);
  }, []);

  const draftRemoveSlot = useCallback((slotId: string) => {
    setDraftSlots((prev) => prev.filter((s) => s.id !== slotId));
  }, []);

  return {
    editing,
    draftSlots,
    startEditing,
    saveEditing,
    cancelEditing,
    draftSlotChange,
    draftAddSlot,
    draftRemoveSlot,
  };
}
