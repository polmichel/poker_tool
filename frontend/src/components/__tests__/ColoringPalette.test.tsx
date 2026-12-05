import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ColoringPalette from '../ColoringPalette';
import { ColorSlot } from '../../types';

const slots: ColorSlot[] = [
  { id: 'c1', color: '#f43f5e', label: 'À revoir' },
  { id: 'c2', color: '#f59e0b', label: 'Doute' },
  { id: 'c3', color: '#22d3ee', label: 'Maîtrisée' },
];

const setupPalette = (overrides: Partial<Parameters<typeof ColoringPalette>[0]> = {}) => {
  const props = {
    slots,
    activeSlotIds: [] as string[],
    onToggleActive: jest.fn(),
    onSlotChange: jest.fn(),
    onAddSlot: jest.fn(),
    onRemoveSlot: jest.fn(),
    ...overrides,
  };
  render(<ColoringPalette {...props} />);
  return props;
};

describe('ColoringPalette Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders one row per slot with its label', () => {
    setupPalette();
    expect(screen.getByTestId('palette-slot-c1')).toBeInTheDocument();
    expect(screen.getByDisplayValue('À revoir')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Doute')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Maîtrisée')).toBeInTheDocument();
  });

  it('toggles a slot as active when its row is clicked', () => {
    const mocks = setupPalette();
    fireEvent.click(screen.getByTestId('palette-slot-c1'));
    expect(mocks.onToggleActive).toHaveBeenCalledWith('c1');
  });

  it('edits the label (meaning) of a slot without toggling it', () => {
    const mocks = setupPalette();
    fireEvent.change(screen.getByTestId('palette-label-input-c2'), {
      target: { value: 'Presque sûr' },
    });
    expect(mocks.onSlotChange).toHaveBeenCalledWith('c2', { label: 'Presque sûr' });
    expect(mocks.onToggleActive).not.toHaveBeenCalled();
  });

  it('edits the color of a slot without toggling it', () => {
    const mocks = setupPalette();
    fireEvent.change(screen.getByTestId('palette-color-input-c1'), {
      target: { value: '#00ff00' },
    });
    expect(mocks.onSlotChange).toHaveBeenCalledWith('c1', { color: '#00ff00' });
    expect(mocks.onToggleActive).not.toHaveBeenCalled();
  });

  it('adds and removes slots via the dedicated buttons', () => {
    const mocks = setupPalette();
    fireEvent.click(screen.getByTestId('palette-add-slot'));
    expect(mocks.onAddSlot).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('palette-remove-c3'));
    expect(mocks.onRemoveSlot).toHaveBeenCalledWith('c3');
  });

  it('marks active slots as pressed', () => {
    setupPalette({ activeSlotIds: ['c2'] });
    expect(screen.getByTestId('palette-slot-c2')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('palette-slot-c1')).toHaveAttribute('aria-pressed', 'false');
  });
});
