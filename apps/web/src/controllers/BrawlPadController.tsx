import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type BrawlWeapon,
  type EmojiReaction,
  type SantaiBrawlInput,
  type SantaiBrawlPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import type { LandscapeRotation } from '../lib/useLandscapeMode';

interface BrawlPadControllerProps {
  phoneState: SantaiBrawlPhoneState | null;
  onInput: (input: SantaiBrawlInput) => void;
  onReact: (emoji: EmojiReaction) => void;
  rotationDeg?: LandscapeRotation;
  onFirstInteract?: () => void;
}

const STICK_MAX_RADIUS = 54;

const WEAPON_META: Record<BrawlWeapon, { emoji: string; label: string; bg: string }> = {
  unarmed: { emoji: '👊', label: 'Unarmed', bg: '#E2E8F0' },
  sword: { emoji: '⚔️', label: 'Sky Sword', bg: '#38BDF8' },
  hammer: { emoji: '🔨', label: 'Titan Hammer', bg: '#FB923C' },
  lance: { emoji: '🚀', label: 'Rocket Lance', bg: '#C084FC' },
  bomb: { emoji: '💣', label: 'Spike Bomb', bg: '#F43F5E' },
};

function damageColor(pct: number): string {
  if (pct >= 140) return '#EF4444';
  if (pct >= 90) return '#F97316';
  if (pct >= 45) return '#FACC15';
  return '#FFFFFF';
}

export function BrawlPadController({
  phoneState,
  onInput,
  onReact,
  rotationDeg = 0,
  onFirstInteract,
}: BrawlPadControllerProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const vectorRef = useRef({ mx: 0, my: 0 });
  const lastEmitRef = useRef(0);
  const [knob, setKnob] = useState({ x: 0, y: 0 });

  const emitInput = useCallback(
    (burst?: Partial<SantaiBrawlInput>, force = false) => {
      const now = performance.now();
      if (!force && !burst && now - lastEmitRef.current < 34) return;
      lastEmitRef.current = now;
      onInput({
        gameId: 'santai-brawl',
        moveX: Number(vectorRef.current.mx.toFixed(3)),
        moveY: Number(vectorRef.current.my.toFixed(3)),
        ...burst,
      });
    },
    [onInput],
  );

  // Heartbeat while stick is held
  useEffect(() => {
    const id = setInterval(() => {
      if (
        Math.abs(vectorRef.current.mx) > 0.04 ||
        Math.abs(vectorRef.current.my) > 0.04
      ) {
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

    const rawX = clientX - cx;
    const rawY = clientY - cy;

    let dx = rawX;
    let dy = rawY;
    if (rotationDeg === 90) {
      dx = rawY;
      dy = -rawX;
    } else if (rotationDeg === -90) {
      dx = -rawY;
      dy = rawX;
    }

    const dist = Math.hypot(dx, dy);
    if (dist > STICK_MAX_RADIUS) {
      dx = (dx / dist) * STICK_MAX_RADIUS;
      dy = (dy / dist) * STICK_MAX_RADIUS;
    }

    setKnob({ x: dx, y: dy });
    vectorRef.current = {
      mx: dx / STICK_MAX_RADIUS,
      my: dy / STICK_MAX_RADIUS,
    };
    emitInput(undefined, false);
  };

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="text-4xl mb-2">⚔️</div>
          <div className="font-display text-2xl font-bold">
            Dropping into Sky Arena...
          </div>
          <p className="text-sm font-semibold text-slate-600 mt-1">
            Watch the big TV screen — 3 stocks each!
          </p>
        </div>
      </div>
    );
  }

  // Eliminated (0 stocks left) -> Cheer on remaining brawlers!
  if (!phoneState.alive) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4 gap-4 select-none">
        <div className="neo-card bg-white p-5 text-center max-w-md w-full">
          <div className="text-4xl mb-1">💀</div>
          <div className="font-display text-2xl font-extrabold">
            KNOCKED OUT!
          </div>
          <p className="text-xs font-bold text-slate-600 mt-1">
            {phoneState.aliveCount} of {phoneState.totalCount} brawlers left ·{' '}
            {phoneState.koCount} KOs scored
          </p>
          <div className="grid grid-cols-6 gap-2 mt-4">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(16);
                  onReact(emoji);
                }}
                className="neo-btn bg-[#EEF6FF] py-2.5 text-2xl active:scale-95"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const weaponInfo = WEAPON_META[phoneState.weapon] ?? WEAPON_META.unarmed;
  const dmgCol = damageColor(phoneState.damagePct);

  const fireAction = (action: 'jump' | 'light' | 'heavy' | 'dodge') => {
    onFirstInteract?.();
    triggerHaptic(
      action === 'heavy' ? 30 : action === 'dodge' ? 20 : action === 'light' ? 16 : 12,
    );
    emitInput({ [action]: true }, true);
  };

  return (
    <div className="flex-1 flex flex-col p-2.5 gap-2 select-none controller-surface overflow-hidden">
      {/* Compact Top Fighter Strip: Damage %, Stocks, Weapon */}
      <div className="neo-card-sm bg-[#0F172A] text-white px-3 py-1.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <span
            className={`font-display text-xl font-extrabold leading-none ${
              phoneState.damagePct >= 140 ? 'animate-pulse' : ''
            }`}
            style={{ color: dmgCol }}
          >
            {phoneState.damagePct}%
          </span>
          <div className="flex items-center gap-1">
            {Array.from({ length: phoneState.maxStocks }).map((_, i) => (
              <span
                key={i}
                className={`text-sm leading-none ${
                  i < phoneState.stocks ? 'opacity-100' : 'opacity-20 grayscale'
                }`}
              >
                ❤️
              </span>
            ))}
          </div>
        </div>

        <div
          className="neo-pill px-2.5 py-0.5 text-xs text-[#0F172A] font-extrabold"
          style={{ backgroundColor: weaponInfo.bg }}
        >
          <span>{weaponInfo.emoji}</span>
          <span>{weaponInfo.label}</span>
        </div>

        <div className="flex items-center gap-2 text-xs font-extrabold">
          <span className="text-[#FFC83D]">💥 {phoneState.koCount} KO</span>
          <span className="text-slate-300 hidden sm:inline">
            {phoneState.aliveCount}/{phoneState.totalCount} alive
          </span>
        </div>
      </div>

      {/* Main Split Landscape Brawl Gamepad */}
      <div className="flex-1 flex items-center justify-between gap-3 px-2 min-h-0">
        {/* Left Hand: 360° Analog Thumb-Stick */}
        <div className="flex flex-col items-center justify-center flex-1">
          <div
            ref={padRef}
            onPointerDown={(e) => {
              e.preventDefault();
              onFirstInteract?.();
              activePointerId.current = e.pointerId;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateStickFromClientPoint(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (activePointerId.current !== e.pointerId) return;
              e.preventDefault();
              updateStickFromClientPoint(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (activePointerId.current !== e.pointerId) return;
              e.preventDefault();
              activePointerId.current = null;
              setKnob({ x: 0, y: 0 });
              vectorRef.current = { mx: 0, my: 0 };
              emitInput(undefined, true);
            }}
            onPointerCancel={() => {
              activePointerId.current = null;
              setKnob({ x: 0, y: 0 });
              vectorRef.current = { mx: 0, my: 0 };
              emitInput(undefined, true);
            }}
            className="relative w-40 h-40 sm:w-44 sm:h-44 rounded-full bg-white border-[3px] border-[#0F172A] shadow-[4px_4px_0_#0F172A] flex items-center justify-center touch-none"
          >
            {/* Subtle directional ticks */}
            <span className="absolute top-2 text-[10px] font-extrabold text-slate-400">
              ▲
            </span>
            <span className="absolute bottom-2 text-[10px] font-extrabold text-slate-400">
              ▼
            </span>
            <span className="absolute left-2.5 text-[10px] font-extrabold text-slate-400">
              ◀
            </span>
            <span className="absolute right-2.5 text-[10px] font-extrabold text-slate-400">
              ▶
            </span>

            <div className="w-16 h-16 rounded-full border-2 border-dashed border-slate-300" />

            {/* Thumb Knob */}
            <div
              className="absolute w-16 h-16 rounded-full bg-[#00D4FF] border-[3px] border-[#0F172A] shadow-[3px_3px_0_#0F172A] pointer-events-none flex items-center justify-center font-display font-extrabold text-xs text-[#0F172A]"
              style={{
                transform: `translate(${knob.x}px, ${knob.y}px)`,
              }}
            >
              MOVE
            </div>
          </div>
          <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mt-1.5">
            Aim Up + Heavy = Recovery
          </span>
        </div>

        {/* Right Hand: 2×2 Brawlhalla Action Buttons */}
        <div className="flex-1 grid grid-cols-2 grid-rows-2 gap-2.5 h-full max-h-[210px] max-w-[300px]">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              fireAction('jump');
            }}
            className="neo-btn bg-[#FFC83D] text-[#0F172A] rounded-2xl text-base font-extrabold flex flex-col items-center justify-center"
          >
            <span className="text-xl leading-none">▲</span>
            <span>JUMP ×3</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              fireAction('light');
            }}
            className="neo-btn bg-[#00D4FF] text-[#0F172A] rounded-2xl text-base font-extrabold flex flex-col items-center justify-center"
          >
            <span className="text-xl leading-none">{weaponInfo.emoji}</span>
            <span>LIGHT</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              fireAction('dodge');
            }}
            className={`neo-btn rounded-2xl text-sm font-extrabold flex flex-col items-center justify-center ${
              phoneState.dodgeReady
                ? 'bg-white text-[#0F172A]'
                : 'bg-slate-200 text-slate-500 opacity-75'
            }`}
          >
            <span className="text-xl leading-none">💨</span>
            <span>DODGE / GRAB</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              fireAction('heavy');
            }}
            className="neo-btn bg-[#FF7A1A] text-[#0F172A] rounded-2xl text-base font-extrabold flex flex-col items-center justify-center"
          >
            <span className="text-xl leading-none">💥</span>
            <span>
              {phoneState.weapon === 'bomb' ? 'THROW!' : 'HEAVY'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
