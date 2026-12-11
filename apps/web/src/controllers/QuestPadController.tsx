import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type QuestHeroClass,
  type SantaiQuestInput,
  type SantaiQuestPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import type { LandscapeRotation } from '../lib/useLandscapeMode';
import { HERO_CLASSES, HERO_CLASS_ORDER } from '../games/santai-quest/questData';

interface QuestPadControllerProps {
  phoneState: SantaiQuestPhoneState | null;
  onInput: (input: SantaiQuestInput) => void;
  onReact: (emoji: EmojiReaction) => void;
  rotationDeg?: LandscapeRotation;
  onFirstInteract?: () => void;
}

const STICK_MAX_RADIUS = 52;

export function QuestPadController({
  phoneState,
  onInput,
  onReact,
  rotationDeg = 0,
  onFirstInteract,
}: QuestPadControllerProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const vectorRef = useRef({ mx: 0, my: 0 });
  const lastEmitRef = useRef(0);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [showClassPicker, setShowClassPicker] = useState(false);

  const emitInput = useCallback(
    (burst?: Partial<SantaiQuestInput>, force = false) => {
      const now = performance.now();
      if (!force && !burst && now - lastEmitRef.current < 34) return;
      lastEmitRef.current = now;
      onInput({
        gameId: 'santai-quest',
        moveX: Number(vectorRef.current.mx.toFixed(3)),
        moveY: Number(vectorRef.current.my.toFixed(3)),
        ...burst,
      });
    },
    [onInput],
  );

  useEffect(() => {
    const id = setInterval(() => {
      if (Math.abs(vectorRef.current.mx) > 0.04 || Math.abs(vectorRef.current.my) > 0.04) {
        emitInput(undefined, false);
      }
    }, 45);
    return () => clearInterval(id);
  }, [emitInput]);

  useEffect(() => {
    const reset = () => {
      activePointerId.current = null;
      vectorRef.current = { mx: 0, my: 0 };
      setKnob({ x: 0, y: 0 });
      emitInput(undefined, true);
    };
    window.addEventListener('blur', reset);
    return () => window.removeEventListener('blur', reset);
  }, [emitInput]);

  const updateStickFromClientPoint = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;

    let lx = rawDx;
    let ly = rawDy;
    if (rotationDeg === 90) {
      lx = rawDy;
      ly = -rawDx;
    } else if (rotationDeg === -90) {
      lx = -rawDy;
      ly = rawDx;
    }

    const dist = Math.hypot(lx, ly);
    const clamped = Math.min(dist, STICK_MAX_RADIUS);
    const angle = Math.atan2(ly, lx);
    const kx = dist > 0.01 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.01 ? Math.sin(angle) * clamped : 0;

    setKnob({ x: kx, y: ky });
    vectorRef.current = {
      mx: kx / STICK_MAX_RADIUS,
      my: ky / STICK_MAX_RADIUS,
    };
    emitInput(undefined, false);
  };

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white max-w-xs w-full">
          <div className="text-4xl mb-2">🗡️</div>
          <div className="font-display text-2xl font-bold">Entering Kampung Santai...</div>
          <p className="text-sm font-semibold text-slate-600 mt-1">
            Look up at the Host TV — your Malaysian Hero Action Pad is powering up!
          </p>
        </div>
      </div>
    );
  }

  const spec = HERO_CLASSES[phoneState.heroClass];
  const hpPct = Math.max(0, Math.round((phoneState.hp / Math.max(1, phoneState.maxHp)) * 100));
  const specialReady = phoneState.specialReadyRatio >= 0.99;

  const pickClass = (cls: QuestHeroClass) => {
    onFirstInteract?.();
    triggerHaptic(22);
    emitInput({ selectClass: cls }, true);
    setShowClassPicker(false);
  };

  return (
    <div className="flex-1 flex flex-col p-2.5 gap-2 select-none controller-surface overflow-hidden relative">
      {/* Compact Top Hero Status Strip */}
      <div className="neo-card-sm bg-white px-3 py-1.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="neo-pill px-2 py-0.5 text-[11px] font-extrabold text-[#0F172A] shrink-0"
            style={{ backgroundColor: spec.accent }}
          >
            {spec.emoji} {spec.name}
          </span>
          <div className="w-20 h-3 rounded-full border-2 border-[#0F172A] bg-slate-200 overflow-hidden shrink-0">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${hpPct}%`,
                backgroundColor: hpPct > 35 ? '#22C55E' : '#EF4444',
              }}
            />
          </div>
          <span className="text-[11px] font-extrabold shrink-0">
            {phoneState.hp}/{phoneState.maxHp}
          </span>
        </div>

        <div className="hidden sm:block text-[11px] font-extrabold text-slate-600 truncate">
          Ch {phoneState.chapterIndex + 1} · {phoneState.objectiveText}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2 py-0.5 text-[11px] font-extrabold">
            ⭐ {phoneState.mvpScore}
          </span>
          {phoneState.canSwitchClass && (
            <button
              type="button"
              onClick={() => {
                onFirstInteract?.();
                triggerHaptic(14);
                setShowClassPicker(true);
              }}
              className="neo-pill bg-[#00D4FF] text-[#0F172A] px-2.5 py-0.5 text-[11px] font-extrabold cursor-pointer"
            >
              🔁 Class
            </button>
          )}
        </div>
      </div>

      {/* Downed Rally View OR Active Landscape Hero Pad */}
      {phoneState.downed ? (
        <div className="flex-1 neo-card bg-[#0F172A] text-white p-4 flex flex-col items-center justify-center gap-3 text-center">
          <div className="font-display text-2xl font-extrabold text-[#FFC83D]">
            ⚠️ YOU ARE DOWNED!
          </div>
          <p className="text-xs font-bold text-slate-200 max-w-sm">
            Tell a teammate to stand inside your glowing golden ring on the TV screen!
            {phoneState.reviveProgress > 0 &&
              ` Reviving... ${Math.round(phoneState.reviveProgress * 100)}%`}
          </p>
          <div className="w-48 h-3 rounded-full bg-slate-800 border-2 border-[#FFC83D] overflow-hidden">
            <div
              className="h-full bg-[#22C55E] transition-all duration-100"
              style={{ width: `${Math.round(phoneState.reviveProgress * 100)}%` }}
            />
          </div>
          <div className="flex items-center gap-2">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(16);
                  onReact(emoji);
                }}
                className="neo-btn bg-white text-2xl w-12 h-11 flex items-center justify-center"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-12 gap-3 min-h-0 items-center">
          {/* Left Thumb: 360° Virtual Movement Stick */}
          <div className="col-span-5 h-full flex flex-col items-center justify-center">
            <div
              ref={padRef}
              onPointerDown={(e) => {
                e.preventDefault();
                onFirstInteract?.();
                e.currentTarget.setPointerCapture(e.pointerId);
                activePointerId.current = e.pointerId;
                updateStickFromClientPoint(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (activePointerId.current !== e.pointerId) return;
                updateStickFromClientPoint(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (activePointerId.current !== e.pointerId) return;
                activePointerId.current = null;
                vectorRef.current = { mx: 0, my: 0 };
                setKnob({ x: 0, y: 0 });
                emitInput(undefined, true);
              }}
              onPointerCancel={() => {
                activePointerId.current = null;
                vectorRef.current = { mx: 0, my: 0 };
                setKnob({ x: 0, y: 0 });
                emitInput(undefined, true);
              }}
              className="relative w-36 h-36 rounded-full border-[3.5px] border-[#0F172A] bg-white shadow-[4px_4px_0_#0F172A] flex items-center justify-center touch-none"
            >
              <div className="w-16 h-16 rounded-full border-2 border-dashed border-slate-300" />
              <div
                style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
                className="absolute w-14 h-14 rounded-full border-[3px] border-[#0F172A] bg-[#FF7A1A] shadow-[2px_2px_0_#0F172A] flex items-center justify-center text-lg font-black text-[#0F172A]"
              >
                ✦
              </div>
            </div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-600 mt-1.5">
              Move Hero
            </div>
          </div>

          {/* Right Thumb: Attack, Dodge, Special */}
          <div className="col-span-7 h-full grid grid-cols-2 grid-rows-2 gap-2.5 min-h-0">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onFirstInteract?.();
                triggerHaptic(18);
                emitInput({ attack: true }, true);
              }}
              className="row-span-2 neo-btn bg-[#FF7A1A] text-[#0F172A] rounded-2xl flex flex-col items-center justify-center gap-1 active:scale-95"
            >
              <span className="text-4xl leading-none">{spec.emoji}</span>
              <span className="font-display text-xl font-extrabold">ATTACK</span>
              <span className="text-[10px] font-extrabold uppercase opacity-80">
                {spec.weapon}
              </span>
            </button>

            <button
              type="button"
              disabled={!phoneState.dodgeReady}
              onPointerDown={(e) => {
                e.preventDefault();
                onFirstInteract?.();
                triggerHaptic(16);
                emitInput({ dodge: true }, true);
              }}
              className={`neo-btn rounded-2xl flex flex-col items-center justify-center active:scale-95 ${
                phoneState.dodgeReady
                  ? 'bg-[#00D4FF] text-[#0F172A]'
                  : 'bg-slate-200 text-slate-500'
              }`}
            >
              <span className="text-2xl leading-none">💨</span>
              <span className="font-display text-base font-extrabold">DODGE</span>
            </button>

            <button
              type="button"
              disabled={!specialReady}
              onPointerDown={(e) => {
                e.preventDefault();
                onFirstInteract?.();
                if (specialReady) {
                  triggerHaptic(38);
                  emitInput({ special: true }, true);
                }
              }}
              className={`relative overflow-hidden neo-btn rounded-2xl flex flex-col items-center justify-center active:scale-95 ${
                specialReady
                  ? 'bg-[#FFC83D] text-[#0F172A] animate-pulse'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {!specialReady && (
                <div
                  className="absolute inset-y-0 left-0 bg-[#FFC83D]/45 transition-all duration-100"
                  style={{ width: `${Math.round(phoneState.specialReadyRatio * 100)}%` }}
                />
              )}
              <span className="relative z-10 text-xl leading-none">✨</span>
              <span className="relative z-10 font-display text-xs font-extrabold leading-tight text-center px-1">
                {specialReady ? spec.specialName : `${Math.round(phoneState.specialReadyRatio * 100)}%`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* 4 Malaysian Hero Class Selector Modal */}
      {showClassPicker && (
        <div className="absolute inset-0 z-40 bg-black/75 flex items-center justify-center p-3">
          <div className="neo-card bg-white p-3.5 max-w-lg w-full space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="font-display text-lg font-extrabold">
                Choose Your Malaysian Hero Class
              </div>
              <button
                type="button"
                onClick={() => setShowClassPicker(false)}
                className="neo-pill bg-slate-200 px-2.5 py-0.5 text-xs font-extrabold cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {HERO_CLASS_ORDER.map((cid) => {
                const c = HERO_CLASSES[cid];
                const active = phoneState.heroClass === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => pickClass(cid)}
                    className={`text-left rounded-xl border-2 border-[#0F172A] p-2.5 cursor-pointer transition ${
                      active ? 'bg-[#FFC83D] shadow-[2px_2px_0_#0F172A]' : 'bg-[#F8FBFF]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-display font-extrabold text-sm">
                      <span className="text-xl">{c.emoji}</span>
                      <span>{c.name}</span>
                      <span className="ml-auto text-[10px] font-sans text-slate-600">
                        {c.maxHp} HP
                      </span>
                    </div>
                    <div className="text-[10px] font-bold text-slate-700 mt-0.5 leading-snug">
                      {c.specialName}: {c.specialDesc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
