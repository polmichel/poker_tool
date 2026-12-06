import { renderHook, act } from '@testing-library/react';
import { useTracking } from '../useTracking';
import { TrackingApi } from '../../api';
import { makePlayerTrackingStats } from '../../tests/factories';

// Mock TrackingApi so the hook is tested without any network layer.
// The hook accepts a TrackingApi instance (DI), so we inject a fake whose
// methods return controlled promises.
function makeFakeTrackingApi() {
  const fake: any = {};
  for (const method of ['players', 'stats']) {
    fake[method] = jest.fn();
  }
  return fake as jest.Mocked<TrackingApi>;
}

describe('useTracking Hook', () => {
  it('initializes with default values and loads players on mount', async () => {
    const fakeApi = makeFakeTrackingApi();
    fakeApi.players.mockResolvedValue(['Hero', 'Villain1']);
    fakeApi.stats.mockResolvedValue(makePlayerTrackingStats({ player: 'Hero' }));

    const { result } = renderHook(() => useTracking(fakeApi));
    expect(result.current.players).toEqual([]);
    expect(result.current.selectedPlayer).toBeNull();
    expect(result.current.playerStats).toBeNull();

    // Flush the mount effect
    // eslint-disable-next-line testing-library/no-unnecessary-act
    await act(async () => {});

    expect(result.current.players).toEqual(['Hero', 'Villain1']);
    // The first player is auto-selected and its stats loaded
    expect(result.current.selectedPlayer).toBe('Hero');
    expect(result.current.playerStats?.player).toBe('Hero');
    expect(result.current.error).toBeNull();
  });

  it('selectPlayer fetches stats for the chosen player', async () => {
    const fakeApi = makeFakeTrackingApi();
    fakeApi.players.mockResolvedValue(['Hero', 'Villain1']);
    fakeApi.stats.mockImplementation(async (name: string) =>
      makePlayerTrackingStats({ player: name }),
    );

    const { result } = renderHook(() => useTracking(fakeApi));
    // eslint-disable-next-line testing-library/no-unnecessary-act
    await act(async () => {});

    // eslint-disable-next-line testing-library/no-unnecessary-act
    await act(async () => {
      await result.current.selectPlayer('Villain1');
    });
    expect(result.current.selectedPlayer).toBe('Villain1');
    expect(result.current.playerStats?.player).toBe('Villain1');
  });

  it('sets an error when loading players fails', async () => {
    const fakeApi = makeFakeTrackingApi();
    fakeApi.players.mockRejectedValue(new Error('boom'));

    const { result } = renderHook(() => useTracking(fakeApi));
    // eslint-disable-next-line testing-library/no-unnecessary-act
    await act(async () => {});

    expect(result.current.players).toEqual([]);
    expect(result.current.error).toBeTruthy();
  });

  it('handles an empty player list without selecting anyone', async () => {
    const fakeApi = makeFakeTrackingApi();
    fakeApi.players.mockResolvedValue([]);

    const { result } = renderHook(() => useTracking(fakeApi));
    // eslint-disable-next-line testing-library/no-unnecessary-act
    await act(async () => {});

    expect(result.current.players).toEqual([]);
    expect(result.current.selectedPlayer).toBeNull();
    expect(fakeApi.stats).not.toHaveBeenCalled();
  });
});
