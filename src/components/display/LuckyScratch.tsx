import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'framer-motion';
import { Coins, Sparkles, Trophy } from 'lucide-react';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyScratchProps {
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

export function LuckyScratch({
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
}: LuckyScratchProps) {
  const [revealedSpinId, setRevealedSpinId] = useState<string | null>(null);
  const [scratchPct, setScratchPct] = useState(0);
  const [rollingName, setRollingName] = useState('กำลังเตรียมสลากขูดทองคำ...');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastSoundRef = useRef(0);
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
        setRollingName(pool[tick % pool.length].name);
        if (soundEnabledRef.current && tick % 2 === 0) ceremonyAudio.playTick(1.05);
      }, 100);
      return () => {
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, [isSpinning, pool]);

  const isReadyToScratch = !isSpinning && isCelebrating && revealedSpinId !== spinId;
  const isRevealed = !isSpinning && isCelebrating && revealedSpinId === spinId;

  const paintFoil = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.globalCompositeOperation = 'source-over';

    // Metallic Gold Foil Gradient
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#B3892B');
    grad.addColorStop(0.28, '#F6E29C');
    grad.addColorStop(0.55, accentColor);
    grad.addColorStop(0.82, '#E9CC78');
    grad.addColorStop(1, '#9E771F');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Diagonal foil shimmer lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2;
    for (let x = -h; x < w + h; x += 18) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + h, h);
      ctx.stroke();
    }

    // Center prompt watermark on foil
    ctx.fillStyle = '#111714';
    ctx.font = 'bold 20px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ใช้เมาส์หรือนิ้วลากขูดตรงนี้!', w / 2, h / 2 - 10);
    ctx.font = '600 13px "Plus Jakarta Sans", "Noto Sans Thai", sans-serif';
    ctx.fillStyle = 'rgba(17, 23, 20, 0.75)';
    ctx.fillText('SCRATCH TO REVEAL WINNER', w / 2, h / 2 + 16);
  }, [accentColor]);

  // Repaint fresh gold foil when a new spin finishes and enters ready-to-scratch
  useEffect(() => {
    if (isReadyToScratch) {
      paintFoil();
    }
  }, [isReadyToScratch, spinId, paintFoil]);

  const finishReveal = useCallback(() => {
    if (!spinId || revealedSpinId === spinId) return;
    setRevealedSpinId(spinId);
    setScratchPct(100);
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
  }, [spinId, revealedSpinId, confettiEnabled, onOpened]);

  const scratchAtPoint = (clientX: number, clientY: number) => {
    if (!isReadyToScratch) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();

    const now = performance.now();
    if (now - lastSoundRef.current > 85) {
      lastSoundRef.current = now;
      if (soundEnabledRef.current) {
        ceremonyAudio.playTick(1.15);
      }

      // Sample cleared alpha pixels efficiently (stride 16)
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      let total = 0;
      for (let i = 3; i < imgData.length; i += 64) {
        total++;
        if (imgData[i] < 128) cleared++;
      }
      const pct = total > 0 ? Math.round((cleared / total) * 100) : 0;
      setScratchPct(pct);
      if (pct >= 48) {
        finishReveal();
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isReadyToScratch) return;
    ceremonyAudio.unlock();
    isDrawingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    scratchAtPoint(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !isReadyToScratch) return;
    scratchAtPoint(e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
  };

  return (
    <div className="w-full max-w-lg mx-auto flex flex-col items-center gap-4 select-none">
      <div className="px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-xl text-center min-w-[270px]">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[#D6B45C] font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          {isSpinning
            ? 'กำลังออกสลากขูดทองคำ'
            : isReadyToScratch
            ? `ลากขูดเพื่อเปิดผล (${scratchPct}%)`
            : isRevealed
            ? 'เปิดเผยผู้โชคดีแล้ว!'
            : 'สลากขูดลุ้นโชค (Scratch Ticket)'}
        </div>
        <div className="text-xl font-bold text-[#F5F1E7] mt-0.5 truncate">
          {isSpinning
            ? rollingName
            : isReadyToScratch
            ? 'ถู/ขูดแถบสีทองด้านล่างได้เลย!'
            : isRevealed
            ? winner.name
            : `พร้อมออกสลากจาก ${candidates.length} ท่าน`}
        </div>
      </div>

      {/* Realistic Lottery Scratch Ticket */}
      <motion.div
        animate={
          isSpinning
            ? { rotate: [-1.5, 1.5, -1.5], scale: [0.98, 1.01, 0.98] }
            : { rotate: 0, scale: 1 }
        }
        transition={{ repeat: isSpinning ? Infinity : 0, duration: 0.7 }}
        className="relative w-full max-w-md rounded-[28px] border-2 border-[#D6B45C] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.65)] flex flex-col items-center justify-center gap-4"
        style={{
          background: `linear-gradient(145deg, ${primaryColor} 0%, ${deepColor} 65%, #07100D 100%)`,
        }}
      >
        <div className="w-full flex items-center justify-between text-xs uppercase tracking-[0.2em] text-[#F5E1A4] font-semibold">
          <span className="inline-flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-[#D6B45C]" />
            LUCKY SCRATCH
          </span>
          {winner.employeeCode && isRevealed && (
            <span className="px-2 py-0.5 rounded bg-[#D6B45C]/20 text-[#F5E1A4]">
              {winner.employeeCode}
            </span>
          )}
        </div>

        {/* Underlying Embossed Winner Layer + Interactive Scratch Canvas Overlay */}
        <div className="relative w-full h-40 rounded-2xl bg-[#0B1411] border-2 border-[#D6B45C]/55 flex flex-col items-center justify-center p-4 overflow-hidden">
          <Trophy className="w-7 h-7 text-[#D6B45C] mb-1.5" />
          <div className="text-2xl sm:text-3xl font-extrabold text-[#F5F1E7] text-center leading-tight">
            {isReadyToScratch || isRevealed ? winner.name : '• • • • • • •'}
          </div>
          {(isReadyToScratch || isRevealed) && winner.department && (
            <div className="text-xs font-semibold text-[#D6B45C] mt-1">{winner.department}</div>
          )}

          {/* Idle / Spinning Cover */}
          {!isReadyToScratch && !isRevealed && (
            <div
              className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-center"
              style={{
                background: `linear-gradient(120deg, #B3892B 0%, #FFF0B8 40%, ${accentColor} 75%, #9E771F 100%)`,
              }}
            >
              <Sparkles className="w-6 h-6 text-[#111714]" />
              <span className="text-sm font-extrabold text-[#111714]">
                {isSpinning ? 'กำลังพิมพ์สลากผู้โชคดี...' : 'กดเริ่มสุ่มเพื่อรับสลากขูด'}
              </span>
            </div>
          )}

          {/* Genuine Canvas Scratch-Off Foil */}
          {isReadyToScratch && (
            <canvas
              ref={canvasRef}
              width={420}
              height={176}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="absolute inset-0 w-full h-full touch-none cursor-crosshair"
            />
          )}
        </div>

        {isReadyToScratch && (
          <button
            type="button"
            onClick={finishReveal}
            className="text-xs text-[#D6B45C] hover:text-[#FFF0B8] underline underline-offset-4 cursor-pointer"
          >
            เปิดเผยทันที (Reveal All)
          </button>
        )}
      </motion.div>
    </div>
  );
}
