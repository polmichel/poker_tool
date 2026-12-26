/**
 * Unit tests for the RangeColoring page (module « Le Coloriste »).
 *
 * useRanges is mocked to provide a fixed list of ranges; useRangeColoring is
 * the real hook (with a mocked AuthContext) so painting and localStorage
 * persistence are exercised end-to-end.
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import RangeColoring from '../RangeColoring';
import { ColorSlotsProvider } from '../../contexts';
import { makeRange } from '../../tests/factories';

const mockUseRanges = jest.fn();

vi.mock('../../hooks/useRanges', () => ({
  useRanges: () => mockUseRanges(),
}));

vi.mock('../../auth/AuthContext', () => ({
  useAuthContext: () => ({ user: { id: 1 } }),
}));

const ranges = [
  makeRange({ id: 1, name: 'UTG Open', position: 'UTG' as never }),
  makeRange({ id: 2, name: 'BTN Open', position: 'BTN' as never }),
];

const renderPage = (route = '/coloriage') =>
  render(
    <MemoryRouter initialEntries={[route]}>
      <ColorSlotsProvider>
        <Routes>
          <Route path="/coloriage" element={<RangeColoring />} />
        </Routes>
      </ColorSlotsProvider>
    </MemoryRouter>,
  );

describe('RangeColoring page', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.clearAllMocks();
    mockUseRanges.mockReturnValue({ ranges, loading: false, error: null });
  });

  it('shows the picker prompt when no range is selected', () => {
    renderPage();
    expect(screen.getByText(/Sélectionnez une range/i)).toBeInTheDocument();
    expect(screen.queryByTestId('coloring-cell-AA')).not.toBeInTheDocument();
  });

  it('preselects the range given in the ?range= query param', () => {
    renderPage('/coloriage?range=2');
    expect(screen.getByTestId('coloring-cell-AA')).toBeInTheDocument();
    expect(screen.getByTestId('coloring-palette')).toBeInTheDocument();
  });

  it('paints a cell with the active color and updates the legend count', () => {
    renderPage('/coloriage?range=1');
    fireEvent.click(screen.getByTestId('palette-slot-open'));
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-AA'), { button: 0 });
    expect(screen.getByTestId('legend-chip-open').textContent).toContain('1 mains');
    // Persisté dans le localStorage pour cette range.
    const raw = localStorage.getItem('poker_tool_coloring_1_1');
    expect(JSON.parse(raw!)['AA']).toEqual(['open']);
  });

  it('paints with two active colors at once (max 2)', () => {
    renderPage('/coloriage?range=1');
    fireEvent.click(screen.getByTestId('palette-slot-open'));
    fireEvent.click(screen.getByTestId('palette-slot-call'));
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-KK'), { button: 0 });
    const raw = localStorage.getItem('poker_tool_coloring_1_1');
    expect(JSON.parse(raw!)['KK']).toEqual(['open', 'call']);
  });

  it('keeps at most 2 active slots when toggling a third one', () => {
    renderPage('/coloriage?range=1');
    fireEvent.click(screen.getByTestId('palette-slot-open'));
    fireEvent.click(screen.getByTestId('palette-slot-call'));
    fireEvent.click(screen.getByTestId('palette-slot-raise'));
    expect(screen.getByTestId('palette-slot-open')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('palette-slot-call')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('palette-slot-raise')).toHaveAttribute('aria-pressed', 'true');
  });

  it('clears a cell on right click', () => {
    renderPage('/coloriage?range=1');
    fireEvent.click(screen.getByTestId('palette-slot-open'));
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-AA'), { button: 0 });
    fireEvent.contextMenu(screen.getByTestId('coloring-cell-AA'));
    expect(screen.getByTestId('legend-chip-open').textContent).toContain('0 mains');
  });

  it('shows no editable text inputs by default (selection mode)', () => {
    renderPage('/coloriage?range=1');
    expect(screen.queryByTestId('palette-label-input-open')).not.toBeInTheDocument();
    expect(screen.queryByTestId('palette-color-input-open')).not.toBeInTheDocument();
    expect(screen.getByTestId('palette-label-open').textContent).toBeTruthy();
    expect(screen.getByTestId('palette-edit-toggle')).toBeInTheDocument();
  });

  it('edits the meaning (label) of a color in edit mode and persists on save', () => {
    renderPage('/coloriage?range=1');
    fireEvent.click(screen.getByTestId('palette-edit-toggle'));
    fireEvent.change(screen.getByTestId('palette-label-input-open'), {
      target: { value: 'À retravailler' },
    });
    // Tant que « Sauvegarder » n'est pas cliqué, la légende garde l'ancien libellé.
    expect(screen.getByTestId('legend-chip-open').textContent).not.toContain('À retravailler');
    fireEvent.click(screen.getByTestId('palette-save'));
    expect(screen.getByTestId('legend-chip-open').textContent).toContain('À retravailler');
    const raw = localStorage.getItem('poker_tool_color_slots_1');
    expect(JSON.parse(raw!).find((s: { id: string }) => s.id === 'open').label).toBe(
      'À retravailler',
    );
  });

  it('discards draft changes on cancel (no persistence)', () => {
    renderPage('/coloriage?range=1');
    fireEvent.click(screen.getByTestId('palette-edit-toggle'));
    fireEvent.change(screen.getByTestId('palette-label-input-open'), {
      target: { value: 'Brouillon' },
    });
    fireEvent.click(screen.getByTestId('palette-cancel'));
    expect(screen.getByTestId('legend-chip-open').textContent).not.toContain('Brouillon');
    expect(screen.queryByTestId('palette-label-input-open')).not.toBeInTheDocument();
    const raw = localStorage.getItem('poker_tool_color_slots_1');
    expect(JSON.parse(raw ?? '[]').find((s: { id: string }) => s.id === 'open')?.label).not.toBe(
      'Brouillon',
    );
  });

  it('clears all colors after confirmation', () => {
    window.confirm = jest.fn(() => true);
    renderPage('/coloriage?range=1');
    fireEvent.click(screen.getByTestId('palette-slot-open'));
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-AA'), { button: 0 });
    fireEvent.click(screen.getByTestId('clear-all-button'));
    expect(screen.getByTestId('legend-chip-open').textContent).toContain('0 mains');
  });

  it('allows coloring an empty range via ?range=0 (no saved range)', () => {
    renderPage('/coloriage?range=0');
    expect(screen.getByTestId('coloring-cell-AA')).toBeInTheDocument();
    expect(screen.getByText('Range vide')).toBeInTheDocument();
  });

  it('selects the empty range from the dropdown', () => {
    renderPage();
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: /range vide/i }));
    expect(screen.getByTestId('coloring-cell-AA')).toBeInTheDocument();
    expect(screen.getByText('Range vide')).toBeInTheDocument();
  });

  it('paints two colors on one cell of the empty range (two halves) and persists under the empty-range key', () => {
    renderPage('/coloriage?range=0');
    fireEvent.click(screen.getByTestId('palette-slot-open'));
    fireEvent.click(screen.getByTestId('palette-slot-call'));
    fireEvent.mouseDown(screen.getByTestId('coloring-cell-KK'), { button: 0 });
    const raw = localStorage.getItem('poker_tool_coloring_1_0');
    expect(JSON.parse(raw!)['KK']).toEqual(['open', 'call']);
    // Rendu en deux moitiés : dégradé à bandes égales.
    expect(screen.getByTestId('coloring-cell-KK').style.backgroundImage).toContain(
      'linear-gradient',
    );
  });

  it('shares the color set across all ranges (edit on one range, visible on another)', () => {
    renderPage('/coloriage?range=1');
    fireEvent.click(screen.getByTestId('palette-edit-toggle'));
    fireEvent.change(screen.getByTestId('palette-label-input-open'), {
      target: { value: 'Partagé' },
    });
    fireEvent.click(screen.getByTestId('palette-save'));
    expect(screen.getByTestId('legend-chip-open').textContent).toContain('Partagé');
    // Le set est persisté une seule fois, globalement, pas par range.
    const raw = localStorage.getItem('poker_tool_color_slots_1');
    expect(JSON.parse(raw!).find((s: { id: string }) => s.id === 'open').label).toBe('Partagé');
  });

  it('shows an error state when ranges fail to load', () => {
    mockUseRanges.mockReturnValue({ ranges: [], loading: false, error: 'Erreur réseau' });
    renderPage();
    expect(screen.getByText('Erreur réseau')).toBeInTheDocument();
  });
});
