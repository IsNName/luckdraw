import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { computeOvershootPosition } from '../../lib/animation';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckySlotProps {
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

const ROW_HEIGHT = 86;
const ROW_GAP = 10;
const STEP = ROW_HEIGHT + ROW_GAP;
const WINNER_INDEX = 48;

export function LuckySlot({
  candidates,
  isSpinning,
  spinId,
  spinDurationMs,
  targetParticipantId,
  soundEnabled,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckySlotProps) {
  const [offsetPx, setOffsetPx] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastTickIdxRef = useRef(-1);
  const bouncePlayedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const rows = useMemo(() => {
    const pool =
      candidates.length > 0
        ? candidates
        : [
            {
              id: 'empty',
              name: 'รอรายชื่อผู้เข้าร่วม',
              department: 'พร้อมจับสลาก',
              employeeCode: '',
              createdAt: '',
            },
          ];

    const list: Participant[] = [];
    const target = targetParticipantId ? pool.find((p) => p.id === targetParticipantId) : pool[0];

    for (let i = 0; i < 62; i++) {
      if (i === WINNER_INDEX && target) {
        list.push(target);
      } else {
        list.push(pool[i % pool.length]);
      }
    }
    return list;
  }, [candidates, targetParticipantId]);

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    bouncePlayedRef.current = false;

    const startOffset = 0;
    const targetOffset = WINNER_INDEX * STEP;
    // Overshoot ~42% past the center row, then bounce back cleanly into the center frame!
    const overshootPx = STEP * 0.42;
    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) {
      ceremonyAudio.playStartFanfare();
    }

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const current = computeOvershootPosition(t, startOffset, targetOffset, overshootPx);

      setOffsetPx(current);
      const idx = Math.max(0, Math.min(rows.length - 1, Math.round(current / STEP)));
      setActiveIndex(idx);

      if (t >= 0.82 && !bouncePlayedRef.current) {
        bouncePlayedRef.current = true;
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }

      if (idx !== lastTickIdxRef.current) {
        lastTickIdxRef.current = idx;
        if (t < 0.99 && soundEnabledRef.current) {
          ceremonyAudio.playTick(0.9 + (1 - t) * 0.25);
        }
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setOffsetPx(targetOffset);
        setActiveIndex(WINNER_INDEX);
      }
    };

    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(animate);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, rows.length]);

  const activePerson = rows[activeIndex] || rows[0];

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col items-center gap-5 select-none">
      {/* Live Spotlight Pill */}
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning ? 'กำลังหมุนสล็อตแนวตั้ง' : 'รายชื่อในช่องเป้าหมาย'}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#F5F1E7] mt-0.5">
          {activePerson?.name}
        </div>
      </div>

      {/* Vertical Drum Frame */}
      <div
        className="relative w-full h-[330px] rounded-[28px] border-2 border-[#D6B45C]/50 overflow-hidden shadow-[0_24px_55px_rgba(0,0,0,0.65)]"
        style={{
          background: `linear-gradient(180deg, #070E0C 0%, ${deepColor}88 50%, #070E0C 100%)`,
        }}
      >
        {/* Top/Bottom Glass Drum Fade */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-24 z-20 bg-gradient-to-b from-[#070E0C] via-[#070E0C]/70 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 z-20 bg-gradient-to-t from-[#070E0C] via-[#070E0C]/70 to-transparent" />

        {/* Center Golden Selection Bar */}
        <div
          className="pointer-events-none absolute left-4 right-4 top-1/2 -translate-y-1/2 z-20 rounded-2xl border-2 border-[#D6B45C] shadow-[0_0_32px_rgba(214,180,92,0.35)]"
          style={{ height: `${ROW_HEIGHT + 8}px` }}
        >
          <div className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[9px] border-b-[9px] border-l-[12px] border-t-transparent border-b-transparent border-l-[#D6B45C]" />
          <div className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-0 h-0 border-t-[9px] border-b-[9px] border-r-[12px] border-t-transparent border-b-transparent border-r-[#D6B45C]" />
        </div>

        {/* Pixel-Exact Vertical Track anchored at top: 50% */}
        <div
          className="absolute top-1/2 left-6 right-6 flex flex-col will-change-transform"
          style={{
            gap: `${ROW_GAP}px`,
            transform: `translateY(${-(ROW_HEIGHT / 2) - offsetPx}px)`,
          }}
        >
          {rows.map((person, idx) => {
            const isCenter = idx === activeIndex;
            const isGold = idx % 2 === 1;
            return (
              <div
                key={`${person.id}-${idx}`}
                style={{
                  height: `${ROW_HEIGHT}px`,
                  minHeight: `${ROW_HEIGHT}px`,
                  background: isGold
                    ? `linear-gradient(135deg, ${accentColor}, #B99235)`
                    : `linear-gradient(135deg, ${primaryColor}, ${deepColor})`,
                }}
                className={`w-full rounded-2xl px-6 flex items-center justify-between border transition-transform duration-150 ${
                  isCenter
                    ? 'scale-[1.02] border-[#FFF1BE] shadow-lg'
                    : 'scale-[0.97] border-white/10 opacity-70'
                }`}
              >
                <div
                  className={`font-bold text-lg sm:text-xl truncate ${
                    isGold ? 'text-[#111714]' : 'text-[#F5F1E7]'
                  }`}
                >
                  {person.name}
                </div>
                {person.department && (
                  <span
                    className={`shrink-0 text-xs px-3 py-1 rounded-full font-semibold ${
                      isGold
                        ? 'bg-[#111714]/15 text-[#111714]'
                        : 'bg-black/25 text-[#E8CA7A]'
                    }`}
                  >
                    {person.department}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="text-xs text-[#F5F1E7]/65">
        ผู้เข้าร่วมที่มีสิทธิ์สุ่มทั้งหมด {candidates.length} ท่าน
      </div>
    </div>
  );
}
