import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Play,
  QrCode,
  RefreshCw,
  Timer,
  Trophy,
  Users,
} from 'lucide-react';
import { useLuckyDraw } from '../../context/useLuckyDraw';
import { api } from '../../lib/api';
import type { BingoPlayer } from '../../types/luckyDraw';
import { QrCodeBox } from '../QrCodeBox';
import { Badge, Button, Card, Input, Modal } from '../ui/Primitives';

export function BingoTab({ onNotify }: { onNotify: (msg: string, type?: 'ok' | 'err') => void }) {
  const { state } = useLuckyDraw();
  const [players, setPlayers] = useState<BingoPlayer[]>([]);
  const [calling, setCalling] = useState(false);
  const [autoIntervalSec, setAutoIntervalSec] = useState<number>(0);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [customJoinUrl, setCustomJoinUrl] = useState('');

  const bingoState = state?.bingoState;

  useEffect(() => {
    let cancelled = false;
    api
      .adminGetBingoPlayers()
      .then((res) => {
        if (!cancelled) setPlayers(res.players);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, [bingoState?.playersCount, bingoState?.bingoWinners.length, bingoState?.roundId]);

  const handleCallNext = useCallback(async () => {
    if (calling) return;
    setCalling(true);
    try {
      const res = await api.adminCallBingo();
      onNotify(`ออกหมายเลขบิงโก: ${res.number}`);
    } catch (err) {
      setAutoIntervalSec(0);
      onNotify(err instanceof Error ? err.message : 'ออกเลขไม่สำเร็จ', 'err');
    } finally {
      setCalling(false);
    }
  }, [calling, onNotify]);

  useEffect(() => {
    if (autoIntervalSec <= 0) return;
    const id = setInterval(() => {
      void handleCallNext();
    }, autoIntervalSec * 1000);
    return () => clearInterval(id);
  }, [autoIntervalSec, handleCallNext]);

  const handleResetRound = async () => {
    setAutoIntervalSec(0);
    try {
      await api.adminResetBingo();
      setResetConfirmOpen(false);
      onNotify('เริ่มบิงโกรอบใหม่เรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'รีเซ็ตไม่สำเร็จ', 'err');
    }
  };

  const handleSwitchDisplayToBingo = async () => {
    try {
      await api.updateSettings({ drawStyle: 'bingo_live' });
      onNotify('เปลี่ยนหน้า Main Display เป็นกระดานบิงโกสดแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'สลับหน้าไม่สำเร็จ', 'err');
    }
  };

  const defaultJoinUrl = useMemo(() => {
    if (typeof window === 'undefined') return '/bingo';
    const isLocal =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocal && bingoState?.lanUrls.length) {
      return bingoState.lanUrls[0];
    }
    return `${window.location.origin}/bingo`;
  }, [bingoState?.lanUrls]);

  const effectiveJoinUrl = customJoinUrl.trim() || defaultJoinUrl;

  if (!bingoState) return null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Host Controls & Called Numbers */}
        <div className="xl:col-span-7 space-y-6">
          <Card className="space-y-5 border-[#D6B45C]/35">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-[#F5F1E7]">
                  ควบคุมเกมบิงโกปาร์ตี้ (1–75)
                </h3>
                <p className="text-xs text-[#F5F1E7]/55">
                  ผู้ร่วมงานสแกน QR เพื่อรับกระดาษส่วนตัว และระบบตรวจผล BINGO อัตโนมัติ
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={handleSwitchDisplayToBingo}>
                <ExternalLink className="w-4 h-4 text-[#D6B45C]" />
                แสดงบน Main Display
              </Button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-[#0B1411] border border-white/10">
                <div className="text-xs text-[#F5F1E7]/55">เลขล่าสุด</div>
                <div className="text-3xl font-black text-[#D6B45C] mt-1">
                  {bingoState.lastCalledNumber ?? '—'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B1411] border border-white/10">
                <div className="text-xs text-[#F5F1E7]/55">ออกแล้ว</div>
                <div className="text-3xl font-bold text-[#F5F1E7] mt-1 tabular-nums">
                  {bingoState.calledNumbers.length}/75
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#0B1411] border border-white/10">
                <div className="text-xs text-[#F5F1E7]/55">ผู้เล่นเข้าร่วม</div>
                <div className="text-3xl font-bold text-emerald-300 mt-1 tabular-nums">
                  {bingoState.playersCount}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="gold"
                size="lg"
                onClick={handleCallNext}
                disabled={calling || bingoState.calledNumbers.length >= 75}
                className="flex-1 min-w-[200px]"
              >
                <Play className="w-5 h-5 fill-[#111714]" />
                {calling ? 'กำลังออกเลข...' : 'ออกเลขบิงโกถัดไป'}
              </Button>

              <Button
                type="button"
                variant={autoIntervalSec > 0 ? 'primary' : 'outline'}
                onClick={() => setAutoIntervalSec((s) => (s === 0 ? 5 : 0))}
              >
                <Timer className="w-4 h-4 text-[#D6B45C]" />
                {autoIntervalSec > 0 ? 'หยุด Auto (ทุก 5 วิ)' : 'Auto ทุก 5 วินาที'}
              </Button>

              <Button type="button" variant="danger" onClick={() => setResetConfirmOpen(true)}>
                <RefreshCw className="w-4 h-4" />
                เริ่มรอบใหม่
              </Button>
            </div>

            {/* Called Numbers Chips */}
            {bingoState.calledNumbers.length > 0 && (
              <div className="pt-3 border-t border-white/10">
                <div className="text-xs text-[#D6B45C] mb-2">ลำดับเลขที่ออกแล้ว</div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto">
                  {[...bingoState.calledNumbers].reverse().map((num, idx) => (
                    <span
                      key={num}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        idx === 0
                          ? 'bg-[#D6B45C] text-[#111714]'
                          : 'bg-[#0F5B46]/50 text-[#F5F1E7] border border-[#D6B45C]/25'
                      }`}
                    >
                      {num}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {/* Joined Players Table */}
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#D6B45C]" />
                <h4 className="text-base font-semibold text-[#F5F1E7]">
                  ผู้เล่นที่สแกนเข้าร่วม ({players.length} คน)
                </h4>
              </div>
              <Badge variant="gold">BINGO: {bingoState.bingoWinners.length}</Badge>
            </div>

            {players.length === 0 ? (
              <div className="py-8 text-center text-sm text-[#F5F1E7]/45">
                ยังไม่มีผู้เล่นสแกนเข้าร่วมในรอบนี้
              </div>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {players.map((p) => (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                      p.hasBingo
                        ? 'bg-[#D6B45C]/15 border-[#D6B45C]'
                        : 'bg-[#0B1411]/70 border-white/10'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-sm text-[#F5F1E7] flex items-center gap-2">
                        {p.name}
                        {p.hasBingo && <Trophy className="w-4 h-4 text-[#D6B45C]" />}
                      </div>
                      <div className="text-xs text-[#F5F1E7]/55">{p.department}</div>
                    </div>
                    {p.hasBingo ? (
                      <Badge variant="gold">
                        <CheckCircle2 className="w-3 h-3" />
                        BINGO!
                      </Badge>
                    ) : (
                      <Badge variant="emerald">กำลังลุ้น</Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right: QR Code for Guests */}
        <div className="xl:col-span-5">
          <Card className="flex flex-col items-center text-center space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#D6B45C]">
              <QrCode className="w-4 h-4" />
              QR Code สำหรับให้ผู้ร่วมงานสแกนรับกระดาษ
            </div>

            <QrCodeBox value={effectiveJoinUrl} size={230} />

            <div className="w-full space-y-2 text-left">
              <label className="block text-xs text-[#F5F1E7]/70">
                ลิงก์เข้าร่วม (ปรับแก้ได้หากใช้ Domain หรือ IP อื่น)
              </label>
              <Input
                value={customJoinUrl}
                onChange={(e) => setCustomJoinUrl(e.target.value)}
                placeholder={defaultJoinUrl}
              />
              {bingoState.lanUrls.length > 0 && (
                <div className="text-[11px] text-[#F5F1E7]/55">
                  LAN URL ที่ตรวจพบ: <code className="text-[#D6B45C]">{bingoState.lanUrls[0]}</code>
                </div>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={() => window.open('/bingo', '_blank', 'noopener,noreferrer')}
              className="w-full"
            >
              <ExternalLink className="w-4 h-4 text-[#D6B45C]" />
              เปิดหน้ากระดาษผู้เล่น (/bingo) เพื่อทดสอบ
            </Button>
          </Card>
        </div>
      </div>

      <Modal
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title="ยืนยันเริ่มเกมบิงโกรอบใหม่"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#F5F1E7]/80">
            การเริ่มรอบใหม่จะล้างตัวเลขที่ออกแล้วทั้งหมด ผู้เล่นในมือถือสามารถกดรับกระดาษใบใหม่ได้ทันที
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setResetConfirmOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="button" variant="danger" onClick={handleResetRound}>
              ยืนยันเริ่มรอบใหม่
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
