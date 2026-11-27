import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Terminal } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyMatrixProps {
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

export function LuckyMatrix({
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
}: LuckyMatrixProps) {
  const [displayText, setDisplayText] = useState('READY TO DRAW');
  const [displayDept, setDisplayDept] = useState('LUCKY CEREMONY');
  const [lockedChars, setLockedChars] = useState(0);
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastLockCountRef = useRef(0);
  const lastTickRef = useRef(0);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const pool = useMemo(() => {
    if (candidates.length > 0) return candidates;
    return [
      { id: 'empty', name: 'รอรายชื่อผู้เข้าร่วม', department: 'General', employeeCode: '', createdAt: '' },
    ];
  }, [candidates]);

  const winner = useMemo(
    () => pool.find((p) => p.id === targetParticipantId) || pool[0],
    [pool, targetParticipantId],
  );

  useEffect(() => {
    if (!isSpinning) {
      return;
    }

    if (!spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    lastLockCountRef.current = 0;

    const targetName = winner.name;
    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) {
      ceremonyAudio.playStartFanfare();
    }

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);

      // First 45% rapidly cycles full candidate names; last 55% locks characters left-to-right!
      if (t < 0.45) {
        if (now - lastTickRef.current > 65) {
          lastTickRef.current = now;
          const randPerson = pool[Math.floor((now / 29) % pool.length)];
          setDisplayText(randPerson.name);
          setDisplayDept(randPerson.department || 'SCANNING...');
          setLockedChars(0);
          if (soundEnabledRef.current) {
            ceremonyAudio.playTick(1.1);
          }
        }
      } else {
        const lockProgress = (t - 0.45) / 0.55;
        const locked = Math.min(targetName.length, Math.floor(lockProgress * (targetName.length + 0.99)));
        setLockedChars(locked);

        if (locked > lastLockCountRef.current) {
          lastLockCountRef.current = locked;
          if (soundEnabledRef.current) {
            ceremonyAudio.playDigitalLock(0.85 + (locked / Math.max(1, targetName.length)) * 0.5);
          }
        }

        if (now - lastTickRef.current > 55) {
          lastTickRef.current = now;
          const randPerson = pool[Math.floor((now / 23) % pool.length)];
          const suffixSource = randPerson.name.padEnd(targetName.length, '•');
          const built = targetName.slice(0, locked) + suffixSource.slice(locked, targetName.length);
          setDisplayText(built);
          setDisplayDept(locked >= targetName.length ? winner.department : 'LOCKING...');
        }
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setDisplayText(targetName);
        setDisplayDept(winner.department || 'WINNER');
        setLockedChars(targetName.length);
      }
    };

    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(animate);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, winner, pool]);

  const shownText = isSpinning
    ? displayText
    : isCelebrating && targetParticipantId
    ? winner.name
    : pool[0]?.name || 'พร้อมสุ่มรางวัล';

  const shownDept = isSpinning
    ? displayDept
    : isCelebrating && targetParticipantId
    ? winner.department || 'WINNER'
    : `ผู้มีสิทธิ์ ${candidates.length} ท่าน`;

  const shownLockedChars = isSpinning
    ? lockedChars
    : isCelebrating && targetParticipantId
    ? winner.name.length
    : 0;

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-5 select-none">
      <div
        className="w-full rounded-[28px] p-8 sm:p-10 border-2 border-[#D6B45C]/60 shadow-[0_24px_65px_rgba(0,0,0,0.7)] text-center relative overflow-hidden"
        style={{
          background: `linear-gradient(155deg, ${deepColor} 0%, #09120F 55%, ${primaryColor}55 100%)`,
        }}
      >
        <div className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-[#D6B45C]/15 border border-[#D6B45C]/35 text-xs font-semibold tracking-widest uppercase text-[#D6B45C] mb-5">
          <Terminal className="w-3.5 h-3.5" />
          {isSpinning ? 'DIGITAL LED DRAW' : isCelebrating ? 'LOCKED WINNER' : 'LED MATRIX STAGE'}
        </div>

        {/* Glowing LED Character Strip */}
        <motion.div
          animate={
            isCelebrating
              ? { scale: [0.95, 1.07, 0.98, 1] }
              : { scale: 1 }
          }
          transition={{ duration: 0.45 }}
          className="min-h-[84px] flex flex-wrap items-center justify-center gap-1 px-4 py-5 rounded-2xl bg-[#060C0A] border border-[#D6B45C]/40 shadow-inner"
        >
          {Array.from(shownText).map((ch, idx) => {
            const isLocked = idx < shownLockedChars;
            return (
              <span
                key={idx}
                className={`text-2xl sm:text-4xl font-extrabold tracking-wide transition-colors ${
                  ch === ' ' ? 'w-3' : ''
                } ${isLocked || isCelebrating ? 'text-[#F5E1A4]' : 'text-[#8BE3C4]/85'}`}
                style={{
                  textShadow:
                    isLocked || isCelebrating ? `0 0 18px ${accentColor}AA` : 'none',
                }}
              >
                {ch}
              </span>
            );
          })}
        </motion.div>

        <div className="mt-5 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#0F5B46]/45 border border-[#D6B45C]/30 text-sm text-[#F5F1E7]">
          <Sparkles className="w-4 h-4 text-[#D6B45C]" />
          <span>{shownDept}</span>
        </div>
      </div>

      <div className="text-xs text-[#F5F1E7]/65">
        ผู้เข้าร่วมที่มีสิทธิ์สุ่มทั้งหมด {candidates.length} ท่าน
      </div>
    </div>
  );
}
