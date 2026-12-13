import React, { useCallback, useMemo, useState } from 'react';
import {
  Box,
  Typography,
  Paper,
  Divider,
  Button,
  TextField,
  MenuItem,
  Chip,
  Tooltip,
} from '@mui/material';
import { DeleteSweep as DeleteSweepIcon, Palette as PaletteIcon } from '@mui/icons-material';
import { useSearchParams } from 'react-router';
import { ColoringGrid, ColoringPalette } from '../components';
import { useRanges, useRangeColoring, useColorSlotsEditor } from '../hooks';
import { EMPTY_RANGE_ID, MAX_ACTIVE_COLOR_SLOTS } from '../utils/constants';

/**
 * Module « Le Coloriste » : outil de coloriage pour réviser les ranges
 * enregistrées, ou travailler sur une range vide. On choisit une range (ou la
 * « range vide »), on active 1 à 2 couleurs (chacune avec sa signification),
 * puis on peint la grille au clic/glissé : deux couleurs actives peignent les
 * deux moitiés de la case. Clic droit sur une case pour l'effacer. Les cellules
 * coloriées sont persistées localement par range ; le set de couleurs est
 * partagé entre toutes les ranges (et avec la création de range).
 */
const RangeColoring: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { ranges, loading, error } = useRanges();

  const paramRangeId = searchParams.get('range');
  const [selectedRangeId, setSelectedRangeId] = useState<number | null>(
    paramRangeId !== null ? parseInt(paramRangeId, 10) : null,
  );

  const { slots, cells, paint, clearCell, clearAll } = useRangeColoring(selectedRangeId);
  const paletteEditor = useColorSlotsEditor();

  // Couleurs actives (peintes d'un coup) : 1 à MAX_ACTIVE_COLOR_SLOTS.
  const [activeSlotIds, setActiveSlotIds] = useState<string[]>([]);

  const toggleSlot = useCallback((slotId: string) => {
    setActiveSlotIds((prev) => {
      if (prev.includes(slotId)) return prev.filter((id) => id !== slotId);
      const next = [...prev, slotId];
      return next.length > MAX_ACTIVE_COLOR_SLOTS
        ? next.slice(next.length - MAX_ACTIVE_COLOR_SLOTS)
        : next;
    });
  }, []);

  const handleSelectRange = useCallback(
    (id: number | null) => {
      setSelectedRangeId(id);
      setActiveSlotIds([]);
      paletteEditor.cancelEditing();
      if (id == null) {
        searchParams.delete('range');
      } else {
        searchParams.set('range', String(id));
      }
      setSearchParams(searchParams);
    },
    [searchParams, setSearchParams, paletteEditor],
  );

  const handleClearAll = useCallback(() => {
    if (window.confirm('Effacer toutes les couleurs de cette range ?')) {
      clearAll();
    }
  }, [clearAll]);

  const selectedRange = useMemo(
    () => ranges.find((r) => r.id === selectedRangeId) ?? null,
    [ranges, selectedRangeId],
  );

  // Nombre de mains colorées par slot (pour la légende).
  const slotCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const slotIds of Object.values(cells)) {
      for (const id of slotIds) {
        counts[id] = (counts[id] ?? 0) + 1;
      }
    }
    return counts;
  }, [cells]);

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography>Chargement...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography color="error">{error}</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      {/* En-tête */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
        <PaletteIcon color="primary" />
        <Typography variant="h4" component="h1">
          Le Coloriste
        </Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Choisissez une range enregistrée (ou « Range vide » pour partir d'une grille vierge),
        activez une ou deux couleurs puis peignez la grille (clic gauche ou glissé) : avec deux
        couleurs actives, chaque case est peinte en deux moitiés. Clic droit sur une case pour
        l'effacer. Chaque couleur a sa propre signification, modifiable via le bouton crayon de la
        palette.
      </Typography>

      {/* Sélection de la range */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <TextField
          select
          label="Range à colorier"
          size="small"
          value={selectedRangeId ?? ''}
          onChange={(e) => {
            const value = e.target.value;
            handleSelectRange(value === '' ? null : parseInt(value, 10));
          }}
          sx={{ minWidth: 260 }}
          data-testid="range-selector"
        >
          <MenuItem value={EMPTY_RANGE_ID}>Range vide (nouvelle)</MenuItem>
          {ranges.length === 0 && (
            <MenuItem value="" disabled>
              Aucune range enregistrée
            </MenuItem>
          )}
          {ranges.map((range) => (
            <MenuItem key={range.id} value={range.id}>
              {range.name} ({range.position})
            </MenuItem>
          ))}
        </TextField>
        {selectedRange && (
          <Chip label={`${selectedRange.range_type} · ${selectedRange.position}`} size="small" />
        )}
        {selectedRangeId === EMPTY_RANGE_ID && <Chip label="Range vide" size="small" />}
        {selectedRangeId != null && (
          <Tooltip title="Effacer toutes les couleurs de cette range">
            <Button
              variant="outlined"
              color="error"
              size="small"
              startIcon={<DeleteSweepIcon />}
              onClick={handleClearAll}
              data-testid="clear-all-button"
            >
              Tout effacer
            </Button>
          </Tooltip>
        )}
      </Box>

      {selectedRangeId == null ? (
        <Paper sx={{ p: 3 }}>
          <Typography color="text.secondary">
            Sélectionnez une range ci-dessus pour commencer à la colorier.
          </Typography>
        </Paper>
      ) : (
        <>
          {/* Légende : signification + nombre de mains par couleur */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            {slots.map((slot) => (
              <Chip
                key={slot.id}
                size="small"
                label={`${slot.label || 'Sans nom'}: ${slotCounts[slot.id] ?? 0} mains`}
                sx={{ backgroundColor: slot.color, color: '#000000' }}
                data-testid={`legend-chip-${slot.id}`}
              />
            ))}
          </Box>

          <Divider sx={{ my: 2 }} />

          {/* Palette + grille */}
          <Paper sx={{ p: 2 }}>
            <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <Box sx={{ overflow: 'auto' }}>
                <ColoringGrid
                  cells={cells}
                  slots={slots}
                  activeSlotIds={activeSlotIds}
                  onPaint={paint}
                  onClearCell={clearCell}
                  cellSize={40}
                />
              </Box>
              <ColoringPalette
                slots={paletteEditor.editing ? paletteEditor.draftSlots : slots}
                activeSlotIds={activeSlotIds}
                editing={paletteEditor.editing}
                onToggleActive={toggleSlot}
                onSlotChange={paletteEditor.draftSlotChange}
                onAddSlot={paletteEditor.draftAddSlot}
                onRemoveSlot={paletteEditor.draftRemoveSlot}
                onStartEditing={paletteEditor.startEditing}
                onSave={paletteEditor.saveEditing}
                onCancelEditing={paletteEditor.cancelEditing}
              />
            </Box>
          </Paper>
        </>
      )}
    </Box>
  );
};

export default RangeColoring;
