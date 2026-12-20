/* eslint-disable testing-library/no-node-access -- localStorage access is intentional for persistence tests */
import React from 'react';
import { renderHook, act, waitFor } from '@testing-library/react';
import { useRangeColoring } from '../useRangeColoring';
import { ColoringApi } from '../../api';
import { ColorSlotsProvider } from '../../contexts';
import { defaultColorSlots } from '../../utils/constants';

// Mock AuthContext so the hook gets a stable user id for the localStorage key.
let mockUserId: number | undefined = 1;
let mockAuthenticated = false;
vi.mock('../../auth/AuthContext', () => ({
  useAuthContext: () => ({
    user: mockUserId ? { id: mockUserId } : null,
    isAuthenticated: mockAuthenticated,
  }),
}));

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <ColorSlotsProvider>{children}</ColorSlotsProvider>
);

const renderColoring = (rangeId: number | null) =>
  renderHook(() => useRangeColoring(rangeId), { wrapper });

describe('useRangeColoring hook', () => {
  beforeEach(() => {
    mockUserId = 1;
    localStorage.clear();
    jest.clearAllMocks();
  });

  it('starts with the shared default slots and no painted cells', () => {
    const { result } = renderColoring(42);
    expect(result.current.slots.map((s) => s.id)).toEqual(defaultColorSlots().map((s) => s.id));
    expect(result.current.cells).toEqual({});
  });

  it('paint adds slot ids to a hand and deduplicates on repaint', () => {
    const { result } = renderColoring(42);
    act(() => {
      result.current.paint('AA', ['c1']);
    });
    act(() => {
      result.current.paint('AA', ['c1', 'c2']);
    });
    expect(result.current.cells['AA']).toEqual(['c1', 'c2']);
  });

  it('painting several hands keeps them independent', () => {
    const { result } = renderColoring(42);
    act(() => {
      result.current.paint('AA', ['c1']);
      result.current.paint('KK', ['c2', 'c3']);
    });
    expect(result.current.cells['AA']).toEqual(['c1']);
    expect(result.current.cells['KK']).toEqual(['c2', 'c3']);
  });

  it('persists the coloring to localStorage keyed by user and range', () => {
    const { result } = renderColoring(42);
    act(() => {
      result.current.paint('AKs', ['c1']);
    });
    const raw = localStorage.getItem('poker_tool_coloring_1_42');
    expect(raw).not.toBeNull();
    expect(JSON.parse(raw!)['AKs']).toEqual(['c1']);
  });

  it('restores the coloring from localStorage on next load', () => {
    const { result } = renderColoring(42);
    act(() => {
      result.current.paint('QQ', ['c2']);
      result.current.updateSlot('c2', { label: 'Douteux' });
    });
    const { result: result2 } = renderColoring(42);
    expect(result2.current.cells['QQ']).toEqual(['c2']);
    expect(result2.current.slots.find((s) => s.id === 'c2')?.label).toBe('Douteux');
    // Les slots sont persistés une fois, dans la clé globale partagée.
    const slotsRaw = localStorage.getItem('poker_tool_color_slots_1');
    expect(JSON.parse(slotsRaw!).find((s: { id: string }) => s.id === 'c2').label).toBe('Douteux');
  });

  it('shares the slot set across ranges (edit visible from another range)', () => {
    const { result } = renderColoring(1);
    act(() => {
      result.current.updateSlot('c1', { label: 'Commun' });
    });
    const { result: other } = renderColoring(2);
    expect(other.current.slots.find((s) => s.id === 'c1')?.label).toBe('Commun');
    // Les slots ne sont plus persistés par range : la clé de la range 2 ne
    // contient que les cellules, jamais de liste de slots.
    const range2Raw = localStorage.getItem('poker_tool_coloring_1_2');
    expect(JSON.parse(range2Raw ?? '{}')).not.toHaveProperty('slots');
  });

  it('keeps colorings of different ranges separate', () => {
    const { result } = renderColoring(1);
    act(() => {
      result.current.paint('AA', ['c1']);
    });
    const { result: other } = renderColoring(2);
    expect(other.current.cells).toEqual({});
  });

  it('does not clobber stored data with the empty initial state', () => {
    localStorage.setItem(
      'poker_tool_coloring_1_7',
      JSON.stringify({ slots: defaultColorSlots(), cells: { AA: ['c3'] } }),
    );
    const { result } = renderColoring(7);
    expect(result.current.cells['AA']).toEqual(['c3']);
    const raw = localStorage.getItem('poker_tool_coloring_1_7');
    expect(JSON.parse(raw!)['AA']).toEqual(['c3']);
  });

  it('clearCell removes a single hand', () => {
    const { result } = renderColoring(42);
    act(() => {
      result.current.paint('AA', ['c1']);
      result.current.paint('KK', ['c2']);
    });
    act(() => {
      result.current.clearCell('AA');
    });
    expect(result.current.cells['AA']).toBeUndefined();
    expect(result.current.cells['KK']).toEqual(['c2']);
  });

  it('clearAll empties all cells but keeps slots', () => {
    const { result } = renderColoring(42);
    act(() => {
      result.current.paint('AA', ['c1']);
      result.current.paint('KK', ['c2']);
    });
    act(() => {
      result.current.clearAll();
    });
    expect(result.current.cells).toEqual({});
    expect(result.current.slots.length).toBe(defaultColorSlots().length);
  });

  it('addSlot appends a new editable slot and removeSlot purges it from cells', () => {
    const { result } = renderColoring(42);
    act(() => {
      result.current.addSlot();
    });
    const newSlot = result.current.slots[result.current.slots.length - 1];
    expect(newSlot.label).toBe('Nouvelle couleur');
    act(() => {
      result.current.paint('AA', [newSlot.id]);
    });
    expect(result.current.cells['AA']).toEqual([newSlot.id]);
    act(() => {
      result.current.removeSlot(newSlot.id);
    });
    expect(result.current.slots.find((s) => s.id === newSlot.id)).toBeUndefined();
    expect(result.current.cells['AA']).toBeUndefined();
  });

  it('resets to the default coloring when rangeId is null', () => {
    const { result, rerender } = renderHook(({ id }) => useRangeColoring(id), {
      wrapper,
      initialProps: { id: 42 as number | null },
    });
    act(() => {
      result.current.paint('AA', ['c1']);
    });
    rerender({ id: null });
    expect(result.current.cells).toEqual({});
    expect(result.current.slots.map((s) => s.id)).toEqual(defaultColorSlots().map((s) => s.id));
  });
});

describe('useRangeColoring — server sync (authenticated)', () => {
  const makeFakeApi = (serverCells: Record<string, string[]>) => {
    const getCells = vi.fn().mockResolvedValue(serverCells);
    const saveCells = vi.fn().mockResolvedValue(serverCells);
    return { api: { getCells, saveCells } as unknown as ColoringApi, getCells, saveCells };
  };

  beforeEach(() => {
    mockUserId = 1;
    mockAuthenticated = true;
    localStorage.clear();
    jest.clearAllMocks();
  });

  afterEach(() => {
    mockAuthenticated = false;
  });

  it('loads cells from the server when it has data (and caches them locally)', async () => {
    const { api, getCells } = makeFakeApi({ AA: ['c1'] });
    const { result } = renderHook(() => useRangeColoring(42, api), { wrapper });
    await waitFor(() => {
      expect(result.current.cells).toEqual({ AA: ['c1'] });
    });
    expect(getCells).toHaveBeenCalledWith('42');
    expect(JSON.parse(localStorage.getItem('poker_tool_coloring_1_42')!)).toEqual({ AA: ['c1'] });
  });

  it('migrates localStorage cells to the server when the server is empty', async () => {
    localStorage.setItem('poker_tool_coloring_1_42', JSON.stringify({ KK: ['c1'] }));
    const { api, saveCells } = makeFakeApi({});
    renderHook(() => useRangeColoring(42, api), { wrapper });
    await waitFor(() => {
      expect(saveCells).toHaveBeenCalledWith('42', { KK: ['c1'] });
    });
  });

  it('saves painted cells to the server (debounced) when authenticated', async () => {
    const { api, getCells, saveCells } = makeFakeApi({});
    const { result } = renderHook(() => useRangeColoring(42, api), { wrapper });
    await waitFor(() => {
      expect(getCells).toHaveBeenCalledWith('42');
    });
    act(() => {
      result.current.paint('AA', ['c1']);
    });
    await waitFor(
      () => {
        expect(saveCells).toHaveBeenCalledWith('42', { AA: ['c1'] });
      },
      { timeout: 2000 },
    );
    // Toujours persisté localement aussi.
    expect(JSON.parse(localStorage.getItem('poker_tool_coloring_1_42')!)).toEqual({ AA: ['c1'] });
  });

  it('does not call the server when anonymous', async () => {
    mockAuthenticated = false;
    const { api, getCells, saveCells } = makeFakeApi({ AA: ['c1'] });
    const { result } = renderHook(() => useRangeColoring(42, api), { wrapper });
    act(() => {
      result.current.paint('QQ', ['c2']);
    });
    await new Promise((r) => setTimeout(r, 700));
    expect(getCells).not.toHaveBeenCalled();
    expect(saveCells).not.toHaveBeenCalled();
    expect(result.current.cells).toEqual({ QQ: ['c2'] });
  });
});
