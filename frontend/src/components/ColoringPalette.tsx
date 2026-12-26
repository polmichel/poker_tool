import React from 'react';
import { Box, Button, IconButton, TextField, Tooltip, Typography } from '@mui/material';
import {
  Add as AddIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
} from '@mui/icons-material';
import { ColoringPaletteProps } from '../types';
import { MAX_ACTIVE_COLOR_SLOTS } from '../utils/constants';

/**
 * Palette de l'outil de coloriage.
 *
 * Deux modes :
 * - mode sélection (défaut) : chaque ligne affiche la pastille couleur et le
 *   libellé en texte simple ; cliquer sur la ligne active/désactive la couleur.
 *   Aucun champ éditable, pour ne pas gêner la sélection.
 * - mode édition (bouton crayon) : libellé et couleur éditables, ajout /
 *   suppression de couleurs, puis « Sauvegarder » pour valider (les
 *   modifications portent sur un brouillon et ne sont persistées qu'au
 *   clic sur « Sauvegarder ») ou « Annuler » pour abandonner.
 */
const ColoringPalette: React.FC<ColoringPaletteProps> = ({
  slots,
  activeSlotIds,
  maxActive = MAX_ACTIVE_COLOR_SLOTS,
  editing = false,
  onToggleActive,
  onSlotChange,
  onAddSlot,
  onRemoveSlot,
  onStartEditing,
  onSave,
  onCancelEditing,
}) => {
  return (
    <Box
      data-testid="coloring-palette"
      sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 220 }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {editing
            ? 'Modifiez les couleurs puis sauvegardez.'
            : `Cliquez sur une couleur pour l'activer (1 à ${maxActive} actives) — clic gauche peint, clic droit efface une case.`}
        </Typography>
        {!editing && onStartEditing && (
          <Tooltip title="Éditer les noms et les couleurs">
            <IconButton
              size="small"
              data-testid="palette-edit-toggle"
              aria-label="Éditer les couleurs"
              onClick={onStartEditing}
            >
              <EditIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>
      {slots.map((slot) => {
        const isActive = activeSlotIds.includes(slot.id);
        return (
          <Box
            key={slot.id}
            data-testid={`palette-slot-${slot.id}`}
            aria-pressed={isActive}
            onClick={() => onToggleActive(slot.id)}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              px: 1,
              py: 0.5,
              cursor: 'pointer',
              borderRadius: 1,
              border: isActive ? '2px solid' : '1px solid rgba(255, 255, 255, 0.12)',
              borderColor: isActive ? 'primary.main' : 'transparent',
              backgroundColor: isActive ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
              '&:hover': { backgroundColor: 'rgba(255, 255, 255, 0.05)' },
            }}
          >
            {editing ? (
              <Box
                component="input"
                type="color"
                aria-label={`Couleur ${slot.label}`}
                data-testid={`palette-color-input-${slot.id}`}
                value={slot.color}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onSlotChange(slot.id, { color: e.target.value })}
                sx={{
                  width: 22,
                  height: 22,
                  p: 0,
                  border: 'none',
                  background: 'none',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              />
            ) : (
              <Box
                aria-hidden
                data-testid={`palette-swatch-${slot.id}`}
                sx={{
                  width: 22,
                  height: 22,
                  borderRadius: '4px',
                  backgroundColor: slot.color,
                  flexShrink: 0,
                }}
              />
            )}
            {editing ? (
              <TextField
                size="small"
                variant="standard"
                value={slot.label}
                placeholder="Signification…"
                inputProps={{ 'data-testid': `palette-label-input-${slot.id}` }}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => onSlotChange(slot.id, { label: e.target.value })}
                sx={{ flexGrow: 1, input: { fontSize: 12, color: 'text.primary', py: 0.25 } }}
              />
            ) : (
              <Typography
                variant="body2"
                data-testid={`palette-label-${slot.id}`}
                sx={{ flexGrow: 1, userSelect: 'none' }}
              >
                {slot.label || 'Sans nom'}
              </Typography>
            )}
            {editing && onRemoveSlot && (
              <Tooltip title="Supprimer cette couleur">
                <IconButton
                  size="small"
                  data-testid={`palette-remove-${slot.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveSlot(slot.id);
                  }}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        );
      })}
      {editing ? (
        <Box sx={{ display: 'flex', gap: 1, mt: 1, alignItems: 'center' }}>
          {onAddSlot && (
            <Button
              size="small"
              startIcon={<AddIcon />}
              onClick={onAddSlot}
              data-testid="palette-add-slot"
              sx={{ textTransform: 'none' }}
            >
              Ajouter une couleur
            </Button>
          )}
          <Button
            size="small"
            variant="contained"
            color="primary"
            startIcon={<CheckIcon />}
            onClick={onSave}
            data-testid="palette-save"
          >
            Sauvegarder
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<CloseIcon />}
            onClick={onCancelEditing}
            data-testid="palette-cancel"
          >
            Annuler
          </Button>
        </Box>
      ) : null}
    </Box>
  );
};

export default ColoringPalette;
