import React from 'react';
import { Box, Button, IconButton, TextField, Tooltip, Typography } from '@mui/material';
import { Add as AddIcon, Delete as DeleteIcon } from '@mui/icons-material';
import { ColoringPaletteProps } from '../types';
import { MAX_ACTIVE_COLOR_SLOTS } from '../utils/constants';

/**
 * Palette de l'outil de coloriage : chaque ligne est une couleur avec son
 * libellé (signification). Cliquer sur une ligne active/désactive la couleur
 * (jusqu'à maxActive couleurs peintes d'un coup).
 */
const ColoringPalette: React.FC<ColoringPaletteProps> = ({
  slots,
  activeSlotIds,
  maxActive = MAX_ACTIVE_COLOR_SLOTS,
  onToggleActive,
  onSlotChange,
  onAddSlot,
  onRemoveSlot,
}) => {
  return (
    <Box
      data-testid="coloring-palette"
      sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 220 }}
    >
      <Typography variant="caption" color="text.secondary">
        Cliquez sur une couleur pour l'activer ({`1 à ${maxActive}`} actives) — clic gauche peint,
        clic droit efface une case.
      </Typography>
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
          </Box>
        );
      })}
      <Button
        size="small"
        startIcon={<AddIcon />}
        onClick={onAddSlot}
        data-testid="palette-add-slot"
        sx={{ alignSelf: 'flex-start', textTransform: 'none' }}
      >
        Ajouter une couleur
      </Button>
    </Box>
  );
};

export default ColoringPalette;
