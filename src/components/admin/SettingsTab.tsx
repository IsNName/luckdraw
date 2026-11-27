import React, { useState } from 'react';
import { ExternalLink, Image as ImageIcon, Palette, Save } from 'lucide-react';
import { Button, Card, Input, Select, ToggleSwitch } from '../ui/Primitives';
import { useLuckyDraw } from '../../context/useLuckyDraw';
import { api } from '../../lib/api';
import { DRAW_STYLE_OPTIONS } from '../../lib/drawStyles';
import { compressImageToDataUrl } from '../../lib/image';
import type { AppSettings, DrawStyle } from '../../types/luckyDraw';

const themePresets = [
  {
    name: 'Emerald & Gold (Default)',
    primaryColor: '#0F5B46',
    deepColor: '#0B3D32',
    accentColor: '#D6B45C',
  },
  {
    name: 'Royal Jade & Champagne',
    primaryColor: '#134E4A',
    deepColor: '#042F2E',
    accentColor: '#E5C675',
  },
  {
    name: 'Midnight Forest & Amber',
    primaryColor: '#14532D',
    deepColor: '#052E16',
    accentColor: '#F59E0B',
  },
];

export function SettingsTab({ onNotify }: { onNotify: (msg: string, type?: 'ok' | 'err') => void }) {
  const { state } = useLuckyDraw();
  const [draft, setDraft] = useState<Partial<AppSettings>>({});
  const [saving, setSaving] = useState(false);

  if (!state?.settings) return null;

  const form: AppSettings = { ...state.settings, ...draft };
  const setForm = (next: AppSettings) => setDraft(next);

  const handleLogoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 400);
      setDraft((prev) => ({ ...prev, logoUrl: compressed }));
    } catch {
      onNotify('ไม่สามารถประมวลผลรูปโลโก้ได้', 'err');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateSettings(form);
      setDraft({});
      onNotify('บันทึกการตั้งค่าระบบและซิงค์ไปยัง Main Display แล้ว');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'บันทึกการตั้งค่าไม่สำเร็จ', 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[#F5F1E7]">ตั้งค่าระบบและหน้าจอแสดงผล</h3>
          <p className="text-xs text-[#F5F1E7]/55">
            การเปลี่ยนแปลงทั้งหมดจะอัปเดตไปยัง Main Display แบบ Real-time
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
          >
            <ExternalLink className="w-4 h-4 text-[#D6B45C]" />
            เปิด Main Display ในหน้าต่างใหม่
          </Button>
          <Button type="submit" variant="gold" disabled={saving}>
            <Save className="w-4 h-4" />
            {saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <h4 className="text-sm font-semibold text-[#D6B45C] uppercase tracking-wider">
            ข้อมูลงาน (Event Identity)
          </h4>

          <div>
            <label className="block text-xs text-[#F5F1E7]/75 mb-1">ชื่องาน *</label>
            <Input
              value={form.eventName}
              onChange={(e) => setForm({ ...form, eventName: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-xs text-[#F5F1E7]/75 mb-1">คำบรรยายใต้งาน (Subtitle)</label>
            <Input
              value={form.eventSubtitle}
              onChange={(e) => setForm({ ...form, eventSubtitle: e.target.value })}
              placeholder="Annual Gala & Celebration 2026"
            />
          </div>

          <div>
            <label className="block text-xs text-[#F5F1E7]/75 mb-1">
              โลโก้งาน (URL หรืออัปโหลดรูปภาพ)
            </label>
            <div className="flex gap-2">
              <Input
                value={form.logoUrl}
                onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                placeholder="https://..."
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F5B46] text-xs font-medium text-[#F5F1E7] border border-[#D6B45C]/30 cursor-pointer hover:bg-[#147359] shrink-0">
                <ImageIcon className="w-4 h-4 text-[#D6B45C]" />
                อัปโหลด
                <input type="file" accept="image/*" onChange={handleLogoFile} className="hidden" />
              </label>
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#D6B45C]" />
            <h4 className="text-sm font-semibold text-[#D6B45C] uppercase tracking-wider">
              สีและธีม (Theme & Colors)
            </h4>
          </div>

          <div className="flex flex-wrap gap-2">
            {themePresets.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    primaryColor: preset.primaryColor,
                    deepColor: preset.deepColor,
                    accentColor: preset.accentColor,
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-[#0B1411] border border-[#D6B45C]/25 hover:border-[#D6B45C] text-xs flex items-center gap-2 cursor-pointer"
              >
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: preset.primaryColor }}
                />
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: preset.accentColor }}
                />
                <span>{preset.name}</span>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-3 pt-2">
            <div>
              <label className="block text-xs text-[#F5F1E7]/70 mb-1">สีหลัก (Emerald)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.primaryColor}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                  className="w-9 h-9 rounded-lg cursor-pointer bg-transparent border-0"
                />
                <Input
                  value={form.primaryColor}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#F5F1E7]/70 mb-1">สีพื้นเข้ม (Deep)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.deepColor}
                  onChange={(e) => setForm({ ...form, deepColor: e.target.value })}
                  className="w-9 h-9 rounded-lg cursor-pointer bg-transparent border-0"
                />
                <Input
                  value={form.deepColor}
                  onChange={(e) => setForm({ ...form, deepColor: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#F5F1E7]/70 mb-1">สีทอง (Gold)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={form.accentColor}
                  onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                  className="w-9 h-9 rounded-lg cursor-pointer bg-transparent border-0"
                />
                <Input
                  value={form.accentColor}
                  onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                />
              </div>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2 space-y-5">
          <h4 className="text-sm font-semibold text-[#D6B45C] uppercase tracking-wider">
            เสียง การแสดงผล และกติกา
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <ToggleSwitch
                checked={form.soundEnabled}
                onChange={(val) => setForm({ ...form, soundEnabled: val })}
                label="เปิดเสียงประกอบบน Main Display"
                description="เสียงหมุนวงล้อและเสียงเฉลิมฉลองเมื่อประกาศผล"
              />
              <ToggleSwitch
                checked={form.confettiEnabled}
                onChange={(val) => setForm({ ...form, confettiEnabled: val })}
                label="เอฟเฟกต์ Confetti ตอนประกาศผู้ชนะ"
                description="แสดงพลุกระดาษสีทองและเขียวมรกตเมื่อจับได้ผู้โชคดี"
              />
              <ToggleSwitch
                checked={form.showPreviousWinners}
                onChange={(val) => setForm({ ...form, showPreviousWinners: val })}
                label="แสดงรายชื่อผู้ได้รับรางวัลก่อนหน้าบน Main Display"
                description="แสดงแถบรายชื่อผู้โชคดีด้านขวาของเวที"
              />
            </div>

            <div className="space-y-4">
              <ToggleSwitch
                checked={form.allowDisplayStart}
                onChange={(val) => setForm({ ...form, allowDisplayStart: val })}
                label="อนุญาตให้กดปุ่ม Start บนหน้าจอ Main Display"
                description="หากปิด จะสามารถสั่งเริ่มหมุนวงล้อได้จากหน้า Admin เท่านั้น"
              />
              <ToggleSwitch
                checked={form.preventRepeatWinners}
                onChange={(val) => setForm({ ...form, preventRepeatWinners: val })}
                label="ตั้งค่าเริ่มต้น: ไม่ให้ผู้ชนะได้รับรางวัลซ้ำ"
                description="ป้องกันรายชื่อผู้ที่ได้รับรางวัลไปแล้วกลับมาสุ่มซ้ำ"
              />

              <div>
                <label className="block text-xs text-[#F5F1E7] mb-1.5">
                  รูปแบบการสุ่มบน Main Display
                </label>
                <Select
                  value={form.drawStyle || 'wheel'}
                  onChange={(e) => setForm({ ...form, drawStyle: e.target.value as DrawStyle })}
                >
                  {DRAW_STYLE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[#F5F1E7]">ระยะเวลาหมุนวงล้อ</span>
                  <span className="text-[#D6B45C] font-semibold">
                    {form.spinDurationSeconds} วินาที
                  </span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={12}
                  step={1}
                  value={form.spinDurationSeconds}
                  onChange={(e) =>
                    setForm({ ...form, spinDurationSeconds: Number(e.target.value) })
                  }
                  className="w-full accent-[#D6B45C] cursor-pointer"
                />
              </div>
            </div>
          </div>
        </Card>
      </div>
    </form>
  );
}

