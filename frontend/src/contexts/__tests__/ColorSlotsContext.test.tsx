/* eslint-disable testing-library/no-node-access -- localStorage access is intentional for persistence tests */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ColorSlotsProvider, useColorSlots } from '../ColorSlotsContext';
import { ColoringApi } from '../../api';
import { ColorSlot } from '../../types';

let mockUserId: number | undefined = 1;
let mockAuthenticated = true;
vi.mock('../../auth/AuthContext', () => ({
  useAuthContext: () => ({
    user: mockUserId ? { id: mockUserId } : null,
    isAuthenticated: mockAuthenticated,
  }),
}));

const SERVER_SLOTS: ColorSlot[] = [{ id: 'raise', color: '#123456', label: 'Serveur' }];

const makeFakeApi = (serverSlots: ColorSlot[]) => {
  const getSlots = vi.fn().mockResolvedValue(serverSlots);
  const saveSlots = vi.fn().mockImplementation((slots: ColorSlot[]) => Promise.resolve(slots));
  return { api: { getSlots, saveSlots } as unknown as ColoringApi, getSlots, saveSlots };
};

const SlotsConsumer: React.FC = () => {
  const { slots, updateSlot } = useColorSlots();
  return (
    <div>
      <ul>
        {slots.map((s) => (
          <li key={s.id} data-testid={`slot-${s.id}`}>
            {s.label}
          </li>
        ))}
      </ul>
      <button
        data-testid="rename-first"
        onClick={() => slots[0] && updateSlot(slots[0].id, { label: 'Renommé' })}
      >
        renommer
      </button>
    </div>
  );
};

const renderProvider = (api: ColoringApi) =>
  render(
    <ColorSlotsProvider coloringApi={api}>
      <SlotsConsumer />
    </ColorSlotsProvider>,
  );

describe('ColorSlotsContext — server sync', () => {
  beforeEach(() => {
    mockUserId = 1;
    mockAuthenticated = true;
    localStorage.clear();
    jest.clearAllMocks();
  });

  it('loads slots from the server when authenticated and caches them locally', async () => {
    const { api, getSlots } = makeFakeApi(SERVER_SLOTS);
    renderProvider(api);
    await waitFor(() => {
      expect(screen.getByTestId('slot-raise')).toBeInTheDocument();
    });
    expect(getSlots).toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('poker_tool_color_slots_1')!)).toEqual(SERVER_SLOTS);
  });

  it('migrates localStorage slots to the server when the server is empty', async () => {
    const localSlots: ColorSlot[] = [{ id: 'call', color: '#abcdef', label: 'Local' }];
    localStorage.setItem('poker_tool_color_slots_1', JSON.stringify(localSlots));
    const { api, saveSlots } = makeFakeApi([]);
    renderProvider(api);
    await waitFor(() => {
      expect(saveSlots).toHaveBeenCalledWith(localSlots);
    });
    expect(screen.getByTestId('slot-call')).toBeInTheDocument();
  });

  it('saves slot changes to the server when authenticated', async () => {
    const { api, getSlots, saveSlots } = makeFakeApi(SERVER_SLOTS);
    renderProvider(api);
    await waitFor(() => {
      expect(getSlots).toHaveBeenCalled();
    });
    fireEvent.click(screen.getByTestId('rename-first'));
    await waitFor(() => {
      expect(saveSlots).toHaveBeenCalledWith([{ id: 'raise', color: '#123456', label: 'Renommé' }]);
    });
  });

  it('stays on localStorage only when anonymous', async () => {
    mockAuthenticated = false;
    const { api, getSlots, saveSlots } = makeFakeApi(SERVER_SLOTS);
    renderProvider(api);
    fireEvent.click(screen.getByTestId('rename-first'));
    await new Promise((r) => setTimeout(r, 200));
    expect(getSlots).not.toHaveBeenCalled();
    expect(saveSlots).not.toHaveBeenCalled();
    // Les slots par défaut locaux sont utilisés.
    expect(screen.getByTestId('slot-open')).toBeInTheDocument();
  });
});
