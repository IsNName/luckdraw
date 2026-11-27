import React, { useState } from 'react';
import { Award, CheckCircle2, Edit2, Image as ImageIcon, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Badge, Button, Card, Input, Modal, Textarea, ToggleSwitch } from '../ui/Primitives';
import { useLuckyDraw } from '../../context/useLuckyDraw';
import { api } from '../../lib/api';
import { compressImageToDataUrl } from '../../lib/image';
import type { Prize } from '../../types/luckyDraw';

const emptyForm = {
  name: '',
  description: '',
  valueText: '',
  valueAmount: 0,
  imageUrl: '',
  totalQty: 1,
  remainingQty: 1,
  isActive: true,
};

export function PrizesTab({ onNotify }: { onNotify: (msg: string, type?: 'ok' | 'err') => void }) {
  const { state, activePrize } = useLuckyDraw();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Prize | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (prize: Prize) => {
    setEditing(prize);
    setForm({
      name: prize.name,
      description: prize.description,
      valueText: prize.valueText,
      valueAmount: prize.valueAmount,
      imageUrl: prize.imageUrl,
      totalQty: prize.totalQty,
      remainingQty: prize.remainingQty,
      isActive: prize.isActive,
    });
    setModalOpen(true);
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setForm((prev) => ({ ...prev, imageUrl: compressed }));
    } catch {
      onNotify('ไม่สามารถประมวลผลรูปภาพได้', 'err');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      if (editing) {
        await api.updatePrize(editing.id, form);
        onNotify('อัปเดตรางวัลเรียบร้อยแล้ว');
      } else {
        await api.addPrize(form);
        onNotify('เพิ่มรางวัลใหม่เรียบร้อยแล้ว');
      }
      setModalOpen(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกรางวัลไม่สำเร็จ', 'err');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (prize: Prize) => {
    try {
      await api.updatePrize(prize.id, {
        name: prize.name,
        description: prize.description,
        valueText: prize.valueText,
        valueAmount: prize.valueAmount,
        imageUrl: prize.imageUrl,
        totalQty: prize.totalQty,
        remainingQty: prize.remainingQty,
        isActive: !prize.isActive,
      });
      onNotify(`${prize.isActive ? 'ปิดใช้งาน' : 'เปิดใช้งาน'} "${prize.name}" แล้ว`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'อัปเดตสถานะไม่สำเร็จ', 'err');
    }
  };

  const handleSelectForStage = async (prize: Prize) => {
    if (!state) return;
    try {
      const selected = state.drawState.selectedPrizeIds.includes(prize.id)
        ? state.drawState.selectedPrizeIds
        : [...state.drawState.selectedPrizeIds, prize.id];
      await api.updateDrawConfig({
        activePrizeId: prize.id,
        selectedPrizeIds: selected,
      });
      onNotify(`ตั้ง "${prize.name}" เป็นรางวัลบน Main Display แล้ว`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'เลือกรางวัลไม่สำเร็จ', 'err');
    }
  };

  const handleDelete = async (prize: Prize) => {
    if (!window.confirm(`ต้องการลบรางวัล "${prize.name}" หรือไม่?`)) return;
    try {
      await api.deletePrize(prize.id);
      onNotify('ลบรางวัลเรียบร้อย');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ลบรางวัลไม่สำเร็จ', 'err');
    }
  };

  const prizes = state?.prizes || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[#F5F1E7]">รายการของรางวัลทั้งหมด</h3>
          <p className="text-xs text-[#F5F1E7]/55">
            เพิ่มและจัดการของรางวัลได้ไม่จำกัดจำนวน พร้อมกำหนดรูปภาพ มูลค่า และส่งขึ้นเวทีจับสลาก
          </p>
        </div>
        <Button variant="gold" onClick={openCreate}>
          <Plus className="w-4 h-4" />
          เพิ่มรางวัลใหม่
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {prizes.map((prize) => {
          const isOnStage = activePrize?.id === prize.id;
          const pct = prize.totalQty > 0 ? Math.round((prize.remainingQty / prize.totalQty) * 100) : 0;

          return (
            <Card
              key={prize.id}
              className={`flex flex-col justify-between gap-4 transition-all ${
                isOnStage ? 'border-[#D6B45C]/65 shadow-[0_0_25px_rgba(214,180,92,0.15)]' : ''
              }`}
            >
              <div>
                <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#0B1411] border border-[#D6B45C]/15 mb-4 flex items-center justify-center relative">
                  {prize.imageUrl ? (
                    <img
                      src={prize.imageUrl}
                      alt={prize.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Award className="w-12 h-12 text-[#D6B45C]/65" />
                  )}
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    {isOnStage && (
                      <Badge variant="gold">
                        <Sparkles className="w-3 h-3" />
                        แสดงบนจอหลัก
                      </Badge>
                    )}
                  </div>
                  <div className="absolute top-2.5 right-2.5">
                    <Badge variant={prize.isActive ? 'emerald' : 'muted'}>
                      {prize.isActive ? 'เปิดใช้งาน' : 'ปิดใช้งาน'}
                    </Badge>
                  </div>
                </div>

                <h4 className="font-semibold text-base text-[#F5F1E7] leading-snug">
                  {prize.name}
                </h4>

                {prize.valueText && (
                  <div className="text-xs font-semibold text-[#D6B45C] mt-1">
                    มูลค่า {prize.valueText}
                  </div>
                )}

                {prize.description && (
                  <p className="text-xs text-[#F5F1E7]/65 mt-2 line-clamp-2">{prize.description}</p>
                )}

                <div className="mt-3">
                  <div className="flex justify-between text-xs text-[#F5F1E7]/70 mb-1">
                    <span>คงเหลือ</span>
                    <span>
                      <strong className="text-[#F5F1E7]">{prize.remainingQty}</strong> /{' '}
                      {prize.totalQty} ชิ้น
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#0B1411] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0F5B46] to-[#D6B45C] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={isOnStage ? 'gold' : 'outline'}
                  disabled={!prize.isActive || prize.remainingQty <= 0 || isOnStage}
                  onClick={() => handleSelectForStage(prize)}
                >
                  {isOnStage ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      อยู่บนจอหลัก
                    </>
                  ) : (
                    'เลือกขึ้นจอหลัก'
                  )}
                </Button>

                <div className="flex items-center gap-1.5">
                  <ToggleSwitch checked={prize.isActive} onChange={() => handleToggleActive(prize)} />
                  <button
                    type="button"
                    onClick={() => openEdit(prize)}
                    className="p-2 rounded-lg text-[#F5F1E7]/70 hover:text-[#D6B45C] hover:bg-white/5 cursor-pointer"
                    title="แก้ไข"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(prize)}
                    className="p-2 rounded-lg text-[#F5F1E7]/70 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                    title="ลบ"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'แก้ไขรายละเอียดรางวัล' : 'เพิ่มรางวัลใหม่'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs text-[#D6B45C] mb-1">ชื่อรางวัล *</label>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="เช่น รางวัลที่ 1 – iPhone 16 Pro Max"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#D6B45C] mb-1">ข้อความมูลค่า</label>
              <Input
                value={form.valueText}
                onChange={(e) => setForm({ ...form, valueText: e.target.value })}
                placeholder="เช่น 48,900 บาท"
              />
            </div>
            <div>
              <label className="block text-xs text-[#D6B45C] mb-1">มูลค่าตัวเลข (บาท)</label>
              <Input
                type="number"
                min={0}
                value={form.valueAmount}
                onChange={(e) => setForm({ ...form, valueAmount: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#D6B45C] mb-1">จำนวนรางวัลทั้งหมด *</label>
              <Input
                type="number"
                min={1}
                value={form.totalQty}
                onChange={(e) => {
                  const nextTotal = Math.max(1, Number(e.target.value));
                  setForm((prev) => ({
                    ...prev,
                    totalQty: nextTotal,
                    remainingQty: editing ? Math.min(prev.remainingQty, nextTotal) : nextTotal,
                  }));
                }}
                required
              />
            </div>
            {editing && (
              <div>
                <label className="block text-xs text-[#D6B45C] mb-1">จำนวนคงเหลือ</label>
                <Input
                  type="number"
                  min={0}
                  max={form.totalQty}
                  value={form.remainingQty}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      remainingQty: Math.max(0, Math.min(form.totalQty, Number(e.target.value))),
                    })
                  }
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs text-[#D6B45C] mb-1">รายละเอียดรางวัล</label>
            <Textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="คำอธิบายเพิ่มเติมสำหรับแสดงบนหน้าจอหลัก"
            />
          </div>

          <div>
            <label className="block text-xs text-[#D6B45C] mb-1">
              รูปภาพรางวัล (ใส่ URL หรืออัปโหลดไฟล์ — ย่อขนาดอัตโนมัติ)
            </label>
            <div className="flex gap-2">
              <Input
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="https://..."
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F5B46] text-xs font-medium text-[#F5F1E7] border border-[#D6B45C]/30 cursor-pointer hover:bg-[#147359] shrink-0">
                <ImageIcon className="w-4 h-4 text-[#D6B45C]" />
                อัปโหลด
                <input type="file" accept="image/*" onChange={handleImageFile} className="hidden" />
              </label>
            </div>
          </div>

          <ToggleSwitch
            checked={form.isActive}
            onChange={(val) => setForm({ ...form, isActive: val })}
            label="เปิดใช้งานรางวัลนี้"
            description="รางวัลที่ปิดใช้งานจะไม่สามารถนำมาจับสลากได้"
          />

          <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" variant="gold" disabled={busy}>
              {busy ? 'กำลังบันทึก...' : 'บันทึกรางวัล'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
