import React, { useMemo, useRef, useState } from 'react';
import {
  ClipboardPaste,
  Download,
  Edit2,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { Badge, Button, Card, Input, Modal, Select, Textarea } from '../ui/Primitives';
import { useLuckyDraw } from '../../context/useLuckyDraw';
import { api } from '../../lib/api';
import type { Participant } from '../../types/luckyDraw';

export function ParticipantsTab({ onNotify }: { onNotify: (msg: string, type?: 'ok' | 'err') => void }) {
  const { state, departments } = useLuckyDraw();
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  const [addName, setAddName] = useState('');
  const [addDept, setAddDept] = useState('General');
  const [addCode, setAddCode] = useState('');

  const [editing, setEditing] = useState<Participant | null>(null);
  const [editName, setEditName] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editCode, setEditCode] = useState('');

  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteDefaultDept, setPasteDefaultDept] = useState('General');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveGroupFilter =
    groupFilter === 'ALL' || departments.includes(groupFilter) ? groupFilter : 'ALL';

  const winnerIds = useMemo(
    () => new Set((state?.winners || []).map((w) => w.participantId)),
    [state?.winners],
  );

  const filtered = useMemo(() => {
    if (!state) return [];
    const q = search.trim().toLowerCase();
    return state.participants.filter((p) => {
      if (effectiveGroupFilter !== 'ALL' && p.department !== effectiveGroupFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q) ||
        p.employeeCode.toLowerCase().includes(q)
      );
    });
  }, [state, search, effectiveGroupFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedParticipants = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addName.trim()) return;
    setBusy(true);
    try {
      await api.addParticipant({
        name: addName.trim(),
        department: addDept.trim() || 'General',
        employeeCode: addCode.trim(),
      });
      setAddName('');
      setAddCode('');
      onNotify('เพิ่มผู้เข้าร่วมเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'เพิ่มรายชื่อไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };

  const openEdit = (p: Participant) => {
    setEditing(p);
    setEditName(p.name);
    setEditDept(p.department);
    setEditCode(p.employeeCode);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      await api.updateParticipant(editing.id, {
        name: editName.trim(),
        department: editDept.trim() || 'General',
        employeeCode: editCode.trim(),
      });
      setEditing(null);
      onNotify('แก้ไขข้อมูลผู้เข้าร่วมเรียบร้อย');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'แก้ไขไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (p: Participant) => {
    if (!window.confirm(`ต้องการลบ "${p.name}" ออกจากรายชื่อหรือไม่?`)) return;
    try {
      await api.deleteParticipant(p.id);
      onNotify(`ลบ "${p.name}" แล้ว`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบไม่สำเร็จ', 'err');
    }
  };

  const handleClearAll = async () => {
    setBusy(true);
    try {
      await api.clearParticipants();
      setClearConfirmOpen(false);
      onNotify('ล้างรายชื่อผู้เข้าร่วมทั้งหมดเรียบร้อยแล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ล้างรายชื่อไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkPaste = async () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      onNotify('กรุณาวางรายชื่ออย่างน้อย 1 บรรทัด', 'err');
      return;
    }

    const items = lines.map((line) => {
      const parts = line.split(/[\t,]+/).map((s) => s.trim());
      return {
        name: parts[0],
        department: parts[1] || pasteDefaultDept || 'General',
        employeeCode: parts[2] || '',
      };
    });

    setBusy(true);
    try {
      const res = await api.bulkAddParticipants(items);
      setPasteOpen(false);
      setPasteText('');
      onNotify(
        `นำเข้าสำเร็จ ${res.addedCount} รายชื่อ` +
          (res.duplicateCount > 0 ? ` (ข้ามรายชื่อซ้ำ ${res.duplicateCount} รายชื่อ)` : ''),
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'นำเข้ารายชื่อไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadTemplate = () => {
    const sampleRows = [
      { name: 'สมชาย ใจดี', department: 'Engineering', employeeCode: 'EMP-001' },
      { name: 'สมหญิง งามพร้อม', department: 'Marketing', employeeCode: 'EMP-002' },
      { name: 'ธนากร มั่นคง', department: 'Sales', employeeCode: 'EMP-003' },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Participants');
    XLSX.writeFile(wb, 'participants-template.xlsx');
    onNotify('ดาวน์โหลดไฟล์ตัวอย่างเรียบร้อย');
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '' });

      if (rawMatrix.length === 0) {
        onNotify('ไม่พบข้อมูลในไฟล์ Excel/CSV', 'err');
        return;
      }

      const firstRow = rawMatrix[0].map((v) => String(v || '').trim());
      const hasHeader = firstRow.some((cell) =>
        /^(name|fullname|ชื่อ|ชื่อ-นามสกุล|รายชื่อ|department|dept|แผนก|code|รหัส)$/i.test(cell),
      );

      const items: Array<{ name: string; department: string; employeeCode: string }> = [];

      if (hasHeader) {
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
        for (const row of rows) {
          const keys = Object.keys(row);
          const nameKey =
            keys.find((k) => /^(name|fullname|ชื่อ|ชื่อ-นามสกุล|รายชื่อ)$/i.test(k.trim())) || keys[0];
          const deptKey = keys.find((k) =>
            /^(department|dept|group|team|แผนก|กลุ่ม)$/i.test(k.trim()),
          );
          const codeKey = keys.find((k) =>
            /^(code|id|emp|employee_code|employeecode|รหัส)$/i.test(k.trim()),
          );

          const rawName = String(row[nameKey] || '').trim();
          if (!rawName) continue;

          items.push({
            name: rawName,
            department: deptKey ? String(row[deptKey] || 'General').trim() || 'General' : 'General',
            employeeCode: codeKey ? String(row[codeKey] || '').trim() : '',
          });
        }
      } else {
        for (const row of rawMatrix) {
          const rawName = String(row[0] || '').trim();
          if (!rawName) continue;
          items.push({
            name: rawName,
            department: String(row[1] || 'General').trim() || 'General',
            employeeCode: String(row[2] || '').trim(),
          });
        }
      }

      if (items.length === 0) {
        onNotify('ไม่พบข้อมูลรายชื่อในไฟล์ Excel/CSV', 'err');
        return;
      }

      const res = await api.bulkAddParticipants(items);
      onNotify(
        `นำเข้าจากไฟล์สำเร็จ ${res.addedCount} รายชื่อ` +
          (res.duplicateCount > 0 ? ` (ข้ามชื่อซ้ำ ${res.duplicateCount} รายชื่อ)` : ''),
      );
    } catch {
      onNotify('ไม่สามารถอ่านไฟล์ได้ กรุณาตรวจสอบรูปแบบ Excel หรือ CSV', 'err');
    }
  };

  return (
    <div className="space-y-6">
      {/* Add Single Participant & Import Actions */}
      <Card>
        <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-4 gap-3 flex-1">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#D6B45C] mb-1">ชื่อ-นามสกุล *</label>
              <Input
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                placeholder="เช่น สมชาย ใจดี"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[#D6B45C] mb-1">แผนก / กลุ่ม</label>
              <Input
                value={addDept}
                onChange={(e) => setAddDept(e.target.value)}
                placeholder="General"
              />
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label className="block text-xs text-[#D6B45C] mb-1">รหัส (ถ้ามี)</label>
                <Input
                  value={addCode}
                  onChange={(e) => setAddCode(e.target.value)}
                  placeholder="EMP-01"
                />
              </div>
              <Button type="submit" variant="gold" disabled={busy} className="shrink-0">
                <Plus className="w-4 h-4" />
                เพิ่ม
              </Button>
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => setPasteOpen(true)}>
              <ClipboardPaste className="w-4 h-4 text-[#D6B45C]" />
              วางรายชื่อหลายคน
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileImport}
              className="hidden"
            />
            <Button
              type="button"
              variant="primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileSpreadsheet className="w-4 h-4 text-[#D6B45C]" />
              นำเข้า Excel / CSV
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDownloadTemplate}
              title="ดาวน์โหลดไฟล์ตัวอย่าง Excel"
            >
              <Download className="w-4 h-4 text-[#D6B45C]" />
              ไฟล์ตัวอย่าง
            </Button>
          </div>
        </div>
      </Card>

      {/* Search, Filter & List */}
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <h3 className="text-base font-semibold text-[#F5F1E7]">รายชื่อผู้เข้าร่วมทั้งหมด</h3>
            <Badge variant="gold">{state?.participants.length || 0} คน</Badge>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#F5F1E7]/45 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อ, แผนก, รหัส..."
                className="pl-9 sm:w-60"
              />
            </div>
            <Select
              value={effectiveGroupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="sm:w-44"
            >
              <option value="ALL">ทุกแผนก / กลุ่ม</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </Select>
            {(state?.participants.length || 0) > 0 && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setClearConfirmOpen(true)}
              >
                <Trash2 className="w-4 h-4" />
                ล้างทั้งหมด
              </Button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#D6B45C]/15 text-xs uppercase text-[#D6B45C]/80">
                <th className="py-3 px-3">#</th>
                <th className="py-3 px-3">ชื่อ-นามสกุล</th>
                <th className="py-3 px-3">แผนก / กลุ่ม</th>
                <th className="py-3 px-3">รหัส</th>
                <th className="py-3 px-3">สถานะ</th>
                <th className="py-3 px-3 text-right">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#F5F1E7]/45">
                    ไม่พบรายชื่อผู้เข้าร่วม
                  </td>
                </tr>
              ) : (
                pagedParticipants.map((p, idx) => {
                  const won = winnerIds.has(p.id);
                  const rowNum = (safePage - 1) * PAGE_SIZE + idx + 1;
                  return (
                    <tr key={p.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-3 text-[#F5F1E7]/45 tabular-nums">{rowNum}</td>
                      <td className="py-3 px-3 font-medium text-[#F5F1E7]">{p.name}</td>
                      <td className="py-3 px-3">
                        <Badge variant="muted">{p.department}</Badge>
                      </td>
                      <td className="py-3 px-3 text-[#F5F1E7]/65 text-xs">
                        {p.employeeCode || '—'}
                      </td>
                      <td className="py-3 px-3">
                        {won ? (
                          <Badge variant="gold">ได้รับรางวัลแล้ว</Badge>
                        ) : (
                          <Badge variant="emerald">มีสิทธิ์ลุ้น</Badge>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="p-1.5 rounded-lg text-[#F5F1E7]/65 hover:text-[#D6B45C] hover:bg-white/5 cursor-pointer"
                            title="แก้ไข"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            className="p-1.5 rounded-lg text-[#F5F1E7]/65 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                            title="ลบ"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > PAGE_SIZE && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-3 border-t border-white/10 text-xs text-[#F5F1E7]/70">
            <div>
              แสดง {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} จาก{' '}
              {filtered.length} รายชื่อ
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                ก่อนหน้า
              </Button>
              <span className="px-2 font-semibold text-[#D6B45C]">
                หน้า {safePage} / {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                ถัดไป
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Bulk Paste Modal */}
      <Modal
        open={pasteOpen}
        onClose={() => setPasteOpen(false)}
        title="เพิ่มรายชื่อหลายคนพร้อมกัน (Paste)"
      >
        <div className="space-y-4">
          <p className="text-xs text-[#F5F1E7]/70 leading-relaxed">
            วางรายชื่อบรรทัดละ 1 คน หรือคั่นด้วยเครื่องหมายจุลภาค / Tab เช่น{' '}
            <code className="text-[#D6B45C]">สมหญิง ใจงาม, Marketing, MKT-01</code> ระบบจะตรวจสอบและข้ามรายชื่อที่ซ้ำให้อัตโนมัติ
          </p>
          <div>
            <label className="block text-xs text-[#D6B45C] mb-1">
              แผนกเริ่มต้น (กรณีไม่ได้ระบุในบรรทัด)
            </label>
            <Input
              value={pasteDefaultDept}
              onChange={(e) => setPasteDefaultDept(e.target.value)}
              placeholder="General"
            />
          </div>
          <div>
            <label className="block text-xs text-[#D6B45C] mb-1">รายชื่อผู้เข้าร่วม</label>
            <Textarea
              rows={8}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={'ธนาวุฒิ สุขสันต์, Engineering\nปาริชาติ งามดี, Sales\nกมลชนก พูนทรัพย์'}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setPasteOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="button" variant="gold" onClick={handleBulkPaste} disabled={busy}>
              <UserPlus className="w-4 h-4" />
              {busy ? 'กำลังนำเข้า...' : 'นำเข้ารายชื่อ'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="แก้ไขข้อมูลผู้เข้าร่วม"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div>
            <label className="block text-xs text-[#D6B45C] mb-1">ชื่อ-นามสกุล *</label>
            <Input value={editName} onChange={(e) => setEditName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs text-[#D6B45C] mb-1">แผนก / กลุ่ม</label>
            <Input value={editDept} onChange={(e) => setEditDept(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-[#D6B45C] mb-1">รหัสพนักงาน</label>
            <Input value={editCode} onChange={(e) => setEditCode(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
              ยกเลิก
            </Button>
            <Button type="submit" variant="gold" disabled={busy}>
              บันทึกการแก้ไข
            </Button>
          </div>
        </form>
      </Modal>

      {/* Clear All Confirmation Modal */}
      <Modal
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title="ยืนยันการล้างรายชื่อทั้งหมด"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#F5F1E7]/80">
            ต้องการลบรายชื่อผู้เข้าร่วมทั้งหมด ({state?.participants.length || 0} คน) ออกจากระบบใช่หรือไม่? เหมาะสำหรับเริ่มต้นงานใหม่ก่อนนำเข้ารายชื่อจริง
          </p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setClearConfirmOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="button" variant="danger" onClick={handleClearAll} disabled={busy}>
              ยืนยันล้างรายชื่อทั้งหมด
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
