import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Box, Paper } from '@mui/material';
import { ColoringGridProps } from '../types';
import { RANKS } from '../utils/constants';

// Construit le fond d'une cellule à partir des couleurs de ses slots :
// 0 couleur -> fond neutre, 1 couleur -> uni, n couleurs -> bandes égales.
export const cellBackground = (colorHexes: string[]): string => {
  if (colorHexes.length === 0) return 'rgba(148, 163, 184, 0.08)';
  if (colorHexes.length === 1) return colorHexes[0];
  const share = 100 / colorHexes.length;
  const stops = colorHexes.map((c, i) => `${c} ${i * share}% ${(i + 1) * share}%`);
  return `linear-gradient(to right, ${stops.join(', ')})`;
};

// Texte lisible sur un fond donné (luminosité perçue).
const getTextColor = (bgColor: string): string => {
  const hexToRgb = (hex: string) => ({
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  });
  try {
    const { r, g, b } = hexToRgb(bgColor);
    return (r * 299 + g * 587 + b * 114) / 1000 > 130 ? '#000000' : '#FFFFFF';
  } catch {
    return '#FFFFFF';
  }
};

const ColoringGrid: React.FC<ColoringGridProps> = ({
  cells,
  slots,
  activeSlotIds,
  onPaint,
  onClearCell,
  cellSize = 40,
  showLabels = true,
}) => {
  // Mode peinture : vrai tant que le bouton gauche est enfoncé sur la grille.
  const [isPainting, setIsPainting] = useState(false);
  // Mains déjà peintes pendant le glissé courant (évite les doubles appels).
  const paintedRef = useRef<Set<string>>(new Set());

  const slotColor = useCallback(
    (slotId: string) => slots.find((s) => s.id === slotId)?.color,
    [slots],
  );

  const paintCell = useCallback(
    (hand: string) => {
      if (activeSlotIds.length === 0) return;
      onPaint(hand, activeSlotIds);
    },
    [activeSlotIds, onPaint],
  );

  const handleCellMouseDown = useCallback(
    (e: React.MouseEvent, hand: string) => {
      if (e.button !== 0) return;
      e.preventDefault();
      setIsPainting(true);
      paintedRef.current = new Set([hand]);
      paintCell(hand);
    },
    [paintCell],
  );

  const handleCellMouseEnter = useCallback(
    (hand: string) => {
      if (!isPainting) return;
      if (paintedRef.current.has(hand)) return;
      paintedRef.current.add(hand);
      paintCell(hand);
    },
    [isPainting, paintCell],
  );

  const handleCellContextMenu = useCallback(
    (e: React.MouseEvent, hand: string) => {
      e.preventDefault();
      onClearCell(hand);
    },
    [onClearCell],
  );

  // Arrête la peinture quand le bouton est relâché, partout dans le document.
  useEffect(() => {
    const handleMouseUp = () => {
      if (isPainting) {
        setIsPainting(false);
        paintedRef.current = new Set();
      }
    };
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isPainting]);

  // Génère la notation de la main à la position (i, j) de la grille 13x13.
  const handAt = (i: number, j: number): string => {
    if (i < j) return `${RANKS[i]}${RANKS[j]}s`;
    if (i > j) return `${RANKS[j]}${RANKS[i]}o`;
    return `${RANKS[i]}${RANKS[j]}`;
  };

  return (
    <Box sx={{ display: 'inline-block' }}>
      {/* Labels des colonnes (en haut) */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 0.5 }}>
        {RANKS.map((rank, colIndex) => (
          <Box
            key={colIndex}
            sx={{
              width: cellSize,
              height: cellSize / 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 10,
              fontWeight: 'bold',
              color: 'text.secondary',
            }}
          >
            {rank}
          </Box>
        ))}
      </Box>

      <Box sx={{ display: 'flex' }}>
        {/* Labels des lignes (à gauche) */}
        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          {RANKS.map((rank, rowIndex) => (
            <Box
              key={rowIndex}
              sx={{
                width: cellSize / 2,
                height: cellSize,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 10,
                fontWeight: 'bold',
                color: 'text.secondary',
              }}
            >
              {rank}
            </Box>
          ))}
        </Box>

        {/* Cellules */}
        <Box sx={{ display: 'flex', flexDirection: 'column' }}>
          {RANKS.map((_, rowIndex) => (
            <Box key={rowIndex} sx={{ display: 'flex' }}>
              {RANKS.map((_, colIndex) => {
                const hand = handAt(rowIndex, colIndex);
                const slotIds = cells[hand] ?? [];
                const hexes = slotIds.map(slotColor).filter((c): c is string => Boolean(c));
                const bg = cellBackground(hexes);
                const textColor = getTextColor(hexes[0] ?? '#121821');
                // Pas de bordure sur les cases peintes : le liseré sombre encadre
                // chaque moitié de couleur et crée une ligne colorée parasite.
                const border = hexes.length > 0 ? 'none' : '1px solid rgba(0, 0, 0, 0.2)';
                return (
                  <Paper
                    key={hand}
                    data-testid={`coloring-cell-${hand}`}
                    style={{ background: bg }}
                    sx={{
                      width: cellSize,
                      height: cellSize,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border,
                      cursor: 'pointer',
                      fontSize: 10,
                      fontWeight: 'bold',
                      color: textColor,
                      userSelect: 'none',
                      transition: 'all 0.15s ease',
                      '&:hover': {
                        opacity: 0.85,
                        transform: 'scale(1.05)',
                      },
                    }}
                    onMouseDown={(e) => handleCellMouseDown(e, hand)}
                    onMouseEnter={() => handleCellMouseEnter(hand)}
                    onContextMenu={(e) => handleCellContextMenu(e, hand)}
                  >
                    {showLabels && hand}
                  </Paper>
                );
              })}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
};

export default ColoringGrid;
