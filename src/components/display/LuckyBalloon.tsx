import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Sparkles, Trophy } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyBalloonProps {
  candidates: Participant[];
  isSpinning: boolean;
  isCelebrating: boolean;
  spinId: string | null;
  targetParticipantId: string | null;
  soundEnabled: boolean;
  confettiEnabled?: boolean;
  onOpened?: () => void;
  primaryColor?: string;
  deepColor?: string;
  accentColor?: string;
}

export function LuckyBalloon({
  candidates,
  isSpinning,
  isCelebrating,
  spinId,
  targetParticipantId,
  soundEnabled,
  confettiEnabled = true,
  onOpened,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckyBalloonProps) {
  const [poppedSpinId, setPoppedSpinId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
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

  useEffect(() => {
    if (isSpinning) {
      if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();
      if (timerRef.current) clearInterval(timerRef.current);
      let c = 0;
      timerRef.current = setInterval(() => {
        c++;
        setTick(c);
        if (soundEnabledRef.current) ceremonyAudio.playTick(1.1);
      }, 150);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [isSpinning]);

  const isReadyToPop = !isSpinning && isCelebrating && poppedSpinId !== spinId;
  const isPopped = !isSpinning && isCelebrating && poppedSpinId === spinId;

  const handlePop = () => {
    if (!isReadyToPop || !spinId) return;
    ceremonyAudio.unlock();
    setPoppedSpinId(spinId);
    if (soundEnabledRef.current) ceremonyAudio.playCapsuleCrackOpen();
    if (confettiEnabled) {
      confetti({
        particleCount: 100,
        spread: 90,
        origin: { y: 0.55 },
        colors: ['#D6B45C', '#0F5B46', '#F5F1E7', '#FFF0B8'],
      });
    }
    setTimeout(() => {
      onOpened?.();
    }, 1100);
  };

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center gap-4 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning
            ? 'กำลังสุ่มลูกโป่งทองคำ'
            : isReadyToPop
            ? 'ได้ลูกโป่งผู้โชคดีแล้ว!'
            : isPopped
            ? 'เจาะลูกโป่งสำเร็จ!'
            : 'ลูกโป่งลุ้นรางวัล'}
        </div>
        <div className="text-xl font-bold text-[#F5F1E7] mt-0.5 truncate">
          {isSpinning
            ? pool[tick % pool.length]?.name
            : isReadyToPop
            ? 'คลิกที่ลูกโป่งทองเพื่อเจาะเปิด!'
            : isPopped
            ? winner.name
            : `ผู้มีสิทธิ์ ${candidates.length} ท่าน`}
        </div>
      </div>

      {/* Floating Balloons Stage */}
      <div className="relative h-72 w-full flex items-center justify-center">
        {isPopped ? (
          <motion.div
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: [0.5, 1.15, 1], opacity: 1 }}
            className="px-8 py-6 rounded-3xl bg-[#0B1411]/95 border-2 border-[#D6B45C] shadow-[0_0_50px_rgba(214,180,92,0.55)] text-center"
          >
            <Trophy className="w-8 h-8 text-[#D6B45C] mx-auto mb-2" />
            <div className="text-2xl sm:text-3xl font-extrabold text-[#F5F1E7]">{winner.name}</div>
            {winner.department && (
              <div className="text-xs font-semibold text-[#D6B45C] mt-1">{winner.department}</div>
            )}
          </motion.div>
        ) : (
          <div className="flex items-center justify-center gap-5">
            {[0, 1, 2].map((i) => {
              const isCenter = i === 1;
              const isHighlighted = isSpinning ? tick % 3 === i : isCenter;
              return (
                <motion.button
                  key={i}
                  type="button"
                  onClick={isReadyToPop ? handlePop : undefined}
                  animate={{
                    y: isSpinning
                      ? [((tick + i) % 2) * -18, -(((tick + i) % 2) * 18)]
                      : isReadyToPop && isCenter
                      ? [0, -14, 0]
                      : [0, -6, 0],
                    scale: isHighlighted ? 1.12 : 0.92,
                  }}
                  transition={{
                    repeat: isSpinning ? 0 : Infinity,
                    duration: 1.6 + i * 0.25,
                  }}
                  className={`relative flex flex-col items-center ${
                    isReadyToPop ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <div
                    className={`w-28 h-36 sm:w-32 sm:h-40 rounded-[50%_50%_46%_46%] border-2 flex items-center justify-center p-3 shadow-2xl relative overflow-hidden ${
                      isHighlighted
                        ? 'border-[#FFF3C4] shadow-[0_0_35px_rgba(214,180,92,0.6)]'
                        : 'border-white/25 opacity-80'
                    }`}
                    style={{
                      background:
                        isCenter || isHighlighted
                          ? `radial-gradient(circle at 35% 30%, #FFF4C7, ${accentColor} 60%, #8E6A1E)`
                          : `radial-gradient(circle at 35% 30%, #4CC8A2, ${primaryColor} 65%, ${deepColor})`,
                    }}
                  >
                    <div className="absolute top-3 left-5 w-6 h-10 rounded-full bg-white/30 blur-[2px] -rotate-20" />
                    <span
                      className={`text-xs sm:text-sm font-extrabold text-center ${
                        isCenter || isHighlighted ? 'text-[#111714]' : 'text-[#F5F1E7]'
                      }`}
                    >
                      {isReadyToPop && isCenter ? 'คลิกเจาะ!' : isSpinning ? '???' : 'LUCKY'}
                    </span>
                  </div>
                  <div className="w-0.5 h-14 bg-[#D6B45C]/55" />
                </motion.button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
