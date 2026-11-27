import React, { useState } from 'react';
import { Lock, ShieldCheck, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, Input } from '../components/ui/Primitives';
import { useLuckyDraw } from '../context/useLuckyDraw';
import { api } from '../lib/api';

export function LoginPage() {
  const { refreshAuth, state } = useLuckyDraw();
  const navigate = useNavigate();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await api.login(username, password);
      await refreshAuth();
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden"
      style={{
        background: 'radial-gradient(circle at top, #0F5B46 0%, #0B3D32 45%, #111714 100%)',
      }}
    >
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-6">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#0B1411] border border-[#D6B45C]/45 flex items-center justify-center shadow-xl mb-4">
            <Trophy className="w-7 h-7 text-[#D6B45C]" />
          </div>
          <h1 className="font-display text-2xl font-bold text-gold-shimmer">
            {state?.settings.eventName || 'Lucky Draw – Premium Gift Ceremony'}
          </h1>
          <p className="text-sm text-[#F5F1E7]/65 mt-1">
            Admin Console Authentication
          </p>
        </div>

        <Card className="p-7 border-[#D6B45C]/30">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#D6B45C] mb-1.5">
                ชื่อผู้ใช้งาน (Username)
              </label>
              <Input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                autoComplete="username"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#D6B45C] mb-1.5">
                รหัสผ่าน (Password)
              </label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่านผู้ดูแลระบบ"
                autoComplete="current-password"
                required
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-950/70 border border-red-500/40 text-xs text-red-200">
                {error}
              </div>
            )}

            <Button type="submit" variant="gold" className="w-full" disabled={submitting}>
              <Lock className="w-4 h-4" />
              {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบหลังบ้าน'}
            </Button>
          </form>

          <div className="mt-5 pt-4 border-t border-[#D6B45C]/15 flex items-start gap-2.5 text-xs text-[#F5F1E7]/60">
            <ShieldCheck className="w-4 h-4 text-[#D6B45C] shrink-0 mt-0.5" />
            <div>
              ค่าเริ่มต้นสำหรับผู้ดูแล: <code className="text-[#F5F1E7]">admin</code> /{' '}
              <code className="text-[#F5F1E7]">luckydraw2026</code>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

