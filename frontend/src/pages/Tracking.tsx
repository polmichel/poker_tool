import React from 'react';
import {
  Alert,
  Box,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Tooltip,
  Typography,
} from '@mui/material';
import { InfoOutlined as InfoOutlinedIcon } from '@mui/icons-material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useTracking } from '../hooks';
import type { PlayerTrackingStats } from '../types/domain/tracking';

interface StatTileProps {
  label: string;
  value: string;
  color: string;
  tooltip: string;
}

const StatTile: React.FC<StatTileProps> = ({ label, value, color, tooltip }) => (
  <Tooltip title={tooltip} arrow placement="top">
    <Paper sx={{ p: 2, minWidth: 160, borderLeft: `4px solid ${color}`, cursor: 'help' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <Typography variant="caption" color="text.secondary">
          {label}
        </Typography>
        <InfoOutlinedIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
      </Box>
      <Typography variant="h6" fontWeight="bold">
        {value}
      </Typography>
    </Paper>
  </Tooltip>
);

interface ChartCardProps {
  title: string;
  tooltip: string;
  children: React.ReactNode;
}

const ChartCard: React.FC<ChartCardProps> = ({ title, tooltip, children }) => (
  <Paper sx={{ p: 2, height: '100%' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
      <Typography variant="h6">{title}</Typography>
      <Tooltip title={tooltip} arrow placement="right">
        <InfoOutlinedIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
      </Tooltip>
    </Box>
    {children}
  </Paper>
);

const formatPercent = (v: number) => `${v.toFixed(1)} %`;
const formatNumber = (v: number) => v.toFixed(2);

const formatNullablePercent = (v: number | null) => (v === null ? 'n/a' : formatPercent(v));

interface WinningsChartRow {
  main: string;
  date: string;
  won: number;
  cumulative: number;
}

const toChartRows = (stats: PlayerTrackingStats): WinningsChartRow[] =>
  stats.winnings_timeline.map((point, index) => ({
    main: `#${index + 1}`,
    date: point.played_at ? new Date(point.played_at).toLocaleString() : point.hand_id,
    won: point.won,
    cumulative: point.cumulative,
  }));

const Tracking: React.FC = () => {
  const { players, selectedPlayer, playerStats, loading, error, selectPlayer } = useTracking();

  const chartRows = playerStats ? toChartRows(playerStats) : [];

  return (
    <Box sx={{ p: 3, maxWidth: 1100, mx: 'auto' }}>
      <Typography variant="h4" gutterBottom>
        Suivi de joueurs
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Statistiques calculées depuis vos hand histories Winamax enregistrées en local (dossier{' '}
        <code>WINAMAX_HAND_HISTORY_DIR</code>). Passez la souris sur une statistique pour voir ce
        qu'elle mesure.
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
                tooltip="Nombre total de mains dans lesquelles le joueur a reçu des cartes."
              />
              <StatTile
                label="Mains gagnées"
                value={String(playerStats.hands_won)}
                color="#34d399"
                tooltip="Nombre de mains remportées (pot gagné) par le joueur."
              />
              <StatTile
                label="Winrate (mains)"
                value={formatPercent(playerStats.winrate_hands_percent)}
                color="#10b981"
                tooltip="Pourcentage de mains jouées qui se terminent par un gain pour le joueur."
              />
              <StatTile
                label="VPIP"
                value={formatPercent(playerStats.vpip)}
                color="#a78bfa"
                tooltip="Voluntarily Put $ In Pot : pourcentage de mains où le joueur a mis de l'argent volontairement dans le pot avant le flop. Un VPIP élevé = joueur loose."
              />
              <StatTile
                label="PFR"
                value={formatPercent(playerStats.pfr)}
                color="#f43f5e"
                tooltip="Pre-Flop Raise : pourcentage de mains où le joueur a relancé avant le flop. Mesure l'agressivité pré-flop."
              />
              <StatTile
                label="Facteur d'agression"
                value={
                  playerStats.aggression_factor === null
                    ? '∞'
                    : formatNumber(playerStats.aggression_factor)
                }
                color="#fbbf24"
                tooltip="Rapport (mises + relances) / calls après le flop. ∞ quand le joueur ne call jamais post-flop. Un AF > 2 = joueur agressif."
              />
              <StatTile
                label="WTSD"
                value={formatNullablePercent(playerStats.wtsd_percent)}
                color="#60a5fa"
                tooltip="Went To Show Down : pourcentage de mains où le joueur est allé jusqu'à l'abattage des cartes."
              />
              <StatTile
                label="W$SD"
                value={formatNullablePercent(playerStats.w_sd_percent)}
                color="#818cf8"
                tooltip="Won $ at Show Down : pourcentage d'abattages remportés quand le joueur y est allé. n/a s'il n'est jamais allé à l'abattage."
              />
              <StatTile
                label="Gains totaux"
                value={formatNumber(playerStats.total_won)}
                color="#10b981"
                tooltip="Somme des pots gagnés par le joueur sur toutes les mains suivies."
              />
              <StatTile
                label="Gain moyen / main"
                value={formatNumber(playerStats.avg_won_per_hand)}
                color="#2dd4bf"
                tooltip="Gain moyen du joueur par main jouée (gains totaux divisés par le nombre de mains)."
              />
              <StatTile
                label="Plus gros gain"
                value={formatNumber(playerStats.biggest_win)}
                color="#a3e635"
                tooltip="Plus gros pot remporté par le joueur sur une seule main."
              />
              <StatTile
                label="Winrate (bb/100)"
                value={
                  playerStats.winrate_bb_per_100 === null
                    ? 'n/a'
                    : formatNumber(playerStats.winrate_bb_per_100)
                }
                color="#ec4899"
                tooltip="Winrate net exprimé en grosses blinds gagnées pour 100 mains jouées. n/a si les blinds sont inconnues."
              />
            </Box>
          )}

          {playerStats && chartRows.length > 0 && (
            <Grid container spacing={3} sx={{ mt: 1 }}>
              <Grid item xs={12} md={6}>
                <ChartCard
                  title="Gains cumulés"
                  tooltip="Courbe du total des gains du joueur, main après main, dans l'ordre chronologique. Une courbe qui monte = joueur gagnant sur la période."
                >
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartRows}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="main" />
                      <YAxis />
                      <RechartsTooltip
                        labelFormatter={(_, payload) => payload?.[0]?.payload?.date}
                      />
                      <Legend />
                      <ReferenceLine y={0} stroke="#888" />
                      <Line
                        type="monotone"
                        dataKey="cumulative"
                        name="Gains cumulés"
                        stroke="#10b981"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>
              </Grid>
              <Grid item xs={12} md={6}>
                <ChartCard
                  title="Gains par main"
                  tooltip="Gain du joueur sur chaque main jouée, comparé à sa ligne de gain moyen par main."
                >
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={chartRows}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="main" />
                      <YAxis />
                      <RechartsTooltip
                        labelFormatter={(_, payload) => payload?.[0]?.payload?.date}
                      />
                      <Legend />
                      <ReferenceLine
                        y={playerStats.avg_won_per_hand}
                        stroke="#fbbf24"
                        strokeDasharray="4 4"
                        label={{ value: 'Gain moyen', position: 'insideTopRight', fontSize: 12 }}
                      />
                      <Bar dataKey="won" name="Gain de la main" fill="#22d3ee" />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>
              </Grid>
            </Grid>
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
