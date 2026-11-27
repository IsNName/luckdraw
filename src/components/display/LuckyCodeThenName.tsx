import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Hash, Sparkles, UserCheck } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyCodeThenNameProps {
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

function getParticipantCode(p: Participant, idx: number): string {
  if (p.employeeCode && p.employeeCode.trim()) return p.employeeCode.trim();
  const prefix = (p.department || 'LD').slice(0, 3).toUpperCase();
  return `${prefix}-${String(idx + 1).padStart(3, '0')}`;
}

export function LuckyCodeThenName({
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
}: LuckyCodeThenNameProps) {
  const [stage, setStage] = useState<'code_spin' | 'code_locked' | 'name_spin' | 'done'>('code_spin');
  const [rollingCode, setRollingCode] = useState('---');
  const [rollingName, setRollingName] = useState('กำลังรอปลดล็อคชื่อ...');
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastTickRef = useRef(0);
  const stageLockRef = useRef<string>('');
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const poolWithCodes = useMemo(() => {
    if (candidates.length === 0) {
      return [{ id: 'empty', name: 'รอรายชื่อผู้เข้าร่วม', department: '', code: 'LD-000' }];
    }
    return candidates.map((p, idx) => ({
      id: p.id,
      name: p.name,
      department: p.department,
      code: getParticipantCode(p, idx),
    }));
  }, [candidates]);

  const winner = useMemo(
    () => poolWithCodes.find((p) => p.id === targetParticipantId) || poolWithCodes[0],
    [poolWithCodes, targetParticipantId],
  );

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    stageLockRef.current = '';

    const duration = Math.max(3000, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);

      // Phase 1 (0 -> 0.45): Spin and lock the Employee/Ticket Code
      // Phase 2 (0.45 -> 0.58): Dramatic pause showing ONLY the locked Code
      // Phase 3 (0.58 -> 1.0): Spin and lock the Winner Name matching that Code
      if (t < 0.45) {
        setStage('code_spin');
        if (now - lastTickRef.current > 65) {
          lastTickRef.current = now;
          const item = poolWithCodes[Math.floor((now / 29) % poolWithCodes.length)];
          setRollingCode(item.code);
          setRollingName('รอสุ่มชื่อหลังได้รหัส...');
          if (soundEnabledRef.current) ceremonyAudio.playTick(1.1);
        }
      } else if (t < 0.58) {
        setStage('code_locked');
        setRollingCode(winner.code);
        setRollingName('เตรียมสุ่มชื่อผู้ถือรหัส...');
        if (stageLockRef.current !== 'code_locked') {
          stageLockRef.current = 'code_locked';
          if (soundEnabledRef.current) ceremonyAudio.playDigitalLock(1.15);
        }
      } else {
        setStage('name_spin');
        setRollingCode(winner.code);
        if (now - lastTickRef.current > 75 + Math.pow((t - 0.58) / 0.42, 2) * 160) {
          lastTickRef.current = now;
          const item = poolWithCodes[Math.floor((now / 37) % poolWithCodes.length)];
          setRollingName(item.name);
          if (soundEnabledRef.current) ceremonyAudio.playTick(0.95);
        }
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setStage('done');
        setRollingCode(winner.code);
        setRollingName(winner.name);
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }
    };

    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(animate);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, poolWithCodes, winner]);

  const activeStage = isSpinning
    ? stage
    : isCelebrating && targetParticipantId
    ? 'done'
    : 'idle';

  const shownCode =
    activeStage === 'idle'
      ? '• • • •'
      : activeStage === 'code_spin'
      ? rollingCode
      : winner.code;

  const shownName =
    activeStage === 'idle'
      ? `ผู้มีสิทธิ์ ${candidates.length} ท่าน`
      : activeStage === 'done'
      ? winner.name
      : rollingName;

  const codeLocked = activeStage === 'code_locked' || activeStage === 'name_spin' || activeStage === 'done';
  const nameLocked = activeStage === 'done';

  return (
    <div className="w-full max-w-xl mx-auto flex flex-col items-center gap-5 select-none">
      <div
        className="w-full rounded-[28px] border-2 border-[#D6B45C]/60 p-6 sm:p-8 shadow-[0_24px_65px_rgba(0,0,0,0.7)] space-y-5"
        style={{
          background: `linear-gradient(155deg, ${deepColor} 0%, #09120F 60%, ${primaryColor}55 100%)`,
        }}
      >
        <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#D6B45C]">
          <Sparkles className="w-4 h-4" />
          สุ่ม 2 ขั้นตอน: รหัสประจำตัว → ชื่อผู้โชคดี
        </div>

        {/* Step 1: Code Box */}
        <motion.div
          animate={
            codeLocked && activeStage === 'code_locked'
              ? { scale: [1, 1.05, 1] }
              : { scale: 1 }
          }
          transition={{ duration: 0.35 }}
          className={`rounded-2xl p-5 border-2 text-center transition-all ${
            codeLocked
              ? 'bg-[#D6B45C]/15 border-[#D6B45C] shadow-[0_0_28px_rgba(214,180,92,0.3)]'
              : 'bg-[#070E0C] border-white/15'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-[#D6B45C] font-semibold mb-1.5">
            <Hash className="w-3.5 h-3.5" />
            ขั้นที่ 1 • รหัสผู้โชคดี
          </div>
          <div
            className="text-3xl sm:text-4xl font-extrabold tracking-widest tabular-nums"
            style={{ color: codeLocked ? accentColor : '#F5F1E7' }}
          >
            {shownCode}
          </div>
        </motion.div>

        {/* Step 2: Name Box */}
        <motion.div
          animate={nameLocked ? { scale: [0.96, 1.05, 1] } : { scale: 1 }}
          transition={{ duration: 0.45 }}
          className={`rounded-2xl p-6 border-2 text-center transition-all ${
            nameLocked
              ? 'bg-gradient-to-br from-[#0F5B46]/80 to-[#0B1411] border-[#FFF3C4] shadow-[0_0_36px_rgba(214,180,92,0.45)]'
              : 'bg-[#070E0C] border-white/15'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-[#D6B45C] font-semibold mb-2">
            <UserCheck className="w-3.5 h-3.5" />
            ขั้นที่ 2 • เจ้าของรหัส / ชื่อผู้โชคดี
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#F5F1E7] min-h-[40px] flex items-center justify-center">
            {shownName}
          </div>
          {nameLocked && winner.department && (
            <div className="mt-2 inline-block px-3 py-1 rounded-full bg-[#D6B45C]/20 border border-[#D6B45C]/45 text-xs font-semibold text-[#F5E1A4]">
              {winner.department}
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
}
