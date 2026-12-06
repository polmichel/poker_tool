import { useState, useEffect, useCallback, useRef } from 'react';
import { TrackingApi } from '../api';
import type { PlayerTrackingStats } from '../types/domain/tracking';
import { useAsyncState } from './useAsyncState';
import { extractErrorMessage } from '../utils/errors';

// Hook personnalise pour le suivi de joueurs (hand histories Winamax locales).
// Depend de TrackingApi (injectable). L'etat interne reste prive : l'UI n'a
// acces qu'aux intentions (fetchPlayers, selectPlayer, ...) pas aux setters.
export function useTracking(trackingApi?: TrackingApi) {
  const trackingApiRef = useRef<TrackingApi>(trackingApi ?? new TrackingApi());
  const api = trackingApiRef.current;
  const [players, setPlayers] = useState<string[]>([]);
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);
  const [playerStats, setPlayerStats] = useState<PlayerTrackingStats | null>(null);
  const { loading, error, run, setError } = useAsyncState(true);

  // Charger la liste des joueurs suivis
  const fetchPlayers = useCallback(async () => {
    try {
      const names = await run(() => api.players());
      setPlayers(names);
      return names;
    } catch (err) {
      setError(extractErrorMessage(err, 'Erreur lors du chargement des joueurs suivis'));
      console.error('Error fetching tracked players:', err);
      return null;
    }
  }, [api, run, setError]);

  // Charger les statistiques d'un joueur et le selectionner
  const selectPlayer = useCallback(
    async (name: string | null) => {
      setSelectedPlayer(name);
      if (!name) {
        setPlayerStats(null);
        return null;
      }
      try {
        const data = await run(() => api.stats(name));
        setPlayerStats(data);
        return data;
      } catch (err) {
        setPlayerStats(null);
        setError(
          extractErrorMessage(err, `Erreur lors du chargement des statistiques du joueur ${name}`),
        );
        console.error(`Error fetching tracking stats for ${name}:`, err);
        return null;
      }
    },
    [api, run, setError],
  );

  // Initialiser le hook : charger les joueurs puis selectionner le premier
  useEffect(() => {
    const init = async () => {
      const names = await fetchPlayers();
      if (names && names.length > 0) {
        await selectPlayer(names[0]);
      }
    };
    init();
  }, [fetchPlayers, selectPlayer]);

  return {
    players,
    selectedPlayer,
    playerStats,
    loading,
    error,
    fetchPlayers,
    selectPlayer,
  };
}
