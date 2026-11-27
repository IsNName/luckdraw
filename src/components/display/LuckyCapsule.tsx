import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Hand, Sparkles, Trophy } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyCapsuleProps {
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

export function LuckyCapsule({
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
}: LuckyCapsuleProps) {
  const [stage, setStage] = useState<'idle' | 'tumbling' | 'ready_to_open' | 'opened'>('idle');
  const [rollingName, setRollingName] = useState<string>('พร้อมหมุนกาชาปอง');
  const lastSpinRef = useRef<string | null>(null);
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
    if (isSpinning && spinId) {
      if (lastSpinRef.current !== spinId) {
        lastSpinRef.current = spinId;
        setStage('tumbling');
        if (soundEnabledRef.current) {
          ceremonyAudio.playStartFanfare();
        }

        if (timerRef.current) clearInterval(timerRef.current);
        let tick = 0;
        timerRef.current = setInterval(() => {
          tick++;
          setRollingName(pool[tick % pool.length].name);
          if (soundEnabledRef.current && tick % 2 === 0) {
            ceremonyAudio.playTick(0.95 + (tick % 5) * 0.08);
          }
        }, 90);
      }
      return;
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (isCelebrating && spinId && lastSpinRef.current === spinId) {
      setStage((prev) => {
        if (prev === 'tumbling' || prev === 'idle') {
          if (soundEnabledRef.current) {
            ceremonyAudio.playCapsuleDrop();
          }
          return 'ready_to_open';
        }
        return prev;
      });
    } else if (!isSpinning && !isCelebrating) {
      setStage('idle');
    }
  }, [isSpinning, isCelebrating, spinId, pool]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const handleOpenGacha = () => {
    if (stage !== 'ready_to_open') return;
    ceremonyAudio.unlock();
    setStage('opened');

    if (soundEnabledRef.current) {
      ceremonyAudio.playCapsuleCrackOpen();
    }

    if (confettiEnabled) {
      confetti({
        particleCount: 95,
        spread: 80,
        origin: { y: 0.55 },
        colors: ['#D6B45C', '#0F5B46', '#F5F1E7', '#FFF0B8'],
      });
    }

    setTimeout(() => {
      onOpened?.();
    }, 1100);
  };

  const spheres = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        baseX: ((i * 47) % 210) - 105,
        baseY: ((i * 63) % 130) - 40,
        gold: i % 2 === 0,
      })),
    [],
  );

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col items-center gap-4 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {stage === 'tumbling'
            ? 'กำลังหมุนตู้กาชาปอง'
            : stage === 'ready_to_open'
            ? 'ได้ลูกบอลผู้โชคดีแล้ว!'
            : stage === 'opened'
            ? 'ขอแสดงความยินดี'
            : 'ตู้สุ่มกาชาปองทองคำ'}
        </div>
        <div className="text-lg sm:text-xl font-bold text-[#F5F1E7] mt-0.5 truncate">
          {stage === 'tumbling'
            ? rollingName
            : stage === 'ready_to_open'
            ? 'คลิกที่ลูกบอลเพื่อเปิดลุ้น!'
            : stage === 'opened'
            ? winner.name
            : `พร้อมสุ่มจาก ${candidates.length} ท่าน`}
        </div>
      </div>

      {/* Gachapon Glass Chamber + Drop Pedestal */}
      <div className="relative flex flex-col items-center">
        <div
          className="relative w-72 h-72 sm:w-80 sm:h-80 rounded-full border-4 border-[#D6B45C]/70 shadow-[0_0_65px_rgba(214,180,92,0.28)] overflow-hidden flex items-center justify-center"
          style={{
            background: `radial-gradient(circle at 35% 28%, ${primaryColor}99 0%, ${deepColor} 68%, #07100D 100%)`,
          }}
        >
          <div className="pointer-events-none absolute top-5 left-9 w-24 h-12 rounded-full bg-white/15 blur-md -rotate-25 z-10" />

          {spheres.map((s) => (
            <motion.div
              key={s.id}
              animate={
                stage === 'tumbling'
                  ? {
                      x: [s.baseX, -s.baseX * 0.95, s.baseY * 1.15, s.baseX],
                      y: [s.baseY, s.baseX * 0.65, -s.baseY * 0.9, s.baseY],
                      rotate: [0, 180, 360],
                    }
                  : {
                      x: s.baseX * 0.88,
                      y: 65 + (s.id % 3) * 18,
                      rotate: (s.id * 37) % 180,
                    }
              }
              transition={{
                repeat: stage === 'tumbling' ? Infinity : 0,
                duration: 0.55 + (s.id % 4) * 0.12,
                ease: 'easeInOut',
              }}
              className="absolute w-12 h-12 rounded-full shadow-[inset_-4px_-4px_10px_rgba(0,0,0,0.45),0_6px_14px_rgba(0,0,0,0.45)] overflow-hidden border border-white/25"
            >
              <div
                className="w-full h-1/2"
                style={{
                  background: s.gold
                    ? `radial-gradient(circle at 35% 35%, #FFF4C7, ${accentColor})`
                    : `radial-gradient(circle at 35% 35%, #4CC8A2, ${primaryColor})`,
                }}
              />
              <div className="w-full h-[2px] bg-[#111714]/70" />
              <div className="w-full h-1/2 bg-[#F5F1E7]/90" />
            </motion.div>
          ))}

          {(stage === 'ready_to_open' || stage === 'opened') && (
            <motion.div
              initial={{ y: -150, scale: 0.45, opacity: 0 }}
              animate={
                stage === 'ready_to_open'
                  ? {
                      y: [0, -14, 0, -6, 0],
                      scale: [1, 1.05, 1],
                      opacity: 1,
                    }
                  : { y: 0, scale: 1, opacity: 1 }
              }
              transition={
                stage === 'ready_to_open'
                  ? { duration: 1.4, repeat: Infinity, ease: 'easeInOut' }
                  : { duration: 0.4 }
              }
              onClick={handleOpenGacha}
              className={`relative z-30 flex flex-col items-center justify-center ${
                stage === 'ready_to_open' ? 'cursor-pointer' : ''
              }`}
            >
              {stage === 'ready_to_open' ? (
                <div className="relative group flex flex-col items-center">
                  <div className="absolute -inset-5 rounded-full bg-[#D6B45C]/40 blur-xl animate-pulse" />
                  <div className="relative w-40 h-40 rounded-full border-4 border-[#FFF3C4] shadow-[0_18px_45px_rgba(0,0,0,0.75)] overflow-hidden group-hover:scale-105 active:scale-95 transition-transform">
                    <div
                      className="w-full h-1/2 relative"
                      style={{
                        background: `radial-gradient(circle at 35% 35%, #FFF6D2, ${accentColor} 65%, #9B7420 100%)`,
                      }}
                    >
                      <div className="absolute top-3 left-6 w-10 h-5 rounded-full bg-white/45 blur-[2px] -rotate-20" />
                    </div>
                    <div className="w-full h-2 bg-[#111714] flex items-center justify-center">
                      <div className="w-7 h-7 rounded-full bg-[#FFF3C4] border-2 border-[#111714] shadow-md" />
                    </div>
                    <div
                      className="w-full h-1/2"
                      style={{
                        background: 'radial-gradient(circle at 50% 20%, #FFFFFF, #E6DEC8 85%)',
                      }}
                    />
                  </div>

                  <div className="mt-3 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#D6B45C] text-[#111714] text-xs font-bold shadow-lg animate-bounce">
                    <Hand className="w-3.5 h-3.5" />
                    คลิกเพื่อเปิดลูกกาชา!
                  </div>
                </div>
              ) : (
                <div className="relative flex flex-col items-center">
                  <motion.div
                    initial={{ y: 0, rotate: 0, opacity: 1 }}
                    animate={{ y: -56, rotate: -18, opacity: 0.92 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 14 }}
                    className="w-32 h-16 rounded-t-full border-2 border-[#FFF3C4] shadow-lg"
                    style={{
                      background: `radial-gradient(circle at 35% 35%, #FFF6D2, ${accentColor})`,
                    }}
                  />
                  <motion.div
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: [0.4, 1.15, 0.95, 1], opacity: 1 }}
                    transition={{ duration: 0.55 }}
                    className="my-2 px-6 py-4 rounded-2xl bg-[#0B1411]/95 border-2 border-[#D6B45C] shadow-[0_0_40px_rgba(214,180,92,0.65)] text-center min-w-[220px]"
                  >
                    <Trophy className="w-6 h-6 text-[#D6B45C] mx-auto mb-1" />
                    <div className="text-xl font-extrabold text-[#F5F1E7]">{winner.name}</div>
                    {winner.department && (
                      <div className="text-xs text-[#D6B45C] mt-0.5">{winner.department}</div>
                    )}
                  </motion.div>
                  <motion.div
                    initial={{ y: 0, rotate: 0, opacity: 1 }}
                    animate={{ y: 32, rotate: 12, opacity: 0.92 }}
                    transition={{ type: 'spring', stiffness: 200, damping: 14 }}
                    className="w-32 h-14 rounded-b-full border-2 border-[#FFF3C4]/60 bg-[#F5F1E7] shadow-lg"
                  />
                </div>
              )}
            </motion.div>
          )}
        </div>

        <div
          className="w-44 h-6 -mt-3 rounded-b-2xl border-2 border-[#D6B45C]/60 shadow-xl"
          style={{
            background: `linear-gradient(90deg, #8A651A, ${accentColor}, #8A651A)`,
          }}
        />
      </div>
    </div>
  );
}
