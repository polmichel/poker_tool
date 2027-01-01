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
  Tooltip,
  Typography,
} from '@mui/material';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import { useTracking } from '../hooks';

interface StatTileProps {
  label: string;
  value: string;
  color: string;
  info?: string;
}

const StatTile: React.FC<StatTileProps> = ({ label, value, color, info }) => (
  <Paper sx={{ p: 2, minWidth: 160, borderLeft: `4px solid ${color}` }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      {info && (
        <Tooltip title={info} arrow placement="top">
          <InfoOutlinedIcon sx={{ fontSize: 14, color: 'text.secondary', cursor: 'help' }} />
        </Tooltip>
      )}
    </Box>
    <Typography variant="h6" fontWeight="bold">
      {value}
    </Typography>
  </Paper>
);

const isFiniteNumber = (v: number): boolean => Number.isFinite(v);

const formatPercent = (v: number) => (isFiniteNumber(v) ? `${v.toFixed(1)} %` : 'erreur');
const formatNumber = (v: number) => (isFiniteNumber(v) ? v.toFixed(2) : 'erreur');
const formatNullablePercent = (v: number | null) => (v === null ? 'n/a' : formatPercent(v));
const formatChips = (v: number) =>
  isFiniteNumber(v)
    ? `${v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} jetons`
    : 'erreur';
const formatWinrate = (v: number | null) =>
  v === null ? 'n/a' : isFiniteNumber(v) ? `${v.toFixed(2)} bb/100` : 'erreur';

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
                info="Nombre total de mains distribuées où le joueur était assis à la table."
              />
              <StatTile
                label="VPIP"
                value={formatPercent(playerStats.vpip)}
                color="#a78bfa"
                info="Voluntarily Put In Pot : % de mains où le joueur met volontairement de l'argent dans le pot (call, bet ou raise preflop). Un VPIP élevé = joueur loose."
              />
              <StatTile
                label="PFR"
                value={formatPercent(playerStats.pfr)}
                color="#f43f5e"
                info="Pre-Flop Raise : % de mains où le joueur est le premier à relancer preflop. Un PFR très inférieur au VPIP = joueur passif."
              />
              <StatTile
                label="3-bet"
                value={formatNullablePercent(playerStats.three_bet)}
                color="#fb7185"
                info="% de mains où le joueur sur-relance preflop après une relance adverse (3-bet), parmi les mains où il a suivi une relance."
              />
              <StatTile
                label="Fold to 3-bet"
                value={formatNullablePercent(playerStats.fold_to_three_bet)}
                color="#f87171"
                info="% de mains où le joueur se couche preflop après avoir investi de l'argent et fait face à un 3-bet."
              />
              <StatTile
                label="C-bet"
                value={formatNullablePercent(playerStats.cbet)}
                color="#a78bfa"
                info="% de fois où le joueur, agresseur preflop, mise au flop (continuation bet)."
              />
              <StatTile
                label="Fold to C-bet"
                value={formatNullablePercent(playerStats.fold_to_cbet)}
                color="#c4b5fd"
                info="% de fois où le joueur se couche au flop face à la mise de l'agresseur preflop."
              />
              <StatTile
                label="WTSD"
                value={formatNullablePercent(playerStats.wtsd)}
                color="#38bdf8"
                info="Went To ShowDown : % de mains jouées où le joueur va jusqu'à l'abattage (montre ses cartes)."
              />
              <StatTile
                label="W$SD"
                value={formatNullablePercent(playerStats.won_at_showdown)}
                color="#7dd3fc"
                info="Won $ at ShowDown : % de mains à l'abattage où le joueur remporte le pot."
              />
              <StatTile
                label="Steal"
                value={formatNullablePercent(playerStats.steal)}
                color="#2dd4bf"
                info="% de mains où le joueur ouvre preflop (première relance) depuis une position tardive (petite blind, bouton ou cutoff), parmi les mains jouées depuis ces positions."
              />
              <StatTile
                label="Facteur d'agression"
                value={
                  playerStats.aggression_factor === null
                    ? '∞'
                    : formatNumber(playerStats.aggression_factor)
                }
                color="#fbbf24"
                info="Post-flop : (mises + relances) / calls. > 1 = agressif, < 1 = passif. Infini quand le joueur ne call jamais post-flop."
              />
              <StatTile
                label="Gains totaux"
                value={formatChips(playerStats.total_won)}
                color="#10b981"
                info="Gain net sur l'ensemble des mains jouées (jetons gagnés - jetons investis), en jetons."
              />
              <StatTile
                label="Winrate (bb/100)"
                value={formatWinrate(playerStats.winrate_bb_per_100)}
                color="#ec4899"
                info="Gain net moyen en grosses blinds pour 100 mains jouées (bb/100)."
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
