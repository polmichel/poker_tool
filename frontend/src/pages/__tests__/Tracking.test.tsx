/**
 * Unit tests for the Tracking page.
 *
 * The useTracking hook is mocked so the page is tested in isolation:
 * player selector, stat tiles, loading and empty states.
 */
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import Tracking from '../Tracking';
import { makePlayerTrackingStats } from '../../tests/factories';

const mockSelectPlayer = jest.fn();
let mockHookState: any;

vi.mock('../../hooks', () => ({
  useTracking: () => mockHookState,
}));

const baseStats = makePlayerTrackingStats({ player: 'Hero' });

beforeEach(() => {
  mockSelectPlayer.mockClear();
  mockHookState = {
    players: ['Hero', 'Villain1'],
    selectedPlayer: 'Hero',
    playerStats: baseStats,
    loading: false,
    error: null,
    selectPlayer: mockSelectPlayer,
  };
});

describe('Tracking page', () => {
  it('renders the player selector and the stat tiles', () => {
    render(<Tracking />);
    expect(screen.getByText('Suivi de joueurs')).toBeInTheDocument();
    expect(screen.getByText('Mains jouées')).toBeInTheDocument();
    expect(screen.getByText('VPIP')).toBeInTheDocument();
    expect(screen.getByText('PFR')).toBeInTheDocument();
    expect(screen.getByText('3-bet')).toBeInTheDocument();
    expect(screen.getByText('Fold to 3-bet')).toBeInTheDocument();
    expect(screen.getByText('C-bet')).toBeInTheDocument();
    expect(screen.getByText('Fold to C-bet')).toBeInTheDocument();
    expect(screen.getByText('WTSD')).toBeInTheDocument();
    expect(screen.getByText('W$SD')).toBeInTheDocument();
    expect(screen.getByText('Steal')).toBeInTheDocument();
    expect(screen.getByText("Facteur d'agression")).toBeInTheDocument();
    expect(screen.getByText('Gains totaux')).toBeInTheDocument();
    expect(screen.getByText('Winrate (bb/100)')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getAllByText('100.0 %').length).toBeGreaterThan(0);
    expect(screen.getAllByText('50.0 %').length).toBeGreaterThan(0);
  });

  it('renders an info bubble describing each stat', () => {
    render(<Tracking />);
    const infoIcons = screen.getAllByTestId('InfoOutlinedIcon');
    expect(infoIcons.length).toBe(13);
  });

  it('shows n/a for stats without opportunity', () => {
    mockHookState.playerStats = makePlayerTrackingStats({
      three_bet: null,
      fold_to_three_bet: null,
      cbet: null,
      fold_to_cbet: null,
      won_at_showdown: null,
    });
    render(<Tracking />);
    expect(screen.getAllByText('n/a').length).toBe(5);
  });

  it('shows infinity for an undefined aggression factor', () => {
    mockHookState.playerStats = makePlayerTrackingStats({ aggression_factor: null });
    render(<Tracking />);
    expect(screen.getByText('∞')).toBeInTheDocument();
  });

  it('shows n/a when the winrate is unknown', () => {
    mockHookState.playerStats = makePlayerTrackingStats({ winrate_bb_per_100: null });
    render(<Tracking />);
    expect(screen.getByText('n/a')).toBeInTheDocument();
  });

  it('displays units for chips and winrate', () => {
    render(<Tracking />);
    expect(screen.getByText('185,25 jetons')).toBeInTheDocument();
    expect(screen.getByText('926.25 bb/100')).toBeInTheDocument();
  });

  it('shows erreur for non-finite stat values', () => {
    mockHookState.playerStats = makePlayerTrackingStats({
      vpip: Number.NaN,
      total_won: Number.POSITIVE_INFINITY,
    });
    render(<Tracking />);
    expect(screen.getAllByText('erreur').length).toBe(2);
  });

  it('shows an info alert when no player is detected', () => {
    mockHookState = { ...mockHookState, players: [], playerStats: null, loading: false };
    render(<Tracking />);
    expect(screen.getByText(/Aucun joueur détecté/i)).toBeInTheDocument();
  });

  it('shows the error alert when the hook reports an error', () => {
    mockHookState = { ...mockHookState, error: 'Erreur lors du chargement des joueurs suivis' };
    render(<Tracking />);
    expect(screen.getByText('Erreur lors du chargement des joueurs suivis')).toBeInTheDocument();
  });

  it('selects another player from the dropdown', () => {
    render(<Tracking />);
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(screen.getByText('Villain1'));
    expect(mockSelectPlayer).toHaveBeenCalledWith('Villain1');
  });
});
