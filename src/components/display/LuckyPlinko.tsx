import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyPlinkoProps {
  candidates: Participant[];
  isSpinning: boolean;
  isCelebrating: boolean;
  spinId: string | null;
  spinDurationMs: number;
  targetParticipantId: string | null;
  soundEnabled: boolean;
  primaryColor?: string;
  deepColor?: string;
  accentColor?: string;
}

const BUCKETS = 6;
const PEG_ROWS = 5;

export function LuckyPlinko({
  candidates,
  isSpinning,
  isCelebrating,
  spinId,
  spinDurationMs,
  targetParticipantId,
  soundEnabled,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckyPlinkoProps) {
  const [ballPos, setBallPos] = useState<{ x: number; y: number }>({ x: 50, y: 8 });
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastRowRef = useRef(-1);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const buckets = useMemo(() => {
    if (candidates.length === 0) {
      return [
        { id: 'empty', name: 'รอรายชื่อ', department: '', employeeCode: '', createdAt: '' },
      ];
    }
    const list: Participant[] = [];
    const target = targetParticipantId
      ? candidates.find((c) => c.id === targetParticipantId)
      : undefined;
    if (target) list.push(target);
    for (const c of candidates) {
      if (list.length >= BUCKETS) break;
      if (c.id !== target?.id) list.push(c);
    }
    if (spinId && list.length > 1) {
      let h = 0;
      for (let i = 0; i < spinId.length; i++) h = (h * 31 + spinId.charCodeAt(i)) >>> 0;
      const shift = h % list.length;
      return [...list.slice(shift), ...list.slice(0, shift)];
    }
    return list;
  }, [candidates, targetParticipantId, spinId]);

  const winnerBucketIdx = Math.max(
    0,
    buckets.findIndex((p) => p.id === targetParticipantId),
  );

  // Build deterministic zig-zag waypoints ending inside winnerBucketIdx
  const waypoints = useMemo(() => {
    const targetX = ((winnerBucketIdx + 0.5) / buckets.length) * 100;
    const pts: Array<{ x: number; y: number }> = [{ x: 50, y: 8 }];
    for (let r = 1; r <= PEG_ROWS; r++) {
      const progress = r / (PEG_ROWS + 1);
      const sway = (r % 2 === 0 ? 1 : -1) * (1 - progress * 0.6) * 9;
      const x = Math.max(10, Math.min(90, 50 + (targetX - 50) * progress + sway));
      const y = 12 + progress * 68;
      pts.push({ x, y });
    }
    pts.push({ x: targetX, y: 84 });
    return pts;
  }, [winnerBucketIdx, buckets.length]);

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    lastRowRef.current = -1;

    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const segs = waypoints.length - 1;
      const scaled = t * segs;
      const segIdx = Math.min(segs - 1, Math.floor(scaled));
      const localT = scaled - segIdx;

      const p0 = waypoints[segIdx];
      const p1 = waypoints[segIdx + 1];
      // Parabolic bounce arc between peg rows
      const arcLift = Math.sin(localT * Math.PI) * 3.5;
      const x = p0.x + (p1.x - p0.x) * localT;
      const y = p0.y + (p1.y - p0.y) * localT - arcLift;
      setBallPos({ x, y });

      if (segIdx !== lastRowRef.current) {
        lastRowRef.current = segIdx;
        if (soundEnabledRef.current) ceremonyAudio.playTick(0.9 + segIdx * 0.08);
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setBallPos(waypoints[waypoints.length - 1]);
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }
    };

    animRef.current = requestAnimationFrame(animate);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, waypoints]);

  const landedBucket = isCelebrating && targetParticipantId ? winnerBucketIdx : -1;
  const shownBall = isSpinning
    ? ballPos
    : landedBucket >= 0
    ? { x: ((winnerBucketIdx + 0.5) / buckets.length) * 100, y: 84 }
    : { x: 50, y: 8 };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning ? 'ลูกบอลกำลังกระเด้งลงราง' : landedBucket >= 0 ? 'ตกลงช่องผู้โชคดี!' : 'กระดานพลิงโกะทองคำ'}
        </div>
        <div className="text-xl font-bold text-[#F5F1E7] mt-0.5 truncate">
          {landedBucket >= 0
            ? buckets[winnerBucketIdx]?.name
            : isSpinning
            ? 'ลุ้นลงช่องด้านล่าง...'
            : `ผู้มีสิทธิ์ ${candidates.length} ท่าน`}
        </div>
      </div>

      {/* Plinko Peg Board */}
      <div
        className="relative w-full h-80 rounded-[28px] border-2 border-[#D6B45C]/55 shadow-2xl overflow-hidden px-3 pb-3 flex flex-col justify-end"
        style={{
          background: `linear-gradient(180deg, #07100D 0%, ${deepColor} 70%, #0A1410 100%)`,
        }}
      >
        {/* Golden Pegs */}
        {Array.from({ length: PEG_ROWS }).map((_, r) => {
          const count = r + 4;
          const topPct = 18 + r * 12;
          return Array.from({ length: count }).map((__, c) => {
            const leftPct = 14 + (c / (count - 1)) * 72;
            return (
              <div
                key={`${r}-${c}`}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#D6B45C]/70 border border-[#111714] shadow"
              />
            );
          });
        })}

        {/* Dropping Golden Ball */}
        <div
          style={{ left: `${shownBall.x}%`, top: `${shownBall.y}%` }}
          className="absolute z-20 w-7 h-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#FFF3C4] shadow-[0_0_20px_rgba(214,180,92,0.85)]"
        >
          <div
            className="w-full h-full rounded-full"
            style={{
              background: `radial-gradient(circle at 30% 30%, #FFF6D2, ${accentColor}, #8E6A1E)`,
            }}
          />
        </div>

        {/* Bottom Winner Buckets */}
        <div
          className="relative z-10 grid gap-2"
          style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}
        >
          {buckets.map((person, idx) => {
            const isWin = idx === landedBucket;
            return (
              <div
                key={`${person.id}-${idx}`}
                style={{
                  background: isWin
                    ? `linear-gradient(145deg, #FFF0B8, ${accentColor})`
                    : `linear-gradient(145deg, ${primaryColor}CC, #0B1411)`,
                }}
                className={`h-16 rounded-xl p-1.5 border flex items-center justify-center text-center transition-all ${
                  isWin
                    ? 'border-[#FFF3C4] scale-[1.06] shadow-[0_0_25px_rgba(214,180,92,0.65)]'
                    : 'border-[#D6B45C]/30 opacity-85'
                }`}
              >
                <span
                  className={`text-xs font-bold line-clamp-2 leading-tight ${
                    isWin ? 'text-[#111714]' : 'text-[#F5F1E7]'
                  }`}
                >
                  {person.name}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
