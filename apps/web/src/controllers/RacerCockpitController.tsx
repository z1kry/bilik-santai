import { useEffect, useRef, useState } from 'react';
import type {
  EmojiReaction,
  LumbaSantaiInput,
  LumbaSantaiPhoneState,
  LumbaVehicleId,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import { LUMBA_ITEMS, LUMBA_VEHICLES, VEHICLES_BY_ID } from '../games/lumba-santai/vehicleData';
import { getBuiltTrackCurve } from '../games/lumba-santai/trackData';
import { lumbaAudio } from '../games/lumba-santai/racerAudio';
import { RacerCockpitCanvas, type LumbaCameraMode } from './RacerCockpitCanvas';

interface RacerCockpitControllerProps {
  phoneState: LumbaSantaiPhoneState | null;
  onInput: (input: LumbaSantaiInput) => void;
  onReact: (emoji: EmojiReaction) => void;
  rotationDeg?: 0 | 90 | -90;
  onFirstInteract?: () => void;
}

export function RacerCockpitController({
  phoneState,
  onInput,
  rotationDeg = 0,
  onFirstInteract,
}: RacerCockpitControllerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const cockpitRef = useRef<RacerCockpitCanvas | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const wheelZoneRef = useRef<HTMLDivElement | null>(null);

  const [steerUi, setSteerUi] = useState(0);
  const [driftHeld, setDriftHeld] = useState(false);
  const [boostHeld, setBoostHeld] = useState(false);
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const [camMode, setCamMode] = useState<LumbaCameraMode>('cockpit');

  const steerRef = useRef(0);
  const driftRef = useRef(false);
  const boostRef = useRef(false);
  const wheelPointerIdRef = useRef<number | null>(null);
  const lastHornSeqRef = useRef(0);
  const audioStartedRef = useRef<LumbaVehicleId | null>(null);

  const onInputRef = useRef(onInput);
  onInputRef.current = onInput;

  const ensureInteract = () => {
    onFirstInteract?.();
    if (phoneState && phoneState.phase === 'racing' && audioStartedRef.current !== phoneState.myVehicleId) {
      audioStartedRef.current = phoneState.myVehicleId;
      lumbaAudio.startEngine(phoneState.myVehicleId);
    }
  };

  const isDrivingPhase = phoneState?.phase === 'countdown' || phoneState?.phase === 'racing';

  // Mount Smooth Cinematic Arcade Cockpit/Chase Canvas during countdown/racing
  useEffect(() => {
    if (!isDrivingPhase || !mountRef.current) return;
    const engine = new RacerCockpitCanvas(mountRef.current);
    engine.setCameraMode(camMode);
    cockpitRef.current = engine;
    return () => {
      engine.dispose();
      cockpitRef.current = null;
      lumbaAudio.stopEngine();
      audioStartedRef.current = null;
    };
  }, [isDrivingPhase]);

  useEffect(() => {
    cockpitRef.current?.setCameraMode(camMode);
  }, [camMode]);

  // Push incoming 20 Hz Host snapshot into cockpit engine, haptics, horn audio, and minimap!
  useEffect(() => {
    if (!phoneState) return;
    cockpitRef.current?.updateState(phoneState);

    if (phoneState.vibrate) {
      triggerHaptic(phoneState.vibrate);
    }
    if (phoneState.hornSeq && phoneState.hornSeq > lastHornSeqRef.current) {
      lastHornSeqRef.current = phoneState.hornSeq;
      lumbaAudio.playHorn(phoneState.myVehicleId);
    }
    if (phoneState.phase === 'racing' && audioStartedRef.current) {
      lumbaAudio.updateEngine(phoneState.mySpeedKmh, phoneState.myNitroActive, driftRef.current);
    }

    // Draw Neon-Framed Top-Left Track Minimap
    const mini = minimapRef.current;
    if (mini && isDrivingPhase && !phoneState.myFinished) {
      const ctx = mini.getContext('2d');
      if (ctx) {
        const mw = mini.width;
        const mh = mini.height;
        ctx.clearRect(0, 0, mw, mh);

        // Subtle radar grid
        ctx.strokeStyle = 'rgba(56,189,248,0.14)';
        ctx.lineWidth = 1;
        for (let g = 16; g < mw; g += 16) {
          ctx.beginPath();
          ctx.moveTo(g, 0);
          ctx.lineTo(g, mh);
          ctx.moveTo(0, g);
          ctx.lineTo(mw, g);
          ctx.stroke();
        }

        const built = getBuiltTrackCurve(phoneState.trackId);
        const pad = 10;
        const spanX = Math.max(1, built.maxX - built.minX);
        const spanZ = Math.max(1, built.maxZ - built.minZ);
        const scale = Math.min((mw - pad * 2) / spanX, (mh - pad * 2) / spanZ);
        const offX = (mw - spanX * scale) * 0.5 - built.minX * scale;
        const offZ = (mh - spanZ * scale) * 0.5 - built.minZ * scale;

        ctx.beginPath();
        built.samples.forEach((s, idx) => {
          const x = s.pos.x * scale + offX;
          const y = s.pos.z * scale + offZ;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.strokeStyle = 'rgba(15,23,42,0.85)';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 3;
        ctx.stroke();

        for (const c of phoneState.cars) {
          if (c.eliminated) continue;
          const x = c.x * scale + offX;
          const y = c.z * scale + offZ;
          const isMe = c.id === phoneState.myId;
          ctx.beginPath();
          ctx.arc(x, y, isMe ? 5 : 3.1, 0, Math.PI * 2);
          ctx.fillStyle = isMe ? '#FF7A1A' : c.color;
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = isMe ? 2 : 1;
          ctx.stroke();
        }
      }
    }
  }, [phoneState, isDrivingPhase]);

  // 25 Hz Control Packet Stream to Host while racing
  useEffect(() => {
    if (!isDrivingPhase) return;
    const iv = window.setInterval(() => {
      cockpitRef.current?.setLocalInput(steerRef.current, driftRef.current);
      onInputRef.current({
        gameId: 'lumba-santai',
        action: 'drive',
        steer: Math.round(steerRef.current * 100) / 100,
        drift: driftRef.current,
        boost: boostRef.current,
      });
    }, 40);
    return () => window.clearInterval(iv);
  }, [isDrivingPhase]);

  // Optional 1-Tap Gyroscope Tilt Steering
  useEffect(() => {
    if (!gyroEnabled || !isDrivingPhase) return;
    const handleOrient = (e: DeviceOrientationEvent) => {
      const beta = e.beta ?? 0;
      const sign = rotationDeg === -90 ? -1 : 1;
      const norm = Math.max(-1, Math.min(1, (beta * sign) / 28));
      steerRef.current = Math.abs(norm) < 0.08 ? 0 : norm;
      setSteerUi(steerRef.current);
    };
    window.addEventListener('deviceorientation', handleOrient);
    return () => window.removeEventListener('deviceorientation', handleOrient);
  }, [gyroEnabled, isDrivingPhase, rotationDeg]);

  // Rotation-aware Virtual Steering Wheel Touch Math
  const computeSteerFromPointer = (clientX: number, clientY: number) => {
    const el = wheelZoneRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    if (rotationDeg === 90) dx = clientY - cy;
    else if (rotationDeg === -90) dx = -(clientY - cy);
    const radius = Math.max(36, Math.min(rect.width, rect.height) * 0.44);
    const val = Math.max(-1, Math.min(1, dx / radius));
    steerRef.current = Math.abs(val) < 0.05 ? 0 : val;
    setSteerUi(steerRef.current);
    cockpitRef.current?.setLocalInput(steerRef.current, driftRef.current);
  };

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#0B132B] text-white p-4">
        <div className="neo-card bg-[#0F172A] border-[#00D4FF] p-5 text-center max-w-xs">
          <div className="text-4xl mb-2">🏎️</div>
          <div className="font-display text-xl font-black text-[#FFC83D]">
            Warming Up Lumba Santai...
          </div>
          <p className="text-xs font-bold text-slate-300 mt-1">
            Hold your phone in Landscape for 1st-Person Cockpit Mode!
          </p>
        </div>
      </div>
    );
  }

  // ─── PHASE 1: LANDSCAPE GARAGE VEHICLE PICKER ────────────────────
  if (phoneState.phase === 'garage') {
    const myVeh = VEHICLES_BY_ID[phoneState.myVehicleId] ?? LUMBA_VEHICLES[0];
    return (
      <div className="flex-1 flex bg-[#0B132B] text-white overflow-hidden select-none min-h-0">
        {/* Left: 4x2 Malaysian Vehicle Turnaround Cards */}
        <div className="flex-1 p-2.5 overflow-y-auto">
          <div className="flex items-center justify-between mb-2">
            <span className="font-display text-xs font-black uppercase tracking-wider text-[#FFC83D]">
              🏎️ Choose Your Malaysian Ride · {phoneState.trackName}
            </span>
            <span className="text-[10px] font-extrabold text-[#00D4FF]">
              {phoneState.totalRacers}-Car Grid
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {LUMBA_VEHICLES.map((v) => {
              const selected = v.id === phoneState.myVehicleId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    ensureInteract();
                    triggerHaptic(18);
                    onInput({ gameId: 'lumba-santai', action: 'select-vehicle', vehicleId: v.id });
                  }}
                  className={`rounded-xl border-2 overflow-hidden text-left transition cursor-pointer flex flex-col ${
                    selected
                      ? 'border-[#FFC83D] bg-slate-800 ring-2 ring-[#FFC83D]/50 scale-[1.02]'
                      : 'border-slate-700 bg-slate-900/90 opacity-90'
                  }`}
                >
                  <img
                    src={v.cardUrl}
                    alt={v.name}
                    className="w-full h-14 sm:h-16 object-cover bg-slate-100"
                  />
                  <div className="px-1.5 py-1">
                    <div className="font-display font-black text-[10px] leading-tight truncate text-white">
                      {v.shortName}
                    </div>
                    <div className="text-[9px] font-bold text-[#00D4FF] truncate">{v.plate}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Vehicle Stats + Special Ability + READY Button */}
        <div className="w-[210px] sm:w-[235px] shrink-0 bg-[#0F172A] border-l-[3px] border-[#00D4FF]/50 p-2.5 flex flex-col justify-between gap-2">
          <div className="space-y-1.5">
            <div className="font-display font-black text-sm text-[#FFC83D] truncate">
              {myVeh.name}
            </div>
            <div className="text-[10px] font-bold text-slate-300">
              {myVeh.classLabel} · {myVeh.archetype}
            </div>

            <div className="space-y-1 pt-1">
              {(
                [
                  ['Speed', myVeh.stats.topSpeed, '#FF7A1A'],
                  ['Accel', myVeh.stats.acceleration, '#FACC15'],
                  ['Handle', myVeh.stats.handling, '#00D4FF'],
                  ['Drift', myVeh.stats.drift, '#EC4899'],
                  ['Armor', myVeh.stats.durability, '#22C55E'],
                  ['Off-Rd', myVeh.stats.offRoad, '#A3E635'],
                ] as const
              ).map(([lbl, val, col]) => (
                <div key={lbl} className="flex items-center gap-1.5 text-[10px] font-extrabold">
                  <span className="w-11 text-slate-400">{lbl}</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${(val / 5) * 100}%`, backgroundColor: col }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg bg-slate-900 border border-slate-700 p-1.5 text-[10px] leading-snug">
              <div className="font-black text-[#00D4FF]">⚡ {myVeh.abilityName}</div>
              <div className="text-slate-300 font-semibold">{myVeh.abilityDesc}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              ensureInteract();
              triggerHaptic(26);
              onInput({ gameId: 'lumba-santai', action: 'toggle-ready' });
            }}
            className={`neo-btn w-full py-2.5 text-sm font-black cursor-pointer ${
              phoneState.myReady
                ? 'bg-[#22C55E] text-[#0F172A]'
                : 'bg-[#FFC83D] text-[#0F172A]'
            }`}
          >
            {phoneState.myReady ? '✅ READY! Waiting for Host' : '🏁 TAP READY!'}
          </button>
        </div>
      </div>
    );
  }

  // ─── PHASE 3: CUP STANDINGS / VICTORY PODIUM ON PHONE ────────────
  if (phoneState.phase === 'cup-standings' || phoneState.phase === 'podium') {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#0B132B] text-white p-4 select-none">
        <div className="neo-card bg-[#0F172A] border-[#FFC83D] max-w-md w-full p-5 text-center space-y-2.5">
          <div className="text-4xl">🏆</div>
          <div className="font-display text-2xl font-black text-[#FFC83D]">
            Finished #{phoneState.myPos} / {phoneState.totalRacers}!
          </div>
          {phoneState.myAwardTitle && (
            <div className="neo-pill bg-[#00D4FF] text-[#0F172A] px-3 py-1 text-xs font-black inline-flex">
              {phoneState.myAwardTitle}
            </div>
          )}
          <div className="text-xs font-bold text-slate-300">
            Drift Score: <strong className="text-[#FFC83D]">{phoneState.myDriftScore}</strong> ·
            Look at the TV screen for full Podium &amp; Next Race!
          </div>
        </div>
      </div>
    );
  }

  // ─── PHASE 2: EXACT MOCKUP GLOSSY 1ST-PERSON LANDSCAPE COCKPIT HUD ───
  const heldItem = phoneState.myHeldItem ? LUMBA_ITEMS[phoneState.myHeldItem] : null;
  const nitroReady = phoneState.myNitro >= 22;
  const nitroSegments = Math.round((phoneState.myNitro / 100) * 4);

  return (
    <div
      className="relative flex-1 w-full h-full bg-[#0B132B] overflow-hidden select-none touch-none"
      onPointerDown={ensureInteract}
    >
      {/* Full-Bleed Artwork-First Illustrated 2.5D Road + Real Transparent Cockpit Overlay */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* ─── TOP-LEFT HUD: NEON-BLUE MINIMAP + ITALIC POS + GLOWING COMBO POPUP ─── */}
      <div className="pointer-events-none absolute top-2 left-2.5 z-10 flex items-start gap-2.5">
        <div className="w-[84px] h-[84px] rounded-xl border-[2.5px] border-[#38BDF8] bg-[#0B132B]/72 backdrop-blur-xs flex items-center justify-center overflow-hidden shadow-[0_0_16px_rgba(56,189,248,0.55)]">
          {phoneState.myFinished ? (
            <div className="text-center">
              <div className="text-4xl leading-none drop-shadow-[0_0_10px_#FACC15]">🏆</div>
              <div className="text-[9px] font-black italic text-[#FFC83D] mt-0.5">VICTORY!</div>
            </div>
          ) : (
            <canvas ref={minimapRef} width={84} height={84} className="w-full h-full" />
          )}
        </div>

        <div className="space-y-1">
          <div
            className="inline-flex items-baseline gap-1.5 rounded-md bg-gradient-to-r from-[#0F172A]/92 to-[#1E293B]/80 border border-[#38BDF8]/70 px-2.5 py-0.5 italic font-black text-white shadow-lg"
            style={{ transform: 'skewX(-10deg)' }}
          >
            <span className="text-[11px] tracking-wider text-slate-200">POS:</span>
            <span className="text-base text-[#FFC83D] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
              {phoneState.myPos}
            </span>
            <span className="text-xs text-slate-300">/{phoneState.totalRacers}</span>
            {phoneState.mode === 'elimination' && (
              <span className="ml-1 not-italic text-[11px]">
                {'❤️'.repeat(Math.max(0, phoneState.myHearts))}
              </span>
            )}
          </div>

          {phoneState.popupText && (
            <div
              className={`font-display italic font-black text-sm sm:text-base tracking-wide drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] animate-pop ${
                phoneState.popupTone === 'warn'
                  ? 'text-red-400'
                  : phoneState.popupTone === 'nitro'
                    ? 'text-[#FF7A1A]'
                    : phoneState.popupTone === 'win'
                      ? 'text-[#4ADE80]'
                      : 'text-[#FDE047]'
              }`}
            >
              {phoneState.popupText}
            </div>
          )}
        </div>
      </div>

      {/* ─── TOP-RIGHT HUD: CAM TOGGLE + GYRO + ITALIC LAP + FIERY 4-BAR FLAME NITRO ─── */}
      <div className="absolute top-2 right-2.5 z-10 flex flex-col items-end gap-1.5">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              ensureInteract();
              triggerHaptic(14);
              setCamMode((m) => (m === 'cockpit' ? 'chase' : 'cockpit'));
            }}
            className={`px-2 py-0.5 rounded-full border text-[10px] font-black cursor-pointer transition ${
              camMode === 'chase'
                ? 'bg-[#00D4FF] text-[#0F172A] border-white shadow-[0_0_10px_rgba(0,212,255,0.7)]'
                : 'bg-[#0F172A]/82 text-slate-200 border-slate-500'
            }`}
          >
            {camMode === 'cockpit' ? '👁️ Cam: Cockpit' : '🏎️ Cam: Chase'}
          </button>

          <button
            type="button"
            onClick={() => {
              ensureInteract();
              setGyroEnabled((g) => !g);
            }}
            className={`px-2 py-0.5 rounded-full border text-[10px] font-black cursor-pointer ${
              gyroEnabled
                ? 'bg-[#22C55E] text-[#0F172A] border-white'
                : 'bg-[#0F172A]/82 text-slate-200 border-slate-500'
            }`}
          >
            📱 {gyroEnabled ? 'Gyro ON' : 'Gyro'}
          </button>

          <div
            className="rounded-md bg-gradient-to-r from-[#0F172A]/92 to-[#1E293B]/80 border border-white/35 px-3 py-0.5 italic font-black text-white shadow-lg"
            style={{ transform: 'skewX(-10deg)' }}
          >
            {phoneState.mode === 'drift-jam' ? (
              <span className="text-xs">
                ⏱ {Math.floor((phoneState.timeLeftSec ?? 0) / 60)}:
                {String((phoneState.timeLeftSec ?? 0) % 60).padStart(2, '0')} · 🔥
                {phoneState.myDriftScore}
              </span>
            ) : (
              <span className="text-xs">
                LAP <span className="text-sm text-[#FFC83D]">{phoneState.myLap}</span>/{phoneState.totalLaps}
                {phoneState.myLap === phoneState.totalLaps && phoneState.totalLaps <= 5 && (
                  <span className="ml-1.5 px-1.5 py-0.5 rounded bg-gradient-to-r from-[#FF7A1A] to-[#EF4444] text-[9px] text-white">
                    FINAL LAP
                  </span>
                )}
              </span>
            )}
          </div>
        </div>

        {/* Fiery Glowing 4-Segment Flame Nitro Bar matching all 9 mockups! */}
        <div
          className="flex items-center gap-1 bg-[#0F172A]/88 border-[2px] border-[#F97316] rounded-md px-2 py-1 shadow-[0_0_16px_rgba(249,115,22,0.55)]"
          style={{ transform: 'skewX(-14deg)' }}
        >
          {[0, 1, 2, 3].map((seg) => {
            const filled = seg < nitroSegments || phoneState.myNitroActive;
            return (
              <div
                key={seg}
                className={`w-7 h-3 rounded-[2px] transition ${
                  filled
                    ? 'bg-gradient-to-r from-[#EA580C] via-[#FACC15] to-[#FEF08A] shadow-[0_0_10px_#FF7A1A]'
                    : 'bg-slate-800/90'
                }`}
              />
            );
          })}
          <span className="not-italic text-xs leading-none ml-0.5">🔥</span>
        </div>
      </div>

      {/* ─── COUNTDOWN OVERLAY ─── */}
      {phoneState.phase === 'countdown' && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="font-display italic text-8xl font-black text-[#FFC83D] drop-shadow-[0_6px_0_#0F172A]">
            {phoneState.countdownVal && phoneState.countdownVal > 0 ? phoneState.countdownVal : 'GO!'}
          </div>
        </div>
      )}

      {/* ─── ELIMINATED CHAOS DURIAN MODE ─── */}
      {phoneState.myEliminated ? (
        <div className="absolute inset-x-0 bottom-5 z-20 flex justify-center px-4">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(30);
              onInput({ gameId: 'lumba-santai', action: 'elim-hazard' });
            }}
            className="neo-btn bg-[#FFC83D] text-[#0F172A] px-6 py-3.5 text-base font-black cursor-pointer"
          >
            💀 ELIMINATED! TAP TO DROP CHAOS DURIAN &amp; HONK! 🥭
          </button>
        </div>
      ) : (
        <>
          {/* ─── BOTTOM-LEFT: EXACT GLOWING CYAN/AMBER VIRTUAL STEERING WHEEL ─── */}
          <div
            ref={wheelZoneRef}
            onPointerDown={(e) => {
              ensureInteract();
              wheelPointerIdRef.current = e.pointerId;
              (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
              computeSteerFromPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (wheelPointerIdRef.current !== e.pointerId) return;
              computeSteerFromPointer(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (wheelPointerIdRef.current !== e.pointerId) return;
              wheelPointerIdRef.current = null;
              steerRef.current = 0;
              setSteerUi(0);
              cockpitRef.current?.setLocalInput(0, driftRef.current);
            }}
            onPointerCancel={() => {
              wheelPointerIdRef.current = null;
              steerRef.current = 0;
              setSteerUi(0);
              cockpitRef.current?.setLocalInput(0, driftRef.current);
            }}
            className="absolute bottom-2.5 left-3 z-20 w-[134px] h-[134px] sm:w-[148px] sm:h-[148px] flex items-center justify-center cursor-pointer"
          >
            {/* Outer curved directional steering arrows */}
            <svg viewBox="0 0 140 140" className="pointer-events-none absolute inset-0 w-full h-full">
              <defs>
                <linearGradient id="steerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="50%" stopColor="#E0F2FE" />
                  <stop offset="100%" stopColor="#FACC15" />
                </linearGradient>
              </defs>
              <path
                d="M 24 44 A 56 56 0 0 1 60 14"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <polygon points="18,48 23,36 31,45" fill="#38BDF8" />
              <path
                d="M 80 14 A 56 56 0 0 1 116 44"
                fill="none"
                stroke="#FACC15"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <polygon points="122,48 109,45 117,36" fill="#FACC15" />
            </svg>

            <div
              className="w-[106px] h-[106px] sm:w-[116px] sm:h-[116px] rounded-full bg-[#0F172A]/28 backdrop-blur-[1.5px] flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.55)] transition-transform duration-75"
              style={{ transform: `rotate(${steerUi * 54}deg)` }}
            >
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <defs>
                  <linearGradient id="rimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="55%" stopColor="#BAE6FD" />
                    <stop offset="100%" stopColor="#FACC15" />
                  </linearGradient>
                </defs>
                <circle cx="50" cy="50" r="43" fill="none" stroke="url(#rimGrad)" strokeWidth="8" opacity="0.92" />
                <line x1="12" y1="50" x2="88" y2="50" stroke="url(#rimGrad)" strokeWidth="7" strokeLinecap="round" opacity="0.88" />
                <line x1="50" y1="50" x2="50" y2="88" stroke="url(#rimGrad)" strokeWidth="7" strokeLinecap="round" opacity="0.88" />
                <circle cx="50" cy="50" r="14" fill="rgba(15,23,42,0.72)" stroke="#7DD3FC" strokeWidth="3" />
              </svg>
            </div>
          </div>

          {/* ─── BOTTOM-RIGHT: 3 EXACT GLOSSY ORB BUTTONS (BOOST / DRIFT / ITEM) ─── */}
          <div className="absolute bottom-2.5 right-3 z-20 flex flex-col items-end gap-2">
            {/* TOP ORB: BOOST (Fiery Glossy Red-Orange) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                ensureInteract();
                boostRef.current = true;
                setBoostHeld(true);
                if (nitroReady) {
                  triggerHaptic(28);
                  lumbaAudio.playNitro();
                }
              }}
              onPointerUp={() => {
                boostRef.current = false;
                setBoostHeld(false);
              }}
              onPointerLeave={() => {
                boostRef.current = false;
                setBoostHeld(false);
              }}
              className={`w-[66px] h-[66px] rounded-full border-[3px] flex flex-col items-center justify-center font-display italic font-black text-[12px] tracking-wide transition active:scale-95 cursor-pointer ${
                boostHeld || phoneState.myNitroActive
                  ? 'bg-gradient-to-b from-[#FB923C] via-[#EA580C] to-[#9A3412] text-white border-[#FEF08A] shadow-[0_0_28px_#FF7A1A] scale-105'
                  : nitroReady
                    ? 'bg-gradient-to-b from-[#F97316] via-[#EA580C] to-[#9A3412] text-white border-[#FDBA74] shadow-[0_0_18px_rgba(249,115,22,0.8)]'
                    : 'bg-gradient-to-b from-slate-700/80 to-slate-900/90 text-slate-300 border-slate-500/80'
              }`}
            >
              <span>BOOST</span>
            </button>

            {/* MIDDLE ORB: DRIFT (Glossy Electric Cyan with Tire Icon) */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                ensureInteract();
                driftRef.current = true;
                setDriftHeld(true);
                triggerHaptic(18);
              }}
              onPointerUp={() => {
                driftRef.current = false;
                setDriftHeld(false);
              }}
              onPointerLeave={() => {
                driftRef.current = false;
                setDriftHeld(false);
              }}
              className={`w-[68px] h-[68px] rounded-full border-[3px] flex flex-col items-center justify-center font-display italic font-black text-[11px] tracking-wide transition active:scale-95 cursor-pointer ${
                driftHeld || phoneState.myDriftTier > 0
                  ? 'bg-gradient-to-b from-[#38BDF8] via-[#0284C7] to-[#1E3A8A] text-white border-white shadow-[0_0_28px_#00D4FF] scale-105'
                  : 'bg-gradient-to-b from-[#38BDF8]/90 via-[#0284C7]/90 to-[#1E40AF]/95 text-white border-[#BAE6FD] shadow-[0_0_16px_rgba(56,189,248,0.65)]'
              }`}
            >
              <span className="not-italic text-base leading-none">🛞</span>
              <span>DRIFT</span>
            </button>

            {/* BOTTOM ORB: ITEM / HORN (Rich Golden Glossy Orb) */}
            <button
              type="button"
              onClick={() => {
                ensureInteract();
                triggerHaptic(24);
                if (heldItem) lumbaAudio.playPickup();
                else lumbaAudio.playHorn(phoneState.myVehicleId);
                onInput({ gameId: 'lumba-santai', action: 'use-item' });
              }}
              className={`w-[70px] h-[70px] rounded-full border-[3px] flex flex-col items-center justify-center font-display italic font-black text-[11px] tracking-wide transition active:scale-95 cursor-pointer ${
                heldItem
                  ? 'bg-gradient-to-b from-[#FEF08A] via-[#EAB308] to-[#A16207] text-[#0F172A] border-white shadow-[0_0_24px_rgba(250,204,21,0.9)]'
                  : 'bg-gradient-to-b from-[#FDE047]/90 via-[#CA8A04]/90 to-[#854D0E]/95 text-[#0F172A] border-[#FEF08A] shadow-[0_0_16px_rgba(234,179,8,0.6)]'
              }`}
            >
              <span className="not-italic text-xl leading-none">{heldItem ? heldItem.emoji : '📣'}</span>
              <span>{heldItem ? 'ITEM' : 'HORN'}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
