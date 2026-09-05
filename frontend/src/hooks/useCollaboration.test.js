import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { useCollaboration } from './useCollaboration';
import socketService from '../services/socketService';

vi.mock('../services/socketService', () => ({
  default: {
    connect: vi.fn(),
    waitForConnection: vi.fn(() => Promise.resolve()),
    joinRoom: vi.fn(() => Promise.resolve({ users: [], role: 'editor' })),
    getCurrentRoom: vi.fn(() => null),
    on: vi.fn(),
  },
}));

describe('useCollaboration reconnect recovery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socketService.on.mockImplementation(() => vi.fn());
    socketService.getCurrentRoom.mockReturnValue(null);
  });

  test('rejoins the room and refreshes messages after reconnect', async () => {
    let connectHandler;
    socketService.on.mockImplementation((event, callback) => {
      if (event === 'connect') connectHandler = callback;
      return vi.fn();
    });
    const fetchMessages = vi.fn(() => Promise.resolve());
    const onRoleUpdated = vi.fn();
    const isMountedRef = { current: true };
    const room = { roomCode: 'ABC123' };

    renderHook(() =>
      useCollaboration({
        room,
        token: 'token',
        roomCode: 'ABC123',
        isMountedRef,
        fetchMessages,
        onRoleUpdated,
      })
    );

    await waitFor(() => expect(socketService.joinRoom).toHaveBeenCalledTimes(1));
    expect(fetchMessages).toHaveBeenCalledTimes(1);

    socketService.getCurrentRoom.mockReturnValue('ABC123');
    await act(async () => {
      await connectHandler();
    });

    expect(socketService.joinRoom).toHaveBeenCalledTimes(2);
    expect(socketService.joinRoom).toHaveBeenLastCalledWith('ABC123');
    expect(fetchMessages).toHaveBeenCalledTimes(2);
    expect(onRoleUpdated).toHaveBeenCalledWith('editor');
  });
});

// Keep the test module's mocked service isolated from the singleton state used by other tests.
