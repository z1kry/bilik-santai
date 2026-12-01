import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  JoystickArenaPhoneState,
  JoystickDashInput,
  JoystickGameId,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import type { LandscapeRotation } from '../lib/useLandscapeMode';

interface JoystickDashControllerProps {
  gameId: JoystickGameId;
  phoneState: JoystickArenaPhoneState | null;
  onInput: (input: JoystickDashInput) => void;
  actionLabel?: string;
  /** CSS rotation applied to wrapper: 0 (native landscape), 90, or -90. */
  rotationDeg?: LandscapeRotation;
  /** Invoked on first pointer interaction to trigger Android native fullscreen landscape lock. */
  onFirstInteract?: () => void;
}

const STICK_MAX_RADIUS = 56;

export function JoystickDashController({
  gameId,
  phoneState,
  onInput,
  actionLabel = 'DASH',
  rotationDeg = 0,
  onFirstInteract,
}: JoystickDashControllerProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const vectorRef = useRef({ dx: 0, dy: 0 });
  const chargingRef = useRef(false);
  const lastEmitRef = useRef(0);

  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [charging, setCharging] = useState(false);

  const alive = phoneState ? phoneState.alive : true;

  const emitInput = useCallback(
    (force = false, dashReleased = false) => {
      const now = performance.now();
      if (!force && now - lastEmitRef.current < 36) return;
      lastEmitRef.current = now;
      onInput({
        gameId,
        dx: Number(vectorRef.current.dx.toFixed(3)),
        dy: Number(vectorRef.current.dy.toFixed(3)),
        charging: chargingRef.current,
        dashReleased,
      });
    },
    [gameId, onInput],
  );

  // Keep steady heartbeat while stick is held or charging
  useEffect(() => {
    const id = setInterval(() => {
      if (
        Math.abs(vectorRef.current.dx) > 0.01 ||
        Math.abs(vectorRef.current.dy) > 0.01 ||
        chargingRef.current
      ) {
        emitInput(false);
      }
    }, 45);
    return () => clearInterval(id);
  }, [emitInput]);

  const updateStickFromClientPoint = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    const rawX = clientX - cx;
    const rawY = clientY - cy;

    // Remap screen-space pointer deltas into the rotated gamepad's local (X=right, Y=down) frame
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
      dx: dx / STICK_MAX_RADIUS,
      dy: dy / STICK_MAX_RADIUS,
    };
    emitInput(false);
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!alive) return;
    e.preventDefault();
    onFirstInteract?.();
    if (activePointerId.current !== null) return;
    activePointerId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStickFromClientPoint(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    updateStickFromClientPoint(e.clientX, e.clientY);
  };

  const handleStickUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    vectorRef.current = { dx: 0, dy: 0 };
    emitInput(true);
  };

  const handleDashDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!alive) return;
    e.preventDefault();
    onFirstInteract?.();
    e.currentTarget.setPointerCapture(e.pointerId);
    chargingRef.current = true;
    setCharging(true);
    triggerHaptic(18);
    emitInput(true, false);
  };

  const handleDashUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!chargingRef.current) return;
    e.preventDefault();
    chargingRef.current = false;
    setCharging(false);
    triggerHaptic(32);
    emitInput(true, true);
  };

  if (!alive) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
        <div className="neo-card p-5 bg-white max-w-sm w-full space-y-1.5 animate-pop">
          <div className="text-4xl">☁️</div>
          <h2 className="font-display text-2xl font-bold">Knocked Off!</h2>
          <p className="text-xs font-bold text-neutral-600">
            {phoneState?.eliminatedReason || 'Watch the big screen for the finale!'}
          </p>
          {phoneState?.aliveCount !== undefined && (
            <div className="neo-pill px-3 py-1 bg-[#F4F3E8] text-xs mt-1">
              {phoneState.aliveCount} / {phoneState.totalCount} still standing
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="controller-surface flex-1 flex flex-row items-center justify-around gap-4 px-6 py-3 relative">
      {/* Left Thumb: Virtual Joystick */}
      <div className="flex flex-col items-center gap-1.5">
        <div
          ref={padRef}
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={handleStickUp}
          onPointerCancel={handleStickUp}
          className="relative w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-white border-[4px] border-[#141413] shadow-[5px_5px_0_#141413] flex items-center justify-center"
        >
          <div className="absolute inset-6 rounded-full border-2 border-dashed border-neutral-300 pointer-events-none" />
          <div className="absolute w-1 h-8 bg-neutral-200 rounded-full pointer-events-none" />
          <div className="absolute h-1 w-8 bg-neutral-200 rounded-full pointer-events-none" />

          <div
            className="w-18 h-18 rounded-full bg-[#FFD84D] border-[3.5px] border-[#141413] shadow-[3px_3px_0_#141413] pointer-events-none transition-transform duration-75"
            style={{
              transform: `translate(${knob.x}px, ${knob.y}px)`,
            }}
          />
        </div>
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600">
          Move
        </span>
      </div>

      {/* Center Status Pill (Score & Hint) */}
      <div className="flex flex-col items-center justify-center gap-2 text-center max-w-[180px] pointer-events-none">
        {phoneState?.scoreLabel && (
          <div className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-sm font-display shadow-[2px_2px_0_#141413]">
            {phoneState.scoreLabel}
          </div>
        )}
        <div className="neo-pill px-3 py-1 bg-white/90 text-[11px] leading-tight">
          {phoneState?.hint || `TAP ${actionLabel} · HOLD Power`}
        </div>
      </div>

      {/* Right Thumb: Hold / Tap Action Button */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onPointerDown={handleDashDown}
          onPointerUp={handleDashUp}
          onPointerCancel={handleDashUp}
          className={`w-40 h-40 sm:w-44 sm:h-44 rounded-full border-[4px] border-[#141413] font-display text-3xl font-bold flex flex-col items-center justify-center transition-transform ${
            charging
              ? 'bg-[#FF5D5D] text-white scale-95 shadow-[2px_2px_0_#141413]'
              : 'bg-[#B8F83B] text-[#141413] shadow-[6px_6px_0_#141413]'
          }`}
        >
          <span>{charging ? 'RELEASE!' : actionLabel}</span>
          <span className="text-xs font-sans font-extrabold uppercase tracking-wider mt-1 opacity-80">
            {charging ? 'Power Up' : 'Tap or Hold'}
          </span>
        </button>
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600">
          Action
        </span>
      </div>
    </div>
  );
}
