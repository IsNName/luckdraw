import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Layers, Sparkles, UserCheck } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyGroupThenNameProps {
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

export function LuckyGroupThenName({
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
}: LuckyGroupThenNameProps) {
  const [stage, setStage] = useState<'group_spin' | 'group_locked' | 'name_spin' | 'done'>('group_spin');
  const [activeGroupIdx, setActiveGroupIdx] = useState(0);
  const [rollingName, setRollingName] = useState('กำลังรอปลดล็อคชื่อ...');
  const animRef = useRef<number | null>(null);
  const lastSpinRef = useRef<string | null>(null);
  const lastTickRef = useRef(0);
  const lockPlayedRef = useRef(false);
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

  const groups = useMemo(() => {
    const map = new Map<string, Participant[]>();
    for (const p of pool) {
      const dept = p.department || 'General';
      const arr = map.get(dept) || [];
      arr.push(p);
      map.set(dept, arr);
    }
    return Array.from(map.entries()).map(([name, members]) => ({ name, members }));
  }, [pool]);

  const winnerGroupIdx = Math.max(
    0,
    groups.findIndex((g) => g.name === (winner.department || 'General')),
  );
  const winnerGroupMembers = useMemo(
    () => groups[winnerGroupIdx]?.members || pool,
    [groups, winnerGroupIdx, pool],
  );

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinRef.current === spinId) return;
    lastSpinRef.current = spinId;
    lockPlayedRef.current = false;

    const duration = Math.max(3000, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) ceremonyAudio.playStartFanfare();

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);

      // Phase 1 (0 -> 0.44): Cycle & highlight winning Department/Group
      // Phase 2 (0.44 -> 0.58): Lock Group dramatically & show group member count
      // Phase 3 (0.58 -> 1.0): Spin ONLY members within that winning Group!
      if (t < 0.44) {
        setStage('group_spin');
        const interval = 75 + Math.pow(t / 0.44, 2) * 140;
        if (now - lastTickRef.current > interval) {
          lastTickRef.current = now;
          const idx = Math.floor((now / 41) % groups.length);
          setActiveGroupIdx(idx);
          setRollingName('รอสุ่มชื่อในกลุ่ม...');
          if (soundEnabledRef.current) ceremonyAudio.playTick(1.05);
        }
      } else if (t < 0.58) {
        setStage('group_locked');
        setActiveGroupIdx(winnerGroupIdx);
        setRollingName(`กำลังเตรียมสุ่มจาก ${winnerGroupMembers.length} ท่านในกลุ่มนี้...`);
        if (!lockPlayedRef.current) {
          lockPlayedRef.current = true;
          if (soundEnabledRef.current) ceremonyAudio.playDigitalLock(1.15);
        }
      } else {
        setStage('name_spin');
        setActiveGroupIdx(winnerGroupIdx);
        const subT = (t - 0.58) / 0.42;
        const interval = 65 + Math.pow(subT, 2.3) * 200;
        if (now - lastTickRef.current > interval) {
          lastTickRef.current = now;
          const member = winnerGroupMembers[Math.floor((now / 29) % winnerGroupMembers.length)];
          setRollingName(member.name);
          if (soundEnabledRef.current) ceremonyAudio.playTick(0.95 + (1 - subT) * 0.2);
        }
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(animate);
      } else {
        setStage('done');
        setActiveGroupIdx(winnerGroupIdx);
        setRollingName(winner.name);
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }
    };

    if (animRef.current) cancelAnimationFrame(animRef.current);
    animRef.current = requestAnimationFrame(animate);
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [isSpinning, spinId, spinDurationMs, targetParticipantId, groups.length, winnerGroupIdx, winnerGroupMembers, winner.name]);

  const effectiveStage = isSpinning
    ? stage
    : isCelebrating && targetParticipantId
    ? 'done'
    : 'idle';

  const highlightedGroupIdx =
    effectiveStage === 'idle'
      ? -1
      : effectiveStage === 'group_spin'
      ? activeGroupIdx
      : winnerGroupIdx;

  const groupLocked =
    effectiveStage === 'group_locked' || effectiveStage === 'name_spin' || effectiveStage === 'done';
  const nameLocked = effectiveStage === 'done';

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4 select-none">
      <div
        className="w-full rounded-[28px] border-2 border-[#D6B45C]/55 p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] space-y-5"
        style={{
          background: `linear-gradient(155deg, ${deepColor} 0%, #09120F 65%, ${primaryColor}55 100%)`,
        }}
      >
        <div className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#D6B45C]">
          <Sparkles className="w-4 h-4" />
          สุ่ม 2 ขั้นตอน: เลือกกลุ่ม/แผนก → สุ่มชื่อในกลุ่ม
        </div>

        {/* Step 1: Group Selector Grid */}
        <div>
          <div className="flex items-center justify-between text-xs text-[#D6B45C] font-semibold mb-2">
            <span className="inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              ขั้นที่ 1 • กลุ่ม / แผนก ({groups.length} กลุ่ม)
            </span>
            {groupLocked && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#D6B45C] text-[#111714] font-bold">
                ได้กลุ่ม: {groups[winnerGroupIdx]?.name}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {groups.map((g, idx) => {
              const active = idx === highlightedGroupIdx;
              const dimmed = groupLocked && !active;
              return (
                <div
                  key={g.name}
                  style={{
                    background: active
                      ? `linear-gradient(135deg, #FFF0B8, ${accentColor})`
                      : `linear-gradient(135deg, ${primaryColor}55, #0B1411)`,
                  }}
                  className={`px-3 py-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                    active
                      ? 'border-[#FFF3C4] scale-[1.03] shadow-[0_0_24px_rgba(214,180,92,0.5)]'
                      : dimmed
                      ? 'border-white/5 opacity-35'
                      : 'border-white/15 opacity-85'
                  }`}
                >
                  <span
                    className={`text-xs sm:text-sm font-bold truncate ${
                      active ? 'text-[#111714]' : 'text-[#F5F1E7]'
                    }`}
                  >
                    {g.name}
                  </span>
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-md shrink-0 font-semibold ${
                      active ? 'bg-[#111714]/15 text-[#111714]' : 'bg-white/10 text-[#D6B45C]'
                    }`}
                  >
                    {g.members.length}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Member Name Roller inside the Winning Group */}
        <motion.div
          animate={nameLocked ? { scale: [0.96, 1.04, 1] } : { scale: 1 }}
          transition={{ duration: 0.45 }}
          className={`rounded-2xl p-6 border-2 text-center transition-all ${
            nameLocked
              ? 'bg-gradient-to-br from-[#0F5B46]/80 to-[#0B1411] border-[#FFF3C4] shadow-[0_0_36px_rgba(214,180,92,0.45)]'
              : 'bg-[#070E0C] border-white/15'
          }`}
        >
          <div className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-[#D6B45C] font-semibold mb-2">
            <UserCheck className="w-3.5 h-3.5" />
            ขั้นที่ 2 • สุ่มชื่อผู้โชคดีภายในกลุ่ม
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-[#F5F1E7] min-h-[42px] flex items-center justify-center">
            {effectiveStage === 'idle'
              ? `พร้อมสุ่มจาก ${candidates.length} ท่าน`
              : effectiveStage === 'done'
              ? winner.name
              : rollingName}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
