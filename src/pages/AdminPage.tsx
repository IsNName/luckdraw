import { useEffect, useState } from 'react';
import {
  ExternalLink,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  PlayCircle,
  QrCode,
  Settings,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BingoTab } from '../components/admin/BingoTab';
import { DrawControlTab } from '../components/admin/DrawControlTab';
import { OverviewTab } from '../components/admin/OverviewTab';
import { ParticipantsTab } from '../components/admin/ParticipantsTab';
import { PrizesTab } from '../components/admin/PrizesTab';
import { SettingsTab } from '../components/admin/SettingsTab';
import { WinnersTab } from '../components/admin/WinnersTab';
import { useLuckyDraw } from '../context/useLuckyDraw';
import { api } from '../lib/api';

type AdminTab = 'overview' | 'participants' | 'prizes' | 'draw' | 'bingo' | 'winners' | 'settings';

const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'ภาพรวม (Overview)', icon: LayoutDashboard },
  { id: 'participants', label: 'จัดการรายชื่อ (Participants)', icon: Users },
  { id: 'prizes', label: 'จัดการของรางวัล (Prizes)', icon: Gift },
  { id: 'draw', label: 'ควบคุมการจับสลาก (Draw)', icon: PlayCircle },
  { id: 'bingo', label: 'กระดานบิงโก (Live Bingo)', icon: QrCode },
  { id: 'winners', label: 'ประวัติผู้ชนะ (Winners)', icon: Trophy },
  { id: 'settings', label: 'ตั้งค่าระบบ (Settings)', icon: Settings },
];

export function AdminPage() {
  const { auth, refreshAuth, state, connected } = useLuckyDraw();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    let mounted = true;
    refreshAuth().finally(() => {
      if (mounted) setCheckingAuth(false);
    });
    return () => {
      mounted = false;
    };
  }, [refreshAuth]);

  useEffect(() => {
    if (!checkingAuth && !auth.authenticated) {
      navigate('/login', { replace: true });
    }
  }, [checkingAuth, auth.authenticated, navigate]);

  const notify = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleLogout = async () => {
    await api.logout();
    await refreshAuth();
    navigate('/login', { replace: true });
  };

  if (checkingAuth || !auth.authenticated) {
    return (
      <div className="min-h-screen bg-[#111714] flex items-center justify-center text-[#F5F1E7]">
        <div className="w-10 h-10 rounded-full border-2 border-[#D6B45C] border-t-transparent animate-spin" />
      </div>
    );
  }

  const currentNav = navItems.find((n) => n.id === activeTab);

  return (
    <div className="min-h-screen bg-[#111714] text-[#F5F1E7] flex flex-col lg:flex-row">
      {/* Sidebar (Deep Green / Charcoal) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-[#0B2921] border-r border-[#D6B45C]/20 flex flex-col justify-between transition-transform duration-300 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="p-6 border-b border-[#D6B45C]/15 flex items-center justify-between">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#0F5B46] border border-[#D6B45C]/45 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-[#D6B45C]" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-sm text-[#D6B45C] truncate">
                  Lucky Draw
                </div>
                <div className="text-[11px] text-[#F5F1E7]/60 truncate">Admin Control</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 text-[#F5F1E7]/65 hover:text-[#F5F1E7]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-4 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#D6B45C] to-[#C39B3C] text-[#111714] font-semibold shadow-lg shadow-[#D6B45C]/15'
                      : 'text-[#F5F1E7]/75 hover:bg-[#0F5B46]/40 hover:text-[#F5F1E7]'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-[#111714]' : 'text-[#D6B45C]'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-[#D6B45C]/15 space-y-2.5">
          <button
            type="button"
            onClick={() => window.open('/display', '_blank', 'noopener,noreferrer')}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F5B46]/55 hover:bg-[#0F5B46] border border-[#D6B45C]/30 text-xs font-medium text-[#F5F1E7] transition cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 text-[#D6B45C]" />
            เปิดหน้าจอ Main Display
          </button>

          <div className="flex items-center justify-between px-2 pt-1 text-xs text-[#F5F1E7]/60">
            <span>ผู้ใช้: {auth.username}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 text-red-300 hover:text-red-200 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="px-6 py-4 border-b border-[#D6B45C]/15 bg-[#0B1411]/60 backdrop-blur-sm flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl bg-[#0F5B46]/40 border border-[#D6B45C]/25 text-[#F5F1E7]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-lg font-semibold text-[#F5F1E7]">{currentNav?.label}</h1>
              <p className="text-xs text-[#F5F1E7]/55">
                {state?.settings.eventName || 'Lucky Draw – Premium Gift Ceremony'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B2921] border border-[#D6B45C]/20 text-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              <span className="hidden sm:inline text-[#F5F1E7]/80">
                {connected ? 'Realtime Synced' : 'Connecting...'}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewTab onNavigateTab={setActiveTab} onNotify={notify} />
          )}
          {activeTab === 'participants' && <ParticipantsTab onNotify={notify} />}
          {activeTab === 'prizes' && <PrizesTab onNotify={notify} />}
          {activeTab === 'draw' && <DrawControlTab onNotify={notify} />}
          {activeTab === 'bingo' && <BingoTab onNotify={notify} />}
          {activeTab === 'winners' && <WinnersTab onNotify={notify} />}
          {activeTab === 'settings' && <SettingsTab onNotify={notify} />}
        </main>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-5 py-3 rounded-2xl border shadow-2xl text-sm font-medium transition-all ${
            toast.type === 'err'
              ? 'bg-red-950/95 border-red-400/50 text-red-100'
              : 'bg-[#0B2921]/95 border-[#D6B45C]/55 text-[#F5F1E7]'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}

