import { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  ChevronDown,
  Disc3,
  Gift,
  Maximize2,
  Minimize2,
  Play,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LuckyBalloon } from '../components/display/LuckyBalloon';
import { LuckyBingo } from '../components/display/LuckyBingo';
import { LuckyBingoLive } from '../components/display/LuckyBingoLive';
import { LuckyCapsule } from '../components/display/LuckyCapsule';
import { LuckyCards } from '../components/display/LuckyCards';
import { LuckyChest } from '../components/display/LuckyChest';
import { LuckyClaw } from '../components/display/LuckyClaw';
import { LuckyCodeThenName } from '../components/display/LuckyCodeThenName';
import { LuckyEnvelope } from '../components/display/LuckyEnvelope';
import { LuckyGroupThenName } from '../components/display/LuckyGroupThenName';
import { LuckyMatrix } from '../components/display/LuckyMatrix';
import { LuckyPlinko } from '../components/display/LuckyPlinko';
import { LuckyPointerWheel } from '../components/display/LuckyPointerWheel';
import { LuckyRace } from '../components/display/LuckyRace';
import { LuckyRadar } from '../components/display/LuckyRadar';
import { LuckyReel } from '../components/display/LuckyReel';
import { LuckyScratch } from '../components/display/LuckyScratch';
import { LuckySlot } from '../components/display/LuckySlot';
import { LuckySpotlight } from '../components/display/LuckySpotlight';
import { LuckyVault } from '../components/display/LuckyVault';
import { LuckyWheel } from '../components/display/LuckyWheel';
import { useLuckyDraw } from '../context/useLuckyDraw';
import { api } from '../lib/api';
import { DRAW_STYLE_OPTIONS } from '../lib/drawStyles';
import { ceremonyAudio } from '../lib/sound';
import type { DrawStyle } from '../types/luckyDraw';

export function DisplayPage() {
  const { state, loading, activePrize, eligibleParticipants } = useLuckyDraw();
  const [localSoundMuted, setLocalSoundMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [gachaOpenedSpinId, setGachaOpenedSpinId] = useState<string | null>(null);
  const [styleMenuOpen, setStyleMenuOpen] = useState(false);
  const [localStyleOverride, setLocalStyleOverride] = useState<{
    serverBase: DrawStyle;
    chosen: DrawStyle;
  } | null>(null);
  const styleMenuRef = useRef<HTMLDivElement | null>(null);
  const lastCelebratedSpinRef = useRef<string | null>(null);

  const settings = state?.settings;
  const drawState = state?.drawState;
  const serverStyle: DrawStyle = settings?.drawStyle || 'wheel';
  const drawStyle: DrawStyle =
    localStyleOverride && localStyleOverride.serverBase === serverStyle
      ? localStyleOverride.chosen
      : serverStyle;
  const effectiveSound = Boolean(settings?.soundEnabled) && !localSoundMuted;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (styleMenuRef.current && !styleMenuRef.current.contains(e.target as Node)) {
        setStyleMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  // For interactive reveal styles (gacha, scratch, envelope, balloon, chest), wait for user click before fullscreen celebration
  const isInteractiveRevealStyle =
    drawStyle === 'gacha' ||
    drawStyle === 'scratch' ||
    drawStyle === 'envelope' ||
    drawStyle === 'balloon' ||
    drawStyle === 'chest';
  const isWaitingGachaClick =
    isInteractiveRevealStyle &&
    drawState?.status === 'celebrating' &&
    Boolean(drawState.currentSpinId) &&
    gachaOpenedSpinId !== drawState?.currentSpinId;

  const showCelebrationOverlay =
    drawState?.status === 'celebrating' &&
    (drawState.batchWinners.length ?? 0) > 0 &&
    !isWaitingGachaClick;

  useEffect(() => {
    if (!showCelebrationOverlay || !drawState?.currentSpinId) {
      return;
    }
    if (lastCelebratedSpinRef.current === drawState.currentSpinId) {
      return;
    }
    lastCelebratedSpinRef.current = drawState.currentSpinId;

    if (effectiveSound) {
      ceremonyAudio.playWinCelebration();
    }

    if (settings?.confettiEnabled !== false) {
      const colors = ['#D6B45C', '#0F5B46', '#F5F1E7', '#FFE599', '#1D9A76'];
      confetti({
        particleCount: 110,
        spread: 85,
        origin: { y: 0.55 },
        colors,
      });
      setTimeout(() => {
        confetti({
          particleCount: 70,
          angle: 60,
          spread: 65,
          origin: { x: 0.1, y: 0.65 },
          colors,
        });
        confetti({
          particleCount: 70,
          angle: 120,
          spread: 65,
          origin: { x: 0.9, y: 0.65 },
          colors,
        });
      }, 320);
    }
  }, [showCelebrationOverlay, drawState?.currentSpinId, effectiveSound, settings?.confettiEnabled]);

  const wheelCandidates = useMemo(() => {
    if (!state) return [];
    if (
      (drawState?.status === 'spinning' || drawState?.status === 'celebrating') &&
      drawState.wheelCandidateIds.length > 0
    ) {
      const map = new Map(state.participants.map((p) => [p.id, p]));
      const resolved = drawState.wheelCandidateIds
        .map((id) => map.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));
      if (resolved.length > 0) return resolved;
    }
    return eligibleParticipants;
  }, [state, drawState, eligibleParticipants]);

  const handleStartSpin = async () => {
    if (!drawState || drawState.status === 'spinning' || starting) return;
    ceremonyAudio.unlock();
    setErrorBanner(null);
    setStarting(true);
    try {
      await api.displayStartDraw();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'ไม่สามารถเริ่มจับสลากได้');
      setTimeout(() => setErrorBanner(null), 4000);
    } finally {
      setStarting(false);
    }
  };

  const handleDismissCelebration = async () => {
    try {
      await api.dismissCelebration();
    } catch {
      // ignore
    }
  };

  if (loading || !state || !settings || !drawState) {
    return (
      <div className="min-h-screen bg-[#111714] flex items-center justify-center text-[#F5F1E7]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-2 border-[#D6B45C] border-t-transparent animate-spin" />
          <p className="text-sm tracking-widest uppercase text-[#D6B45C]">
            กำลังเตรียมเวทีจับสลาก...
          </p>
        </div>
      </div>
    );
  }

  const primary = settings.primaryColor || '#0F5B46';
  const deep = settings.deepColor || '#0B3D32';
  const accent = settings.accentColor || '#D6B45C';
  const isSpinning = drawState.status === 'spinning';
  const isCelebrating = drawState.status === 'celebrating';
  const recentWinners = state.winners.slice(0, 8);
  const canStart =
    settings.allowDisplayStart &&
    !isSpinning &&
    !isWaitingGachaClick &&
    Boolean(activePrize) &&
    (activePrize?.remainingQty ?? 0) > 0 &&
    (activePrize?.isActive ?? false) &&
    eligibleParticipants.length > 0;

  return (
    <div
      className="min-h-screen w-full relative overflow-hidden flex flex-col justify-between text-[#F5F1E7]"
      style={{
        background: `radial-gradient(circle at 50% 18%, ${primary}55 0%, ${deep} 42%, #0B120F 100%)`,
      }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage: `radial-gradient(${accent}30 1px, transparent 1px)`,
          backgroundSize: '36px 36px',
        }}
      />

      {/* Floating Top-Right Display Controls (No Top Bar Strip) */}
      <div className="fixed top-4 right-5 z-30 flex items-center gap-2">
        {/* Compact Draw Style Picker */}
        <div ref={styleMenuRef} className="relative">
          <button
            type="button"
            disabled={isSpinning}
            onClick={() => setStyleMenuOpen((o) => !o)}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0B1411]/80 backdrop-blur-md border border-[#D6B45C]/30 text-xs font-medium text-[#F5F1E7] hover:border-[#D6B45C]/75 hover:bg-[#0F5B46]/45 transition cursor-pointer disabled:opacity-50"
            title="เลือกรูปแบบวงล้อ / การสุ่ม"
          >
            <Disc3 className="w-4 h-4 text-[#D6B45C]" />
            <span className="hidden sm:inline">
              {DRAW_STYLE_OPTIONS.find((o) => o.id === drawStyle)?.label.replace(/^\d+\.\s*/, '') ||
                'รูปแบบการสุ่ม'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#D6B45C]" />
          </button>

          {styleMenuOpen && (
            <div className="absolute right-0 mt-2 w-80 max-h-[72vh] overflow-y-auto rounded-2xl bg-[#0B1411]/95 backdrop-blur-xl border border-[#D6B45C]/40 shadow-2xl p-2 space-y-1 z-40">
              <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D6B45C]/80">
                เลือกรูปแบบการสุ่ม
              </div>
              {DRAW_STYLE_OPTIONS.map((opt) => {
                const active = drawStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setLocalStyleOverride({ serverBase: serverStyle, chosen: opt.id });
                      setStyleMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl transition cursor-pointer ${
                      active
                        ? 'bg-[#D6B45C] text-[#111714]'
                        : 'text-[#F5F1E7] hover:bg-[#0F5B46]/45'
                    }`}
                  >
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div
                      className={`text-[11px] ${
                        active ? 'text-[#111714]/75' : 'text-[#F5F1E7]/55'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            ceremonyAudio.unlock();
            setLocalSoundMuted((m) => !m);
          }}
          title={effectiveSound ? 'ปิดเสียง' : 'เปิดเสียง'}
          className="p-2.5 rounded-xl bg-[#0B1411]/80 backdrop-blur-md border border-[#D6B45C]/30 text-[#F5F1E7] hover:border-[#D6B45C]/75 hover:bg-[#0F5B46]/45 transition cursor-pointer"
        >
          {effectiveSound ? (
            <Volume2 className="w-5 h-5 text-[#D6B45C]" />
          ) : (
            <VolumeX className="w-5 h-5 text-[#F5F1E7]/50" />
          )}
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullscreen ? 'ออกจากเต็มหน้าจอ' : 'เต็มหน้าจอ'}
          className="p-2.5 rounded-xl bg-[#0B1411]/80 backdrop-blur-md border border-[#D6B45C]/30 text-[#F5F1E7] hover:border-[#D6B45C]/75 hover:bg-[#0F5B46]/45 transition cursor-pointer"
        >
          {isFullscreen ? (
            <Minimize2 className="w-5 h-5 text-[#D6B45C]" />
          ) : (
            <Maximize2 className="w-5 h-5 text-[#D6B45C]" />
          )}
        </button>
      </div>

      {errorBanner && (
        <div className="relative z-30 mx-auto mt-3 px-5 py-2 rounded-full bg-red-950/90 border border-red-400/40 text-red-100 text-sm shadow-lg">
          {errorBanner}
        </div>
      )}

      {/* Stage: Strictly 4 Core Sections (Active Prize, Participants, Draw Mechanism, Winners) */}
      <main className="relative z-10 flex-1 max-w-[1600px] w-full mx-auto px-5 lg:px-10 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* 1 & 2. Left Column: Active Prize + Eligible Participants */}
        <section className="lg:col-span-3 flex flex-col gap-4 order-2 lg:order-1">
          <div className="luxury-card rounded-3xl p-5 border border-[#D6B45C]/30">
            <div className="flex items-center justify-between mb-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#D6B45C]">
                <Gift className="w-4 h-4" />
                รางวัลที่กำลังจับสลาก
              </span>
              {activePrize && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#0F5B46]/50 text-[#8BE3C4] border border-[#1D8C6D]/40">
                  เหลือ {activePrize.remainingQty}/{activePrize.totalQty}
                </span>
              )}
            </div>

            {activePrize ? (
              <div className="space-y-3">
                {activePrize.imageUrl ? (
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#D6B45C]/25 bg-[#0B1411]">
                    <img
                      src={activePrize.imageUrl}
                      alt={activePrize.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="aspect-[16/10] w-full rounded-2xl border border-[#D6B45C]/25 flex items-center justify-center"
                    style={{ background: `linear-gradient(135deg, ${primary}77, #0B1411)` }}
                  >
                    <Award className="w-14 h-14 text-[#D6B45C]/85" />
                  </div>
                )}

                <div>
                  <h2 className="text-xl font-bold text-[#F5F1E7] leading-snug">
                    {activePrize.name}
                  </h2>
                  {activePrize.valueText && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D6B45C]/15 border border-[#D6B45C]/35 text-sm font-semibold text-[#F2D583]">
                      <Sparkles className="w-3.5 h-3.5" />
                      มูลค่า {activePrize.valueText}
                    </div>
                  )}
                  {activePrize.description && (
                    <p className="mt-2.5 text-sm text-[#F5F1E7]/70 leading-relaxed">
                      {activePrize.description}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-sm text-[#F5F1E7]/55">
                ยังไม่มีรางวัลที่เลือกไว้
              </div>
            )}
          </div>

          <div className="luxury-card rounded-2xl p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#0F5B46]/50 border border-[#D6B45C]/25 flex items-center justify-center">
                <Users className="w-5 h-5 text-[#D6B45C]" />
              </div>
              <div>
                <div className="text-xs text-[#F5F1E7]/60">ผู้เข้าร่วมที่มีสิทธิ์ลุ้น</div>
                <div className="text-xs text-[#D6B45C]/90">
                  กลุ่ม: {drawState.eligibleGroup === 'ALL' ? 'ทั้งหมด' : drawState.eligibleGroup}
                </div>
              </div>
            </div>
            <div className="text-3xl font-bold text-[#F5F1E7] tabular-nums">
              {eligibleParticipants.length}
            </div>
          </div>
        </section>

        {/* 3. Center Column: Active Wheel / Randomizer + Start Button */}
        <section className="lg:col-span-6 flex flex-col items-center justify-center gap-6 order-1 lg:order-2">
          {drawStyle === 'wheel' && (
            <LuckyWheel
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              spinId={drawState.currentSpinId}
              spinStartedAt={drawState.spinStartedAt}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'wheel_pointer' && (
            <LuckyPointerWheel
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'reel' && (
            <LuckyReel
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'slot' && (
            <LuckySlot
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'spotlight' && (
            <LuckySpotlight
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'gacha' && (
            <LuckyCapsule
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              confettiEnabled={settings.confettiEnabled}
              onOpened={() => setGachaOpenedSpinId(drawState.currentSpinId)}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'cards' && (
            <LuckyCards
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'matrix' && (
            <LuckyMatrix
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'claw' && (
            <LuckyClaw
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'race' && (
            <LuckyRace
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'scratch' && (
            <LuckyScratch
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              confettiEnabled={settings.confettiEnabled}
              onOpened={() => setGachaOpenedSpinId(drawState.currentSpinId)}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'envelope' && (
            <LuckyEnvelope
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              confettiEnabled={settings.confettiEnabled}
              onOpened={() => setGachaOpenedSpinId(drawState.currentSpinId)}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'bingo' && (
            <LuckyBingo
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'radar' && (
            <LuckyRadar
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'code_then_name' && (
            <LuckyCodeThenName
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'group_then_name' && (
            <LuckyGroupThenName
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'vault' && (
            <LuckyVault
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'plinko' && (
            <LuckyPlinko
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              spinDurationMs={drawState.spinDurationMs}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'balloon' && (
            <LuckyBalloon
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              confettiEnabled={settings.confettiEnabled}
              onOpened={() => setGachaOpenedSpinId(drawState.currentSpinId)}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'chest' && (
            <LuckyChest
              candidates={wheelCandidates}
              isSpinning={isSpinning}
              isCelebrating={isCelebrating}
              spinId={drawState.currentSpinId}
              targetParticipantId={drawState.targetParticipantId}
              soundEnabled={effectiveSound}
              confettiEnabled={settings.confettiEnabled}
              onOpened={() => setGachaOpenedSpinId(drawState.currentSpinId)}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle === 'bingo_live' && (
            <LuckyBingoLive
              bingoState={state.bingoState}
              soundEnabled={effectiveSound}
              allowDisplayStart={settings.allowDisplayStart}
              primaryColor={primary}
              deepColor={deep}
              accentColor={accent}
            />
          )}

          {drawStyle !== 'bingo_live' && (
            <div className="flex flex-col items-center gap-2">
              {settings.allowDisplayStart && !isWaitingGachaClick ? (
                <button
                  type="button"
                  onClick={handleStartSpin}
                  disabled={!canStart || starting}
                  className="group relative inline-flex items-center gap-3 px-10 py-4 rounded-full text-lg font-bold text-[#111714] bg-gradient-to-r from-[#C8A143] via-[#F2D98D] to-[#C8A143] shadow-[0_10px_35px_rgba(214,180,92,0.4)] hover:shadow-[0_14px_45px_rgba(214,180,92,0.6)] hover:scale-[1.03] active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
                >
                  <Play className="w-5 h-5 fill-[#111714]" />
                  <span>{isSpinning ? 'กำลังสุ่มผู้โชคดี...' : 'เริ่มสุ่มรางวัล (START)'}</span>
                </button>
              ) : isWaitingGachaClick ? null : (
                <div className="px-6 py-3 rounded-full bg-[#0B1411]/70 border border-[#D6B45C]/25 text-sm text-[#D6B45C]">
                  {isSpinning ? 'กำลังสุ่มผู้โชคดี...' : 'รอผู้ควบคุมเวทีกดเริ่มสุ่มรางวัล'}
                </div>
              )}

              {drawState.winnerCountPerDraw > 1 && (
                <span className="text-xs text-[#F5F1E7]/65">
                  รอบนี้สุ่มผู้โชคดี {drawState.winnerCountPerDraw} ท่าน
                </span>
              )}
            </div>
          )}
        </section>

        {/* 4. Right Column: Winners List */}
        {settings.showPreviousWinners && (
          <section className="lg:col-span-3 order-3">
            <div className="luxury-card rounded-3xl p-5 border border-[#D6B45C]/25 h-full max-h-[540px] flex flex-col">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#D6B45C]/15">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#D6B45C]" />
                  <h3 className="text-sm font-semibold text-[#F5F1E7]">ผู้ได้รับรางวัลล่าสุด</h3>
                </div>
                <span className="text-xs text-[#D6B45C] font-medium">
                  {state.winners.length} รางวัล
                </span>
              </div>

              {recentWinners.length === 0 ? (
                <div className="flex-1 py-12 text-center text-sm text-[#F5F1E7]/45">
                  ยังไม่มีผู้โชคดีในขณะนี้
                </div>
              ) : (
                <div className="space-y-2.5 overflow-y-auto pr-1">
                  {recentWinners.map((w, idx) => (
                    <motion.div
                      key={w.id}
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.04 }}
                      className="p-3 rounded-xl bg-[#0B1411]/75 border border-[#D6B45C]/15 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[#F5F1E7] truncate">
                          {w.participantName}
                        </div>
                        <div className="text-xs text-[#D6B45C] truncate mt-0.5">{w.prizeName}</div>
                      </div>
                      <span className="shrink-0 text-[11px] px-2 py-0.5 rounded-md bg-[#0F5B46]/45 text-[#9EE8CE]">
                        {w.department}
                      </span>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Fullscreen Winner Celebration Overlay */}
      <AnimatePresence>
        {showCelebrationOverlay && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/82 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.8, y: 24, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 220, damping: 20 }}
              className="relative max-w-3xl w-full rounded-[32px] p-8 sm:p-12 text-center border-2 border-[#D6B45C]/70 shadow-[0_0_90px_rgba(214,180,92,0.35)]"
              style={{
                background: `radial-gradient(circle at top, ${primary} 0%, ${deep} 50%, #0D1612 100%)`,
              }}
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#D6B45C]/20 border border-[#D6B45C]/50 text-[#F6E29C] text-sm font-semibold tracking-wider uppercase mb-5">
                <Sparkles className="w-4 h-4" />
                Congratulations • ขอแสดงความยินดี
              </div>

              <div className="text-base sm:text-lg text-[#D6B45C] font-medium mb-2">
                {drawState.batchWinners[0]?.prizeName}
                {drawState.batchWinners[0]?.prizeValueText
                  ? ` (${drawState.batchWinners[0].prizeValueText})`
                  : ''}
              </div>

              {drawState.batchWinners.length === 1 ? (
                <div className="my-6">
                  <div className="font-display text-4xl sm:text-6xl font-bold text-[#F5F1E7] drop-shadow-[0_4px_24px_rgba(214,180,92,0.45)] leading-tight">
                    {drawState.batchWinners[0].participantName}
                  </div>
                  <div className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 text-sm text-[#F5F1E7]/85">
                    แผนก / กลุ่ม: {drawState.batchWinners[0].department}
                  </div>
                </div>
              ) : (
                <div className="my-6 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[45vh] overflow-y-auto px-2">
                  {drawState.batchWinners.map((winner, idx) => (
                    <motion.div
                      key={winner.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.08 }}
                      className="p-4 rounded-2xl bg-[#0B1411]/75 border border-[#D6B45C]/45 text-left"
                    >
                      <div className="text-xs text-[#D6B45C] font-semibold">
                        ผู้โชคดี #{idx + 1}
                      </div>
                      <div className="text-xl font-bold text-[#F5F1E7] mt-0.5">
                        {winner.participantName}
                      </div>
                      <div className="text-xs text-[#F5F1E7]/65 mt-0.5">{winner.department}</div>
                    </motion.div>
                  ))}
                </div>
              )}

              <div className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={handleDismissCelebration}
                  className="px-8 py-3 rounded-full bg-gradient-to-r from-[#C8A143] via-[#F2D98D] to-[#C8A143] text-[#111714] font-bold text-sm shadow-lg hover:brightness-110 transition cursor-pointer"
                >
                  ดำเนินการต่อ
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
