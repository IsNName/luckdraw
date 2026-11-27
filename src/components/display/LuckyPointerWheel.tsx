import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { computeOvershootPosition } from '../../lib/animation';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyPointerWheelProps {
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

const MAX_NODES = 12;

export function LuckyPointerWheel({
  candidates,
  isSpinning,
  spinId,
  spinDurationMs,
  targetParticipantId,
  soundEnabled,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckyPointerWheelProps) {
  const [needleAngle, setNeedleAngle] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);
  const angleRef = useRef(0);
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastStepRef = useRef(-1);
  const bouncePlayedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const nodes = useMemo(() => {
    if (candidates.length === 0) {
      return [
        { id: 'empty', name: 'รอรายชื่อ', department: '', employeeCode: '', createdAt: '' },
      ];
    }
    if (candidates.length <= MAX_NODES) return candidates;

    const list: Participant[] = [];
    const target = targetParticipantId
      ? candidates.find((c) => c.id === targetParticipantId)
      : undefined;
    if (target) list.push(target);
    for (const c of candidates) {
      if (list.length >= MAX_NODES) break;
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

  const sliceAngle = 360 / nodes.length;

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    bouncePlayedRef.current = false;

    const targetIndex = Math.max(
      0,
      nodes.findIndex((p) => p.id === targetParticipantId),
    );

    const startAngle = angleRef.current;
    const targetMod = targetIndex * sliceAngle;
    const currentMod = ((startAngle % 360) + 360) % 360;
    let delta = targetMod - currentMod;
    if (delta < 0) delta += 360;

    const targetAngle = startAngle + 360 * 6 + delta;
    const overshootDeg = Math.min(sliceAngle * 0.46, 16);
    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) {
      ceremonyAudio.playStartFanfare();
    }

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const current = computeOvershootPosition(t, startAngle, targetAngle, overshootDeg);

      angleRef.current = current;
      setNeedleAngle(current);

      const norm = ((current % 360) + 360) % 360;
      const idx = Math.round(norm / sliceAngle) % nodes.length;
      setActiveIdx(idx);

      if (t >= 0.82 && !bouncePlayedRef.current) {
        bouncePlayedRef.current = true;
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }

      if (idx !== lastStepRef.current) {
        lastStepRef.current = idx;
        if (t < 0.99 && soundEnabledRef.current) {
          ceremonyAudio.playTick(0.95 + (1 - t) * 0.25);
        }
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        angleRef.current = targetAngle;
        setNeedleAngle(targetAngle);
        setActiveIdx(targetIndex);
      }
    };

    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(animate);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, nodes, sliceAngle]);

  const activePerson = nodes[activeIdx] || nodes[0];

  return (
    <div className="w-full flex flex-col items-center gap-4 select-none">
      {/* Live Spotlight Pill */}
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning ? 'เข็มทองกำลังหมุนเลือกผู้โชคดี' : 'รายชื่อที่เข็มชี้'}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#F5F1E7] mt-0.5">
          {activePerson?.name}
        </div>
      </div>

      {/* Stationary Ring of Horizontal Upright Cards + Rotating Golden Needle */}
      <div className="relative w-[min(86vw,500px)] h-[min(86vw,500px)] flex items-center justify-center">
        {/* Decorative Outer Ring */}
        <div
          className="absolute inset-8 rounded-full border-2 border-[#D6B45C]/30 shadow-[inset_0_0_50px_rgba(214,180,92,0.12)]"
          style={{ background: `radial-gradient(circle, ${deepColor}66 0%, transparent 72%)` }}
        />

        {/* Upright Name Medallions arranged radially */}
        {nodes.map((person, idx) => {
          const deg = idx * sliceAngle;
          const rad = ((deg - 90) * Math.PI) / 180;
          const radiusPct = 40; // % of container
          const x = 50 + radiusPct * Math.cos(rad);
          const y = 50 + radiusPct * Math.sin(rad);
          const isSelected = idx === activeIdx;

          return (
            <div
              key={`${person.id}-${idx}`}
              style={{
                left: `${x}%`,
                top: `${y}%`,
                transform: `translate(-50%, -50%) scale(${isSelected ? 1.12 : 1})`,
                background: isSelected
                  ? `linear-gradient(135deg, ${accentColor}, #B99235)`
                  : `linear-gradient(135deg, ${primaryColor}CC, ${deepColor}EE)`,
              }}
              className={`absolute z-10 w-24 sm:w-28 px-2.5 py-2 rounded-xl border text-center transition-all duration-100 shadow-lg ${
                isSelected
                  ? 'border-[#FFF3C4] shadow-[0_0_24px_rgba(214,180,92,0.65)] z-20'
                  : 'border-[#D6B45C]/30 opacity-85'
              }`}
            >
              <div
                className={`text-xs sm:text-sm font-bold truncate ${
                  isSelected ? 'text-[#111714]' : 'text-[#F5F1E7]'
                }`}
              >
                {person.name}
              </div>
            </div>
          );
        })}

        {/* Rotating Center Ceremonial Needle */}
        <div
          className="relative z-20 w-44 h-44 flex items-center justify-center pointer-events-none"
          style={{ transform: `rotate(${needleAngle}deg)` }}
        >
          <svg width="160" height="160" viewBox="0 0 160 160">
            <defs>
              <linearGradient id="needleGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF3C4" />
                <stop offset="50%" stopColor="#D6B45C" />
                <stop offset="100%" stopColor="#8F6A1B" />
              </linearGradient>
            </defs>
            {/* Long Golden Pointer pointing to 12 o'clock (0 deg) */}
            <path
              d="M80 4 L92 64 L80 56 L68 64 Z"
              fill="url(#needleGold)"
              stroke="#111714"
              strokeWidth="2"
            />
            <circle cx="80" cy="80" r="24" fill="#111714" stroke="url(#needleGold)" strokeWidth="4" />
            <circle cx="80" cy="80" r="14" fill="url(#needleGold)" />
          </svg>
        </div>
      </div>

      {candidates.length > MAX_NODES && (
        <div className="text-xs text-[#F5F1E7]/60">
          สุ่มจากรายชื่อผู้มีสิทธิ์ทั้งหมด {candidates.length} ท่าน (แสดง {nodes.length} รายชื่อบนวงแหวน)
        </div>
      )}
    </div>
  );
}
