import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import type { AppState, AuthState } from '../types/luckyDraw';
import { LuckyDrawContext } from './useLuckyDraw';

export function LuckyDrawProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [auth, setAuth] = useState<AuthState>({ authenticated: false });

  const refreshState = useCallback(async () => {
    try {
      const next = await api.getState();
      setState(next);
    } catch (err) {
      console.error('Failed to load state:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const me = await api.getMe();
      setAuth(me);
    } catch {
      setAuth({ authenticated: false });
    }
  }, []);

  useEffect(() => {
    let eventSource: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const bootstrap = async () => {
      try {
        const [nextState, me] = await Promise.all([api.getState(), api.getMe()]);
        if (disposed) return;
        setState(nextState);
        setAuth(me);
      } catch (err) {
        console.error('Initial load error:', err);
      } finally {
        if (!disposed) setLoading(false);
      }
    };

    void bootstrap();

    const connectSSE = () => {
      if (disposed) return;
      eventSource = new EventSource('/api/events');

      eventSource.onopen = () => {
        setConnected(true);
      };

      eventSource.addEventListener('state', (evt) => {
        try {
          const parsed = JSON.parse((evt as MessageEvent).data) as AppState;
          setState(parsed);
          setLoading(false);
          setConnected(true);
        } catch (err) {
          console.error('SSE parse error:', err);
        }
      });

      eventSource.onerror = () => {
        setConnected(false);
        eventSource?.close();
        if (!disposed) {
          reconnectTimer = setTimeout(connectSSE, 2000);
        }
      };
    };

    connectSSE();

    return () => {
      disposed = true;
      eventSource?.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, []);

  const activePrize = useMemo(() => {
    if (!state) return null;
    const byId = state.prizes.find((p) => p.id === state.drawState.activePrizeId);
    if (byId) return byId;
    return state.prizes.find((p) => p.isActive && p.remainingQty > 0) || state.prizes[0] || null;
  }, [state]);

  const departments = useMemo(() => {
    if (!state) return [];
    const set = new Set<string>();
    for (const p of state.participants) {
      if (p.department) set.add(p.department);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [state]);

  const eligibleParticipants = useMemo(() => {
    if (!state) return [];
    const winnerIds = new Set(state.winners.map((w) => w.participantId));
    const group = state.drawState.eligibleGroup || 'ALL';
    const preventRepeat = state.drawState.preventRepeatWinners;

    return state.participants.filter((p) => {
      if (group !== 'ALL' && p.department !== group) return false;
      if (preventRepeat && winnerIds.has(p.id)) return false;
      return true;
    });
  }, [state]);

  const value = useMemo(
    () => ({
      state,
      loading,
      connected,
      auth,
      refreshAuth,
      refreshState,
      activePrize,
      eligibleParticipants,
      departments,
    }),
    [
      state,
      loading,
      connected,
      auth,
      refreshAuth,
      refreshState,
      activePrize,
      eligibleParticipants,
      departments,
    ],
  );

  return <LuckyDrawContext.Provider value={value}>{children}</LuckyDrawContext.Provider>;
}
