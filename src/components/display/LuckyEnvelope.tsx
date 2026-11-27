import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Mail, MailOpen, Sparkles, Trophy } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyEnvelopeProps {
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

export function LuckyEnvelope({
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
}: LuckyEnvelopeProps) {
  const [openedSpinId, setOpenedSpinId] = useState<string | null>(null);
  const [shuffleTick, setShuffleTick] = useState(0);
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
      let tick = 0;
      timerRef.current = setInterval(() => {
        tick++;
        setShuffleTick(tick);
        if (soundEnabledRef.current) ceremonyAudio.playCardFlick();
      }, 160);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [isSpinning]);

  const isReadyToOpen = !isSpinning && isCelebrating && openedSpinId !== spinId;
  const isOpened = !isSpinning && isCelebrating && openedSpinId === spinId;

  const handleOpenEnvelope = () => {
    if (!isReadyToOpen || !spinId) return;
    ceremonyAudio.unlock();
    setOpenedSpinId(spinId);
    if (soundEnabledRef.current) ceremonyAudio.playCapsuleCrackOpen();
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
    }, 1150);
  };

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col items-center gap-5 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning
            ? 'กำลังสับซองทองคำมงคล'
            : isReadyToOpen
            ? 'ซองผู้โชคดีมาถึงแล้ว!'
            : isOpened
            ? 'เปิดซองผู้โชคดี'
            : 'ซองทองคำมงคล'}
        </div>
        <div className="text-xl font-bold text-[#F5F1E7] mt-0.5 truncate">
          {isSpinning
            ? pool[shuffleTick % pool.length]?.name
            : isReadyToOpen
            ? 'คลิกที่ซองทองเพื่อเปิดการ์ด!'
            : isOpened
            ? winner.name
            : `พร้อมสุ่มจาก ${candidates.length} ท่าน`}
        </div>
      </div>

      {/* Shuffling / Ceremonial Golden Envelope */}
      <div className="relative h-68 w-full flex items-center justify-center">
        {isSpinning ? (
          <div className="relative flex items-center justify-center gap-4">
            {[0, 1, 2].map((i) => {
              const offset = ((shuffleTick + i) % 3 - 1) * 75;
              return (
                <motion.div
                  key={i}
                  animate={{ x: offset, rotate: (i - 1) * 8, scale: i === 1 ? 1.05 : 0.92 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 18 }}
                  className="w-36 h-48 rounded-2xl border-2 border-[#D6B45C] flex flex-col items-center justify-center shadow-2xl"
                  style={{
                    background: `linear-gradient(145deg, ${primaryColor}, ${deepColor})`,
                  }}
                >
                  <Mail className="w-10 h-10 text-[#D6B45C]" />
                  <span className="mt-2 text-[10px] tracking-[0.2em] uppercase text-[#F5E1A4]">
                    VIP SEAL
                  </span>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <motion.div
            animate={
              isReadyToOpen
                ? { y: [0, -8, 0], scale: [1, 1.03, 1] }
                : { y: 0, scale: 1 }
            }
            transition={{ repeat: isReadyToOpen ? Infinity : 0, duration: 1.4 }}
            onClick={handleOpenEnvelope}
            className={`relative w-80 h-56 rounded-3xl border-2 border-[#D6B45C] shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center p-6 overflow-hidden ${
              isReadyToOpen ? 'cursor-pointer' : ''
            }`}
            style={{
              background: `linear-gradient(155deg, ${accentColor} 0%, #B88F32 60%, #8A651A 100%)`,
            }}
          >
            {/* Envelope Flap Triangle */}
            <div
              className="absolute top-0 inset-x-0 h-24 opacity-40"
              style={{
                background: 'linear-gradient(180deg, rgba(17,23,20,0.45), transparent)',
                clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
              }}
            />

            {isOpened ? (
              <motion.div
                initial={{ y: 40, scale: 0.8, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 210, damping: 16 }}
                className="relative z-10 w-full rounded-2xl bg-[#F5F1E7] border-2 border-[#111714]/15 p-5 text-center shadow-2xl"
              >
                <Trophy className="w-6 h-6 text-[#A37B21] mx-auto mb-1" />
                <div className="text-xl sm:text-2xl font-extrabold text-[#111714]">
                  {winner.name}
                </div>
                {winner.department && (
                  <div className="text-xs font-semibold text-[#0F5B46] mt-1">
                    {winner.department}
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="relative z-10 flex flex-col items-center text-center gap-2">
                <div className="w-16 h-16 rounded-full bg-[#111714] border-2 border-[#FFF3C4] flex items-center justify-center shadow-lg">
                  {isReadyToOpen ? (
                    <MailOpen className="w-7 h-7 text-[#D6B45C]" />
                  ) : (
                    <Mail className="w-7 h-7 text-[#D6B45C]" />
                  )}
                </div>
                <div className="text-sm font-extrabold text-[#111714] tracking-wide">
                  {isReadyToOpen ? 'คลิกเพื่อแกะซองทองคำ!' : 'ซองมงคลพร้อมสุ่ม'}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
