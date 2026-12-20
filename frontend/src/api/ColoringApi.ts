/**
 * API layer for server-side coloring persistence (slots + painted cells).
 *
 * The coloring state used to live only in localStorage; it is now synced to
 * the database for authenticated users. Zod validation on all responses.
 */
import { z } from 'zod';
import { api, extractErrorMessage } from './client';
import { validateApiResponse } from '../utils/validation';
import { ColorSlotSchema } from '../types';
import type { ColorSlot } from '../types';

const SlotsResponseSchema = z.object({ slots: z.array(ColorSlotSchema) });
const CellsResponseSchema = z.object({ cells: z.record(z.string(), z.array(z.string())) });
const CellsRequestSchema = z.object({ cells: z.record(z.string(), z.array(z.string())) });

export type ColoringCells = Record<string, string[]>;

export class ColoringApi {
  /**
   * Get the current user's shared color slots.
   */
  async getSlots(): Promise<ColorSlot[]> {
    try {
      const response = await api.get('/coloring/slots');
      return validateApiResponse(SlotsResponseSchema, response.data).slots;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'Failed to fetch color slots'));
    }
  }

  /**
   * Replace the current user's shared color slots.
   */
  async saveSlots(slots: ColorSlot[]): Promise<ColorSlot[]> {
    try {
      const response = await api.put('/coloring/slots', { slots });
      return validateApiResponse(SlotsResponseSchema, response.data).slots;
    } catch (error) {
      throw new Error(extractErrorMessage(error, 'Failed to save color slots'));
    }
  }

  /**
   * Get the painted cells of one coloring grid (range key = range id as string).
   */
  async getCells(rangeKey: string): Promise<ColoringCells> {
    try {
      const response = await api.get('/coloring/cells', { params: { range: rangeKey } });
      return validateApiResponse(CellsResponseSchema, response.data).cells;
    } catch (error) {
      throw new Error(extractErrorMessage(error, `Failed to fetch coloring cells for ${rangeKey}`));
    }
  }

  /**
   * Replace the painted cells of one coloring grid.
   */
  async saveCells(rangeKey: string, cells: ColoringCells): Promise<ColoringCells> {
    try {
      const response = await api.put('/coloring/cells', CellsRequestSchema.parse({ cells }), {
        params: { range: rangeKey },
      });
      return validateApiResponse(CellsResponseSchema, response.data).cells;
    } catch (error) {
      throw new Error(extractErrorMessage(error, `Failed to save coloring cells for ${rangeKey}`));
    }
  }
}
