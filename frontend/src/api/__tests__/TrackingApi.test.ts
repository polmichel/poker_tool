/**
 * TrackingApi unit tests
 *
 * Uses axios-mock-adapter on the shared `api` instance to assert the tracking
 * API hits the right endpoints and validates Zod-validated responses.
 */
import MockAdapter from 'axios-mock-adapter';
import { api } from '../client';
import { TrackingApi } from '../TrackingApi';
import { makePlayerTrackingStats } from '../../tests/factories';

describe('TrackingApi', () => {
  let trackingApi: TrackingApi;
  let mockAxios: MockAdapter;

  beforeEach(() => {
    trackingApi = new TrackingApi();
    mockAxios = new MockAdapter(api);
    localStorage.clear();
  });

  afterEach(() => {
    mockAxios.restore();
    localStorage.clear();
  });

  it('lists tracked players', async () => {
    mockAxios.onGet('/tracking/players').reply(200, { players: ['Hero', 'Villain1'] });
    const result = await trackingApi.players();
    expect(result).toEqual(['Hero', 'Villain1']);
  });

  it('fetches stats for a player', async () => {
    const stats = makePlayerTrackingStats({ player: 'Hero' });
    mockAxios.onGet('/tracking/players/Hero').reply(200, stats);
    const result = await trackingApi.stats('Hero');
    expect(result.player).toBe('Hero');
    expect(result.hands_played).toBe(2);
    expect(result.vpip).toBe(100);
  });

  it('encodes player names with special characters', async () => {
    const stats = makePlayerTrackingStats({ player: 'a b/c' });
    mockAxios.onGet('/tracking/players/a%20b%2Fc').reply(200, stats);
    const result = await trackingApi.stats('a b/c');
    expect(result.player).toBe('a b/c');
  });

  it('surfaces the backend error message on 404', async () => {
    mockAxios.onGet('/tracking/players/Nobody').reply(404, { error: 'Player Nobody not found' });
    await expect(trackingApi.stats('Nobody')).rejects.toThrow('Player Nobody not found');
  });

  it('rejects invalid payloads', async () => {
    mockAxios.onGet('/tracking/players').reply(200, { players: 'not-an-array' });
    await expect(trackingApi.players()).rejects.toThrow();
  });
});
