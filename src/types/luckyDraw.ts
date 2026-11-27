export type DrawStatus = 'idle' | 'spinning' | 'celebrating';

export type DrawStyle =
  | 'wheel'
  | 'wheel_pointer'
  | 'reel'
  | 'slot'
  | 'spotlight'
  | 'gacha'
  | 'cards'
  | 'matrix'
  | 'claw'
  | 'race'
  | 'scratch'
  | 'envelope'
  | 'bingo'
  | 'radar'
  | 'code_then_name'
  | 'group_then_name'
  | 'vault'
  | 'plinko'
  | 'balloon'
  | 'chest'
  | 'bingo_live';

export interface BingoPlayer {
  id: string;
  roundId: string;
  name: string;
  department: string;
  card: number[][];
  markedNumbers: number[];
  hasBingo: boolean;
  bingoAt: string | null;
  createdAt: string;
}

export interface BingoWinnerSummary {
  id: string;
  name: string;
  department: string;
  bingoAt: string;
}

export interface BingoState {
  roundId: string;
  calledNumbers: number[];
  lastCalledNumber: number | null;
  playersCount: number;
  bingoWinners: BingoWinnerSummary[];
  lanUrls: string[];
}

export interface Participant {
  id: string;
  name: string;
  department: string;
  employeeCode: string;
  createdAt: string;
}

export interface Prize {
  id: string;
  name: string;
  description: string;
  valueText: string;
  valueAmount: number;
  imageUrl: string;
  totalQty: number;
  remainingQty: number;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface Winner {
  id: string;
  drawBatchId: string;
  participantId: string;
  participantName: string;
  department: string;
  prizeId: string;
  prizeName: string;
  prizeValueText: string;
  drawnAt: string;
}

export interface DrawState {
  status: DrawStatus;
  activePrizeId: string | null;
  selectedPrizeIds: string[];
  winnerCountPerDraw: number;
  eligibleGroup: string;
  preventRepeatWinners: boolean;
  currentSpinId: string | null;
  spinStartedAt: number | null;
  spinDurationMs: number;
  targetParticipantId: string | null;
  wheelCandidateIds: string[];
  batchWinners: Winner[];
}

export interface AppSettings {
  eventName: string;
  eventSubtitle: string;
  logoUrl: string;
  primaryColor: string;
  deepColor: string;
  accentColor: string;
  soundEnabled: boolean;
  confettiEnabled: boolean;
  spinDurationSeconds: number;
  showPreviousWinners: boolean;
  allowDisplayStart: boolean;
  preventRepeatWinners: boolean;
  drawStyle: DrawStyle;
}

export interface AppState {
  participants: Participant[];
  prizes: Prize[];
  winners: Winner[];
  drawState: DrawState;
  settings: AppSettings;
  bingoState: BingoState;
  serverTime: number;
}

export interface AuthState {
  authenticated: boolean;
  username?: string;
}
