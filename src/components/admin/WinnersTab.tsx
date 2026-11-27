import { useMemo, useState } from 'react';
import { Download, RotateCcw, Search, Trash2, Trophy } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Badge, Button, Card, Input, Modal, Select } from '../ui/Primitives';
import { useLuckyDraw } from '../../context/useLuckyDraw';
import { api } from '../../lib/api';
import { formatThaiDateTime } from '../../lib/utils';

export function WinnersTab({ onNotify }: { onNotify: (msg: string, type?: 'ok' | 'err') => void }) {
  const { state } = useLuckyDraw();
  const [search, setSearch] = useState('');
  const [prizeFilter, setPrizeFilter] = useState('ALL');
  const [undoConfirmOpen, setUndoConfirmOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const winners = useMemo(() => state?.winners ?? [], [state?.winners]);
  const prizes = useMemo(() => state?.prizes ?? [], [state?.prizes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return winners.filter((w) => {
      if (prizeFilter !== 'ALL' && w.prizeId !== prizeFilter) return false;
      if (!q) return true;
      return (
        w.participantName.toLowerCase().includes(q) ||
        w.prizeName.toLowerCase().includes(q) ||
        w.department.toLowerCase().includes(q)
      );
    });
  }, [winners, search, prizeFilter]);

  const exportFile = (format: 'xlsx' | 'csv') => {
    if (filtered.length === 0) {
      onNotify('ไม่มีข้อมูลผู้ชนะสำหรับ Export', 'err');
      return;
    }

    const rows = filtered.map((w, i) => ({
      ลำดับ: i + 1,
      ชื่อผู้โชคดี: w.participantName,
      แผนก: w.department,
      รางวัลที่ได้รับ: w.prizeName,
      มูลค่า: w.prizeValueText,
      วันเวลาที่จับได้: formatThaiDateTime(w.drawnAt),
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Winners');
    const filename = `lucky-draw-winners-${new Date().toISOString().slice(0, 10)}.${format}`;
    XLSX.writeFile(wb, filename, { bookType: format });
    onNotify(`Export ไฟล์ ${format.toUpperCase()} เรียบร้อยแล้ว`);
  };

  const handleUndoLatest = async () => {
    setBusy(true);
    try {
      await api.undoLatestWinner();
      setUndoConfirmOpen(false);
      onNotify('ยกเลิกผลการจับสลากล่าสุดและคืนจำนวนรางวัลแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ยกเลิกไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleClearAll = async () => {
    setBusy(true);
    try {
      await api.clearWinners();
      setClearConfirmOpen(false);
      onNotify('ล้างประวัติผู้ชนะและรีเซ็ตจำนวนรางวัลเรียบร้อย');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ล้างประวัติไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <Trophy className="w-5 h-5 text-[#D6B45C]" />
            <div>
              <h3 className="text-base font-semibold text-[#F5F1E7]">
                รายชื่อผู้ได้รับรางวัลและประวัติทั้งหมด
              </h3>
              <p className="text-xs text-[#F5F1E7]/55">ทั้งหมด {winners.length} รายการ</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={winners.length === 0}
              onClick={() => setUndoConfirmOpen(true)}
            >
              <RotateCcw className="w-4 h-4 text-[#D6B45C]" />
              ยกเลิกผลล่าสุด
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => exportFile('xlsx')}
            >
              <Download className="w-4 h-4 text-[#D6B45C]" />
              Export Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => exportFile('csv')}
            >
              <Download className="w-4 h-4 text-[#D6B45C]" />
              Export CSV
            </Button>
            {winners.length > 0 && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setClearConfirmOpen(true)}
              >
                <Trash2 className="w-4 h-4" />
                ล้างประวัติ
              </Button>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#F5F1E7]/45 absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อผู้ชนะ, แผนก, ชื่อรางวัล..."
              className="pl-9"
            />
          </div>
          <Select
            value={prizeFilter}
            onChange={(e) => setPrizeFilter(e.target.value)}
            className="sm:w-64"
          >
            <option value="ALL">กรองตามรางวัล: ทั้งหมด</option>
            {prizes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D6B45C]/15 text-xs uppercase text-[#D6B45C]/80">
                <th className="py-3 px-3">#</th>
                <th className="py-3 px-3">ผู้ได้รับรางวัล</th>
                <th className="py-3 px-3">แผนก / กลุ่ม</th>
                <th className="py-3 px-3">รางวัล</th>
                <th className="py-3 px-3">วันและเวลา</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#F5F1E7]/45">
                    ยังไม่มีประวัติผู้ได้รับรางวัล
                  </td>
                </tr>
              ) : (
                filtered.map((w, idx) => (
                  <tr key={w.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-3 text-[#F5F1E7]/45 tabular-nums">{idx + 1}</td>
                    <td className="py-3 px-3 font-semibold text-[#F5F1E7]">{w.participantName}</td>
                    <td className="py-3 px-3">
                      <Badge variant="muted">{w.department}</Badge>
                    </td>
                    <td className="py-3 px-3">
                      <div className="text-[#D6B45C] font-medium">{w.prizeName}</div>
                      {w.prizeValueText && (
                        <div className="text-xs text-[#F5F1E7]/50">{w.prizeValueText}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs text-[#F5F1E7]/70">
                      {formatThaiDateTime(w.drawnAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Undo Latest Modal */}
      <Modal
        open={undoConfirmOpen}
        onClose={() => setUndoConfirmOpen(false)}
        title="ยืนยันการยกเลิกผลล่าสุด"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#F5F1E7]/80">
            ต้องการยกเลิกผลการจับสลากรอบล่าสุดใช่หรือไม่? ระบบจะลบรายชื่อผู้ชนะรอบล่าสุดและคืนจำนวนรางวัลคงเหลือให้อัตโนมัติ
          </p>
          {winners[0] && (
            <div className="p-3.5 rounded-xl bg-[#0B1411] border border-[#D6B45C]/25 text-sm">
              <div className="font-semibold text-[#F5F1E7]">{winners[0].participantName}</div>
              <div className="text-xs text-[#D6B45C] mt-0.5">{winners[0].prizeName}</div>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setUndoConfirmOpen(false)}>
              ไม่ยกเลิก
            </Button>
            <Button type="button" variant="danger" onClick={handleUndoLatest} disabled={busy}>
              ยืนยันยกเลิกผลล่าสุด
            </Button>
          </div>
        </div>
      </Modal>

      {/* Clear All Modal */}
      <Modal
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title="ยืนยันการล้างประวัติทั้งหมด"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#F5F1E7]/80">
            การดำเนินการนี้จะลบประวัติผู้ชนะทั้งหมดและรีเซ็ตจำนวนของรางวัลคงเหลือทั้งหมดกลับเป็นค่าตั้งต้น
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setClearConfirmOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="button" variant="danger" onClick={handleClearAll} disabled={busy}>
              ยืนยันล้างประวัติทั้งหมด
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

