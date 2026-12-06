import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ColoringPalette from '../ColoringPalette';
import { ColorSlot } from '../../types';

const slots: ColorSlot[] = [
  { id: 'c1', color: '#f43f5e', label: 'À revoir' },
  { id: 'c2', color: '#f59e0b', label: 'Doute' },
  { id: 'c3', color: '#22d3ee', label: 'Maîtrisé' },
];

const setupPalette = (overrides: Partial<Parameters<typeof ColoringPalette>[0]> = {}) => {
  const props = {
    slots,
    activeSlotIds: [] as string[],
    onToggleActive: jest.fn(),
    onSlotChange: jest.fn(),
    onAddSlot: jest.fn(),
    onRemoveSlot: jest.fn(),
    onStartEditing: jest.fn(),
    onSave: jest.fn(),
    onCancelEditing: jest.fn(),
    ...overrides,
  };
  render(<ColoringPalette {...props} />);
  return props;
};

describe('ColoringPalette Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders one row per slot with its label as plain text in selection mode', () => {
    setupPalette();
    expect(screen.getByTestId('palette-slot-c1')).toBeInTheDocument();
    expect(screen.getByTestId('palette-label-c1').textContent).toBe('À revoir');
    expect(screen.getByTestId('palette-label-c2').textContent).toBe('Doute');
    expect(screen.getByTestId('palette-label-c3').textContent).toBe('Maîtrisé');
  });

  it('shows no editable inputs in selection mode (default)', () => {
    setupPalette();
    expect(screen.queryByTestId('palette-label-input-c1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('palette-color-input-c1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('palette-add-slot')).not.toBeInTheDocument();
    expect(screen.queryByTestId('palette-remove-c1')).not.toBeInTheDocument();
    expect(screen.queryByTestId('palette-save')).not.toBeInTheDocument();
    expect(screen.getByTestId('palette-edit-toggle')).toBeInTheDocument();
  });

  it('toggles a slot as active when its row is clicked', () => {
    const mocks = setupPalette();
    fireEvent.click(screen.getByTestId('palette-slot-c1'));
    expect(mocks.onToggleActive).toHaveBeenCalledWith('c1');
  });

  it('marks active slots as pressed', () => {
    setupPalette({ activeSlotIds: ['c2'] });
    expect(screen.getByTestId('palette-slot-c2')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('palette-slot-c1')).toHaveAttribute('aria-pressed', 'false');
  });

  it('starts editing via the pencil button', () => {
    const mocks = setupPalette();
    fireEvent.click(screen.getByTestId('palette-edit-toggle'));
    expect(mocks.onStartEditing).toHaveBeenCalled();
  });

  it('shows editable inputs, add and save/cancel buttons in editing mode', () => {
    setupPalette({ editing: true });
    expect(screen.getByDisplayValue('À revoir')).toBeInTheDocument();
    expect(screen.getByTestId('palette-color-input-c1')).toBeInTheDocument();
    expect(screen.getByTestId('palette-add-slot')).toBeInTheDocument();
    expect(screen.getByTestId('palette-remove-c3')).toBeInTheDocument();
    expect(screen.getByTestId('palette-save')).toBeInTheDocument();
    expect(screen.getByTestId('palette-cancel')).toBeInTheDocument();
    expect(screen.queryByTestId('palette-edit-toggle')).not.toBeInTheDocument();
  });

  it('edits the label (meaning) of a slot without toggling it', () => {
    const mocks = setupPalette({ editing: true });
    fireEvent.change(screen.getByTestId('palette-label-input-c2'), {
      target: { value: 'Presque sûr' },
    });
    expect(mocks.onSlotChange).toHaveBeenCalledWith('c2', { label: 'Presque sûr' });
    expect(mocks.onToggleActive).not.toHaveBeenCalled();
  });

  it('edits the color of a slot without toggling it', () => {
    const mocks = setupPalette({ editing: true });
    fireEvent.change(screen.getByTestId('palette-color-input-c1'), {
      target: { value: '#00ff00' },
    });
    expect(mocks.onSlotChange).toHaveBeenCalledWith('c1', { color: '#00ff00' });
    expect(mocks.onToggleActive).not.toHaveBeenCalled();
  });

  it('adds and removes slots via the dedicated buttons in editing mode', () => {
    const mocks = setupPalette({ editing: true });
    fireEvent.click(screen.getByTestId('palette-add-slot'));
    expect(mocks.onAddSlot).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('palette-remove-c3'));
    expect(mocks.onRemoveSlot).toHaveBeenCalledWith('c3');
  });

  it('calls onSave / onCancelEditing from the save and cancel buttons', () => {
    const mocks = setupPalette({ editing: true });
    fireEvent.click(screen.getByTestId('palette-save'));
    expect(mocks.onSave).toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('palette-cancel'));
    expect(mocks.onCancelEditing).toHaveBeenCalled();
  });
});
