import React from 'react';
import {
  Alert,
  Box,
  Chip,
  FormControl,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Typography,
} from '@mui/material';
import { useTracking } from '../hooks';

interface StatTileProps {
  label: string;
  value: string;
  color: string;
}

const StatTile: React.FC<StatTileProps> = ({ label, value, color }) => (
  <Paper sx={{ p: 2, minWidth: 160, borderLeft: `4px solid ${color}` }}>
    <Typography variant="caption" color="text.secondary">
      {label}
    </Typography>
    <Typography variant="h6" fontWeight="bold">
      {value}
    </Typography>
  </Paper>
);

const formatPercent = (v: number) => `${v.toFixed(1)} %`;
const formatNumber = (v: number) => v.toFixed(2);

const Tracking: React.FC = () => {
  const { players, selectedPlayer, playerStats, loading, error, selectPlayer } = useTracking();

  return (
    <Box sx={{ p: 3, maxWidth: 1100, mx: 'auto' }}>
      <Typography variant="h4" gutterBottom>
        Suivi de joueurs
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Statistiques calculées depuis vos hand histories Winamax enregistrées en local (dossier{' '}
        <code>WINAMAX_HAND_HISTORY_DIR</code>).
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {loading && <LinearProgress sx={{ mb: 2 }} />}

      {players.length === 0 && !loading ? (
        <Alert severity="info">
          Aucun joueur détecté. Vérifiez que le dossier des hand histories Winamax
          (WINAMAX_HAND_HISTORY_DIR) contient des fichiers .txt.
        </Alert>
      ) : (
        <>
          <FormControl sx={{ minWidth: 280, mb: 3 }} size="small">
            <InputLabel id="tracking-player-label">Joueur</InputLabel>
            <Select
              labelId="tracking-player-label"
              label="Joueur"
              value={selectedPlayer ?? ''}
              onChange={(e) => selectPlayer(e.target.value || null)}
            >
              {players.map((name) => (
                <MenuItem key={name} value={name}>
                  {name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {playerStats && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              <StatTile
                label="Mains jouées"
                value={String(playerStats.hands_played)}
                color="#22d3ee"
              />
              <StatTile label="VPIP" value={formatPercent(playerStats.vpip)} color="#a78bfa" />
              <StatTile label="PFR" value={formatPercent(playerStats.pfr)} color="#f43f5e" />
              <StatTile
                label="Facteur d'agression"
                value={
                  playerStats.aggression_factor === null
                    ? '∞'
                    : formatNumber(playerStats.aggression_factor)
                }
                color="#fbbf24"
              />
              <StatTile
                label="Gains totaux"
                value={formatNumber(playerStats.total_won)}
                color="#10b981"
              />
              <StatTile
                label="Winrate (bb/100)"
                value={
                  playerStats.winrate_bb_per_100 === null
                    ? 'n/a'
                    : formatNumber(playerStats.winrate_bb_per_100)
                }
                color="#ec4899"
              />
            </Box>
          )}

          {playerStats && (
            <Box sx={{ mt: 2 }}>
              <Chip
                label={`Joueur suivi : ${playerStats.player}`}
                color="primary"
                variant="outlined"
              />
            </Box>
          )}
        </>
      )}
    </Box>
  );
};

export default Tracking;
