/**
 * API layer for player tracking.
 * Uses Zod validation for all responses.
 */
import { api, extractErrorMessage } from './client';
import { validateApiResponse } from '../utils/validation';
import type { PlayerTrackingStats, PlayersResponse } from '../types/domain/tracking';
import { PlayersResponseSchema } from '../types/domain/tracking';
import { PlayerTrackingStatsResponseSchema } from '../types/api/responses';

// Re-export types for backward compatibility
export type { PlayerTrackingStats };

/**
 * Player tracking API client (stats from local Winamax hand histories)
 */
export class TrackingApi {
  /**
   * List the player names seen in the local hand histories
   */
  async players(): Promise<string[]> {
    try {
      const response = await api.get('/tracking/players');
      const data = validateApiResponse<PlayersResponse>(PlayersResponseSchema, response.data);
      return data.players;
    } catch (error) {
      const errorData = (error as { response?: { data?: { error?: string } } }).response?.data;
      if (errorData?.error) {
        throw new Error(errorData.error);
      }
      throw new Error(extractErrorMessage(error, 'Failed to fetch tracked players'));
    }
  }

  /**
   * Get tracking stats for one player
   */
  async stats(name: string): Promise<PlayerTrackingStats> {
    try {
      const response = await api.get(`/tracking/players/${encodeURIComponent(name)}`);
      return validateApiResponse<PlayerTrackingStats>(
        PlayerTrackingStatsResponseSchema,
        response.data,
      );
    } catch (error) {
      const errorData = (error as { response?: { data?: { error?: string } } }).response?.data;
      if (errorData?.error) {
        throw new Error(errorData.error);
      }
      throw new Error(
        extractErrorMessage(error, `Failed to fetch tracking stats for player ${name}`),
      );
    }
  }
}
