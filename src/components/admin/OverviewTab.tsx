import { useMemo, useState } from 'react';
import {
  Award,
  Disc3,
  ExternalLink,
  Gift,
  PackageCheck,
  PlayCircle,
  QrCode,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge, Button, Card, Modal, Select } from '../ui/Primitives';
import { useLuckyDraw } from '../../context/useLuckyDraw';
import { api } from '../../lib/api';
import { DRAW_STYLE_OPTIONS } from '../../lib/drawStyles';
import { formatThaiDateTime } from '../../lib/utils';
import type { DrawStyle } from '../../types/luckyDraw';

type AdminTabId = 'overview' | 'participants' | 'prizes' | 'draw' | 'bingo' | 'winners' | 'settings';

export function OverviewTab({
  onNavigateTab,
  onNotify,
}: {
  onNavigateTab?: (tab: AdminTabId) => void;
  onNotify?: (msg: string, type?: 'ok' | 'err') => void;
}) {
  const { state, activePrize, eligibleParticipants } = useLuckyDraw();
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const stats = useMemo(() => {
    if (!state) {
      return {
        totalParticipants: 0,
        totalPrizesQty: 0,
        remainingPrizesQty: 0,
        totalWinners: 0,
      };
    }
    const totalPrizesQty = state.prizes.reduce((acc, p) => acc + p.totalQty, 0);
    const remainingPrizesQty = state.prizes.reduce((acc, p) => acc + p.remainingQty, 0);
    return {
      totalParticipants: state.participants.length,
      totalPrizesQty,
      remainingPrizesQty,
      totalWinners: state.winners.length,
    };
  }, [state]);

  const chartData = useMemo(() => {
    if (!state) return [];
    return state.prizes.map((p) => ({
      name: p.name.length > 16 ? `${p.name.slice(0, 15)}…` : p.name,
      มอบแล้ว: p.totalQty - p.remainingQty,
      คงเหลือ: p.remainingQty,
    }));
  }, [state]);

  if (!state) return null;

  const isSpinning = state.drawState.status === 'spinning';
  const activePrizes = state.prizes.filter((p) => p.isActive && p.remainingQty > 0);

  const cards = [
    {
      label: 'ผู้เข้าร่วมทั้งหมด',
      value: stats.totalParticipants,
      sub: `มีสิทธิ์ลุ้นรอบนี้ ${eligibleParticipants.length} คน`,
      icon: Users,
      accent: 'text-emerald-300',
    },
    {
      label: 'จำนวนรางวัลทั้งหมด',
      value: stats.totalPrizesQty,
      sub: `${state.prizes.length} รายการรางวัล`,
      icon: Gift,
      accent: 'text-[#D6B45C]',
    },
    {
      label: 'รางวัลที่ยังเหลือ',
      value: stats.remainingPrizesQty,
      sub: `พร้อมจับสลาก`,
      icon: PackageCheck,
      accent: 'text-amber-300',
    },
    {
      label: 'ผู้ได้รับรางวัลแล้ว',
      value: stats.totalWinners,
      sub: 'บันทึกผลเรียบร้อย',
      icon: Trophy,
      accent: 'text-[#F2D583]',
    },
  ];

  const handleQuickStyleChange = async (style: DrawStyle) => {
    try {
      await api.updateSettings({ drawStyle: style });
      const label = DRAW_STYLE_OPTIONS.find((o) => o.id === style)?.label || style;
      onNotify?.(`เปลี่ยนรูปแบบการสุ่มเป็น "${label}" แล้ว`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'เปลี่ยนรูปแบบไม่สำเร็จ', 'err');
    }
  };

  const handleQuickPrizeChange = async (prizeId: string) => {
    try {
      const selected = state.drawState.selectedPrizeIds.includes(prizeId)
        ? state.drawState.selectedPrizeIds
        : [...state.drawState.selectedPrizeIds, prizeId];
      await api.updateDrawConfig({ activePrizeId: prizeId, selectedPrizeIds: selected });
      const prize = state.prizes.find((p) => p.id === prizeId);
      onNotify?.(`เลือกรางวัล "${prize?.name || ''}" ขึ้นหน้า Display แล้ว`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'เลือกรางวัลไม่สำเร็จ', 'err');
    }
  };

  return (
    <div className="space-y-6">
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Card key={c.label} className="relative overflow-hidden">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-medium text-[#F5F1E7]/60">{c.label}</div>
                  <div className="text-3xl font-bold text-[#F5F1E7] mt-2 tabular-nums">
                    {c.value}
                  </div>
                  <div className="text-xs text-[#D6B45C]/80 mt-1.5">{c.sub}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#0F5B46]/40 border border-[#D6B45C]/20">
                  <Icon className={`w-5 h-5 ${c.accent}`} />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Quick Selectors & Shortcuts right on Admin Home */}
      <Card className="border-[#D6B45C]/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Disc3 className="w-5 h-5 text-[#D6B45C]" />
            <div>
              <h3 className="text-base font-semibold text-[#F5F1E7]">
                ตั้งค่าและเลือกด่วนสำหรับเวทีจับสลาก
              </h3>
              <p className="text-xs text-[#F5F1E7]/55">
                เลือกรางวัล รูปแบบการสุ่ม (21 แบบ) หรือเข้าเมนูจัดการได้ทันทีจากหน้าแรก
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isSpinning}
              onClick={() => setResetOpen(true)}
            >
              <RotateCcw className="w-4 h-4" />
              รีเซ็ตเริ่มรอบใหม่ทั้งหมด
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
            >
              <ExternalLink className="w-4 h-4 text-[#D6B45C]" />
              เปิด Main Display
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#D6B45C] mb-1.5">
              รางวัลที่กำลังแสดงบนหน้า Display
            </label>
            <Select
              value={activePrize?.id || ''}
              disabled={isSpinning || activePrizes.length === 0}
              onChange={(e) => handleQuickPrizeChange(e.target.value)}
            >
              {activePrizes.length === 0 ? (
                <option value="">ไม่มีรางวัลที่เหลืออยู่</option>
              ) : (
                activePrizes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (เหลือ {p.remainingQty}/{p.totalQty})
                  </option>
                ))
              )}
            </Select>
          </div>

          <div>
            <label className="block text-xs text-[#D6B45C] mb-1.5">
              รูปแบบวงล้อ / วิธีสุ่ม (21 รูปแบบ)
            </label>
            <Select
              value={state.settings.drawStyle || 'wheel'}
              disabled={isSpinning}
              onChange={(e) => handleQuickStyleChange(e.target.value as DrawStyle)}
            >
              {DRAW_STYLE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {onNavigateTab && (
          <div className="flex flex-wrap gap-2.5 pt-2 border-t border-white/10">
            <Button type="button" variant="primary" size="sm" onClick={() => onNavigateTab('participants')}>
              <Users className="w-4 h-4 text-[#D6B45C]" />
              เพิ่ม/จัดการรายชื่อ
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={() => onNavigateTab('prizes')}>
              <Gift className="w-4 h-4 text-[#D6B45C]" />
              เพิ่ม/จัดการของรางวัล
            </Button>
            <Button type="button" variant="gold" size="sm" onClick={() => onNavigateTab('draw')}>
              <PlayCircle className="w-4 h-4" />
              ควบคุมการจับสลาก
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => onNavigateTab('bingo')}>
              <QrCode className="w-4 h-4 text-[#D6B45C]" />
              กระดานบิงโก (QR)
            </Button>
          </div>
        )}
      </Card>

      {/* Chart & Recent Winners */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-[#F5F1E7]">สถิติการมอบรางวัล</h3>
              <p className="text-xs text-[#F5F1E7]/55">เปรียบเทียบจำนวนรางวัลที่มอบแล้วกับคงเหลือ</p>
            </div>
            <Badge variant="emerald">Live Data</Badge>
          </div>
          <div className="h-72 w-full">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-[#F5F1E7]/45">
                ยังไม่มีข้อมูลรางวัล
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(214,180,92,0.12)" />
                  <XAxis dataKey="name" stroke="#F5F1E799" fontSize={11} />
                  <YAxis stroke="#F5F1E799" fontSize={11} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0B1411',
                      border: '1px solid rgba(214,180,92,0.35)',
                      borderRadius: '12px',
                      color: '#F5F1E7',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="มอบแล้ว" stackId="a" fill="#D6B45C" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="คงเหลือ" stackId="a" fill="#0F5B46" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D6B45C]" />
              <h3 className="text-base font-semibold text-[#F5F1E7]">กิจกรรมจับสลากล่าสุด</h3>
            </div>
            <span className="text-xs text-[#F5F1E7]/50">{state.winners.length} รายการ</span>
          </div>

          {state.winners.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center text-sm text-[#F5F1E7]/45">
              <Award className="w-10 h-10 mb-2 opacity-30" />
              ยังไม่มีการจับสลาก เริ่มจับสลากได้ที่เมนู ควบคุมการจับสลาก
            </div>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {state.winners.slice(0, 8).map((w) => (
                <div
                  key={w.id}
                  className="p-3 rounded-xl bg-[#0B1411]/75 border border-[#D6B45C]/15 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#F5F1E7] truncate">
                      {w.participantName}
                    </div>
                    <div className="text-xs text-[#D6B45C] truncate">{w.prizeName}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <Badge variant="muted">{w.department}</Badge>
                    <div className="text-[10px] text-[#F5F1E7]/45 mt-1">
                      {formatThaiDateTime(w.drawnAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="ยืนยันการรีเซ็ตเริ่มรอบใหม่ทั้งหมด"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#F5F1E7]/80 leading-relaxed">
            ระบบจะรีเซ็ตเพื่อให้นำกลับมาจับสลากซ้ำได้หลายรอบ โดยจะดำเนินการดังนี้:
          </p>
          <ul className="text-xs text-[#F5F1E7]/75 space-y-1.5 list-disc pl-5">
            <li>ล้างประวัติผู้ชนะทั้งหมด ให้ผู้เข้าร่วมทุกคนกลับมามีสิทธิ์ลุ้นอีกครั้ง</li>
            <li>คืนจำนวนของรางวัลคงเหลือทั้งหมดให้เต็มเท่าจำนวนเริ่มต้น</li>
            <li>รีเซ็ตกระดานบิงโกเป็นรอบใหม่ และตั้งหน้าจอแสดงผลกลับสู่สถานะพร้อมจับ</li>
            <li className="text-emerald-300">รายชื่อผู้เข้าร่วมและรายการของรางวัลทั้งหมดจะยังคงอยู่ครบถ้วน</li>
          </ul>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setResetOpen(false)}>
              ยกเลิก
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={resetting}
              onClick={async () => {
                setResetting(true);
                try {
                  await api.resetFullEvent();
                  setResetOpen(false);
                  onNotify?.('รีเซ็ตระบบกลับสู่รอบใหม่เรียบร้อยแล้ว พร้อมจับสลากอีกครั้ง!');
                } catch (err) {
                  onNotify?.(err instanceof Error ? err.message : 'รีเซ็ตไม่สำเร็จ', 'err');
                } finally {
                  setResetting(false);
                }
              }}
            >
              <RotateCcw className="w-4 h-4" />
              {resetting ? 'กำลังรีเซ็ต...' : 'ยืนยันรีเซ็ตทั้งหมด'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
