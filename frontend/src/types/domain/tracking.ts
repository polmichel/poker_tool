/**
 * Player tracking domain types
 * Types for the player tracking module (stats computed from local
 * Winamax hand histories by the /api/tracking endpoints).
 */
import { z } from 'zod';

export const WinningsTimelinePointSchema = z.object({
  hand_id: z.string(),
  played_at: z.string().nullable(),
  won: z.number(),
  cumulative: z.number(),
});
export type WinningsTimelinePoint = z.infer<typeof WinningsTimelinePointSchema>;

export const PlayerTrackingStatsSchema = z.object({
  player: z.string(),
  hands_played: z.number(),
  vpip: z.number(),
  pfr: z.number(),
  aggression_factor: z.number().nullable(),
  total_won: z.number(),
  winrate_bb_per_100: z.number().nullable(),
  hands_won: z.number(),
  winrate_hands_percent: z.number(),
  avg_won_per_hand: z.number(),
  biggest_win: z.number(),
  wtsd_percent: z.number().nullable(),
  w_sd_percent: z.number().nullable(),
  winnings_timeline: z.array(WinningsTimelinePointSchema),
});
export type PlayerTrackingStats = z.infer<typeof PlayerTrackingStatsSchema>;

export const PlayersResponseSchema = z.object({
  players: z.array(z.string()),
});
export type PlayersResponse = z.infer<typeof PlayersResponseSchema>;
