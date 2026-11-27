import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { Award, CheckCircle2, RefreshCw, Sparkles, Star, Trophy } from 'lucide-react';
import { Button, Card, Input } from '../components/ui/Primitives';
import { useLuckyDraw } from '../context/useLuckyDraw';
import { api } from '../lib/api';
import { ceremonyAudio } from '../lib/sound';
import type { BingoPlayer } from '../types/luckyDraw';

const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'];

function getBingoPrefix(n: number | null): string {
  if (!n) return '—';
  if (n <= 15) return `B-${n}`;
  if (n <= 30) return `I-${n}`;
  if (n <= 45) return `N-${n}`;
  if (n <= 60) return `G-${n}`;
  return `O-${n}`;
}

function hasValidLine(card: number[][], calledSet: Set<number>): boolean {
  const hit = (v: number) => v === 0 || calledSet.has(v);
  for (let r = 0; r < 5; r++) {
    if (card[r]?.every(hit)) return true;
  }
  for (let c = 0; c < 5; c++) {
    if ([0, 1, 2, 3, 4].every((r) => hit(card[r]?.[c] ?? -1))) return true;
  }
  if ([0, 1, 2, 3, 4].every((i) => hit(card[i]?.[i] ?? -1))) return true;
  if ([0, 1, 2, 3, 4].every((i) => hit(card[i]?.[4 - i] ?? -1))) return true;
  return false;
}

export function BingoPlayerPage() {
  const { state, connected } = useLuckyDraw();
  const [player, setPlayer] = useState<BingoPlayer | null>(null);
  const [roundActive, setRoundActive] = useState(true);
  const [loadingPlayer, setLoadingPlayer] = useState(() =>
    Boolean(localStorage.getItem('ld_bingo_player_id')),
  );
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('General');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const bingoState = state?.bingoState;

  useEffect(() => {
    const savedId = localStorage.getItem('ld_bingo_player_id');
    if (!savedId) return;

    let cancelled = false;
    api
      .getBingoPlayer(savedId)
      .then((res) => {
        if (cancelled) return;
        setPlayer(res.player);
        setRoundActive(res.roundActive);
      })
      .catch(() => {
        if (!cancelled) localStorage.removeItem('ld_bingo_player_id');
      })
      .finally(() => {
        if (!cancelled) setLoadingPlayer(false);
      });

    return () => {
      cancelled = true;
    };
  }, [bingoState?.roundId]);

  const calledSet = useMemo(
    () => new Set(bingoState?.calledNumbers ?? []),
    [bingoState?.calledNumbers],
  );

  const markedSet = useMemo(
    () => new Set(player?.markedNumbers ?? [0]),
    [player?.markedNumbers],
  );

  const isBingoReady = useMemo(() => {
    if (!player) return false;
    return hasValidLine(player.card, calledSet);
  }, [player, calledSet]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await api.joinBingo(name.trim(), department.trim() || 'General');
      localStorage.setItem('ld_bingo_player_id', res.player.id);
      setPlayer(res.player);
      setRoundActive(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ไม่สามารถเข้าร่วมได้');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTapCell = async (num: number) => {
    if (!player || num === 0 || !roundActive) return;
    ceremonyAudio.unlock();
    try {
      const res = await api.markBingoCell(player.id, num);
      setPlayer(res.player);
      ceremonyAudio.playTick(1.1);
    } catch {
      // ignore
    }
  };

  const handleClaimBingo = async () => {
    if (!player || !roundActive) return;
    ceremonyAudio.unlock();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await api.claimBingo(player.id);
      setPlayer(res.player);
      ceremonyAudio.playWinCelebration();
      confetti({
        particleCount: 120,
        spread: 90,
        origin: { y: 0.6 },
        colors: ['#D6B45C', '#0F5B46', '#F5F1E7', '#FFF0B8'],
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'ยังไม่ครบเงื่อนไข BINGO');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRejoinNewRound = async () => {
    if (!player) {
      localStorage.removeItem('ld_bingo_player_id');
      setRoundActive(true);
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.joinBingo(player.name, player.department);
      localStorage.setItem('ld_bingo_player_id', res.player.id);
      setPlayer(res.player);
      setRoundActive(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'รับกระดาษใหม่ไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingPlayer) {
    return (
      <div className="min-h-screen bg-[#111714] flex items-center justify-center text-[#F5F1E7]">
        <div className="w-10 h-10 rounded-full border-2 border-[#D6B45C] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen p-4 pb-10 flex flex-col items-center justify-start text-[#F5F1E7]"
      style={{
        background: 'radial-gradient(circle at top, #0F5B46 0%, #0B3D32 45%, #111714 100%)',
      }}
    >
      <div className="w-full max-w-md space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#0B1411] border border-[#D6B45C]/50 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-[#D6B45C]" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold text-gold-shimmer leading-tight">
                {state?.settings.eventName || 'Lucky Draw Bingo'}
              </h1>
              <p className="text-[11px] text-[#F5F1E7]/65">กระดาษบิงโกส่วนตัวของคุณ</p>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B1411]/80 border border-[#D6B45C]/25 text-[11px]">
            <span
              className={`w-2 h-2 rounded-full ${
                connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
              }`}
            />
            {connected ? 'Live' : '...'}
          </div>
        </div>

        {/* Join Form if no active player */}
        {!player ? (
          <Card className="p-6 border-[#D6B45C]/35 space-y-4 mt-4">
            <div className="text-center space-y-1">
              <Sparkles className="w-8 h-8 text-[#D6B45C] mx-auto" />
              <h2 className="text-xl font-bold text-[#F5F1E7]">รับกระดาษบิงโกของคุณ</h2>
              <p className="text-xs text-[#F5F1E7]/65">
                กรอกชื่อเพื่อสุ่มกระดาษบิงโก 5×5 เฉพาะตัวสำหรับร่วมสนุกบนเวที
              </p>
            </div>

            <form onSubmit={handleJoin} className="space-y-3.5">
              <div>
                <label className="block text-xs text-[#D6B45C] mb-1">ชื่อ-นามสกุล / ชื่อเล่น *</label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="เช่น ต้นกล้า / สมชาย ใจดี"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-[#D6B45C] mb-1">แผนก / ทีม (ถ้ามี)</label>
                <Input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="General"
                />
              </div>
              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-red-950/75 border border-red-400/40 text-xs text-red-200">
                  {errorMsg}
                </div>
              )}
              <Button type="submit" variant="gold" className="w-full py-3" disabled={submitting}>
                {submitting ? 'กำลังสร้างกระดาษ...' : 'รับกระดาษบิงโกเลย!'}
              </Button>
            </form>
          </Card>
        ) : (
          <>
            {/* New round alert */}
            {!roundActive && (
              <Card className="border-amber-400/50 bg-amber-950/50 p-4 flex items-center justify-between gap-3">
                <div className="text-xs text-amber-100">
                  ผู้จัดงานเริ่มบิงโกรอบใหม่แล้ว กดรับกระดาษใบใหม่เพื่อเล่นต่อ!
                </div>
                <Button size="sm" variant="gold" onClick={handleRejoinNewRound} disabled={submitting}>
                  <RefreshCw className="w-3.5 h-3.5" />
                  รับใบใหม่
                </Button>
              </Card>
            )}

            {/* Player & Live Last Called Number */}
            <Card className="p-4 flex items-center justify-between gap-3 border-[#D6B45C]/30">
              <div className="min-w-0">
                <div className="text-xs text-[#D6B45C] font-semibold">ผู้เล่น</div>
                <div className="font-bold text-base text-[#F5F1E7] truncate">{player.name}</div>
                <div className="text-[11px] text-[#F5F1E7]/60">{player.department}</div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-[#F5F1E7]/55">
                    เลขล่าสุด
                  </div>
                  <div className="text-xs text-[#D6B45C]">
                    ออกแล้ว {bingoState?.calledNumbers.length ?? 0}/75
                  </div>
                </div>
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#F2D98D] to-[#B68F33] text-[#111714] flex flex-col items-center justify-center font-extrabold shadow-lg border-2 border-[#FFF3C4]">
                  <span className="text-sm leading-none">
                    {getBingoPrefix(bingoState?.lastCalledNumber ?? null)}
                  </span>
                </div>
              </div>
            </Card>

            {/* Recent Called Numbers Strip */}
            {(bingoState?.calledNumbers.length ?? 0) > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <span className="text-[11px] text-[#F5F1E7]/55 shrink-0 mr-1">ล่าสุด:</span>
                {[...(bingoState?.calledNumbers ?? [])]
                  .reverse()
                  .slice(0, 10)
                  .map((num, idx) => (
                    <span
                      key={num}
                      className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                        idx === 0
                          ? 'bg-[#D6B45C] text-[#111714] border-[#FFF3C4]'
                          : 'bg-[#0B1411]/80 text-[#F5F1E7]/85 border-[#D6B45C]/25'
                      }`}
                    >
                      {getBingoPrefix(num)}
                    </span>
                  ))}
              </div>
            )}

            {/* 5x5 Personal Bingo Card */}
            <Card className="p-3.5 border-2 border-[#D6B45C]/45">
              {/* B I N G O Header */}
              <div className="grid grid-cols-5 gap-2 mb-2">
                {BINGO_LETTERS.map((letter) => (
                  <div
                    key={letter}
                    className="h-9 rounded-xl bg-gradient-to-b from-[#D6B45C] to-[#A67E26] text-[#111714] font-extrabold text-lg flex items-center justify-center shadow"
                  >
                    {letter}
                  </div>
                ))}
              </div>

              {/* 5x5 Cells */}
              <div className="grid grid-cols-5 gap-2">
                {player.card.map((row, rIdx) =>
                  row.map((num, cIdx) => {
                    const isFree = num === 0;
                    const isCalled = isFree || calledSet.has(num);
                    const isMarked = isFree || markedSet.has(num);

                    return (
                      <button
                        key={`${rIdx}-${cIdx}`}
                        type="button"
                        onClick={() => handleTapCell(num)}
                        disabled={isFree || !roundActive}
                        className={`relative aspect-square rounded-xl border font-extrabold text-lg flex flex-col items-center justify-center transition-all cursor-pointer active:scale-95 ${
                          isFree
                            ? 'bg-[#D6B45C]/25 border-[#D6B45C] text-[#FFF3C4]'
                            : isMarked && isCalled
                            ? 'bg-gradient-to-br from-[#D6B45C] to-[#B68F33] border-[#FFF3C4] text-[#111714] shadow-[0_0_15px_rgba(214,180,92,0.5)]'
                            : isMarked
                            ? 'bg-[#0F5B46] border-[#D6B45C] text-[#F5F1E7]'
                            : isCalled
                            ? 'bg-[#0B2921] border-[#D6B45C] text-[#F2D98D] ring-2 ring-[#D6B45C]/60 animate-pulse'
                            : 'bg-[#0B1411] border-white/15 text-[#F5F1E7]'
                        }`}
                      >
                        {isFree ? (
                          <>
                            <Star className="w-5 h-5 fill-[#D6B45C] text-[#D6B45C]" />
                            <span className="text-[9px] font-bold mt-0.5">FREE</span>
                          </>
                        ) : (
                          <span>{num}</span>
                        )}
                      </button>
                    );
                  }),
                )}
              </div>

              <p className="text-[11px] text-center text-[#F5F1E7]/55 mt-3">
                แตะที่ตัวเลขเพื่อปั๊มตรา (เลขที่ออกแล้วจะมีกรอบสีทองกระพริบเตือน)
              </p>
            </Card>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-950/75 border border-red-400/40 text-xs text-red-200 text-center">
                {errorMsg}
              </div>
            )}

            {/* Claim BINGO Button */}
            {player.hasBingo ? (
              <div className="p-4 rounded-2xl bg-gradient-to-r from-[#C8A143] via-[#F2D98D] to-[#C8A143] text-[#111714] text-center font-extrabold shadow-xl flex items-center justify-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                BINGO! แจ้งผลผู้จัดงานเรียบร้อยแล้ว 🎉
              </div>
            ) : (
              <Button
                type="button"
                variant={isBingoReady ? 'gold' : 'outline'}
                size="lg"
                className={`w-full py-4 text-base ${isBingoReady ? 'animate-bounce' : ''}`}
                disabled={!roundActive || submitting}
                onClick={handleClaimBingo}
              >
                <Award className="w-5 h-5" />
                {isBingoReady ? 'BINGO!! กดยืนยันรับรางวัลเลย!' : 'แจ้ง BINGO! (เมื่อครบ 5 ช่องเรียง)'}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
