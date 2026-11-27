import { useEffect, useMemo, useRef, useState } from 'react';
import { computeOvershootPosition } from '../../lib/animation';
import { ceremonyAudio } from '../../lib/sound';
import type { Participant } from '../../types/luckyDraw';

interface LuckyWheelProps {
  candidates: Participant[];
  isSpinning: boolean;
  spinId: string | null;
  spinStartedAt: number | null;
  spinDurationMs: number;
  targetParticipantId: string | null;
  soundEnabled: boolean;
  primaryColor?: string;
  deepColor?: string;
  accentColor?: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeWedge(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return [
    'M',
    cx,
    cy,
    'L',
    start.x,
    start.y,
    'A',
    r,
    r,
    0,
    largeArc,
    0,
    end.x,
    end.y,
    'Z',
  ].join(' ');
}

function hashSeed(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return (h % 1000) / 1000;
}

const MAX_READABLE_SLICES = 12;

export function LuckyWheel({
  candidates,
  isSpinning,
  spinId,
  spinStartedAt,
  spinDurationMs,
  targetParticipantId,
  soundEnabled,
  primaryColor = '#0F5B46',
  deepColor = '#0B3D32',
  accentColor = '#D6B45C',
}: LuckyWheelProps) {
  const [rotation, setRotation] = useState(0);
  const [pointerKick, setPointerKick] = useState(false);
  const [activeSliceIndex, setActiveSliceIndex] = useState(0);
  const rotationRef = useRef(0);
  const animFrameRef = useRef<number | null>(null);
  const lastSpinIdRef = useRef<string | null>(null);
  const lastSliceRef = useRef<number>(-1);
  const bouncePlayedRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const wheelItems = useMemo(() => {
    if (candidates.length === 0) {
      return [
        {
          id: 'empty',
          name: 'รอรายชื่อผู้เข้าร่วม',
          department: '',
          employeeCode: '',
          createdAt: '',
        },
      ];
    }
    if (candidates.length === 1) {
      return [candidates[0], { ...candidates[0], id: `${candidates[0].id}-dup` }];
    }
    if (candidates.length <= MAX_READABLE_SLICES) {
      return candidates;
    }

    const sliceList: Participant[] = [];
    const target = targetParticipantId
      ? candidates.find((c) => c.id === targetParticipantId)
      : undefined;

    if (target) sliceList.push(target);
    for (const c of candidates) {
      if (sliceList.length >= MAX_READABLE_SLICES) break;
      if (c.id !== target?.id) sliceList.push(c);
    }

    if (spinId && sliceList.length > 1) {
      const shift = Math.floor(hashSeed(spinId) * sliceList.length);
      return [...sliceList.slice(shift), ...sliceList.slice(0, shift)];
    }
    return sliceList;
  }, [candidates, targetParticipantId, spinId]);

  const sliceAngle = 360 / wheelItems.length;

  useEffect(() => {
    if (!isSpinning || !spinId || !targetParticipantId) return;
    if (lastSpinIdRef.current === spinId) return;
    lastSpinIdRef.current = spinId;
    bouncePlayedRef.current = false;

    const targetIndex = Math.max(
      0,
      wheelItems.findIndex((p) => p.id === targetParticipantId),
    );

    const startRotation = rotationRef.current;
    // Land cleanly near center of winning wedge
    const centerOfTarget = targetIndex * sliceAngle + sliceAngle / 2;

    const desiredMod = (360 - (centerOfTarget % 360) + 360) % 360;
    const currentMod = ((startRotation % 360) + 360) % 360;
    let delta = desiredMod - currentMod;
    if (delta < 0) delta += 360;

    const extraTurns = 360 * (7 + Math.floor(hashSeed(`${spinId}-turns`) * 2));
    const targetRotation = startRotation + extraTurns + delta;
    // Overshoot slightly past center (~42% of a wedge) then spring back cleanly!
    const overshootDeg = Math.min(sliceAngle * 0.48, 16);

    const duration = Math.max(2500, spinDurationMs || 6000);
    const startTime = performance.now();

    if (soundEnabledRef.current) {
      ceremonyAudio.playStartFanfare();
    }

    const animate = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const currentAngle = computeOvershootPosition(t, startRotation, targetRotation, overshootDeg);

      rotationRef.current = currentAngle;
      setRotation(currentAngle);

      const normalized = ((360 - (currentAngle % 360)) + 360) % 360;
      const currentSlice = Math.floor(normalized / sliceAngle) % wheelItems.length;
      setActiveSliceIndex(currentSlice);

      if (t >= 0.82 && !bouncePlayedRef.current) {
        bouncePlayedRef.current = true;
        if (soundEnabledRef.current) ceremonyAudio.playBounceSnap();
      }

      if (currentSlice !== lastSliceRef.current) {
        lastSliceRef.current = currentSlice;
        if (t < 0.99) {
          setPointerKick(true);
          setTimeout(() => setPointerKick(false), 60);
          if (soundEnabledRef.current) {
            ceremonyAudio.playTick(0.92 + (1 - t) * 0.25);
          }
        }
      }

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        rotationRef.current = targetRotation;
        setRotation(targetRotation);
        setActiveSliceIndex(targetIndex);
      }
    };

    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    animFrameRef.current = requestAnimationFrame(animate);

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [isSpinning, spinId, spinStartedAt, spinDurationMs, targetParticipantId, wheelItems, sliceAngle]);

  const idleNormalized = ((360 - (rotation % 360)) + 360) % 360;
  const displayedSliceIndex = isSpinning
    ? activeSliceIndex
    : Math.floor(idleNormalized / sliceAngle) % wheelItems.length;
  const currentPointerPerson = wheelItems[displayedSliceIndex] || wheelItems[0];
  const cx = 300;
  const cy = 300;
  const radius = 274;

  return (
    <div className="relative flex flex-col items-center justify-center select-none gap-4">
      <div className="relative z-30 min-w-[270px] max-w-[90vw] px-6 py-2.5 rounded-2xl bg-[#0B1411]/90 border border-[#D6B45C]/55 shadow-[0_8px_28px_rgba(0,0,0,0.55)] text-center backdrop-blur-md">
        <div className="text-[10px] uppercase tracking-[0.2em] text-[#D6B45C]/85 font-semibold">
          {isSpinning ? 'กำลังสุ่มรายชื่อ' : 'ตำแหน่งเข็มชี้ปัจจุบัน'}
        </div>
        <div className="text-lg sm:text-xl font-bold text-[#F5F1E7] truncate mt-0.5">
          {currentPointerPerson?.name || '—'}
        </div>
      </div>

      <div className="relative flex items-center justify-center">
        <div
          className="absolute inset-4 rounded-full blur-3xl opacity-35 pointer-events-none"
          style={{
            background: `radial-gradient(circle, ${accentColor}55 0%, ${primaryColor}33 50%, transparent 75%)`,
          }}
        />

        {/* Top Ceremonial Pointer */}
        <div
          className="absolute -top-4 left-1/2 z-30 transition-transform duration-75"
          style={{
            transform: `translateX(-50%) rotate(${pointerKick ? '-14deg' : '0deg'})`,
            transformOrigin: '50% 10px',
          }}
        >
          <svg
            width="46"
            height="54"
            viewBox="0 0 48 58"
            className="drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
          >
            <defs>
              <linearGradient id="pointerGoldClean" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FFF0B8" />
                <stop offset="50%" stopColor="#D6B45C" />
                <stop offset="100%" stopColor="#8F6B1E" />
              </linearGradient>
            </defs>
            <path
              d="M24 54 L7 16 C5 9 11 2 24 2 C37 2 43 9 41 16 Z"
              fill="url(#pointerGoldClean)"
              stroke="#111714"
              strokeWidth="2.5"
            />
            <circle cx="24" cy="16" r="5" fill="#111714" stroke="#F5F1E7" strokeWidth="1.5" />
          </svg>
        </div>

        <div className="relative w-[min(76vw,440px)] h-[min(76vw,440px)] lg:w-[480px] lg:h-[480px] xl:w-[520px] xl:h-[520px]">
          <svg
            viewBox="0 0 600 600"
            className="w-full h-full drop-shadow-[0_22px_45px_rgba(0,0,0,0.65)]"
          >
            <defs>
              <linearGradient id="goldBezelClean" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F5E1A4" />
                <stop offset="40%" stopColor="#D6B45C" />
                <stop offset="75%" stopColor="#9D7825" />
                <stop offset="100%" stopColor="#EBD083" />
              </linearGradient>
              <radialGradient id="centerHubClean" cx="40%" cy="35%" r="65%">
                <stop offset="0%" stopColor="#FFF1BE" />
                <stop offset="55%" stopColor="#D6B45C" />
                <stop offset="100%" stopColor="#8A681E" />
              </radialGradient>
            </defs>

            <circle cx={cx} cy={cy} r={292} fill="url(#goldBezelClean)" />
            <circle cx={cx} cy={cy} r={280} fill="#111714" />

            <g style={{ transform: `rotate(${rotation}deg)`, transformOrigin: '300px 300px' }}>
              {wheelItems.map((person, index) => {
                const startAngle = index * sliceAngle;
                const endAngle = startAngle + sliceAngle;
                const midAngle = startAngle + sliceAngle / 2;

                const isGold = index % 2 === 1;
                const isLastEvenCollision =
                  wheelItems.length % 2 === 1 && index === wheelItems.length - 1;

                const fillBg = isLastEvenCollision
                  ? deepColor
                  : isGold
                  ? accentColor
                  : primaryColor;
                const textColor = isLastEvenCollision
                  ? '#F5F1E7'
                  : isGold
                  ? '#111714'
                  : '#F5F1E7';

                const maxChars = wheelItems.length <= 8 ? 17 : 14;
                const label =
                  person.name.length > maxChars
                    ? `${person.name.slice(0, maxChars - 1)}…`
                    : person.name;

                const pegPos = polarToCartesian(cx, cy, radius - 3, startAngle);

                return (
                  <g key={`${person.id}-${index}`}>
                    <path
                      d={describeWedge(cx, cy, radius, startAngle, endAngle)}
                      fill={fillBg}
                      stroke="#D6B45C"
                      strokeOpacity="0.5"
                      strokeWidth="1.5"
                    />
                    <text
                      x={cx}
                      y={cy}
                      fill={textColor}
                      fontSize={wheelItems.length <= 8 ? 17 : 15}
                      fontWeight="700"
                      textAnchor="end"
                      dominantBaseline="central"
                      transform={`rotate(${midAngle - 90}, ${cx}, ${cy}) translate(${radius - 26}, 0)`}
                      style={{
                        fontFamily: "'Plus Jakarta Sans', 'Noto Sans Thai', sans-serif",
                      }}
                    >
                      {label}
                    </text>
                    <circle
                      cx={pegPos.x}
                      cy={pegPos.y}
                      r="4"
                      fill="#FFF0B8"
                      stroke="#111714"
                      strokeWidth="1.3"
                    />
                  </g>
                );
              })}
            </g>

            <circle cx={cx} cy={cy} r="58" fill="#111714" stroke="url(#goldBezelClean)" strokeWidth="4" />
            <circle cx={cx} cy={cy} r="46" fill="url(#centerHubClean)" />
            <circle cx={cx} cy={cy} r="38" fill={deepColor} stroke="#F5E1A4" strokeWidth="1.5" />
            <text
              x={cx}
              y={cy - 4}
              textAnchor="middle"
              fill="#F5E1A4"
              fontSize="13"
              fontWeight="700"
              letterSpacing="2"
            >
              LUCKY
            </text>
            <text
              x={cx}
              y={cy + 14}
              textAnchor="middle"
              fill="#F5F1E7"
              fontSize="10"
              fontWeight="600"
              letterSpacing="2.5"
            >
              DRAW
            </text>
          </svg>
        </div>
      </div>

      {candidates.length > MAX_READABLE_SLICES && (
        <div className="text-xs text-[#F5F1E7]/60">
          สุ่มจากรายชื่อผู้มีสิทธิ์ทั้งหมด {candidates.length} ท่าน (แสดงบนวงล้อ {wheelItems.length} ช่องเพื่อความคมชัด)
        </div>
      )}
    </div>
  );
}
