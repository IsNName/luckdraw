import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, UserCheck } from 'lucide-react';
import { computeOvershootPosition } from '../../lib/animation';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyReelProps {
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

const CARD_WIDTH = 228;
const CARD_GAP = 14;
const STEP = CARD_WIDTH + CARD_GAP;
const WINNER_INDEX = 48;

export function LuckyReel({
  candidates,
  isSpinning,
  spinId,
  spinDurationMs,
  targetParticipantId,
  soundEnabled,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckyReelProps) {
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

  const reelCards = useMemo(() => {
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

    const repeated: Participant[] = [];
    const target = targetParticipantId ? pool.find((p) => p.id === targetParticipantId) : pool[0];

    for (let i = 0; i < 62; i++) {
      if (i === WINNER_INDEX && target) {
        repeated.push(target);
      } else {
        repeated.push(pool[i % pool.length]);
      }
    }
    return repeated;
  }, [candidates, targetParticipantId]);

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    bouncePlayedRef.current = false;

    const startOffset = 0;
    const targetOffset = WINNER_INDEX * STEP;
    // Overshoot ~45% of a card past the center gold box, then spring back cleanly!
    const overshootPx = STEP * 0.45;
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
      const idx = Math.max(0, Math.min(reelCards.length - 1, Math.round(current / STEP)));
      setActiveIndex(idx);

      if (t >= 0.82 && !bouncePlayedRef.current) {
        bouncePlayedRef.current = true;
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }

      if (idx !== lastTickIdxRef.current) {
        lastTickIdxRef.current = idx;
        if (t < 0.99 && soundEnabledRef.current) {
          ceremonyAudio.playTick(0.95 + (1 - t) * 0.25);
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
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, reelCards.length]);

  const activePerson = reelCards[activeIndex] || reelCards[0];

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-5 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning ? 'กำลังสุ่มรายชื่อผู้โชคดี' : 'รายชื่อในกรอบทอง'}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#F5F1E7] mt-0.5">
          {activePerson?.name}
        </div>
      </div>

      {/* Horizontal Luxury Card Reel */}
      <div
        className="relative w-full h-56 rounded-3xl border-2 border-[#D6B45C]/45 overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.6)]"
        style={{
          background: `linear-gradient(180deg, #09120F 0%, ${deepColor}88 50%, #09120F 100%)`,
        }}
      >
        {/* Left/Right Fade Vignettes */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-24 z-20 bg-gradient-to-r from-[#09120F] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-24 z-20 bg-gradient-to-l from-[#09120F] to-transparent" />

        {/* Center Gold Selection Frame */}
        <div
          className="pointer-events-none absolute left-1/2 top-3 bottom-3 -translate-x-1/2 z-20 rounded-2xl border-2 border-[#D6B45C] shadow-[0_0_30px_rgba(214,180,92,0.35)]"
          style={{ width: `${CARD_WIDTH + 10}px` }}
        >
          <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[12px] border-l-transparent border-r-transparent border-t-[#D6B45C]" />
          <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[10px] border-r-[10px] border-b-[12px] border-l-transparent border-r-transparent border-b-[#D6B45C]" />
        </div>

        {/* Pixel-Exact Centered Track anchored at parent's left: 50% */}
        <div
          className="absolute left-1/2 top-0 bottom-0 flex items-center w-max will-change-transform"
          style={{
            gap: `${CARD_GAP}px`,
            transform: `translateX(${-(CARD_WIDTH / 2) - offsetPx}px)`,
          }}
        >
          {reelCards.map((person, idx) => {
            const isCenter = idx === activeIndex;
            const isGoldCard = idx % 2 === 1;
            return (
              <div
                key={`${person.id}-${idx}`}
                style={{
                  width: `${CARD_WIDTH}px`,
                  minWidth: `${CARD_WIDTH}px`,
                  background: isGoldCard
                    ? `linear-gradient(145deg, ${accentColor}, #B68F33)`
                    : `linear-gradient(145deg, ${primaryColor}, ${deepColor})`,
                }}
                className={`h-40 rounded-2xl p-4 flex flex-col items-center justify-center text-center border transition-transform duration-150 ${
                  isCenter
                    ? 'scale-[1.03] border-[#FFF1BE] shadow-xl'
                    : 'scale-95 border-white/15 opacity-75'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center mb-2 ${
                    isGoldCard ? 'bg-[#111714]/15 text-[#111714]' : 'bg-[#D6B45C]/20 text-[#D6B45C]'
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                </div>
                <div
                  className={`font-bold text-base sm:text-lg leading-snug line-clamp-2 ${
                    isGoldCard ? 'text-[#111714]' : 'text-[#F5F1E7]'
                  }`}
                >
                  {person.name}
                </div>
                {person.department && (
                  <div
                    className={`mt-2 text-xs px-2.5 py-0.5 rounded-full font-medium ${
                      isGoldCard
                        ? 'bg-[#111714]/15 text-[#111714]'
                        : 'bg-black/25 text-[#E8CA7A]'
                    }`}
                  >
                    {person.department}
                  </div>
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
