import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, LockOpen, Sparkles } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyVaultProps {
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

export function LuckyVault({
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
}: LuckyVaultProps) {
  const [ringAngles, setRingAngles] = useState([0, 0, 0]);
  const [locksCount, setLocksCount] = useState(0);
  const [rollingName, setRollingName] = useState('VAULT LOCKED');
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastLocksRef = useRef(0);
  const lastTickRef = useRef(0);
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
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    lastLocksRef.current = 0;

    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);

      // Lock ring 1 at 35%, ring 2 at 68%, ring 3 at 98%
      const locks = t >= 0.96 ? 3 : t >= 0.68 ? 2 : t >= 0.35 ? 1 : 0;
      setLocksCount(locks);

      if (locks > lastLocksRef.current) {
        lastLocksRef.current = locks;
        if (soundEnabledRef.current) ceremonyAudio.playDigitalLock(0.9 + locks * 0.15);
      }

      setRingAngles([
        locks >= 1 ? 0 : (elapsed * 0.5) % 360,
        locks >= 2 ? 0 : (-elapsed * 0.65) % 360,
        locks >= 3 ? 0 : (elapsed * 0.8) % 360,
      ]);

      if (now - lastTickRef.current > 95) {
        lastTickRef.current = now;
        setRollingName(pool[Math.floor((now / 31) % pool.length)].name);
        if (soundEnabledRef.current && locks < 3) ceremonyAudio.playTick(1.0);
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setLocksCount(3);
        setRingAngles([0, 0, 0]);
        setRollingName(winner.name);
        if (soundEnabledRef.current) ceremonyAudio.playCapsuleCrackOpen();
      }
    };

    animRef.current = requestAnimationFrame(animate);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, pool, winner.name]);

  const unlocked = !isSpinning && isCelebrating && Boolean(targetParticipantId);
  const shownLocks = isSpinning ? locksCount : unlocked ? 3 : 0;

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col items-center gap-4 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning
            ? `กำลังปลดล็อคตู้เซฟ (${shownLocks}/3)`
            : unlocked
            ? 'เปิดตู้เซฟทองคำสำเร็จ!'
            : 'ตู้เซฟนิรภัยทองคำ'}
        </div>
        <div className="text-xl font-bold text-[#F5F1E7] mt-0.5 truncate">
          {isSpinning ? rollingName : unlocked ? winner.name : `ผู้มีสิทธิ์ ${candidates.length} ท่าน`}
        </div>
      </div>

      {/* Concentric Vault Dial */}
      <div
        className="relative w-76 h-76 sm:w-80 sm:h-80 rounded-[36px] border-4 border-[#D6B45C]/70 shadow-[0_24px_65px_rgba(0,0,0,0.75)] flex items-center justify-center overflow-hidden"
        style={{
          background: `radial-gradient(circle, ${primaryColor}55 0%, ${deepColor} 70%, #070F0C 100%)`,
        }}
      >
        {/* Ring 1 */}
        <div
          className="absolute w-64 h-64 rounded-full border-[6px] border-dashed transition-colors"
          style={{
            borderColor: shownLocks >= 1 ? accentColor : 'rgba(214,180,92,0.35)',
            transform: `rotate(${isSpinning ? ringAngles[0] : 0}deg)`,
          }}
        />
        {/* Ring 2 */}
        <div
          className="absolute w-52 h-52 rounded-full border-[5px] border-dotted transition-colors"
          style={{
            borderColor: shownLocks >= 2 ? '#FFF3C4' : 'rgba(139,227,196,0.35)',
            transform: `rotate(${isSpinning ? ringAngles[1] : 0}deg)`,
          }}
        />
        {/* Ring 3 */}
        <div
          className="absolute w-40 h-40 rounded-full border-4 border-dashed transition-colors"
          style={{
            borderColor: shownLocks >= 3 ? accentColor : 'rgba(214,180,92,0.4)',
            transform: `rotate(${isSpinning ? ringAngles[2] : 0}deg)`,
          }}
        />

        {/* Center Safe Core */}
        <motion.div
          animate={unlocked ? { scale: [0.88, 1.08, 1] } : { scale: 1 }}
          transition={{ duration: 0.45 }}
          className="relative z-10 w-44 h-44 rounded-full border-2 border-[#D6B45C] bg-[#0B1411]/95 flex flex-col items-center justify-center p-4 text-center shadow-2xl"
        >
          {unlocked ? (
            <LockOpen className="w-8 h-8 text-[#D6B45C] mb-1.5" />
          ) : (
            <Lock className="w-7 h-7 text-[#D6B45C]/80 mb-1.5" />
          )}
          <div className="text-base sm:text-lg font-extrabold text-[#F5F1E7] leading-snug line-clamp-2">
            {unlocked ? winner.name : isSpinning ? 'DECODING...' : 'READY'}
          </div>
          {unlocked && winner.department && (
            <div className="text-[11px] text-[#D6B45C] mt-1">{winner.department}</div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
