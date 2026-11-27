import { createContext, useContext } from 'react';
import type { AppState, AuthState, Participant, Prize } from '../types/luckyDraw';

export interface LuckyDrawContextValue {
  state: AppState | null;
  loading: boolean;
  connected: boolean;
  auth: AuthState;
  refreshAuth: () => Promise<void>;
  refreshState: () => Promise<void>;
  activePrize: Prize | null;
  eligibleParticipants: Participant[];
  departments: string[];
}

export const LuckyDrawContext = createContext<LuckyDrawContextValue | null>(null);

export function useLuckyDraw() {
  const ctx = useContext(LuckyDrawContext);
  if (!ctx) {
    throw new Error('useLuckyDraw must be used inside LuckyDrawProvider');
  }
  return ctx;
}
