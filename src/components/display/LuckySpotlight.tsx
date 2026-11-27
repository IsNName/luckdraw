import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Star } from 'lucide-react';
import { computeOvershootPosition } from '../../lib/animation';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckySpotlightProps {
  candidates: Participant[];
  isSpinning: boolean;
  spinId: string | null;
  spinDurationMs: number;
  targetParticipantId: string | null;
  soundEnabled: boolean;
  primaryColor?: string;
  deepColor?: string;
  accentColor?: string;
}

const GRID_SIZE = 12;

export function LuckySpotlight({
  candidates,
  isSpinning,
  spinId,
  spinDurationMs,
  targetParticipantId,
  soundEnabled,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckySpotlightProps) {
  const [activeTile, setActiveTile] = useState(0);
  const [settled, setSettled] = useState(false);
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastStepRef = useRef(-1);
  const bouncePlayedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const gridItems = useMemo(() => {
    if (candidates.length === 0) {
      return [
        {
          id: 'empty',
          name: 'รอรายชื่อผู้เข้าร่วม',
          department: '',
          employeeCode: '',
          createdAt: '',
        },
      ];
    }

    const slice: Participant[] = [];
    const target = targetParticipantId
      ? candidates.find((c) => c.id === targetParticipantId)
      : undefined;

    if (target) slice.push(target);
    for (const c of candidates) {
      if (slice.length >= GRID_SIZE) break;
      if (c.id !== target?.id) slice.push(c);
    }

    // Spread target deterministically so it isn't always tile 0
    if (spinId && slice.length > 1) {
      let h = 0;
      for (let i = 0; i < spinId.length; i++) h = (h * 31 + spinId.charCodeAt(i)) >>> 0;
      const shift = h % slice.length;
      return [...slice.slice(shift), ...slice.slice(0, shift)];
    }

    return slice;
  }, [candidates, targetParticipantId, spinId]);

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    bouncePlayedRef.current = false;
    setSettled(false);

    const len = gridItems.length;
    const winnerIndex = Math.max(
      0,
      gridItems.findIndex((p) => p.id === targetParticipantId),
    );

    const startStep = 0;
    const totalHops = len * 4 + winnerIndex;
    // Overshoot ~1.3 tiles past the winner, then bounce back directly onto the winner tile!
    const overshootSteps = 1.35;
    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) {
      ceremonyAudio.playStartFanfare();
    }

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const pos = computeOvershootPosition(t, startStep, totalHops, overshootSteps);
      const stepIdx = Math.round(pos);
      const tileIdx = ((stepIdx % len) + len) % len;

      setActiveTile(tileIdx);

      if (t >= 0.82 && !bouncePlayedRef.current) {
        bouncePlayedRef.current = true;
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }

      if (stepIdx !== lastStepRef.current) {
        lastStepRef.current = stepIdx;
        if (t < 0.99 && soundEnabledRef.current) {
          ceremonyAudio.playTick(0.95 + (1 - t) * 0.3);
        }
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setActiveTile(winnerIndex);
        setSettled(true);
      }
    };

    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(animate);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, gridItems]);

  const activePerson = gridItems[activeTile] || gridItems[0];

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4 select-none">
      {/* Live Spotlight Name Banner */}
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning ? 'สปอตไลท์กำลังสุ่ม' : 'ตำแหน่งสปอตไลท์'}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#F5F1E7] mt-0.5">
          {activePerson?.name}
        </div>
      </div>

      {/* 3x4 Ceremonial Spotlight Grid */}
      <div className="w-full grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-3xl bg-[#09120F]/80 border border-[#D6B45C]/30 shadow-2xl">
        {gridItems.map((person, idx) => {
          const isActive = idx === activeTile;
          return (
            <div
              key={`${person.id}-${idx}`}
              style={{
                background: isActive
                  ? `linear-gradient(135deg, ${accentColor}, #E9CC7A)`
                  : `linear-gradient(145deg, ${primaryColor}55, ${deepColor}99)`,
              }}
              className={`relative rounded-2xl p-3.5 border transition-all duration-100 flex flex-col justify-between min-h-[82px] ${
                isActive
                  ? `border-[#FFF3C4] shadow-[0_0_28px_rgba(214,180,92,0.65)] z-10 ${
                      settled ? 'scale-[1.06]' : 'scale-[1.03]'
                    }`
                  : 'border-white/10 opacity-70'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`font-bold text-sm sm:text-base leading-snug line-clamp-2 ${
                    isActive ? 'text-[#111714]' : 'text-[#F5F1E7]'
                  }`}
                >
                  {person.name}
                </span>
                {isActive && <Star className="w-4 h-4 shrink-0 text-[#111714] fill-[#111714]" />}
              </div>
              {person.department && (
                <div
                  className={`text-[11px] mt-1.5 font-medium truncate ${
                    isActive ? 'text-[#111714]/80' : 'text-[#D6B45C]/85'
                  }`}
                >
                  {person.department}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {candidates.length > GRID_SIZE && (
        <div className="text-xs text-[#F5F1E7]/60">
          สุ่มจากรายชื่อผู้มีสิทธิ์ทั้งหมด {candidates.length} ท่าน (แสดงบนกระดาน {gridItems.length} การ์ด)
        </div>
      )}
    </div>
  );
}
