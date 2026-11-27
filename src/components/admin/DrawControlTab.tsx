import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Gift,
  Play,
  RotateCcw,
  Sparkles,
  Users,
} from 'lucide-react';
import { Badge, Button, Card, Modal, Select, ToggleSwitch } from '../ui/Primitives';
import { useLuckyDraw } from '../../context/useLuckyDraw';
import { api } from '../../lib/api';
import { DRAW_STYLE_OPTIONS } from '../../lib/drawStyles';
import type { DrawStyle } from '../../types/luckyDraw';

export function DrawControlTab({ onNotify }: { onNotify: (msg: string, type?: 'ok' | 'err') => void }) {
  const { state, activePrize, eligibleParticipants, departments } = useLuckyDraw();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [resetAllOpen, setResetAllOpen] = useState(false);
  const [starting, setStarting] = useState(false);

  const prizes = useMemo(() => state?.prizes ?? [], [state?.prizes]);
  const drawState = state?.drawState;

  const selectedPrizeIds = useMemo(() => {
    if (!drawState) return [];
    if (drawState.selectedPrizeIds.length > 0) return drawState.selectedPrizeIds;
    return prizes.filter((p) => p.isActive).map((p) => p.id);
  }, [drawState, prizes]);

  const includedPrizes = useMemo(
    () => prizes.filter((p) => p.isActive && selectedPrizeIds.includes(p.id)),
    [prizes, selectedPrizeIds],
  );

  if (!state || !drawState) return null;

  const isSpinning = drawState.status === 'spinning';
  const isCelebrating = drawState.status === 'celebrating';

  const updateConfig = async (
    patch: Partial<{
      activePrizeId: string | null;
      selectedPrizeIds: string[];
      winnerCountPerDraw: number;
      eligibleGroup: string;
      preventRepeatWinners: boolean;
    }>,
  ) => {
    try {
      await api.updateDrawConfig(patch);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'อัปเดตการตั้งค่าไม่สำเร็จ', 'err');
    }
  };

  const togglePrizeInSelection = (prizeId: string) => {
    const exists = selectedPrizeIds.includes(prizeId);
    const next = exists
      ? selectedPrizeIds.filter((id) => id !== prizeId)
      : [...selectedPrizeIds, prizeId];

    let nextActive = drawState.activePrizeId;
    if (exists && drawState.activePrizeId === prizeId) {
      const candidate = prizes.find((p) => next.includes(p.id) && p.isActive && p.remainingQty > 0);
      nextActive = candidate?.id ?? null;
    } else if (!exists && !drawState.activePrizeId) {
      nextActive = prizeId;
    }
    updateConfig({ selectedPrizeIds: next, activePrizeId: nextActive });
  };

  const handleConfirmStart = async () => {
    if (isSpinning || starting) return;
    setStarting(true);
    try {
      await api.adminStartDraw({
        prizeId: activePrize?.id,
        winnerCount: drawState.winnerCountPerDraw,
        eligibleGroup: drawState.eligibleGroup,
        preventRepeatWinners: drawState.preventRepeatWinners,
      });
      setConfirmOpen(false);
      onNotify('ส่งสัญญาณเริ่มสุ่มรางวัลไปยัง Main Display แล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ไม่สามารถเริ่มจับสลากได้', 'err');
    } finally {
      setStarting(false);
    }
  };

  const handleResetDisplay = async () => {
    try {
      await api.resetDisplay();
      onNotify('รีเซ็ตหน้าจอแสดงผลกลับสู่สถานะพร้อมจับสลาก');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ไม่สามารถรีเซ็ตได้', 'err');
    }
  };

  const maxWinnersThisRound = activePrize
    ? Math.max(1, Math.min(20, activePrize.remainingQty, eligibleParticipants.length || 1))
    : 1;

  const readyToDraw =
    !isSpinning &&
    Boolean(activePrize) &&
    (activePrize?.isActive ?? false) &&
    (activePrize?.remainingQty ?? 0) > 0 &&
    eligibleParticipants.length > 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: Prize Selection & Draw Parameters */}
        <div className="xl:col-span-7 space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-semibold text-[#F5F1E7]">
                  1. เลือกของรางวัลที่จะนำมาจับสลาก
                </h3>
                <p className="text-xs text-[#F5F1E7]/55">
                  ติ๊กเลือกรางวัลที่เปิดให้สุ่มในรอบงาน และคลิกเลือกเป้าหมายที่จะจับในรอบนี้
                </p>
              </div>
              <Badge variant="gold">{includedPrizes.length} รายการในคิว</Badge>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {prizes.map((p) => {
                const isSelectedQueue = selectedPrizeIds.includes(p.id);
                const isActiveTarget = activePrize?.id === p.id;
                const exhausted = p.remainingQty <= 0;

                return (
                  <div
                    key={p.id}
                    className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      isActiveTarget
                        ? 'bg-[#0F5B46]/35 border-[#D6B45C] shadow-md'
                        : 'bg-[#0B1411]/70 border-white/10 hover:border-[#D6B45C]/35'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isSelectedQueue}
                        onChange={() => togglePrizeInSelection(p.id)}
                        disabled={isSpinning || !p.isActive}
                        className="w-4 h-4 accent-[#D6B45C] cursor-pointer"
                        title="รวมในรายการจับสลาก"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm text-[#F5F1E7] truncate">
                            {p.name}
                          </span>
                          {!p.isActive && <Badge variant="muted">ปิดใช้งาน</Badge>}
                          {exhausted && <Badge variant="danger">หมดแล้ว</Badge>}
                        </div>
                        <div className="text-xs text-[#F5F1E7]/60 mt-0.5">
                          คงเหลือ {p.remainingQty} / {p.totalQty} ชิ้น
                          {p.valueText ? ` • มูลค่า ${p.valueText}` : ''}
                        </div>
                      </div>
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant={isActiveTarget ? 'gold' : 'outline'}
                      disabled={isSpinning || !p.isActive || exhausted || !isSelectedQueue}
                      onClick={() => updateConfig({ activePrizeId: p.id })}
                    >
                      {isActiveTarget ? 'กำลังเลือก' : 'เลือกรางวัลนี้'}
                    </Button>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="space-y-5">
            <h3 className="text-base font-semibold text-[#F5F1E7]">
              2. ตั้งค่าเงื่อนไขการจับสลาก
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#D6B45C] mb-1.5">
                  จำนวนผู้ชนะต่อการจับ 1 ครั้ง
                </label>
                <Select
                  value={Math.min(drawState.winnerCountPerDraw, maxWinnersThisRound)}
                  disabled={isSpinning}
                  onChange={(e) => updateConfig({ winnerCountPerDraw: Number(e.target.value) })}
                >
                  {Array.from({ length: Math.min(10, maxWinnersThisRound) }, (_, i) => i + 1).map(
                    (num) => (
                      <option key={num} value={num}>
                        {num} ท่าน
                      </option>
                    ),
                  )}
                </Select>
              </div>

              <div>
                <label className="block text-xs text-[#D6B45C] mb-1.5">
                  กลุ่มผู้มีสิทธิ์เข้าร่วม
                </label>
                <Select
                  value={drawState.eligibleGroup}
                  disabled={isSpinning}
                  onChange={(e) => updateConfig({ eligibleGroup: e.target.value })}
                >
                  <option value="ALL">ทุกแผนก / ทั้งหมด</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      เฉพาะแผนก {d}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="pt-2 border-t border-white/10">
              <ToggleSwitch
                checked={drawState.preventRepeatWinners}
                onChange={(val) => updateConfig({ preventRepeatWinners: val })}
                label="ป้องกันผู้ชนะได้รับรางวัลซ้ำ"
                description="เมื่อเปิดใช้งาน ผู้ที่เคยได้รับรางวัลแล้วจะถูกตัดออกจากรายชื่อสุ่มในรอบถัดไป"
              />
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2.5">
              <div>
                <div className="text-sm font-medium text-[#F5F1E7]">
                  รูปแบบวงล้อ / วิธีสุ่มบนหน้า Main Display
                </div>
                <div className="text-xs text-[#F5F1E7]/55">
                  เลือกได้ 8 รูปแบบ ซิงค์ไปยังหน้าจอหลักทันที
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DRAW_STYLE_OPTIONS.map((opt) => {
                  const active = (state.settings.drawStyle || 'wheel') === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={isSpinning}
                      onClick={async () => {
                        try {
                          await api.updateSettings({ drawStyle: opt.id as DrawStyle });
                          onNotify(`เปลี่ยนรูปแบบหน้าจอเป็น "${opt.label}" แล้ว`);
                        } catch (err) {
                          onNotify(err instanceof Error ? err.message : 'เปลี่ยนรูปแบบไม่สำเร็จ', 'err');
                        }
                      }}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer disabled:opacity-50 ${
                        active
                          ? 'bg-[#D6B45C]/20 border-[#D6B45C] text-[#F5F1E7]'
                          : 'bg-[#0B1411]/70 border-white/10 hover:border-[#D6B45C]/40 text-[#F5F1E7]/80'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#D6B45C]">{opt.label}</div>
                      <div className="text-[11px] text-[#F5F1E7]/60 mt-0.5">{opt.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>

        {/* Right: Live Control Console & Trigger */}
        <div className="xl:col-span-5 space-y-6">
          <Card className="border-[#D6B45C]/35 bg-gradient-to-b from-[#0F5B46]/25 to-[#0B1411]">
            <div className="flex items-center justify-between mb-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#D6B45C]">
                <Sparkles className="w-4 h-4" />
                Live Stage Control
              </span>
              <Badge
                variant={
                  isSpinning ? 'gold' : isCelebrating ? 'emerald' : 'muted'
                }
              >
                {isSpinning
                  ? 'กำลังหมุนวงล้อ'
                  : isCelebrating
                  ? 'กำลังประกาศผล'
                  : 'พร้อมจับสลาก'}
              </Badge>
            </div>

            <div className="p-4 rounded-2xl bg-[#0B1411]/85 border border-[#D6B45C]/20 space-y-3 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#0F5B46]/50 flex items-center justify-center shrink-0">
                  <Gift className="w-5 h-5 text-[#D6B45C]" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-[#F5F1E7]/55">รางวัลที่แสดงบน Main Display</div>
                  <div className="font-semibold text-[#F5F1E7] truncate">
                    {activePrize ? activePrize.name : 'ยังไม่ได้เลือกรางวัล'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/10">
                <div className="p-3 rounded-xl bg-white/[0.03]">
                  <div className="text-xs text-[#F5F1E7]/55 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-[#D6B45C]" />
                    ผู้มีสิทธิ์ก่อนเริ่มจับ
                  </div>
                  <div className="text-2xl font-bold text-[#F5F1E7] mt-1 tabular-nums">
                    {eligibleParticipants.length} คน
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-white/[0.03]">
                  <div className="text-xs text-[#F5F1E7]/55">รางวัลคงเหลือ</div>
                  <div className="text-2xl font-bold text-[#D6B45C] mt-1 tabular-nums">
                    {activePrize ? activePrize.remainingQty : 0} ชิ้น
                  </div>
                </div>
              </div>
            </div>

            {eligibleParticipants.length === 0 && (
              <div className="mb-4 p-3 rounded-xl bg-amber-950/60 border border-amber-500/35 text-xs text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                ไม่มีผู้เข้าร่วมที่มีสิทธิ์ในเงื่อนไขที่เลือก กรุณาเปลี่ยนกลุ่มหรือเปิดรับผู้ชนะซ้ำ
              </div>
            )}

            <div className="space-y-3">
              <Button
                type="button"
                variant="gold"
                size="lg"
                className="w-full py-4 text-base"
                disabled={!readyToDraw}
                onClick={() => setConfirmOpen(true)}
              >
                <Play className="w-5 h-5 fill-[#111714]" />
                {isSpinning ? 'กำลังหมุนวงล้อบนจอหลัก...' : 'เริ่มจับสลากบนหน้าจอหลัก'}
              </Button>

              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetDisplay}
                  disabled={isSpinning || drawState.status === 'idle'}
                >
                  <RotateCcw className="w-4 h-4" />
                  ปิดหน้าต่างผลลัพธ์
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
                >
                  <ExternalLink className="w-4 h-4" />
                  เปิด Main Display
                </Button>
              </div>

              <Button
                type="button"
                variant="danger"
                size="sm"
                className="w-full"
                disabled={isSpinning}
                onClick={() => setResetAllOpen(true)}
              >
                <RotateCcw className="w-4 h-4" />
                รีเซ็ตเริ่มรอบใหม่ทั้งหมด (คืนรางวัล & ล้างผลเดิม)
              </Button>
            </div>
          </Card>

          {isCelebrating && drawState.batchWinners.length > 0 && (
            <Card className="border-emerald-500/40 bg-emerald-950/30">
              <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold mb-3">
                <CheckCircle2 className="w-4 h-4" />
                บันทึกผู้โชคดีรอบล่าสุดแล้ว
              </div>
              <div className="space-y-2">
                {drawState.batchWinners.map((w) => (
                  <div
                    key={w.id}
                    className="p-2.5 rounded-xl bg-[#0B1411]/75 flex items-center justify-between text-sm"
                  >
                    <span className="font-semibold text-[#F5F1E7]">{w.participantName}</span>
                    <Badge variant="gold">{w.department}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="ยืนยันการเริ่มจับสลาก"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#F5F1E7]/80">
            ระบบจะส่งคำสั่งหมุนวงล้อไปยังหน้าจอ <strong className="text-[#D6B45C]">Main Display</strong> แบบ Real-time และบันทึกผู้โชคดีอัตโนมัติ
          </p>

          <div className="p-4 rounded-xl bg-[#0B1411] border border-[#D6B45C]/25 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#F5F1E7]/60">รางวัล:</span>
              <span className="font-semibold text-[#D6B45C]">{activePrize?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F5F1E7]/60">จำนวนผู้ชนะที่จะสุ่ม:</span>
              <span className="font-semibold text-[#F5F1E7]">
                {Math.min(drawState.winnerCountPerDraw, maxWinnersThisRound)} ท่าน
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F5F1E7]/60">กลุ่มผู้มีสิทธิ์:</span>
              <span className="font-semibold text-[#F5F1E7]">
                {drawState.eligibleGroup === 'ALL' ? 'ทั้งหมด' : drawState.eligibleGroup} (
                {eligibleParticipants.length} คน)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#F5F1E7]/60">ป้องกันรับรางวัลซ้ำ:</span>
              <span className="font-semibold text-[#F5F1E7]">
                {drawState.preventRepeatWinners ? 'เปิดใช้งาน' : 'อนุญาตให้ซ้ำได้'}
              </span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setConfirmOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="button" variant="gold" onClick={handleConfirmStart} disabled={starting}>
              <Play className="w-4 h-4 fill-[#111714]" />
              {starting ? 'กำลังเริ่ม...' : 'ยืนยันและเริ่มหมุนวงล้อ'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Full Event Reset Confirmation Modal */}
      <Modal
        open={resetAllOpen}
        onClose={() => setResetAllOpen(false)}
        title="ยืนยันการรีเซ็ตเริ่มรอบใหม่ทั้งหมด"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#F5F1E7]/80">
            ต้องการรีเซ็ตผลการจับสลากทั้งหมดเพื่อเริ่มเล่นรอบใหม่ใช่หรือไม่? (รายชื่อผู้เข้าร่วมและของรางวัลจะยังอยู่ครบถ้วน)
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setResetAllOpen(false)}>
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={starting}
              onClick={async () => {
                setStarting(true);
                try {
                  await api.resetFullEvent();
                  setResetAllOpen(false);
                  onNotify('รีเซ็ตระบบกลับสู่รอบใหม่เรียบร้อยแล้ว');
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'รีเซ็ตไม่สำเร็จ', 'err');
                } finally {
                  setStarting(false);
                }
              }}
            >
              <RotateCcw className="w-4 h-4" />
              ยืนยันรีเซ็ตทั้งหมด
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

