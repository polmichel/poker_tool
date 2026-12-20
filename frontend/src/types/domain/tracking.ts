/**
 * Player tracking domain types
 * Types for the player tracking module (stats computed from local
 * Winamax hand histories by the /api/tracking endpoints).
 */
import { z } from 'zod';

export const PlayerTrackingStatsSchema = z.object({
  player: z.string(),
  hands_played: z.number(),
  vpip: z.number(),
  pfr: z.number(),
  aggression_factor: z.number().nullable(),
  total_won: z.number(),
  winrate_bb_per_100: z.number().nullable(),
  three_bet: z.number().nullable(),
  fold_to_three_bet: z.number().nullable(),
  cbet: z.number().nullable(),
  fold_to_cbet: z.number().nullable(),
  wtsd: z.number().nullable(),
  won_at_showdown: z.number().nullable(),
  steal: z.number().nullable(),
});
export type PlayerTrackingStats = z.infer<typeof PlayerTrackingStatsSchema>;

export const PlayersResponseSchema = z.object({
  players: z.array(z.string()),
});
export type PlayersResponse = z.infer<typeof PlayersResponseSchema>;
