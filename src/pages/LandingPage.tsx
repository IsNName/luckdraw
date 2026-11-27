import { MonitorPlay, QrCode, Shield, Sparkles, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLuckyDraw } from '../context/useLuckyDraw';

export function LandingPage() {
  const { state } = useLuckyDraw();

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-6 relative overflow-hidden"
      style={{
        background: 'radial-gradient(circle at 50% 20%, #0F5B46 0%, #0B3D32 45%, #111714 100%)',
      }}
    >
      <div className="max-w-5xl w-full text-center space-y-8 relative z-10">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#D6B45C]/15 border border-[#D6B45C]/35 text-xs font-semibold tracking-widest uppercase text-[#E8CA7A]">
          <Sparkles className="w-3.5 h-3.5" />
          Ceremony Platform
        </div>

        <div className="space-y-3">
          <div className="mx-auto w-20 h-20 rounded-3xl bg-[#0B1411] border border-[#D6B45C]/45 flex items-center justify-center shadow-2xl mb-4">
            <Trophy className="w-10 h-10 text-[#D6B45C]" />
          </div>
          <h1 className="font-display text-4xl sm:text-5xl font-bold text-gold-shimmer leading-tight">
            {state?.settings.eventName || 'Lucky Draw – Premium Gift Ceremony'}
          </h1>
          <p className="text-base text-[#F5F1E7]/75 max-w-xl mx-auto">
            ระบบจับสลากของขวัญและเกมบิงโกปาร์ตี้สำหรับงานเลี้ยงบริษัท เชื่อมต่อหน้าจอแสดงผล มือถือผู้ร่วมงาน และระบบหลังบ้านแบบ Real-time
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4">
          <Link
            to="/display"
            className="luxury-card rounded-3xl p-7 text-left hover:border-[#D6B45C]/65 hover:-translate-y-1 transition-all group"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#0F5B46]/60 border border-[#D6B45C]/35 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <MonitorPlay className="w-6 h-6 text-[#D6B45C]" />
            </div>
            <h2 className="text-xl font-bold text-[#F5F1E7]">Main Display (/display)</h2>
            <p className="text-sm text-[#F5F1E7]/65 mt-2 leading-relaxed">
              หน้าจอแสดงผลโปรเจกเตอร์ พร้อม 21 รูปแบบการสุ่ม กาชา หวยขูด และกระดานบิงโกสด
            </p>
            <div className="mt-4 text-xs font-semibold text-[#D6B45C]">เปิดหน้าจอแสดงผล →</div>
          </Link>

          <Link
            to="/bingo"
            className="luxury-card rounded-3xl p-7 text-left hover:border-[#D6B45C]/65 hover:-translate-y-1 transition-all group"
          >
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-[#D6B45C]/35 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <QrCode className="w-6 h-6 text-[#D6B45C]" />
            </div>
            <h2 className="text-xl font-bold text-[#F5F1E7]">Live Bingo Card (/bingo)</h2>
            <p className="text-sm text-[#F5F1E7]/65 mt-2 leading-relaxed">
              หน้าสำหรับผู้ร่วมงานสแกน QR Code เพื่อรับกระดาษบิงโก 5×5 ส่วนตัวบนมือถือ
            </p>
            <div className="mt-4 text-xs font-semibold text-[#D6B45C]">เปิดกระดาษบิงโก →</div>
          </Link>

          <Link
            to="/admin"
            className="luxury-card rounded-3xl p-7 text-left hover:border-[#D6B45C]/65 hover:-translate-y-1 transition-all group"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#D6B45C]/20 border border-[#D6B45C]/45 flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
              <Shield className="w-6 h-6 text-[#D6B45C]" />
            </div>
            <h2 className="text-xl font-bold text-[#F5F1E7]">Admin Dashboard (/admin)</h2>
            <p className="text-sm text-[#F5F1E7]/65 mt-2 leading-relaxed">
              จัดการรายชื่อ ของรางวัล ควบคุมการสุ่ม ออกเลขบิงโก และประวัติผู้โชคดี
            </p>
            <div className="mt-4 text-xs font-semibold text-[#D6B45C]">เข้าสู่ระบบหลังบ้าน →</div>
          </Link>
        </div>
      </div>
    </div>
  );
}
