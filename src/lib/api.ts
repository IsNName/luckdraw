import type { AppSettings, AppState, AuthState, BingoPlayer } from '../types/luckyDraw';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getState: () => request<AppState>('/api/state'),

  // Auth
  getMe: () => request<AuthState>('/api/auth/me'),
  login: (username: string, password: string) =>
    request<AuthState>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Display public triggers
  displayStartDraw: () =>
    request<{ ok: boolean; spinId: string }>('/api/display/start', { method: 'POST' }),
  dismissCelebration: () =>
    request<{ ok: boolean }>('/api/display/dismiss-celebration', { method: 'POST' }),

  // Admin: Participants
  addParticipant: (payload: { name: string; department: string; employeeCode?: string }) =>
    request<{ id: string }>('/api/admin/participants', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  bulkAddParticipants: (items: Array<{ name: string; department?: string; employeeCode?: string }>) =>
    request<{ addedCount: number; duplicateCount: number; duplicates: string[] }>(
      '/api/admin/participants/bulk',
      {
        method: 'POST',
        body: JSON.stringify({ items }),
      },
    ),
  updateParticipant: (id: string, payload: { name: string; department: string; employeeCode?: string }) =>
    request<{ ok: boolean }>(`/api/admin/participants/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteParticipant: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/participants/${id}`, { method: 'DELETE' }),
  clearParticipants: () =>
    request<{ ok: boolean }>('/api/admin/participants', { method: 'DELETE' }),

  // Admin: Prizes
  addPrize: (payload: {
    name: string;
    description: string;
    valueText: string;
    valueAmount: number;
    imageUrl: string;
    totalQty: number;
    isActive: boolean;
  }) =>
    request<{ id: string }>('/api/admin/prizes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePrize: (
    id: string,
    payload: Partial<{
      name: string;
      description: string;
      valueText: string;
      valueAmount: number;
      imageUrl: string;
      totalQty: number;
      remainingQty: number;
      isActive: boolean;
    }>,
  ) =>
    request<{ ok: boolean }>(`/api/admin/prizes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deletePrize: (id: string) =>
    request<{ ok: boolean }>(`/api/admin/prizes/${id}`, { method: 'DELETE' }),

  // Admin: Draw Control
  updateDrawConfig: (payload: {
    activePrizeId?: string | null;
    selectedPrizeIds?: string[];
    winnerCountPerDraw?: number;
    eligibleGroup?: string;
    preventRepeatWinners?: boolean;
  }) =>
    request<{ ok: boolean }>('/api/admin/draw/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminStartDraw: (payload?: {
    prizeId?: string;
    winnerCount?: number;
    eligibleGroup?: string;
    preventRepeatWinners?: boolean;
  }) =>
    request<{ ok: boolean; spinId: string }>('/api/admin/draw/start', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  resetDisplay: () =>
    request<{ ok: boolean }>('/api/admin/draw/reset-display', { method: 'POST' }),

  // Admin: Winners
  undoLatestWinner: () =>
    request<{ ok: boolean }>('/api/admin/winners/undo-latest', { method: 'POST' }),
  clearWinners: () =>
    request<{ ok: boolean }>('/api/admin/winners', { method: 'DELETE' }),
  resetFullEvent: () =>
    request<{ ok: boolean }>('/api/admin/event/reset', { method: 'POST' }),

  // Admin: Settings
  updateSettings: (payload: Partial<AppSettings>) =>
    request<{ ok: boolean }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  // Live QR Bingo (Public Player & Host)
  joinBingo: (name: string, department: string) =>
    request<{ player: BingoPlayer }>('/api/bingo/join', {
      method: 'POST',
      body: JSON.stringify({ name, department }),
    }),
  getBingoPlayer: (id: string) =>
    request<{ player: BingoPlayer; roundActive: boolean }>(`/api/bingo/player/${id}`),
  markBingoCell: (id: string, number: number) =>
    request<{ player: BingoPlayer }>(`/api/bingo/player/${id}/mark`, {
      method: 'POST',
      body: JSON.stringify({ number }),
    }),
  claimBingo: (id: string) =>
    request<{ ok: boolean; player: BingoPlayer }>(`/api/bingo/player/${id}/claim`, {
      method: 'POST',
    }),
  displayCallBingo: () => request<{ ok: boolean; number: number }>('/api/bingo/call', { method: 'POST' }),
  adminGetBingoPlayers: () => request<{ players: BingoPlayer[] }>('/api/admin/bingo/players'),
  adminCallBingo: () => request<{ ok: boolean; number: number }>('/api/admin/bingo/call', { method: 'POST' }),
  adminResetBingo: () => request<{ ok: boolean; roundId: string }>('/api/admin/bingo/reset', { method: 'POST' }),
};

