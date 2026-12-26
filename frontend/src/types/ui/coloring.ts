/**
 * Range coloring types — outil de coloriage pour réviser les ranges.
 * Une "slot" de couleur a une signification (libellé) éditable par l'utilisateur.
 * Chaque main de la grille peut porter plusieurs slots (couleurs).
 */
import { z } from 'zod';

export const ColorSlotSchema = z.object({
  id: z.string(),
  color: z.string(),
  label: z.string(),
});
export type ColorSlot = z.infer<typeof ColorSlotSchema>;

// cells : notation de main -> ids des slots appliqués (dans l'ordre d'application)
export const RangeColoringSchema = z.object({
  slots: z.array(ColorSlotSchema),
  cells: z.record(z.string(), z.array(z.string())),
});
export type RangeColoring = z.infer<typeof RangeColoringSchema>;

export interface ColoringGridProps {
  cells: Record<string, string[]>;
  slots: ColorSlot[];
  activeSlotIds: string[];
  onPaint: (hand: string, slotIds: string[]) => void;
  onClearCell: (hand: string) => void;
  cellSize?: number;
  showLabels?: boolean;
}

export interface ColoringPaletteProps {
  slots: ColorSlot[];
  activeSlotIds: string[];
  maxActive?: number;
  // Mode édition : libellés/couleurs éditables + boutons sauvegarder/annuler.
  // Hors mode édition, les lignes ne servent qu'à sélectionner une couleur.
  editing?: boolean;
  onToggleActive: (slotId: string) => void;
  onSlotChange: (slotId: string, patch: Partial<Pick<ColorSlot, 'color' | 'label'>>) => void;
  onAddSlot?: () => void;
  onRemoveSlot?: (slotId: string) => void;
  onStartEditing?: () => void;
  onSave?: () => void;
  onCancelEditing?: () => void;
}
