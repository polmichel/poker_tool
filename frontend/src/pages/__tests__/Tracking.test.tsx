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
    expect(screen.getByText('Mains gagnées')).toBeInTheDocument();
    expect(screen.getByText('Winrate (mains)')).toBeInTheDocument();
    expect(screen.getByText('VPIP')).toBeInTheDocument();
    expect(screen.getByText('PFR')).toBeInTheDocument();
    expect(screen.getByText("Facteur d'agression")).toBeInTheDocument();
    expect(screen.getByText('WTSD')).toBeInTheDocument();
    expect(screen.getByText('W$SD')).toBeInTheDocument();
    expect(screen.getByText('Gains totaux')).toBeInTheDocument();
    expect(screen.getByText('Gain moyen / main')).toBeInTheDocument();
    expect(screen.getByText('Plus gros gain')).toBeInTheDocument();
    expect(screen.getByText('Winrate (bb/100)')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('100.0 %')).toBeInTheDocument();
    // PFR et Winrate (mains) valent tous deux 50.0 % dans la factory
    expect(screen.getAllByText('50.0 %').length).toBeGreaterThanOrEqual(2);
  });

  it('renders the winnings charts', () => {
    render(<Tracking />);
    expect(screen.getByText('Gains cumulés')).toBeInTheDocument();
    expect(screen.getByText('Gains par main')).toBeInTheDocument();
  });

  it('shows an explanatory legend when hovering a statistic', async () => {
    render(<Tracking />);
    fireEvent.mouseOver(screen.getByText('VPIP'));
    expect(await screen.findByText(/Voluntarily Put \$ In Pot/i)).toBeInTheDocument();
    fireEvent.mouseOver(screen.getByText('Gain moyen / main'));
    expect(await screen.findByText(/Gain moyen du joueur par main jouée/i)).toBeInTheDocument();
  });

  it('shows infinity for an undefined aggression factor', () => {
    mockHookState.playerStats = makePlayerTrackingStats({ aggression_factor: null });
    render(<Tracking />);
    expect(screen.getByText('∞')).toBeInTheDocument();
  });

  it('shows n/a when the winrate is unknown', () => {
    mockHookState.playerStats = makePlayerTrackingStats({ winrate_bb_per_100: null });
    render(<Tracking />);
    expect(screen.getAllByText('n/a').length).toBeGreaterThanOrEqual(1);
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
