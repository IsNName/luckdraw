import { useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Sparkles, Trophy } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyRaceProps {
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

const LANE_COUNT = 6;

function hashFloat(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

export function LuckyRace({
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
}: LuckyRaceProps) {
  const [progresses, setProgresses] = useState<number[]>([]);
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastTickRef = useRef(0);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const racers = useMemo(() => {
    if (candidates.length === 0) {
      return [
        { id: 'empty', name: 'รอรายชื่อผู้เข้าร่วม', department: '', employeeCode: '', createdAt: '' },
      ];
    }
    const list: Participant[] = [];
    const target = targetParticipantId
      ? candidates.find((c) => c.id === targetParticipantId)
      : undefined;
    if (target) list.push(target);
    for (const c of candidates) {
      if (list.length >= LANE_COUNT) break;
      if (c.id !== target?.id) list.push(c);
    }
    if (spinId && list.length > 1) {
      const shift = Math.floor(hashFloat(spinId) * list.length);
      return [...list.slice(shift), ...list.slice(0, shift)];
    }
    return list;
  }, [candidates, targetParticipantId, spinId]);

  const winnerIdx = Math.max(
    0,
    racers.findIndex((p) => p.id === targetParticipantId),
  );

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;

    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);

      const next = racers.map((r, idx) => {
        const isWinner = idx === winnerIdx;
        const wave1 = Math.sin(t * Math.PI * (3 + hashFloat(`${spinId}-${idx}-a`) * 3)) * 0.06;
        const wave2 = Math.cos(t * Math.PI * 5 + idx) * 0.04;
        if (isWinner) {
          // Winner stays competitive mid-race, then surges decisively in final stretch!
          const base = Math.pow(t, 1.18) * 100;
          const surge = t > 0.65 ? Math.sin(((t - 0.65) / 0.35) * Math.PI * 0.5) * 6 : 0;
          return Math.max(0, Math.min(100, base + wave1 * 100 * (1 - t) + surge));
        }
        const finishMax = 76 + hashFloat(`${spinId}-${r.id}`) * 17; // stops clearly behind 100%
        const base = (1 - Math.pow(1 - t, 1.8)) * finishMax;
        return Math.max(0, Math.min(95, base + (wave1 + wave2) * 100 * (1 - t)));
      });

      setProgresses(next);

      if (now - lastTickRef.current > 150 && t < 0.96) {
        lastTickRef.current = now;
        if (soundEnabledRef.current) ceremonyAudio.playTick(0.95 + t * 0.35);
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setProgresses(
          racers.map((r, idx) =>
            idx === winnerIdx ? 100 : 76 + Math.round(hashFloat(`${spinId}-${r.id}`) * 16),
          ),
        );
      }
    };

    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(animate);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, racers, winnerIdx]);

  const effectiveProgress = (idx: number) => {
    if (isSpinning) return progresses[idx] ?? 0;
    if (isCelebrating && targetParticipantId) {
      return idx === winnerIdx ? 100 : progresses[idx] ?? 82;
    }
    return 0;
  };

  let leaderIdx = 0;
  let bestPct = -1;
  racers.forEach((_, idx) => {
    const p = effectiveProgress(idx);
    if (p > bestPct) {
      bestPct = p;
      leaderIdx = idx;
    }
  });

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning ? 'กำลังแข่งขันเข้าเส้นชัย' : isCelebrating ? 'ผู้ชนะเข้าเส้นชัย!' : 'ลู่วิ่งแข่งขันชิงรางวัล'}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#F5F1E7] mt-0.5">
          {isSpinning || isCelebrating ? racers[leaderIdx]?.name : `พร้อมปล่อยตัว ${racers.length} ลู่`}
        </div>
      </div>

      {/* Racing Track */}
      <div
        className="w-full rounded-3xl border-2 border-[#D6B45C]/45 p-4 space-y-2.5 shadow-2xl relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, #07100D 0%, ${deepColor} 100%)`,
        }}
      >
        {racers.map((person, idx) => {
          const pct = effectiveProgress(idx);
          const isLeader = (isSpinning || isCelebrating) && idx === leaderIdx;

          return (
            <div
              key={`${person.id}-${idx}`}
              className="relative h-12 rounded-xl bg-[#0B1411]/85 border border-white/10 px-3 flex items-center overflow-hidden"
            >
              {/* Checkered Finish Line on Right */}
              <div className="absolute right-4 top-0 bottom-0 w-1.5 bg-gradient-to-b from-[#D6B45C] via-[#F5F1E7] to-[#D6B45C] opacity-70" />

              {/* Progress Fill */}
              <div
                className="absolute inset-y-0 left-0 transition-[width] duration-75"
                style={{
                  width: `${pct}%`,
                  background: isLeader
                    ? `linear-gradient(90deg, ${primaryColor}88, ${accentColor}CC)`
                    : `linear-gradient(90deg, ${primaryColor}44, ${primaryColor}88)`,
                }}
              />

              <div className="relative z-10 w-full flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-[#D6B45C]/20 border border-[#D6B45C]/45 text-[11px] font-bold text-[#D6B45C] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="font-semibold text-sm text-[#F5F1E7] truncate">
                    {person.name}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {pct >= 100 ? (
                    <Trophy className="w-4 h-4 text-[#FFF3C4]" />
                  ) : (
                    <Flag className="w-3.5 h-3.5 text-[#D6B45C]/70" />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="text-xs text-[#F5F1E7]/65">
        สุ่มผู้เข้าแข่งขันจากรายชื่อผู้มีสิทธิ์ทั้งหมด {candidates.length} ท่าน
      </div>
    </div>
  );
}
