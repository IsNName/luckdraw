import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Trophy } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyBingoProps {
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

export function LuckyBingo({
  candidates,
  isSpinning,
  isCelebrating,
  spinId,
  targetParticipantId,
  soundEnabled,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckyBingoProps) {
  const [tickName, setTickName] = useState('พร้อมหมุนกรงสลาก');
  const [cageAngle, setCageAngle] = useState(0);
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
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
    if (!isSpinning || !spinId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;

    if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();
    const startTime = performance.now();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      setCageAngle((elapsed * 0.45) % 360);

      if (now - lastTickRef.current > 110) {
        lastTickRef.current = now;
        const p = pool[Math.floor((now / 31) % pool.length)];
        setTickName(p.name);
        if (soundEnabledRef.current) ceremonyAudio.playTick(1.0);
      }

      animRef.current = requestAnimationFrame(animate);
    };

    animRef.current = requestAnimationFrame(animate);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, pool]);

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center gap-4 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning ? 'กำลังหมุนกรงสลากบิงโก' : isCelebrating ? 'ลูกบอลผู้โชคดี!' : 'กรงหมุนบิงโก'}
        </div>
        <div className="text-xl font-bold text-[#F5F1E7] mt-0.5 truncate">
          {isSpinning ? tickName : isCelebrating ? winner.name : `ผู้มีสิทธิ์ ${candidates.length} ท่าน`}
        </div>
      </div>

      {/* Rotating Cage + Chute + Bouncing Ball */}
      <div className="relative flex flex-col items-center gap-4">
        <div
          className="relative w-64 h-64 rounded-full border-4 border-[#D6B45C]/75 shadow-[0_0_50px_rgba(214,180,92,0.25)] flex items-center justify-center overflow-hidden"
          style={{
            background: `radial-gradient(circle, ${primaryColor}55 0%, ${deepColor} 75%)`,
          }}
        >
          {/* Rotating Wire Spokes */}
          <svg
            viewBox="0 0 200 200"
            className="w-full h-full opacity-55"
            style={{ transform: `rotate(${isSpinning ? cageAngle : 0}deg)` }}
          >
            <circle cx="100" cy="100" r="92" fill="none" stroke={accentColor} strokeWidth="2" strokeDasharray="8 6" />
            <line x1="100" y1="8" x2="100" y2="192" stroke={accentColor} strokeWidth="2" />
            <line x1="8" y1="100" x2="192" y2="100" stroke={accentColor} strokeWidth="2" />
            <line x1="35" y1="35" x2="165" y2="165" stroke={accentColor} strokeWidth="1.5" />
            <line x1="165" y1="35" x2="35" y2="165" stroke={accentColor} strokeWidth="1.5" />
          </svg>

          {/* Tumbling Balls inside cage */}
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <motion.div
              key={i}
              animate={
                isSpinning
                  ? {
                      x: [((i * 41) % 120) - 60, -(((i * 41) % 120) - 60), ((i * 29) % 100) - 50],
                      y: [((i * 53) % 120) - 60, -(((i * 37) % 120) - 60), ((i * 47) % 100) - 50],
                    }
                  : { x: (i - 3) * 22, y: 55 + (i % 2) * 14 }
              }
              transition={{
                repeat: isSpinning ? Infinity : 0,
                duration: 0.48 + (i % 3) * 0.12,
                ease: 'easeInOut',
              }}
              className="absolute w-10 h-10 rounded-full border border-white/30 shadow-lg"
              style={{
                background:
                  i % 2 === 0
                    ? `radial-gradient(circle at 30% 30%, #FFF4C7, ${accentColor})`
                    : `radial-gradient(circle at 30% 30%, #52C4A0, ${primaryColor})`,
              }}
            />
          ))}
        </div>

        {/* Velvet Output Chute Tray */}
        <div className="w-72 min-h-[78px] rounded-2xl bg-[#0B1411]/90 border-2 border-[#D6B45C]/60 px-5 py-3 flex items-center justify-center shadow-2xl">
          {isCelebrating && targetParticipantId ? (
            <motion.div
              key={spinId}
              initial={{ y: -90, scale: 0.6 }}
              animate={{ y: [0, -16, 0, -6, 0], scale: 1 }}
              transition={{ duration: 0.75, ease: 'easeOut' }}
              className="flex items-center gap-3"
            >
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center shrink-0 border border-[#FFF3C4] shadow-lg"
                style={{
                  background: `radial-gradient(circle at 30% 30%, #FFF4C7, ${accentColor})`,
                }}
              >
                <Trophy className="w-5 h-5 text-[#111714]" />
              </div>
              <div className="min-w-0">
                <div className="text-base font-extrabold text-[#F5F1E7] truncate">
                  {winner.name}
                </div>
                {winner.department && (
                  <div className="text-xs text-[#D6B45C] truncate">{winner.department}</div>
                )}
              </div>
            </motion.div>
          ) : (
            <div className="text-xs text-[#F5F1E7]/50 tracking-wide">
              {isSpinning ? 'กำลังปล่อยลูกบอลลงราง...' : 'รอลูกบอลผู้โชคดีลงราง'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
