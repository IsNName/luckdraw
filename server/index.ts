import crypto from 'node:crypto';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import {
  checkBingoWin,
  db,
  generateBingoCard,
  getBingoPlayerById,
  getBingoPlayers,
  getBingoState,
  getDrawState,
  getFullAppState,
  getParticipants,
  getPrizes,
  getSettings,
  verifyPassword,
} from './db.ts';
import type { Participant, Winner } from '../src/types/luckyDraw.ts';

const app = express();
const PORT = Number(process.env.PORT || 3001);
const SESSION_SECRET = process.env.SESSION_SECRET || 'lucky-draw-ceremony-secret-key-2026';
const SESSION_COOKIE = 'ld_session';

app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '5mb' }));

// --- SSE Realtime Subscribers ---
const sseClients = new Set<Response>();

function broadcastState() {
  const payload = `event: state\ndata: ${JSON.stringify(getFullAppState())}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

// --- Session Cookie Helpers ---
function parseCookies(cookieHeader?: string): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = decodeURIComponent(pair.slice(idx + 1).trim());
    result[key] = val;
  }
  return result;
}

function signSession(username: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24; // 24 hours
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token?: string): { username: string } | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      u: string;
      exp: number;
    };
    if (decoded.exp < Date.now()) return null;
    return { username: decoded.u };
  } catch {
    return null;
  }
}

function getAuthUser(req: Request): { username: string } | null {
  const cookies = parseCookies(req.headers.cookie);
  const bearer = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : undefined;
  return verifySession(cookies[SESSION_COOKIE] || bearer);
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = getAuthUser(req);
  if (!user) {
    res.status(401).json({ error: 'Unauthorized: Admin login required' });
    return;
  }
  next();
}

// --- Pending Draw Execution (Server-side lock & atomic winner commit) ---
let activeSpinTimer: NodeJS.Timeout | null = null;
let pendingSpinResult: {
  spinId: string;
  prizeId: string;
  prizeName: string;
  prizeValueText: string;
  chosenWinners: Participant[];
} | null = null;

function computeEligibleParticipants(eligibleGroup: string, preventRepeatWinners: boolean): Participant[] {
  const all = getParticipants();
  const winnerIds = new Set(
    (db.prepare('SELECT participant_id FROM winners').all() as Array<{ participant_id: string }>).map(
      (w) => w.participant_id,
    ),
  );

  return all.filter((p) => {
    if (eligibleGroup !== 'ALL' && p.department !== eligibleGroup) return false;
    if (preventRepeatWinners && winnerIds.has(p.id)) return false;
    return true;
  });
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startDrawExecution(overrides?: {
  prizeId?: string;
  winnerCount?: number;
  eligibleGroup?: string;
  preventRepeatWinners?: boolean;
}) {
  const currentDraw = getDrawState();
  if (currentDraw.status === 'spinning') {
    return { ok: false as const, status: 409, error: 'การจับสลากกำลังดำเนินการอยู่ กรุณารอสักครู่' };
  }

  const settings = getSettings();
  const prizes = getPrizes();

  let targetPrizeId = overrides?.prizeId ?? currentDraw.activePrizeId;
  if (!targetPrizeId) {
    const fallback = prizes.find((p) => p.isActive && p.remainingQty > 0);
    targetPrizeId = fallback?.id ?? null;
  }

  const prize = prizes.find((p) => p.id === targetPrizeId);
  if (!prize) {
    return { ok: false as const, status: 400, error: 'กรุณาเลือกรางวัลที่ต้องการจับสลาก' };
  }
  if (!prize.isActive) {
    return { ok: false as const, status: 400, error: 'รางวัลที่เลือกถูกปิดใช้งานอยู่' };
  }
  if (prize.remainingQty <= 0) {
    return { ok: false as const, status: 400, error: 'รางวัลนี้ถูกจับสลากครบจำนวนแล้ว' };
  }

  const eligibleGroup = overrides?.eligibleGroup ?? currentDraw.eligibleGroup ?? 'ALL';
  const preventRepeat = overrides?.preventRepeatWinners ?? currentDraw.preventRepeatWinners;
  const requestedCount = Math.max(1, Math.min(20, overrides?.winnerCount ?? currentDraw.winnerCountPerDraw));

  const eligible = computeEligibleParticipants(eligibleGroup, preventRepeat);
  if (eligible.length === 0) {
    return {
      ok: false as const,
      status: 400,
      error: 'ไม่มีผู้เข้าร่วมที่มีสิทธิ์ในกลุ่มที่เลือก (หรือทุกคนได้รับรางวัลแล้ว)',
    };
  }

  const actualWinnerCount = Math.min(requestedCount, prize.remainingQty, eligible.length);
  const shuffled = shuffleArray(eligible);
  const chosenWinners = shuffled.slice(0, actualWinnerCount);
  const primaryWinner = chosenWinners[0];

  // Build crisp wheel candidate slice list (max 36 slices so names remain readable)
  let wheelCandidates = shuffled;
  if (wheelCandidates.length > 36) {
    wheelCandidates = [primaryWinner, ...shuffled.slice(1, 36)];
    wheelCandidates = shuffleArray(wheelCandidates);
  }

  const spinId = crypto.randomUUID();
  const spinDurationMs = Math.max(3, Math.min(15, settings.spinDurationSeconds || 6)) * 1000;
  const spinStartedAt = Date.now();

  db.prepare(
    `UPDATE draw_state
     SET status = 'spinning',
         active_prize_id = ?,
         winner_count_per_draw = ?,
         eligible_group = ?,
         prevent_repeat_winners = ?,
         current_spin_id = ?,
         spin_started_at = ?,
         spin_duration_ms = ?,
         target_participant_id = ?,
         wheel_candidate_ids = ?,
         batch_winners = '[]'
     WHERE id = 1`,
  ).run(
    prize.id,
    requestedCount,
    eligibleGroup,
    preventRepeat ? 1 : 0,
    spinId,
    spinStartedAt,
    spinDurationMs,
    primaryWinner.id,
    JSON.stringify(wheelCandidates.map((p) => p.id)),
  );

  pendingSpinResult = {
    spinId,
    prizeId: prize.id,
    prizeName: prize.name,
    prizeValueText: prize.valueText,
    chosenWinners,
  };

  if (activeSpinTimer) {
    clearTimeout(activeSpinTimer);
  }

  activeSpinTimer = setTimeout(() => {
    commitSpinResult(spinId);
  }, spinDurationMs + 150);

  broadcastState();
  return { ok: true as const, spinId };
}

function commitSpinResult(spinId: string) {
  if (!pendingSpinResult || pendingSpinResult.spinId !== spinId) return;
  const current = getDrawState();
  if (current.status !== 'spinning' || current.currentSpinId !== spinId) return;

  const { prizeId, prizeName, prizeValueText, chosenWinners } = pendingSpinResult;
  pendingSpinResult = null;
  if (activeSpinTimer) {
    clearTimeout(activeSpinTimer);
    activeSpinTimer = null;
  }

  const batchId = crypto.randomUUID();
  const drawnAt = new Date().toISOString();

  const createdWinners: Winner[] = [];
  const insertWinner = db.prepare(
    `INSERT INTO winners (
      id, draw_batch_id, participant_id, participant_name, department,
      prize_id, prize_name, prize_value_text, drawn_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const w of chosenWinners) {
      const winnerId = crypto.randomUUID();
      insertWinner.run(
        winnerId,
        batchId,
        w.id,
        w.name,
        w.department,
        prizeId,
        prizeName,
        prizeValueText,
        drawnAt,
      );
      createdWinners.push({
        id: winnerId,
        drawBatchId: batchId,
        participantId: w.id,
        participantName: w.name,
        department: w.department,
        prizeId,
        prizeName,
        prizeValueText,
        drawnAt,
      });
    }

    db.prepare(
      `UPDATE prizes
       SET remaining_qty = MAX(0, remaining_qty - ?)
       WHERE id = ?`,
    ).run(chosenWinners.length, prizeId);

    db.prepare(
      `UPDATE draw_state
       SET status = 'celebrating',
           batch_winners = ?
       WHERE id = 1`,
    ).run(JSON.stringify(createdWinners));

    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    console.error('Failed to commit spin result:', err);
    db.prepare(`UPDATE draw_state SET status = 'idle' WHERE id = 1`).run();
  }

  broadcastState();
}

// ==========================================
// PUBLIC ROUTES (Read-Only + SSE + Display Start)
// ==========================================

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: Date.now() });
});

app.get('/api/state', (_req, res) => {
  res.json(getFullAppState());
});

app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  res.write(`event: state\ndata: ${JSON.stringify(getFullAppState())}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(`: ping\n\n`);
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

app.post('/api/display/start', (_req, res) => {
  const settings = getSettings();
  if (!settings.allowDisplayStart) {
    res.status(403).json({ error: 'Display start is disabled by administrator' });
    return;
  }
  const result = startDrawExecution();
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ ok: true, spinId: result.spinId });
});

app.post('/api/display/dismiss-celebration', (_req, res) => {
  const current = getDrawState();
  if (current.status === 'celebrating') {
    db.prepare(`UPDATE draw_state SET status = 'idle', batch_winners = '[]' WHERE id = 1`).run();
    broadcastState();
  }
  res.json({ ok: true });
});

// ==========================================
// AUTH ROUTES
// ==========================================

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) {
    res.json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true, username: user.username });
});

app.post('/api/auth/login', (req, res) => {
  const { username, password } = (req.body || {}) as { username?: string; password?: string };
  if (!username || !password) {
    res.status(400).json({ error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน' });
    return;
  }

  const user = db
    .prepare('SELECT id, username, password_hash FROM admin_users WHERE username = ?')
    .get(username.trim()) as { id: string; username: string; password_hash: string } | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
    return;
  }

  const token = signSession(user.username);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400`,
  );
  res.json({ authenticated: true, username: user.username });
});

app.post('/api/auth/logout', (_req, res) => {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
  );
  res.json({ ok: true });
});

// ==========================================
// ADMIN ROUTES (Protected by requireAdmin)
// ==========================================

// --- Participants ---
app.post('/api/admin/participants', requireAdmin, (req, res) => {
  const { name, department, employeeCode } = (req.body || {}) as {
    name?: string;
    department?: string;
    employeeCode?: string;
  };
  const cleanName = (name || '').trim();
  if (!cleanName) {
    res.status(400).json({ error: 'กรุณาระบุชื่อผู้เข้าร่วม' });
    return;
  }

  const exists = db
    .prepare('SELECT id FROM participants WHERE name = ? COLLATE NOCASE')
    .get(cleanName);
  if (exists) {
    res.status(409).json({ error: `พบรายชื่อซ้ำ: "${cleanName}" มีอยู่ในระบบแล้ว` });
    return;
  }

  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    'INSERT INTO participants (id, name, department, employee_code, created_at) VALUES (?, ?, ?, ?, ?)',
  ).run(id, cleanName, (department || 'General').trim() || 'General', (employeeCode || '').trim(), createdAt);

  broadcastState();
  res.status(201).json({ id });
});

app.post('/api/admin/participants/bulk', requireAdmin, (req, res) => {
  const { items } = (req.body || {}) as {
    items?: Array<{ name: string; department?: string; employeeCode?: string }>;
  };

  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'ไม่พบรายชื่อที่ต้องการนำเข้า' });
    return;
  }

  const checkDup = db.prepare('SELECT id FROM participants WHERE name = ? COLLATE NOCASE');
  const insertStmt = db.prepare(
    'INSERT INTO participants (id, name, department, employee_code, created_at) VALUES (?, ?, ?, ?, ?)',
  );

  let addedCount = 0;
  let duplicateCount = 0;
  const duplicates: string[] = [];
  const seenInBatch = new Set<string>();
  const now = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const item of items) {
      const cleanName = String(item.name || '').trim();
      if (!cleanName) continue;
      const lower = cleanName.toLowerCase();
      if (seenInBatch.has(lower) || checkDup.get(cleanName)) {
        duplicateCount++;
        if (duplicates.length < 10) duplicates.push(cleanName);
        continue;
      }
      seenInBatch.add(lower);
      insertStmt.run(
        crypto.randomUUID(),
        cleanName,
        String(item.department || 'General').trim() || 'General',
        String(item.employeeCode || '').trim(),
        now,
      );
      addedCount++;
    }
    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'นำเข้ารายชื่อไม่สำเร็จ' });
    return;
  }

  broadcastState();
  res.json({ addedCount, duplicateCount, duplicates });
});

app.put('/api/admin/participants/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { name, department, employeeCode } = (req.body || {}) as {
    name?: string;
    department?: string;
    employeeCode?: string;
  };
  const cleanName = (name || '').trim();
  if (!cleanName) {
    res.status(400).json({ error: 'กรุณาระบุชื่อผู้เข้าร่วม' });
    return;
  }

  const dup = db
    .prepare('SELECT id FROM participants WHERE name = ? COLLATE NOCASE AND id != ?')
    .get(cleanName, id);
  if (dup) {
    res.status(409).json({ error: `พบรายชื่อซ้ำ: "${cleanName}" มีอยู่ในระบบแล้ว` });
    return;
  }

  const result = db
    .prepare('UPDATE participants SET name = ?, department = ?, employee_code = ? WHERE id = ?')
    .run(cleanName, (department || 'General').trim() || 'General', (employeeCode || '').trim(), id);

  if (result.changes === 0) {
    res.status(404).json({ error: 'ไม่พบผู้เข้าร่วม' });
    return;
  }

  broadcastState();
  res.json({ ok: true });
});

app.delete('/api/admin/participants/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  db.prepare('DELETE FROM participants WHERE id = ?').run(id);
  broadcastState();
  res.json({ ok: true });
});

app.delete('/api/admin/participants', requireAdmin, (_req, res) => {
  db.prepare('DELETE FROM participants').run();
  broadcastState();
  res.json({ ok: true });
});

// --- Prizes ---
app.post('/api/admin/prizes', requireAdmin, (req, res) => {
  const { name, description, valueText, valueAmount, imageUrl, totalQty, isActive } = (req.body || {}) as {
    name?: string;
    description?: string;
    valueText?: string;
    valueAmount?: number;
    imageUrl?: string;
    totalQty?: number;
    isActive?: boolean;
  };

  const cleanName = (name || '').trim();
  if (!cleanName) {
    res.status(400).json({ error: 'กรุณาระบุชื่อรางวัล' });
    return;
  }

  const qty = Math.max(1, Math.floor(Number(totalQty || 1)));
  const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as maxOrder FROM prizes').get() as {
    maxOrder: number;
  };

  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO prizes (
      id, name, description, value_text, value_amount, image_url,
      total_qty, remaining_qty, is_active, sort_order, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    cleanName,
    (description || '').trim(),
    (valueText || '').trim(),
    Number(valueAmount || 0),
    (imageUrl || '').trim(),
    qty,
    qty,
    isActive === false ? 0 : 1,
    maxOrder.maxOrder + 1,
    new Date().toISOString(),
  );

  // Add new prize to selected_prize_ids and select it if no active prize is currently set
  const ds = getDrawState();
  const nextSelected = isActive === false ? ds.selectedPrizeIds : [...ds.selectedPrizeIds, id];
  const nextActive = ds.activePrizeId || (isActive === false ? null : id);
  db.prepare('UPDATE draw_state SET active_prize_id = ?, selected_prize_ids = ? WHERE id = 1').run(
    nextActive,
    JSON.stringify(nextSelected),
  );

  broadcastState();
  res.status(201).json({ id });
});

app.put('/api/admin/prizes/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM prizes WHERE id = ?').get(id) as
    | { total_qty: number; remaining_qty: number }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'ไม่พบรางวัล' });
    return;
  }

  const { name, description, valueText, valueAmount, imageUrl, totalQty, remainingQty, isActive } =
    (req.body || {}) as {
      name?: string;
      description?: string;
      valueText?: string;
      valueAmount?: number;
      imageUrl?: string;
      totalQty?: number;
      remainingQty?: number;
      isActive?: boolean;
    };

  const cleanName = (name || '').trim();
  if (!cleanName) {
    res.status(400).json({ error: 'กรุณาระบุชื่อรางวัล' });
    return;
  }

  const newTotal = Math.max(1, Math.floor(Number(totalQty ?? existing.total_qty)));
  const newRemaining =
    remainingQty !== undefined
      ? Math.max(0, Math.min(newTotal, Math.floor(Number(remainingQty))))
      : Math.max(0, Math.min(newTotal, existing.remaining_qty + (newTotal - existing.total_qty)));

  db.prepare(
    `UPDATE prizes
     SET name = ?, description = ?, value_text = ?, value_amount = ?,
         image_url = ?, total_qty = ?, remaining_qty = ?, is_active = ?
     WHERE id = ?`,
  ).run(
    cleanName,
    (description || '').trim(),
    (valueText || '').trim(),
    Number(valueAmount || 0),
    (imageUrl || '').trim(),
    newTotal,
    newRemaining,
    isActive === false ? 0 : 1,
    id,
  );

  broadcastState();
  res.json({ ok: true });
});

app.delete('/api/admin/prizes/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  db.prepare('DELETE FROM prizes WHERE id = ?').run(id);

  const ds = getDrawState();
  const nextSelected = ds.selectedPrizeIds.filter((pid) => pid !== id);
  let nextActive = ds.activePrizeId;
  if (ds.activePrizeId === id) {
    const next = db
      .prepare('SELECT id FROM prizes WHERE is_active = 1 AND remaining_qty > 0 ORDER BY sort_order ASC LIMIT 1')
      .get() as { id: string } | undefined;
    nextActive = next?.id ?? null;
  }
  db.prepare('UPDATE draw_state SET active_prize_id = ?, selected_prize_ids = ? WHERE id = 1').run(
    nextActive,
    JSON.stringify(nextSelected),
  );

  broadcastState();
  res.json({ ok: true });
});

// --- Draw Control ---
app.post('/api/admin/draw/config', requireAdmin, (req, res) => {
  const { activePrizeId, selectedPrizeIds, winnerCountPerDraw, eligibleGroup, preventRepeatWinners } =
    (req.body || {}) as {
      activePrizeId?: string | null;
      selectedPrizeIds?: string[];
      winnerCountPerDraw?: number;
      eligibleGroup?: string;
      preventRepeatWinners?: boolean;
    };

  const current = getDrawState();
  if (current.status === 'spinning') {
    res.status(409).json({ error: 'ไม่สามารถเปลี่ยนการตั้งค่าขณะวงล้อกำลังหมุนได้' });
    return;
  }

  db.prepare(
    `UPDATE draw_state
     SET active_prize_id = ?,
         selected_prize_ids = ?,
         winner_count_per_draw = ?,
         eligible_group = ?,
         prevent_repeat_winners = ?,
         status = 'idle',
         batch_winners = '[]'
     WHERE id = 1`,
  ).run(
    activePrizeId !== undefined ? activePrizeId : current.activePrizeId,
    JSON.stringify(selectedPrizeIds ?? current.selectedPrizeIds),
    Math.max(1, Math.min(20, winnerCountPerDraw ?? current.winnerCountPerDraw)),
    eligibleGroup ?? current.eligibleGroup,
    (preventRepeatWinners ?? current.preventRepeatWinners) ? 1 : 0,
  );

  if (preventRepeatWinners !== undefined) {
    db.prepare('UPDATE settings SET prevent_repeat_winners = ? WHERE id = 1').run(
      preventRepeatWinners ? 1 : 0,
    );
  }

  broadcastState();
  res.json({ ok: true });
});

app.post('/api/admin/draw/start', requireAdmin, (req, res) => {
  const { prizeId, winnerCount, eligibleGroup, preventRepeatWinners } = (req.body || {}) as {
    prizeId?: string;
    winnerCount?: number;
    eligibleGroup?: string;
    preventRepeatWinners?: boolean;
  };

  const result = startDrawExecution({ prizeId, winnerCount, eligibleGroup, preventRepeatWinners });
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ ok: true, spinId: result.spinId });
});

app.post('/api/admin/draw/reset-display', requireAdmin, (_req, res) => {
  const current = getDrawState();
  if (current.status === 'spinning') {
    res.status(409).json({ error: 'วงล้อกำลังหมุนอยู่' });
    return;
  }
  db.prepare(`UPDATE draw_state SET status = 'idle', batch_winners = '[]' WHERE id = 1`).run();
  broadcastState();
  res.json({ ok: true });
});

// --- Winners & Undo ---
app.post('/api/admin/winners/undo-latest', requireAdmin, (_req, res) => {
  const current = getDrawState();
  if (current.status === 'spinning') {
    res.status(409).json({ error: 'ไม่สามารถยกเลิกขณะวงล้อกำลังหมุนได้' });
    return;
  }

  const latest = db
    .prepare('SELECT draw_batch_id, prize_id FROM winners ORDER BY drawn_at DESC, rowid DESC LIMIT 1')
    .get() as { draw_batch_id: string; prize_id: string } | undefined;

  if (!latest) {
    res.status(404).json({ error: 'ไม่มีประวัติการจับสลากให้ยกเลิก' });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const batchRows = db
      .prepare('SELECT id, prize_id FROM winners WHERE draw_batch_id = ?')
      .all(latest.draw_batch_id) as Array<{ id: string; prize_id: string }>;

    db.prepare('DELETE FROM winners WHERE draw_batch_id = ?').run(latest.draw_batch_id);

    db.prepare(
      'UPDATE prizes SET remaining_qty = MIN(total_qty, remaining_qty + ?) WHERE id = ?',
    ).run(batchRows.length, latest.prize_id);

    db.prepare(`UPDATE draw_state SET status = 'idle', batch_winners = '[]' WHERE id = 1`).run();
    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'ยกเลิกผลล่าสุดไม่สำเร็จ' });
    return;
  }

  broadcastState();
  res.json({ ok: true });
});

app.delete('/api/admin/winners', requireAdmin, (_req, res) => {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM winners').run();
    db.prepare('UPDATE prizes SET remaining_qty = total_qty').run();
    db.prepare(`UPDATE draw_state SET status = 'idle', batch_winners = '[]' WHERE id = 1`).run();
    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'ล้างประวัติไม่สำเร็จ' });
    return;
  }
  broadcastState();
  res.json({ ok: true });
});

app.post('/api/admin/event/reset', requireAdmin, (_req, res) => {
  const current = getDrawState();
  if (current.status === 'spinning') {
    res.status(409).json({ error: 'ไม่สามารถรีเซ็ตขณะวงล้อกำลังหมุนได้' });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('DELETE FROM winners').run();
    db.prepare('UPDATE prizes SET remaining_qty = total_qty').run();

    const activePrizes = db
      .prepare('SELECT id FROM prizes WHERE is_active = 1 ORDER BY sort_order ASC, created_at ASC')
      .all() as Array<{ id: string }>;

    const firstActiveId = activePrizes[0]?.id ?? null;
    const allActiveIds = activePrizes.map((p) => p.id);

    db.prepare(
      `UPDATE draw_state
       SET status = 'idle',
           active_prize_id = ?,
           selected_prize_ids = ?,
           current_spin_id = NULL,
           spin_started_at = NULL,
           target_participant_id = NULL,
           wheel_candidate_ids = '[]',
           batch_winners = '[]'
       WHERE id = 1`,
    ).run(firstActiveId, JSON.stringify(allActiveIds));

    db.prepare(
      `UPDATE bingo_state
       SET round_id = ?, called_numbers = '[]', last_called_number = NULL
       WHERE id = 1`,
    ).run(crypto.randomUUID());

    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    res.status(500).json({ error: 'รีเซ็ตระบบไม่สำเร็จ' });
    return;
  }

  broadcastState();
  res.json({ ok: true });
});

// --- Settings ---
app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const s = (req.body || {}) as Partial<{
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
    drawStyle: string;
  }>;

  const validStyles = new Set([
    'wheel',
    'wheel_pointer',
    'reel',
    'slot',
    'spotlight',
    'gacha',
    'cards',
    'matrix',
    'claw',
    'race',
    'scratch',
    'envelope',
    'bingo',
    'radar',
    'code_then_name',
    'group_then_name',
    'vault',
    'plinko',
    'balloon',
    'chest',
    'bingo_live',
  ]);
  const current = getSettings();
  const nextStyle =
    s.drawStyle && validStyles.has(s.drawStyle) ? s.drawStyle : current.drawStyle;
  const next = {
    eventName: (s.eventName ?? current.eventName).trim() || 'Lucky Draw – Premium Gift Ceremony',
    eventSubtitle: (s.eventSubtitle ?? current.eventSubtitle).trim(),
    logoUrl: (s.logoUrl ?? current.logoUrl).trim(),
    primaryColor: s.primaryColor ?? current.primaryColor,
    deepColor: s.deepColor ?? current.deepColor,
    accentColor: s.accentColor ?? current.accentColor,
    soundEnabled: s.soundEnabled ?? current.soundEnabled,
    confettiEnabled: s.confettiEnabled ?? current.confettiEnabled,
    spinDurationSeconds: Math.max(3, Math.min(15, Number(s.spinDurationSeconds ?? current.spinDurationSeconds))),
    showPreviousWinners: s.showPreviousWinners ?? current.showPreviousWinners,
    allowDisplayStart: s.allowDisplayStart ?? current.allowDisplayStart,
    preventRepeatWinners: s.preventRepeatWinners ?? current.preventRepeatWinners,
    drawStyle: nextStyle,
  };

  db.prepare(
    `UPDATE settings
     SET event_name = ?, event_subtitle = ?, logo_url = ?,
         primary_color = ?, deep_color = ?, accent_color = ?,
         sound_enabled = ?, confetti_enabled = ?, spin_duration_seconds = ?,
         show_previous_winners = ?, allow_display_start = ?, prevent_repeat_winners = ?,
         draw_style = ?
     WHERE id = 1`,
  ).run(
    next.eventName,
    next.eventSubtitle,
    next.logoUrl,
    next.primaryColor,
    next.deepColor,
    next.accentColor,
    next.soundEnabled ? 1 : 0,
    next.confettiEnabled ? 1 : 0,
    next.spinDurationSeconds,
    next.showPreviousWinners ? 1 : 0,
    next.allowDisplayStart ? 1 : 0,
    next.preventRepeatWinners ? 1 : 0,
    next.drawStyle,
  );

  db.prepare('UPDATE draw_state SET prevent_repeat_winners = ? WHERE id = 1').run(
    next.preventRepeatWinners ? 1 : 0,
  );

  broadcastState();
  res.json({ ok: true });
});

// ==========================================
// LIVE QR BINGO ROUTES
// ==========================================

function callNextBingoNumber() {
  const bingo = getBingoState();
  const calledSet = new Set(bingo.calledNumbers);
  const remaining: number[] = [];
  for (let n = 1; n <= 75; n++) {
    if (!calledSet.has(n)) remaining.push(n);
  }
  if (remaining.length === 0) {
    return { ok: false as const, status: 400, error: 'ออกเลขบิงโกครบทั้ง 75 หมายเลขแล้ว!' };
  }
  const picked = remaining[crypto.randomInt(0, remaining.length)];
  const nextCalled = [...bingo.calledNumbers, picked];
  db.prepare(
    'UPDATE bingo_state SET called_numbers = ?, last_called_number = ? WHERE id = 1',
  ).run(JSON.stringify(nextCalled), picked);
  broadcastState();
  return { ok: true as const, number: picked };
}

app.post('/api/bingo/join', (req, res) => {
  const { name, department } = (req.body || {}) as { name?: string; department?: string };
  const cleanName = (name || '').trim();
  if (!cleanName) {
    res.status(400).json({ error: 'กรุณากรอกชื่อของคุณก่อนรับกระดาษบิงโก' });
    return;
  }

  const bingo = getBingoState();
  const id = crypto.randomUUID();
  const card = generateBingoCard();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO bingo_players (
      id, round_id, name, department, card_json, marked_json, has_bingo, bingo_at, created_at
    ) VALUES (?, ?, ?, ?, ?, '[0]', 0, NULL, ?)`,
  ).run(id, bingo.roundId, cleanName, (department || 'General').trim() || 'General', JSON.stringify(card), now);

  broadcastState();
  res.status(201).json({ player: getBingoPlayerById(id) });
});

app.get('/api/bingo/player/:id', (req, res) => {
  const player = getBingoPlayerById(req.params.id);
  const bingo = getBingoState();
  if (!player) {
    res.status(404).json({ error: 'ไม่พบกระดาษบิงโก กรุณาลงทะเบียนใหม่' });
    return;
  }
  res.json({ player, roundActive: player.roundId === bingo.roundId });
});

app.post('/api/bingo/player/:id/mark', (req, res) => {
  const player = getBingoPlayerById(req.params.id);
  if (!player) {
    res.status(404).json({ error: 'ไม่พบข้อมูลผู้เล่น' });
    return;
  }
  const num = Number((req.body || {}).number);
  const flat = new Set(player.card.flat());
  if (!Number.isInteger(num) || !flat.has(num)) {
    res.status(400).json({ error: 'หมายเลขไม่อยู่บนกระดาษของคุณ' });
    return;
  }

  const markedSet = new Set(player.markedNumbers);
  markedSet.add(0);
  if (num !== 0) {
    if (markedSet.has(num)) markedSet.delete(num);
    else markedSet.add(num);
  }

  db.prepare('UPDATE bingo_players SET marked_json = ? WHERE id = ?').run(
    JSON.stringify(Array.from(markedSet)),
    player.id,
  );
  res.json({ player: getBingoPlayerById(player.id) });
});

app.post('/api/bingo/player/:id/claim', (req, res) => {
  const player = getBingoPlayerById(req.params.id);
  const bingo = getBingoState();
  if (!player || player.roundId !== bingo.roundId) {
    res.status(404).json({ error: 'กระดาษบิงโกไม่อยู่ในรอบปัจจุบัน' });
    return;
  }

  if (!checkBingoWin(player.card, bingo.calledNumbers)) {
    res.status(400).json({ error: 'ยังไม่ครบ 5 ช่องเรียงกัน (แนวตั้ง/แนวนอน/ทแยง) ตามเลขที่ออก' });
    return;
  }

  if (!player.hasBingo) {
    db.prepare('UPDATE bingo_players SET has_bingo = 1, bingo_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      player.id,
    );
    broadcastState();
  }

  res.json({ ok: true, player: getBingoPlayerById(player.id) });
});

app.post('/api/bingo/call', (_req, res) => {
  const settings = getSettings();
  if (!settings.allowDisplayStart) {
    res.status(403).json({ error: 'Display call is disabled by administrator' });
    return;
  }
  const result = callNextBingoNumber();
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ ok: true, number: result.number });
});

app.get('/api/admin/bingo/players', requireAdmin, (_req, res) => {
  res.json({ players: getBingoPlayers() });
});

app.post('/api/admin/bingo/call', requireAdmin, (_req, res) => {
  const result = callNextBingoNumber();
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ ok: true, number: result.number });
});

app.post('/api/admin/bingo/reset', requireAdmin, (_req, res) => {
  const newRoundId = crypto.randomUUID();
  db.prepare(
    `UPDATE bingo_state SET round_id = ?, called_numbers = '[]', last_called_number = NULL WHERE id = 1`,
  ).run(newRoundId);
  broadcastState();
  res.json({ ok: true, roundId: newRoundId });
});

// Serve built frontend in production if present
const distDir = path.resolve(process.cwd(), 'dist');
app.use(express.static(distDir));
app.get('/{*splat}', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    next();
    return;
  }
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) {
      res.status(404).send('Frontend build not found. Run npm run dev for Vite dev server.');
    }
  });
});

app.listen(PORT, () => {
  console.log(`Lucky Draw API & Realtime server running on http://localhost:${PORT}`);
});

