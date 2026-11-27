import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, Sparkles } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyCardsProps {
  candidates: Participant[];
  isSpinning: boolean;
  isCelebrating: boolean;
  spinId: string | null;
  targetParticipantId: string | null;
  soundEnabled: boolean;
  primaryColor?: string;
  deepColor?: string;
  accentColor?: string;
}

export function LuckyCards({
  candidates,
  isSpinning,
  isCelebrating,
  spinId,
  targetParticipantId,
  soundEnabled,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckyCardsProps) {
  const [shuffleStep, setShuffleStep] = useState(0);
  const lastSpinRef = useRef<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const pool = useMemo(() => {
    if (candidates.length > 0) return candidates;
    return [
      { id: 'empty', name: 'รอรายชื่อผู้เข้าร่วม', department: '', employeeCode: '', createdAt: '' },
    ];
  }, [candidates]);

  const winner = useMemo(
    () => pool.find((p) => p.id === targetParticipantId) || pool[0],
    [pool, targetParticipantId],
  );

  // Pick 2 runner-up decoy cards alongside the winning card
  const deckThree = useMemo(() => {
    const decoys = pool.filter((p) => p.id !== winner.id).slice(0, 2);
    const left = decoys[0] || winner;
    const right = decoys[1] || winner;
    return [left, winner, right];
  }, [pool, winner]);

  const flipped = !isSpinning && isCelebrating && Boolean(targetParticipantId);

  useEffect(() => {
    if (isSpinning && spinId) {
      if (lastSpinRef.current !== spinId) {
        lastSpinRef.current = spinId;
        if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();

        if (intervalRef.current) clearInterval(intervalRef.current);
        let tick = 0;
        intervalRef.current = setInterval(() => {
          tick++;
          setShuffleStep(tick);
          if (soundEnabledRef.current) ceremonyAudio.playCardFlick();
        }, 180);
      }
      return;
    }

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, [isSpinning, spinId]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-5 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning ? 'กำลังสับไพ่มงคล' : flipped ? 'เปิดไพ่ผู้โชคดี' : 'ไพ่มงคลพร้อมสุ่ม'}
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#F5F1E7] mt-0.5">
          {flipped ? winner.name : isSpinning ? pool[shuffleStep % pool.length]?.name : `ผู้มีสิทธิ์ ${candidates.length} ท่าน`}
        </div>
      </div>

      {/* 3 Luxury Cards Shuffling & Flipping */}
      <div className="relative h-72 w-full flex items-center justify-center gap-4 sm:gap-6 perspective-[1200px]">
        {deckThree.map((person, idx) => {
          const isCenterCard = idx === 1;
          const shuffleX = isSpinning ? ((shuffleStep + idx) % 3 - 1) * 95 : 0;
          const shuffleRot = isSpinning ? ((shuffleStep + idx) % 2 === 0 ? -8 : 8) : idx === 0 ? -7 : idx === 2 ? 7 : 0;

          return (
            <motion.div
              key={idx}
              animate={{
                x: isSpinning ? shuffleX : 0,
                y: isCenterCard ? (flipped ? -12 : -4) : 12,
                rotate: isSpinning ? shuffleRot : idx === 0 ? -6 : idx === 2 ? 6 : 0,
                scale: isCenterCard ? (flipped ? 1.12 : 1.04) : 0.92,
              }}
              transition={{ type: 'spring', stiffness: 240, damping: 18 }}
              className="relative w-36 sm:w-44 h-56 sm:h-64 rounded-2xl"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Card Back (Mystery Gold Crest) */}
              <div
                className="absolute inset-0 rounded-2xl border-2 border-[#D6B45C] p-3 flex flex-col items-center justify-center shadow-2xl backface-hidden transition-transform duration-700"
                style={{
                  background: `linear-gradient(145deg, ${primaryColor}, ${deepColor})`,
                  transform: flipped && isCenterCard ? 'rotateY(180deg)' : 'rotateY(0deg)',
                  backfaceVisibility: 'hidden',
                }}
              >
                <div className="w-full h-full rounded-xl border border-[#D6B45C]/45 flex flex-col items-center justify-center gap-2">
                  <Crown className="w-9 h-9 text-[#D6B45C]" />
                  <span className="text-[11px] uppercase tracking-[0.25em] text-[#F5E1A4] font-semibold">
                    LUCKY
                  </span>
                </div>
              </div>

              {/* Card Front (Winner Reveal) */}
              <div
                className="absolute inset-0 rounded-2xl border-2 border-[#FFF3C4] p-4 flex flex-col items-center justify-center text-center shadow-[0_0_40px_rgba(214,180,92,0.55)] transition-transform duration-700"
                style={{
                  background: `linear-gradient(145deg, #FFF0B8 0%, ${accentColor} 55%, #A67E26 100%)`,
                  transform: flipped && isCenterCard ? 'rotateY(0deg)' : 'rotateY(-180deg)',
                  backfaceVisibility: 'hidden',
                }}
              >
                <Crown className="w-7 h-7 text-[#111714] mb-2" />
                <div className="text-base sm:text-lg font-extrabold text-[#111714] leading-snug">
                  {person.name}
                </div>
                {person.department && (
                  <div className="mt-2 px-2.5 py-0.5 rounded-full bg-[#111714]/15 text-[11px] font-semibold text-[#111714]">
                    {person.department}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
