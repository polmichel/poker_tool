/**
 * Tests du ColorSlotsContext : la fusion des slots par action (id = clé
 * d'action) doit être garantie même quand le localStorage ne contient que des
 * slots personnalisées (migration depuis l'ancien coloriage par range), pour
 * que les actions sans slot ne retombent pas sur les vieilles ACTION_COLORS.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { ColorSlotsProvider, useColorSlots } from '../ColorSlotsContext';

vi.mock('../../auth/AuthContext', () => ({
  useAuthContext: () => ({ user: null }),
}));

const Probe = () => {
  const { slots, actionColor, actionLabel } = useColorSlots();
  const checkSlot = slots.find((s) => s.id === 'check');
  return (
    <div>
      <span data-testid="slot-count">{slots.length}</span>
      <span data-testid="has-check-slot">{checkSlot ? 'yes' : 'no'}</span>
      <span data-testid="check-color">{actionColor('check')}</span>
      <span data-testid="check-label">{actionLabel('check')}</span>
      <span data-testid="check-slot-color">{checkSlot?.color ?? ''}</span>
    </div>
  );
};

const renderProvider = () =>
  render(
    <ColorSlotsProvider>
      <Probe />
    </ColorSlotsProvider>,
  );

describe('ColorSlotsContext', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('part des défauts avec une slot par action quand rien n’est stocké', () => {
    renderProvider();
    expect(screen.getByTestId('has-check-slot').textContent).toBe('yes');
  });

  it('fusionne les slots d’action manquantes quand seules des slots custom sont stockées', () => {
    localStorage.setItem(
      'poker_tool_color_slots_anon',
      JSON.stringify([
        { id: 'c1', color: '#111111', label: 'Call' },
        { id: 'c2', color: '#222222', label: '3bet light' },
      ]),
    );
    renderProvider();
    // La slot d'action 'check' doit exister même si elle n'était pas stockée.
    expect(screen.getByTestId('has-check-slot').textContent).toBe('yes');
    // La couleur affichée provient bien de la slot (pas d'un repli externe).
    expect(screen.getByTestId('check-color').textContent).toBe(
      screen.getByTestId('check-slot-color').textContent,
    );
    // Les slots custom de l'utilisateur sont conservées.
    expect(Number(screen.getByTestId('slot-count').textContent)).toBeGreaterThan(2);
  });

  it('migre les anciennes entrées par range en y ajoutant les slots d’action', () => {
    localStorage.setItem(
      'poker_tool_coloring_anon_42',
      JSON.stringify({
        slots: [{ id: 'c9', color: '#333333', label: 'Custom' }],
        cells: { AA: ['c9'] },
      }),
    );
    renderProvider();
    expect(screen.getByTestId('has-check-slot').textContent).toBe('yes');
  });
});
