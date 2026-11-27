import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { computeOvershootPosition } from '../../lib/animation';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyClawProps {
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

const SLOT_COUNT = 6;

export function LuckyClaw({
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
}: LuckyClawProps) {
  const [clawX, setClawX] = useState(0); // 0..SLOT_COUNT-1 continuous index
  const [grabbed, setGrabbed] = useState(false);
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastSlotRef = useRef(-1);
  const bouncePlayedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const slots = useMemo(() => {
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
      if (list.length >= SLOT_COUNT) break;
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

  const winnerIndex = Math.max(
    0,
    slots.findIndex((p) => p.id === targetParticipantId),
  );

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    bouncePlayedRef.current = false;

    const len = slots.length;
    const totalPath = len * 3 + winnerIndex;
    const overshootSlots = 0.72;
    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Use first 82% of spin to sweep & bounce onto winner slot, last 18% to drop & grab!
      const sweepT = Math.min(1, t / 0.82);
      const pos = computeOvershootPosition(sweepT, 0, totalPath, overshootSlots);
      const activeFloat = ((pos % len) + len) % len;

      setClawX(activeFloat);
      setGrabbed(t > 0.84);

      const rounded = Math.round(pos);
      if (rounded !== lastSlotRef.current && sweepT < 0.99) {
        lastSlotRef.current = rounded;
        if (soundEnabledRef.current) ceremonyAudio.playTick(0.95 + (1 - sweepT) * 0.25);
      }

      if (sweepT >= 0.82 && !bouncePlayedRef.current) {
        bouncePlayedRef.current = true;
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setClawX(winnerIndex);
        setGrabbed(true);
      }
    };

    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(animate);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, slots.length, winnerIndex]);

  const displayIdx = isSpinning
    ? Math.round(clawX) % slots.length
    : isCelebrating
    ? winnerIndex
    : 0;
  const activePerson = slots[displayIdx] || slots[0];
  const clawLeftPct = ((displayIdx + 0.5) / slots.length) * 100;
  const smoothLeftPct = isSpinning
    ? (((clawX % slots.length) + 0.5) / slots.length) * 100
    : clawLeftPct;

  const isGrabbing = (isSpinning && grabbed) || isCelebrating;

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning ? (grabbed ? 'กำลังคีบแคปซูล!' : 'แขนคีบกำลังเล็งเป้าหมาย') : 'ตู้คีบพรีเมียม'}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#F5F1E7] mt-0.5">
          {activePerson?.name}
        </div>
      </div>

      {/* Claw Crane Cabinet */}
      <div
        className="relative w-full h-72 rounded-[28px] border-2 border-[#D6B45C]/55 overflow-hidden shadow-2xl px-4 pt-3 pb-5 flex flex-col justify-between"
        style={{
          background: `linear-gradient(180deg, #07100D 0%, ${deepColor} 65%, #09120F 100%)`,
        }}
      >
        {/* Top Crane Rail */}
        <div className="relative h-6 border-b border-[#D6B45C]/30 flex items-center">
          <div className="w-full h-1.5 rounded-full bg-[#D6B45C]/25" />
        </div>

        {/* Moving Golden Claw */}
        <div
          className="absolute top-6 z-20 -translate-x-1/2 flex flex-col items-center pointer-events-none"
          style={{ left: `${Math.max(8, Math.min(92, smoothLeftPct))}%` }}
        >
          <div className="w-6 h-4 rounded-md bg-[#D6B45C] border border-[#111714]" />
          <motion.div
            animate={{ height: isGrabbing ? 78 : 26 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
            className="w-1.5 bg-gradient-to-b from-[#F5E1A4] to-[#9E7822]"
          />
          <svg width="54" height="36" viewBox="0 0 54 36" className="-mt-1">
            <path
              d={
                isGrabbing
                  ? 'M27 2 L14 14 L18 32 M27 2 L40 14 L36 32'
                  : 'M27 2 L8 16 L12 32 M27 2 L46 16 L42 32'
              }
              fill="none"
              stroke={accentColor}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="27" cy="5" r="4" fill="#FFF3C4" />
          </svg>
        </div>

        {/* Bottom Prize Capsules */}
        <div
          className="grid gap-2.5 items-end pt-20"
          style={{ gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` }}
        >
          {slots.map((person, idx) => {
            const isTarget = idx === displayIdx;
            const lifted = isTarget && isGrabbing;
            return (
              <motion.div
                key={`${person.id}-${idx}`}
                animate={{ y: lifted ? -52 : 0, scale: lifted ? 1.06 : 1 }}
                transition={{ type: 'spring', stiffness: 210, damping: 16 }}
                style={{
                  background: isTarget
                    ? `linear-gradient(145deg, #FFF0B8, ${accentColor})`
                    : `linear-gradient(145deg, ${primaryColor}, ${deepColor})`,
                }}
                className={`h-24 rounded-2xl p-2 border flex flex-col items-center justify-center text-center shadow-lg ${
                  isTarget
                    ? 'border-[#FFF3C4] shadow-[0_0_25px_rgba(214,180,92,0.55)]'
                    : 'border-white/15 opacity-80'
                }`}
              >
                <div
                  className={`text-xs sm:text-sm font-bold leading-snug line-clamp-2 ${
                    isTarget ? 'text-[#111714]' : 'text-[#F5F1E7]'
                  }`}
                >
                  {person.name}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      <div className="text-xs text-[#F5F1E7]/65">
        สุ่มจากรายชื่อผู้มีสิทธิ์ทั้งหมด {candidates.length} ท่าน
      </div>
    </div>
  );
}
