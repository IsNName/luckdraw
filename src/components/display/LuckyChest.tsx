import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Gem, KeyRound, Sparkles, Trophy } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyChestProps {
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

export function LuckyChest({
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
}: LuckyChestProps) {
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
      let c = 0;
      timerRef.current = setInterval(() => {
        c++;
        setShuffleTick(c);
        if (soundEnabledRef.current) ceremonyAudio.playCardFlick();
      }, 170);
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

  const handleOpenChest = () => {
    if (!isReadyToOpen || !spinId) return;
    ceremonyAudio.unlock();
    setOpenedSpinId(spinId);
    if (soundEnabledRef.current) ceremonyAudio.playCapsuleCrackOpen();
    if (confettiEnabled) {
      confetti({
        particleCount: 100,
        spread: 85,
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
            ? 'กำลังสับหีบสมบัติทองคำ'
            : isReadyToOpen
            ? 'พบหีบสมบัติผู้โชคดี!'
            : isOpened
            ? 'เปิดหีบสมบัติสำเร็จ!'
            : 'หีบสมบัติทองคำ'}
        </div>
        <div className="text-xl font-bold text-[#F5F1E7] mt-0.5 truncate">
          {isSpinning
            ? pool[shuffleTick % pool.length]?.name
            : isReadyToOpen
            ? 'คลิกที่หีบสมบัติเพื่อเปิดดูชื่อ!'
            : isOpened
            ? winner.name
            : `ผู้มีสิทธิ์ ${candidates.length} ท่าน`}
        </div>
      </div>

      {/* Royal Treasure Chest */}
      <motion.div
        animate={
          isSpinning
            ? { x: [((shuffleTick % 3) - 1) * 35], rotate: [((shuffleTick % 2) - 0.5) * 6] }
            : isReadyToOpen
            ? { y: [0, -8, 0], scale: [1, 1.04, 1] }
            : { x: 0, y: 0, rotate: 0, scale: 1 }
        }
        transition={{ repeat: isReadyToOpen ? Infinity : 0, duration: 1.2 }}
        onClick={handleOpenChest}
        className={`relative w-80 rounded-3xl border-2 border-[#D6B45C] p-6 shadow-[0_24px_65px_rgba(0,0,0,0.7)] text-center overflow-hidden ${
          isReadyToOpen ? 'cursor-pointer' : ''
        }`}
        style={{
          background: `linear-gradient(160deg, ${primaryColor} 0%, ${deepColor} 65%, #07100D 100%)`,
        }}
      >
        {/* Top Lid Band */}
        <motion.div
          animate={isOpened ? { y: -14, rotateX: 25 } : { y: 0, rotateX: 0 }}
          className="w-full h-14 rounded-2xl border-2 border-[#FFF3C4]/60 mb-4 flex items-center justify-center shadow-lg"
          style={{
            background: `linear-gradient(90deg, #8A651A, ${accentColor}, #FFF0B8, ${accentColor}, #8A651A)`,
          }}
        >
          {isOpened ? (
            <Gem className="w-7 h-7 text-[#111714]" />
          ) : (
            <KeyRound className="w-6 h-6 text-[#111714]" />
          )}
        </motion.div>

        {isOpened ? (
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: [0.6, 1.1, 1], opacity: 1 }}
            className="py-4 px-4 rounded-2xl bg-[#0B1411]/95 border border-[#D6B45C] shadow-inner"
          >
            <Trophy className="w-7 h-7 text-[#D6B45C] mx-auto mb-1" />
            <div className="text-2xl font-extrabold text-[#F5F1E7]">{winner.name}</div>
            {winner.department && (
              <div className="text-xs font-semibold text-[#D6B45C] mt-1">{winner.department}</div>
            )}
          </motion.div>
        ) : (
          <div className="py-5 px-4 rounded-2xl bg-[#0B1411]/70 border border-[#D6B45C]/30">
            <div className="text-sm font-bold text-[#F5E1A4]">
              {isSpinning
                ? 'กำลังสุ่มหีบรางวัล...'
                : isReadyToOpen
                ? 'คลิกเพื่อไขกุญแจเปิดหีบ!'
                : 'ROYAL TREASURE CHEST'}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}
