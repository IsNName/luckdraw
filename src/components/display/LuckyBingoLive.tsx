import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Maximize2, Play, QrCode, Sparkles, Trophy, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { ceremonyAudio } from '../../lib/sound';
import type { BingoState } from '../../types/luckyDraw';
import { QrCodeBox } from '../QrCodeBox';
import { Modal } from '../ui/Primitives';

interface LuckyBingoLiveProps {
  bingoState: BingoState;
  soundEnabled: boolean;
  allowDisplayStart: boolean;
  primaryColor?: string;
  deepColor?: string;
  accentColor?: string;
}

const COLUMNS = [
  { letter: 'B', start: 1, end: 15 },
  { letter: 'I', start: 16, end: 30 },
  { letter: 'N', start: 31, end: 45 },
  { letter: 'G', start: 46, end: 60 },
  { letter: 'O', start: 61, end: 75 },
];

function formatBall(n: number | null): string {
  if (!n) return '—';
  const col = COLUMNS.find((c) => n >= c.start && n <= c.end);
  return col ? `${col.letter}-${n}` : String(n);
}

export function LuckyBingoLive({
  bingoState,
  soundEnabled,
  allowDisplayStart,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckyBingoLiveProps) {
  const [calling, setCalling] = useState(false);
  const [qrZoomOpen, setQrZoomOpen] = useState(false);
  const lastBallRef = useRef<number | null>(bingoState.lastCalledNumber);
  const lastWinnerCountRef = useRef<number>(bingoState.bingoWinners.length);

  useEffect(() => {
    if (
      bingoState.lastCalledNumber &&
      bingoState.lastCalledNumber !== lastBallRef.current
    ) {
      lastBallRef.current = bingoState.lastCalledNumber;
      if (soundEnabled) {
        ceremonyAudio.playDigitalLock(1.1);
      }
    }
  }, [bingoState.lastCalledNumber, soundEnabled]);

  useEffect(() => {
    if (bingoState.bingoWinners.length > lastWinnerCountRef.current) {
      lastWinnerCountRef.current = bingoState.bingoWinners.length;
      if (soundEnabled) {
        ceremonyAudio.playWinCelebration();
      }
    }
  }, [bingoState.bingoWinners.length, soundEnabled]);

  const calledSet = useMemo(
    () => new Set(bingoState.calledNumbers),
    [bingoState.calledNumbers],
  );

  // Use LAN IP URL when viewing from localhost so phones on the same Wi-Fi can scan it!
  const joinUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/bingo';
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocal && bingoState.lanUrls.length > 0) {
      return bingoState.lanUrls[0];
    }
    return `${window.location.origin}/bingo`;
  }, [bingoState.lanUrls]);

  const handleCallNext = async () => {
    if (calling) return;
    ceremonyAudio.unlock();
    setCalling(true);
    try {
      await api.displayCallBingo();
    } catch {
      // ignore if disabled or finished
    } finally {
      setCalling(false);
    }
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex flex-col items-center gap-4 select-none">
      {/* Top Row: Last Called Ball + QR Join Card */}
      <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
        {/* Current Ball Spotlight */}
        <div
          className="sm:col-span-7 rounded-2xl border border-[#D6B45C]/45 p-4 flex items-center justify-between gap-4 shadow-xl"
          style={{
            background: `linear-gradient(135deg, ${primaryColor}88, ${deepColor})`,
          }}
        >
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-[#D6B45C] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              หมายเลขบิงโกล่าสุด
            </div>
            <div className="text-xs text-[#F5F1E7]/75 mt-1">
              ออกแล้ว {bingoState.calledNumbers.length} / 75 หมายเลข
            </div>
            {allowDisplayStart && (
              <button
                type="button"
                onClick={handleCallNext}
                disabled={calling || bingoState.calledNumbers.length >= 75}
                className="mt-2.5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#C8A143] to-[#F2D98D] text-[#111714] text-xs font-extrabold shadow hover:brightness-110 transition cursor-pointer disabled:opacity-45"
              >
                <Play className="w-3.5 h-3.5 fill-[#111714]" />
                {calling ? 'กำลังสุ่มเลข...' : 'ออกเลขถัดไป'}
              </button>
            )}
          </div>

          <motion.div
            key={bingoState.lastCalledNumber ?? 'none'}
            initial={{ scale: 0.5, rotate: -15 }}
            animate={{ scale: [0.5, 1.16, 1], rotate: 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 16 }}
            className="w-24 h-24 rounded-full border-4 border-[#FFF3C4] flex flex-col items-center justify-center shadow-[0_0_32px_rgba(214,180,92,0.55)] shrink-0"
            style={{
              background: `radial-gradient(circle at 30% 30%, #FFF6D2, ${accentColor}, #9A721E)`,
            }}
          >
            <span className="text-2xl font-black text-[#111714]">
              {formatBall(bingoState.lastCalledNumber)}
            </span>
          </motion.div>
        </div>

        {/* Scan QR to Join */}
        <div className="sm:col-span-5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/35 p-3 flex items-center gap-3 shadow-xl">
          <button
            type="button"
            onClick={() => setQrZoomOpen(true)}
            className="shrink-0 group relative cursor-pointer"
            title="ขยาย QR Code"
          >
            <QrCodeBox value={joinUrl} size={84} />
            <span className="absolute bottom-1 right-1 p-1 rounded-md bg-[#111714]/85 text-[#D6B45C] opacity-0 group-hover:opacity-100 transition">
              <Maximize2 className="w-3 h-3" />
            </span>
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="inline-flex items-center gap-1 text-xs font-bold text-[#D6B45C]">
              <QrCode className="w-3.5 h-3.5" />
              สแกนรับกระดาษ
            </div>
            <div className="text-[11px] text-[#F5F1E7]/70 truncate">{joinUrl}</div>
            <div className="inline-flex items-center gap-1 text-xs text-emerald-300 font-semibold">
              <Users className="w-3.5 h-3.5" />
              ผู้เล่น {bingoState.playersCount} คน
            </div>
          </div>
        </div>
      </div>

      {/* BINGO Winners Alert Banner */}
      {bingoState.bingoWinners.length > 0 && (
        <div className="w-full rounded-2xl bg-gradient-to-r from-[#C8A143] via-[#F2D98D] to-[#C8A143] text-[#111714] px-4 py-2.5 flex items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-2 font-extrabold text-sm">
            <Trophy className="w-5 h-5" />
            <span>BINGO! ผู้ชนะ:</span>
          </div>
          <div className="flex flex-wrap gap-1.5 justify-end">
            {bingoState.bingoWinners.map((w) => (
              <span
                key={w.id}
                className="px-2.5 py-0.5 rounded-full bg-[#111714] text-[#F5E1A4] text-xs font-bold"
              >
                {w.name} ({w.department})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Master 1-75 Bingo Board */}
      <div className="w-full rounded-3xl bg-[#0B1411]/90 border border-[#D6B45C]/40 p-3.5 shadow-2xl space-y-1.5">
        {COLUMNS.map((col) => (
          <div key={col.letter} className="flex items-center gap-1.5">
            <div className="w-7 h-7 rounded-lg bg-[#D6B45C] text-[#111714] font-black text-sm flex items-center justify-center shrink-0">
              {col.letter}
            </div>
            <div className="grid grid-cols-15 gap-1 flex-1">
              {Array.from({ length: 15 }, (_, i) => col.start + i).map((num) => {
                const hit = calledSet.has(num);
                const latest = num === bingoState.lastCalledNumber;
                return (
                  <div
                    key={num}
                    className={`h-7 rounded-md text-[11px] font-bold flex items-center justify-center transition-all ${
                      latest
                        ? 'bg-[#FFF3C4] text-[#111714] scale-110 ring-2 ring-[#D6B45C] shadow'
                        : hit
                        ? 'bg-[#D6B45C]/85 text-[#111714]'
                        : 'bg-white/[0.04] text-[#F5F1E7]/40'
                    }`}
                  >
                    {num}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Enlarged QR Modal */}
      <Modal
        open={qrZoomOpen}
        onClose={() => setQrZoomOpen(false)}
        title="สแกน QR Code เพื่อรับกระดาษบิงโกส่วนตัว"
        maxWidth="max-w-sm"
      >
        <div className="flex flex-col items-center text-center space-y-4">
          <QrCodeBox value={joinUrl} size={260} />
          <div className="text-xs text-[#D6B45C] break-all font-mono bg-[#0B1411] px-3 py-2 rounded-xl border border-[#D6B45C]/25 w-full">
            {joinUrl}
          </div>
          <p className="text-xs text-[#F5F1E7]/70">
            เชื่อมต่อ Wi-Fi เดียวกันแล้วสแกนเพื่อรับกระดาษบิงโก 5×5 บนมือถือของคุณ
          </p>
        </div>
      </Modal>
    </div>
  );
}
