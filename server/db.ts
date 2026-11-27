import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AppSettings,
  AppState,
  BingoPlayer,
  BingoState,
  BingoWinnerSummary,
  DrawState,
  Participant,
  Prize,
  Winner,
} from '../src/types/luckyDraw.ts';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'luckydraw.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS admin_users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS participants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    department TEXT NOT NULL DEFAULT 'General',
    employee_code TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS prizes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    value_text TEXT NOT NULL DEFAULT '',
    value_amount REAL NOT NULL DEFAULT 0,
    image_url TEXT NOT NULL DEFAULT '',
    total_qty INTEGER NOT NULL,
    remaining_qty INTEGER NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS winners (
    id TEXT PRIMARY KEY,
    draw_batch_id TEXT NOT NULL,
    participant_id TEXT NOT NULL,
    participant_name TEXT NOT NULL,
    department TEXT NOT NULL DEFAULT 'General',
    prize_id TEXT NOT NULL,
    prize_name TEXT NOT NULL,
    prize_value_text TEXT NOT NULL DEFAULT '',
    drawn_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS draw_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    status TEXT NOT NULL DEFAULT 'idle',
    active_prize_id TEXT,
    selected_prize_ids TEXT NOT NULL DEFAULT '[]',
    winner_count_per_draw INTEGER NOT NULL DEFAULT 1,
    eligible_group TEXT NOT NULL DEFAULT 'ALL',
    prevent_repeat_winners INTEGER NOT NULL DEFAULT 1,
    current_spin_id TEXT,
    spin_started_at INTEGER,
    spin_duration_ms INTEGER NOT NULL DEFAULT 6000,
    target_participant_id TEXT,
    wheel_candidate_ids TEXT NOT NULL DEFAULT '[]',
    batch_winners TEXT NOT NULL DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    event_name TEXT NOT NULL,
    event_subtitle TEXT NOT NULL,
    logo_url TEXT NOT NULL DEFAULT '',
    primary_color TEXT NOT NULL,
    deep_color TEXT NOT NULL,
    accent_color TEXT NOT NULL,
    sound_enabled INTEGER NOT NULL DEFAULT 1,
    confetti_enabled INTEGER NOT NULL DEFAULT 1,
    spin_duration_seconds INTEGER NOT NULL DEFAULT 6,
    show_previous_winners INTEGER NOT NULL DEFAULT 1,
    allow_display_start INTEGER NOT NULL DEFAULT 1,
    prevent_repeat_winners INTEGER NOT NULL DEFAULT 1,
    draw_style TEXT NOT NULL DEFAULT 'wheel'
  );

  CREATE TABLE IF NOT EXISTS bingo_state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    round_id TEXT NOT NULL,
    called_numbers TEXT NOT NULL DEFAULT '[]',
    last_called_number INTEGER
  );

  CREATE TABLE IF NOT EXISTS bingo_players (
    id TEXT PRIMARY KEY,
    round_id TEXT NOT NULL,
    name TEXT NOT NULL,
    department TEXT NOT NULL DEFAULT 'General',
    card_json TEXT NOT NULL,
    marked_json TEXT NOT NULL DEFAULT '[0]',
    has_bingo INTEGER NOT NULL DEFAULT 0,
    bingo_at TEXT,
    created_at TEXT NOT NULL
  );
`);

try {
  db.exec(`ALTER TABLE settings ADD COLUMN draw_style TEXT NOT NULL DEFAULT 'wheel';`);
} catch {
  // Column already exists
}

export function hashPassword(password: string, existingSalt?: string): string {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const actual = Buffer.from(hash, 'hex');
  if (candidate.length !== actual.length) return false;
  return crypto.timingSafeEqual(candidate, actual);
}

function seedIfEmpty() {
  const now = new Date().toISOString();

  const adminCount = db.prepare('SELECT COUNT(*) as cnt FROM admin_users').get() as { cnt: number };
  if (adminCount.cnt === 0) {
    const defaultPass = process.env.ADMIN_PASSWORD || 'luckydraw2026';
    db.prepare(
      'INSERT INTO admin_users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)',
    ).run(crypto.randomUUID(), 'admin', hashPassword(defaultPass), now);
  }

  const settingsCount = db.prepare('SELECT COUNT(*) as cnt FROM settings').get() as { cnt: number };
  if (settingsCount.cnt === 0) {
    db.prepare(
      `INSERT INTO settings (
        id, event_name, event_subtitle, logo_url,
        primary_color, deep_color, accent_color,
        sound_enabled, confetti_enabled, spin_duration_seconds,
        show_previous_winners, allow_display_start, prevent_repeat_winners
      ) VALUES (1, ?, ?, ?, ?, ?, ?, 1, 1, 6, 1, 1, 1)`,
    ).run(
      'Lucky Draw – Premium Gift Ceremony',
      'Annual Gala & Celebration 2026',
      '',
      '#0F5B46',
      '#0B3D32',
      '#D6B45C',
    );
  }

  const prizeCount = db.prepare('SELECT COUNT(*) as cnt FROM prizes').get() as { cnt: number };
  let firstPrizeId: string | null = null;
  const seededPrizeIds: string[] = [];

  if (prizeCount.cnt === 0) {
    const defaultPrizes = [
      {
        name: 'รางวัลที่ 1 – iPhone 16 Pro Max',
        description: 'สมาร์ทโฟนเรือธงความจุ 256GB สี Desert Titanium',
        valueText: '48,900 บาท',
        valueAmount: 48900,
        imageUrl: '',
        totalQty: 1,
        sortOrder: 1,
      },
      {
        name: 'รางวัลที่ 2 – iPad Air M3',
        description: 'แท็บเล็ตประสิทธิภาพสูงหน้าจอ 11 นิ้ว Wi-Fi 128GB',
        valueText: '23,900 บาท',
        valueAmount: 23900,
        imageUrl: '',
        totalQty: 2,
        sortOrder: 2,
      },
      {
        name: 'รางวัลที่ 3 – เงินสด 5,000 บาท',
        description: 'รางวัลเงินสดพร้อมซองมงคลสำหรับผู้โชคดี',
        valueText: '5,000 บาท',
        valueAmount: 5000,
        imageUrl: '',
        totalQty: 3,
        sortOrder: 3,
      },
      {
        name: 'รางวัลที่ 4 – เครื่องใช้ไฟฟ้าพรีเมียม',
        description: 'เครื่องฟอกอากาศและเครื่องชงกาแฟอัตโนมัติ',
        valueText: '12,900 บาท',
        valueAmount: 12900,
        imageUrl: '',
        totalQty: 3,
        sortOrder: 4,
      },
      {
        name: 'รางวัลพิเศษ – Gift Voucher',
        description: 'บัตรกำนัลช้อปปิ้งห้างสรรพสินค้าชั้นนำ',
        valueText: '3,000 บาท',
        valueAmount: 3000,
        imageUrl: '',
        totalQty: 5,
        sortOrder: 5,
      },
    ];

    const insertPrize = db.prepare(
      `INSERT INTO prizes (
        id, name, description, value_text, value_amount, image_url,
        total_qty, remaining_qty, is_active, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    );

    for (const p of defaultPrizes) {
      const id = crypto.randomUUID();
      seededPrizeIds.push(id);
      if (!firstPrizeId) firstPrizeId = id;
      insertPrize.run(
        id,
        p.name,
        p.description,
        p.valueText,
        p.valueAmount,
        p.imageUrl,
        p.totalQty,
        p.totalQty,
        p.sortOrder,
        now,
      );
    }
  }

  const drawCount = db.prepare('SELECT COUNT(*) as cnt FROM draw_state').get() as { cnt: number };
  if (drawCount.cnt === 0) {
    if (!firstPrizeId) {
      const row = db
        .prepare('SELECT id FROM prizes WHERE is_active = 1 AND remaining_qty > 0 ORDER BY sort_order ASC LIMIT 1')
        .get() as { id: string } | undefined;
      firstPrizeId = row?.id ?? null;
    }
    db.prepare(
      `INSERT INTO draw_state (
        id, status, active_prize_id, selected_prize_ids,
        winner_count_per_draw, eligible_group, prevent_repeat_winners,
        current_spin_id, spin_started_at, spin_duration_ms,
        target_participant_id, wheel_candidate_ids, batch_winners
      ) VALUES (1, 'idle', ?, ?, 1, 'ALL', 1, NULL, NULL, 6000, NULL, '[]', '[]')`,
    ).run(firstPrizeId, JSON.stringify(seededPrizeIds));
  } else {
    // Recover from an interrupted spin if server restarted mid-spin
    db.prepare(
      `UPDATE draw_state
       SET status = 'idle', current_spin_id = NULL, spin_started_at = NULL, target_participant_id = NULL, wheel_candidate_ids = '[]', batch_winners = '[]'
       WHERE id = 1 AND status = 'spinning'`,
    ).run();
  }

  const partCount = db.prepare('SELECT COUNT(*) as cnt FROM participants').get() as { cnt: number };
  if (partCount.cnt === 0) {
    const sampleParticipants = [
      ['ณัฐพล วงศ์สุวรรณ', 'Engineering', 'ENG-001'],
      ['พิมลวรรณ รัตนากร', 'Marketing', 'MKT-002'],
      ['ธนกฤต ศรีสวัสดิ์', 'Engineering', 'ENG-003'],
      ['กัญญารัตน์ อินทรโชติ', 'HR & People', 'HRP-004'],
      ['วรเมธ เจริญผล', 'Sales', 'SLS-005'],
      ['ศิริประภา มณีรัตน์', 'Finance', 'FIN-006'],
      ['ปภาวิน สุขเกษม', 'Operations', 'OPS-007'],
      ['อริสา พัฒนากูล', 'Marketing', 'MKT-008'],
      ['ชนาธิป บุญมี', 'Engineering', 'ENG-009'],
      ['มณีรัตน์ ใจดี', 'Sales', 'SLS-010'],
      ['ภาคภูมิ กิตติคุณ', 'Finance', 'FIN-011'],
      ['นภัสสร ทองคำ', 'HR & People', 'HRP-012'],
      ['ศุภกฤต อมรเทพ', 'Operations', 'OPS-013'],
      ['ชนิกานต์ เลิศล้ำ', 'Marketing', 'MKT-014'],
      ['กิตติพงษ์ แสงจันทร์', 'Engineering', 'ENG-015'],
      ['แพรวพรรณ สมบูรณ์', 'Sales', 'SLS-016'],
      ['อัครเดช วัฒนากูล', 'Operations', 'OPS-017'],
      ['พิมพ์ชนก ดวงแก้ว', 'Finance', 'FIN-018'],
      ['ธีรภัทร นาคสุข', 'Engineering', 'ENG-019'],
      ['สุภัทรา ชัยชนะ', 'HR & People', 'HRP-020'],
      ['จิรายุทธ ปัญญาวงศ์', 'Sales', 'SLS-021'],
      ['ลลิตา ศรีวิไล', 'Marketing', 'MKT-022'],
      ['เอกภพ มั่นคง', 'Operations', 'OPS-023'],
      ['ณิชาภัทร รุ่งเรือง', 'Engineering', 'ENG-024'],
    ];

    const insertPart = db.prepare(
      'INSERT INTO participants (id, name, department, employee_code, created_at) VALUES (?, ?, ?, ?, ?)',
    );
    for (const [name, dept, code] of sampleParticipants) {
      insertPart.run(crypto.randomUUID(), name, dept, code, now);
    }
  }
  const bingoCount = db.prepare('SELECT COUNT(*) as cnt FROM bingo_state').get() as { cnt: number };
  if (bingoCount.cnt === 0) {
    db.prepare(
      `INSERT INTO bingo_state (id, round_id, called_numbers, last_called_number) VALUES (1, ?, '[]', NULL)`,
    ).run(crypto.randomUUID());
  }
}

seedIfEmpty();

export function getParticipants(): Participant[] {
  const rows = db
    .prepare(
      'SELECT id, name, department, employee_code as employeeCode, created_at as createdAt FROM participants ORDER BY created_at DESC, name ASC',
    )
    .all() as Array<{
    id: string;
    name: string;
    department: string;
    employeeCode: string;
    createdAt: string;
  }>;
  return rows;
}

export function getPrizes(): Prize[] {
  const rows = db
    .prepare(
      `SELECT id, name, description, value_text as valueText, value_amount as valueAmount,
              image_url as imageUrl, total_qty as totalQty, remaining_qty as remainingQty,
              is_active as isActive, sort_order as sortOrder, created_at as createdAt
       FROM prizes ORDER BY sort_order ASC, created_at ASC`,
    )
    .all() as Array<{
    id: string;
    name: string;
    description: string;
    valueText: string;
    valueAmount: number;
    imageUrl: string;
    totalQty: number;
    remainingQty: number;
    isActive: number;
    sortOrder: number;
    createdAt: string;
  }>;

  return rows.map((r) => ({
    ...r,
    isActive: Boolean(r.isActive),
  }));
}

export function getWinners(): Winner[] {
  return db
    .prepare(
      `SELECT id, draw_batch_id as drawBatchId, participant_id as participantId,
              participant_name as participantName, department,
              prize_id as prizeId, prize_name as prizeName,
              prize_value_text as prizeValueText, drawn_at as drawnAt
       FROM winners ORDER BY drawn_at DESC, rowid DESC`,
    )
    .all() as Winner[];
}

export function getSettings(): AppSettings {
  const row = db
    .prepare(
      `SELECT event_name as eventName, event_subtitle as eventSubtitle, logo_url as logoUrl,
              primary_color as primaryColor, deep_color as deepColor, accent_color as accentColor,
              sound_enabled as soundEnabled, confetti_enabled as confettiEnabled,
              spin_duration_seconds as spinDurationSeconds,
              show_previous_winners as showPreviousWinners,
              allow_display_start as allowDisplayStart,
              prevent_repeat_winners as preventRepeatWinners,
              COALESCE(draw_style, 'wheel') as drawStyle
       FROM settings WHERE id = 1`,
    )
    .get() as {
    eventName: string;
    eventSubtitle: string;
    logoUrl: string;
    primaryColor: string;
    deepColor: string;
    accentColor: string;
    soundEnabled: number;
    confettiEnabled: number;
    spinDurationSeconds: number;
    showPreviousWinners: number;
    allowDisplayStart: number;
    preventRepeatWinners: number;
    drawStyle: AppSettings['drawStyle'];
  };

  return {
    ...row,
    soundEnabled: Boolean(row.soundEnabled),
    confettiEnabled: Boolean(row.confettiEnabled),
    showPreviousWinners: Boolean(row.showPreviousWinners),
    allowDisplayStart: Boolean(row.allowDisplayStart),
    preventRepeatWinners: Boolean(row.preventRepeatWinners),
  };
}

export function getDrawState(): DrawState {
  const row = db
    .prepare(
      `SELECT status, active_prize_id as activePrizeId, selected_prize_ids as selectedPrizeIds,
              winner_count_per_draw as winnerCountPerDraw, eligible_group as eligibleGroup,
              prevent_repeat_winners as preventRepeatWinners, current_spin_id as currentSpinId,
              spin_started_at as spinStartedAt, spin_duration_ms as spinDurationMs,
              target_participant_id as targetParticipantId,
              wheel_candidate_ids as wheelCandidateIds, batch_winners as batchWinners
       FROM draw_state WHERE id = 1`,
    )
    .get() as {
    status: 'idle' | 'spinning' | 'celebrating';
    activePrizeId: string | null;
    selectedPrizeIds: string;
    winnerCountPerDraw: number;
    eligibleGroup: string;
    preventRepeatWinners: number;
    currentSpinId: string | null;
    spinStartedAt: number | null;
    spinDurationMs: number;
    targetParticipantId: string | null;
    wheelCandidateIds: string;
    batchWinners: string;
  };

  return {
    status: row.status,
    activePrizeId: row.activePrizeId,
    selectedPrizeIds: safeJsonParse<string[]>(row.selectedPrizeIds, []),
    winnerCountPerDraw: row.winnerCountPerDraw,
    eligibleGroup: row.eligibleGroup,
    preventRepeatWinners: Boolean(row.preventRepeatWinners),
    currentSpinId: row.currentSpinId,
    spinStartedAt: row.spinStartedAt,
    spinDurationMs: row.spinDurationMs,
    targetParticipantId: row.targetParticipantId,
    wheelCandidateIds: safeJsonParse<string[]>(row.wheelCandidateIds, []),
    batchWinners: safeJsonParse<Winner[]>(row.batchWinners, []),
  };
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function generateBingoCard(): number[][] {
  const ranges: Array<[number, number]> = [
    [1, 15],
    [16, 30],
    [31, 45],
    [46, 60],
    [61, 75],
  ];

  // Build 5 columns, then transpose into 5x5 rows [row][col]
  const cols: number[][] = ranges.map(([min, max]) => {
    const nums: number[] = [];
    for (let n = min; n <= max; n++) nums.push(n);
    for (let i = nums.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [nums[i], nums[j]] = [nums[j], nums[i]];
    }
    return nums.slice(0, 5);
  });

  const grid: number[][] = Array.from({ length: 5 }, (_, r) =>
    Array.from({ length: 5 }, (__, c) => (r === 2 && c === 2 ? 0 : cols[c][r])),
  );
  return grid;
}

export function checkBingoWin(card: number[][], calledNumbers: number[]): boolean {
  const called = new Set(calledNumbers);
  const isHit = (val: number) => val === 0 || called.has(val);

  for (let r = 0; r < 5; r++) {
    if (card[r]?.every((v) => isHit(v))) return true;
  }
  for (let c = 0; c < 5; c++) {
    if ([0, 1, 2, 3, 4].every((r) => isHit(card[r]?.[c] ?? -1))) return true;
  }
  if ([0, 1, 2, 3, 4].every((i) => isHit(card[i]?.[i] ?? -1))) return true;
  if ([0, 1, 2, 3, 4].every((i) => isHit(card[i]?.[4 - i] ?? -1))) return true;
  return false;
}

export function getLanBingoUrls(): string[] {
  const nets = os.networkInterfaces();
  const urls: string[] = [];
  const webPort = process.env.WEB_PORT || '5173';
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${webPort}/bingo`);
      }
    }
  }
  return urls;
}

export function getBingoState(): BingoState {
  const row = db
    .prepare('SELECT round_id as roundId, called_numbers as calledNumbers, last_called_number as lastCalledNumber FROM bingo_state WHERE id = 1')
    .get() as {
    roundId: string;
    calledNumbers: string;
    lastCalledNumber: number | null;
  };

  const countRow = db
    .prepare('SELECT COUNT(*) as cnt FROM bingo_players WHERE round_id = ?')
    .get(row.roundId) as { cnt: number };

  const winners = db
    .prepare(
      'SELECT id, name, department, bingo_at as bingoAt FROM bingo_players WHERE round_id = ? AND has_bingo = 1 ORDER BY bingo_at ASC',
    )
    .all(row.roundId) as BingoWinnerSummary[];

  return {
    roundId: row.roundId,
    calledNumbers: safeJsonParse<number[]>(row.calledNumbers, []),
    lastCalledNumber: row.lastCalledNumber,
    playersCount: countRow.cnt,
    bingoWinners: winners,
    lanUrls: getLanBingoUrls(),
  };
}

export function getBingoPlayers(roundId?: string): BingoPlayer[] {
  const activeRound = roundId || getBingoState().roundId;
  const rows = db
    .prepare(
      `SELECT id, round_id as roundId, name, department, card_json as cardJson,
              marked_json as markedJson, has_bingo as hasBingo, bingo_at as bingoAt, created_at as createdAt
       FROM bingo_players WHERE round_id = ? ORDER BY has_bingo DESC, created_at DESC`,
    )
    .all(activeRound) as Array<{
    id: string;
    roundId: string;
    name: string;
    department: string;
    cardJson: string;
    markedJson: string;
    hasBingo: number;
    bingoAt: string | null;
    createdAt: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    roundId: r.roundId,
    name: r.name,
    department: r.department,
    card: safeJsonParse<number[][]>(r.cardJson, []),
    markedNumbers: safeJsonParse<number[]>(r.markedJson, [0]),
    hasBingo: Boolean(r.hasBingo),
    bingoAt: r.bingoAt,
    createdAt: r.createdAt,
  }));
}

export function getBingoPlayerById(id: string): BingoPlayer | null {
  const r = db
    .prepare(
      `SELECT id, round_id as roundId, name, department, card_json as cardJson,
              marked_json as markedJson, has_bingo as hasBingo, bingo_at as bingoAt, created_at as createdAt
       FROM bingo_players WHERE id = ?`,
    )
    .get(id) as
    | {
        id: string;
        roundId: string;
        name: string;
        department: string;
        cardJson: string;
        markedJson: string;
        hasBingo: number;
        bingoAt: string | null;
        createdAt: string;
      }
    | undefined;

  if (!r) return null;
  return {
    id: r.id,
    roundId: r.roundId,
    name: r.name,
    department: r.department,
    card: safeJsonParse<number[][]>(r.cardJson, []),
    markedNumbers: safeJsonParse<number[]>(r.markedJson, [0]),
    hasBingo: Boolean(r.hasBingo),
    bingoAt: r.bingoAt,
    createdAt: r.createdAt,
  };
}

export function getFullAppState(): AppState {
  return {
    participants: getParticipants(),
    prizes: getPrizes(),
    winners: getWinners(),
    drawState: getDrawState(),
    settings: getSettings(),
    bingoState: getBingoState(),
    serverTime: Date.now(),
  };
}

