/* eslint-disable testing-library/no-node-access -- localStorage access is intentional for persistence tests */
import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { useRangeColoring } from '../useRangeColoring';
import { DEFAULT_COLOR_SLOTS } from '../../utils/constants';

// Mock AuthContext so the hook gets a stable user id for the localStorage key.
let mockUserId: number | undefined = 1;
vi.mock('../../auth/AuthContext', () => ({
  useAuthContext: () => ({ user: mockUserId ? { id: mockUserId } : null }),
}));

const wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <React.Fragment>{children}</React.Fragment>
);

const renderColoring = (rangeId: number | null) =>
  renderHook(() => useRangeColoring(rangeId), { wrapper });

describe('useRangeColoring hook', () => {
  beforeEach(() => {
    mockUserId = 1;
    localStorage.clear();
    jest.clearAllMocks();
  });

  it('starts with the default slots and no painted cells', () => {
    const { result } = renderColoring(42);
    expect(result.current.slots.map((s) => s.id)).toEqual(DEFAULT_COLOR_SLOTS.map((s) => s.id));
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
    const parsed = JSON.parse(raw!);
    expect(parsed.cells['AKs']).toEqual(['c1']);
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
      JSON.stringify({ slots: DEFAULT_COLOR_SLOTS, cells: { AA: ['c3'] } }),
    );
    const { result } = renderColoring(7);
    expect(result.current.cells['AA']).toEqual(['c3']);
    const raw = localStorage.getItem('poker_tool_coloring_1_7');
    expect(JSON.parse(raw!).cells['AA']).toEqual(['c3']);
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
    expect(result.current.slots.length).toBe(DEFAULT_COLOR_SLOTS.length);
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
    expect(result.current.slots.map((s) => s.id)).toEqual(DEFAULT_COLOR_SLOTS.map((s) => s.id));
  });
});
