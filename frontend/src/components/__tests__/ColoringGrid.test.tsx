import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ColoringGrid, { cellBackground } from '../ColoringGrid';
import { ColorSlot } from '../../types';

const slots: ColorSlot[] = [
  { id: 'c1', color: '#f43f5e', label: 'À revoir' },
  { id: 'c2', color: '#f59e0b', label: 'Doute' },
];

const setupGrid = (overrides: Partial<Parameters<typeof ColoringGrid>[0]> = {}) => {
  const props = {
    cells: {} as Record<string, string[]>,
    slots,
    activeSlotIds: ['c1'] as string[],
    onPaint: jest.fn() as jest.Mock,
    onClearCell: jest.fn() as jest.Mock,
    ...overrides,
  };
  render(<ColoringGrid {...props} />);
  return props;
};

describe('cellBackground', () => {
  it('returns a neutral background without colors', () => {
    expect(cellBackground([])).toBe('rgba(148, 163, 184, 0.08)');
  });

  it('returns the solid color for a single color', () => {
    expect(cellBackground(['#f43f5e'])).toBe('#f43f5e');
  });

  it('builds a two-color gradient for two colors', () => {
    const bg = cellBackground(['#f43f5e', '#f59e0b']);
    expect(bg).toContain('linear-gradient');
    expect(bg).toContain('#f43f5e 0% 50%');
    expect(bg).toContain('#f59e0b 50% 100%');
  });
});

describe('ColoringGrid Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders the full 13x13 grid with hand labels', () => {
    setupGrid();
    expect(screen.getByTestId('coloring-cell-AA')).toBeInTheDocument();
    expect(screen.getByTestId('coloring-cell-AKs')).toBeInTheDocument();
    expect(screen.getByTestId('coloring-cell-A2o')).toBeInTheDocument();
    expect(screen.getByTestId('coloring-cell-22')).toBeInTheDocument();
  });

  it('paints a cell on left mouse down with the active slots', () => {
    const mocks = setupGrid({ activeSlotIds: ['c1', 'c2'] });
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-AA'), { button: 0 });
    expect(mocks.onPaint).toHaveBeenCalledWith('AA', ['c1', 'c2']);
  });

  it('does not paint on right mouse down', () => {
    const mocks = setupGrid();
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-AA'), { button: 2 });
    expect(mocks.onPaint).not.toHaveBeenCalled();
  });

  it('does not paint when no slot is active', () => {
    const mocks = setupGrid({ activeSlotIds: [] });
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-AA'), { button: 0 });
    expect(mocks.onPaint).not.toHaveBeenCalled();
  });

  it('paints entered cells while dragging (paint mode)', () => {
    const onPaint = jest.fn();
    setupGrid({ onPaint });
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-AA'), { button: 0 });
    fireEvent.mouseEnter(screen.getByTestId('coloring-cell-AKs'));
    fireEvent.mouseEnter(screen.getByTestId('coloring-cell-AQs'));
    expect(onPaint).toHaveBeenCalledWith('AA', ['c1']);
    expect(onPaint).toHaveBeenCalledWith('AKs', ['c1']);
    expect(onPaint).toHaveBeenCalledWith('AQs', ['c1']);
    // Une même cellule n'est pas repeinte deux fois pendant un glissé.
    fireEvent.mouseEnter(screen.getByTestId('coloring-cell-AKs'));
    expect(onPaint.mock.calls.filter((call) => call[0] === 'AKs')).toHaveLength(1);
  });

  it('stops painting after mouseup', () => {
    const mocks = setupGrid();
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-AA'), { button: 0 });
    fireEvent.mouseUp(document);
    fireEvent.mouseEnter(screen.getByTestId('coloring-cell-KK'));
    expect(mocks.onPaint).not.toHaveBeenCalledWith('KK', expect.anything());
  });

  it('clears a cell on right click (context menu)', () => {
    const mocks = setupGrid({ cells: { AA: ['c1'] } });
    fireEvent.contextMenu(screen.getByTestId('coloring-cell-AA'));
    expect(mocks.onClearCell).toHaveBeenCalledWith('AA');
  });

  it('applies the painted colors as cell background', () => {
    setupGrid({ cells: { AA: ['c1', 'c2'] } });
    const cell = screen.getByTestId('coloring-cell-AA');
    expect(cell.style.background).toContain('linear-gradient');
  });

  it('applies a solid background for a single painted color', () => {
    setupGrid({ cells: { KK: ['c2'] } });
    const cell = screen.getByTestId('coloring-cell-KK');
    expect(cell.style.background).toBe('rgb(245, 158, 11)');
  });

  it('has no border on painted cells (no colored edge on bicolor cells)', () => {
    setupGrid({ cells: { AA: ['c1', 'c2'], KK: ['c2'] } });
    expect(screen.getByTestId('coloring-cell-AA')).toHaveStyle({ border: 'none' });
    expect(screen.getByTestId('coloring-cell-KK')).toHaveStyle({ border: 'none' });
  });
});
