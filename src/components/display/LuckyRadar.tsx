import { useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, Sparkles } from 'lucide-react';
import { computeOvershootPosition } from '../../lib/animation';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyRadarProps {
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

const BLIP_COUNT = 10;

export function LuckyRadar({
  candidates,
  isSpinning,
  spinId,
  spinDurationMs,
  targetParticipantId,
  soundEnabled,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckyRadarProps) {
  const [beamAngle, setBeamAngle] = useState(0);
  const [lockedIdx, setLockedIdx] = useState(0);
  const angleRef = useRef(0);
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastStepRef = useRef(-1);
  const bouncePlayedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const blips = useMemo(() => {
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
      if (list.length >= BLIP_COUNT) break;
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

  const stepAngle = 360 / blips.length;

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    bouncePlayedRef.current = false;

    const targetIndex = Math.max(
      0,
      blips.findIndex((p) => p.id === targetParticipantId),
    );

    const start = angleRef.current;
    const desiredMod = targetIndex * stepAngle;
    const currentMod = ((start % 360) + 360) % 360;
    let delta = desiredMod - currentMod;
    if (delta < 0) delta += 360;

    const target = start + 360 * 5 + delta;
    const overshoot = Math.min(stepAngle * 0.45, 16);
    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const current = computeOvershootPosition(t, start, target, overshoot);

      angleRef.current = current;
      setBeamAngle(current);

      const norm = ((current % 360) + 360) % 360;
      const idx = Math.round(norm / stepAngle) % blips.length;
      setLockedIdx(idx);

      if (t >= 0.82 && !bouncePlayedRef.current) {
        bouncePlayedRef.current = true;
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }

      if (idx !== lastStepRef.current) {
        lastStepRef.current = idx;
        if (t < 0.99 && soundEnabledRef.current) {
          ceremonyAudio.playDigitalLock(0.9 + (1 - t) * 0.35);
        }
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        angleRef.current = target;
        setBeamAngle(target);
        setLockedIdx(targetIndex);
      }
    };

    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(animate);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, blips, stepAngle]);

  const activePerson = blips[lockedIdx] || blips[0];

  return (
    <div className="w-full flex flex-col items-center gap-4 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Crosshair className="w-3.5 h-3.5" />
          {isSpinning ? 'กำลังสแกนเรดาร์' : 'เป้าหมายที่ล็อคได้'}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#F5F1E7] mt-0.5">
          {activePerson?.name}
        </div>
      </div>

      {/* Radar Scope */}
      <div
        className="relative w-[min(85vw,470px)] h-[min(85vw,470px)] rounded-full border-2 border-[#D6B45C]/55 shadow-[0_0_60px_rgba(15,91,70,0.45)] overflow-hidden flex items-center justify-center"
        style={{
          background: `radial-gradient(circle, ${primaryColor}55 0%, ${deepColor} 60%, #07100D 100%)`,
        }}
      >
        {/* Concentric Radar Rings */}
        <div className="pointer-events-none absolute inset-10 rounded-full border border-[#D6B45C]/20" />
        <div className="pointer-events-none absolute inset-24 rounded-full border border-[#D6B45C]/20" />
        <div className="pointer-events-none absolute inset-40 rounded-full border border-[#D6B45C]/25" />

        {/* Rotating Radar Sweep Wedge */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{ transform: `rotate(${beamAngle}deg)` }}
        >
          <div
            className="w-full h-full"
            style={{
              background: `conic-gradient(from -22deg at 50% 50%, transparent 0deg, ${accentColor}55 22deg, transparent 44deg)`,
            }}
          />
          <div
            className="absolute left-1/2 top-0 bottom-1/2 w-[2px] -translate-x-1/2"
            style={{ backgroundColor: accentColor }}
          />
        </div>

        {/* Target Blips */}
        {blips.map((person, idx) => {
          const deg = idx * stepAngle;
          const rad = ((deg - 90) * Math.PI) / 180;
          const dist = idx % 2 === 0 ? 38 : 31;
          const x = 50 + dist * Math.cos(rad);
          const y = 50 + dist * Math.sin(rad);
          const active = idx === lockedIdx;

          return (
            <div
              key={`${person.id}-${idx}`}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                transform: `translate(-50%, -50%) scale(${active ? 1.12 : 1})`,
              }}
              className={`absolute z-10 px-2.5 py-1.5 rounded-xl border text-center transition-all duration-100 max-w-[116px] ${
                active
                  ? 'bg-[#D6B45C] text-[#111714] border-[#FFF3C4] shadow-[0_0_24px_rgba(214,180,92,0.75)] z-20 font-bold'
                  : 'bg-[#0B1411]/85 text-[#F5F1E7] border-[#D6B45C]/30 opacity-85'
              }`}
            >
              <div className="text-xs truncate">{person.name}</div>
            </div>
          );
        })}

        {/* Center Crosshair Hub */}
        <div className="relative z-20 w-12 h-12 rounded-full bg-[#0B1411] border-2 border-[#D6B45C] flex items-center justify-center shadow-lg">
          <Sparkles className="w-5 h-5 text-[#D6B45C]" />
        </div>
      </div>
    </div>
  );
}
