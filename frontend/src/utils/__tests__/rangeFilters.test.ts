import { filterRanges, sortRanges } from '../rangeFilters';
import type { Range } from '../../types';

const makeRange = (overrides: Partial<Range>): Range => ({
  id: 0,
  name: 'Range',
  description: '',
  range_type: 'preflop',
  position: 'BTN',
  hands: {},
  ...overrides,
});

describe('filterRanges', () => {
  const ranges: Range[] = [
    makeRange({ id: 1, name: 'UTG open', position: 'UTG', effective_stack_bb: 100 }),
    makeRange({ id: 2, name: 'BTN open', position: 'BTN', effective_stack_bb: 20 }),
    makeRange({
      id: 3,
      name: 'BB defense',
      position: 'BB',
      range_type: 'postflop',
      effective_stack_bb: null,
    }),
  ];

  it('returns all ranges with default filters', () => {
    expect(filterRanges(ranges, {})).toHaveLength(3);
  });

  it('filters by position', () => {
    const result = filterRanges(ranges, { position: 'BTN' });
    expect(result.map((r) => r.id)).toEqual([2]);
  });

  it('filters by stack, excluding ranges without a stack', () => {
    expect(filterRanges(ranges, { stackBB: 20 }).map((r) => r.id)).toEqual([2]);
    expect(filterRanges(ranges, { stackBB: 100 }).map((r) => r.id)).toEqual([1]);
  });

  it('filters by range type', () => {
    expect(filterRanges(ranges, { rangeType: 'postflop' }).map((r) => r.id)).toEqual([3]);
  });

  it('filters by text query on name/description/type/position', () => {
    expect(filterRanges(ranges, { query: 'defense' }).map((r) => r.id)).toEqual([3]);
    expect(filterRanges(ranges, { query: 'utg' }).map((r) => r.id)).toEqual([1]);
  });

  it('combines filters', () => {
    const result = filterRanges(ranges, { position: 'UTG', stackBB: 100, rangeType: 'preflop' });
    expect(result.map((r) => r.id)).toEqual([1]);
  });
});

describe('sortRanges', () => {
  const ranges: Range[] = [
    makeRange({
      id: 1,
      name: 'Zeta',
      position: 'BB',
      effective_stack_bb: 50,
      hands: { AA: 'open' },
    }),
    makeRange({
      id: 2,
      name: 'Alpha',
      position: 'UTG',
      effective_stack_bb: null,
      hands: { AA: 'open', KK: 'open' },
    }),
    makeRange({
      id: 3,
      name: 'Mid',
      position: 'CO',
      effective_stack_bb: 20,
      hands: { AA: 'open' },
    }),
  ];

  it('sorts by name ascending by default', () => {
    expect(sortRanges(ranges, 'name').map((r) => r.name)).toEqual(['Alpha', 'Mid', 'Zeta']);
  });

  it('sorts by position in table order (UTG before CO before BB)', () => {
    expect(sortRanges(ranges, 'position').map((r) => r.position)).toEqual(['UTG', 'CO', 'BB']);
  });

  it('sorts by stack ascending with undefined stacks last', () => {
    expect(sortRanges(ranges, 'stack').map((r) => r.id)).toEqual([3, 1, 2]);
  });

  it('sorts by stack descending but still keeps undefined stacks last', () => {
    expect(sortRanges(ranges, 'stack', false).map((r) => r.id)).toEqual([1, 3, 2]);
  });

  it('sorts by number of hands (ties broken by name)', () => {
    expect(sortRanges(ranges, 'hands', false).map((r) => r.id)).toEqual([2, 3, 1]);
  });

  it('does not mutate the input array', () => {
    const input = [...ranges];
    sortRanges(input, 'name');
    expect(input.map((r) => r.id)).toEqual([1, 2, 3]);
  });
});
