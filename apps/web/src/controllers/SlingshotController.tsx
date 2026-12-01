import { useRef, useState } from 'react';
import type { CupPongInput, CupPongPhoneState } from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface SlingshotControllerProps {
  phoneState: CupPongPhoneState | null;
  onInput: (input: CupPongInput) => void;
}

const MAX_PULL = 110;

export function SlingshotController({
  phoneState,
  onInput,
}: SlingshotControllerProps) {
  const areaRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const anchorRef = useRef<{ x: number; y: number } | null>(null);

  const [pull, setPull] = useState<{ dx: number; dy: number } | null>(null);
  const [localCooldown, setLocalCooldown] = useState(false);

  const ready = (phoneState ? phoneState.ready : true) && !localCooldown;

  const handleDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!ready || pointerIdRef.current !== null) return;
    e.preventDefault();
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    anchorRef.current = { x: e.clientX, y: e.clientY };
    setPull({ dx: 0, dy: 0 });
    triggerHaptic(14);
  };

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId || !anchorRef.current) return;
    e.preventDefault();
    let dx = e.clientX - anchorRef.current.x;
    let dy = Math.max(0, e.clientY - anchorRef.current.y); // pull downward to shoot forward
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_PULL) {
      dx = (dx / dist) * MAX_PULL;
      dy = (dy / dist) * MAX_PULL;
    }
    setPull({ dx, dy });
  };

  const handleUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    pointerIdRef.current = null;
    anchorRef.current = null;

    if (pull && pull.dy > 16) {
      const power = Math.min(1, Math.max(0.22, Math.hypot(pull.dx, pull.dy) / MAX_PULL));
      // Pulling left aims right (classic slingshot!)
      const aimX = Math.max(-1, Math.min(1, -pull.dx / MAX_PULL));
      triggerHaptic(36);
      onInput({
        gameId: 'cup-pong',
        action: 'shoot',
        aimX: Number(aimX.toFixed(3)),
        power: Number(power.toFixed(3)),
      });
      setLocalCooldown(true);
      setTimeout(() => setLocalCooldown(false), 620);
    }
    setPull(null);
  };

  const powerPct = pull
    ? Math.round(Math.min(1, Math.hypot(pull.dx, pull.dy) / MAX_PULL) * 100)
    : 0;
  const aimAngleDeg = pull && pull.dy > 8 ? (-pull.dx / MAX_PULL) * 38 : 0;

  return (
    <div className="controller-surface flex-1 flex flex-col items-center justify-between p-4 gap-3">
      {/* Live Score & Streak */}
      <div className="flex items-center gap-2 flex-wrap justify-center">
        <span className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-sm font-display">
          🏓 {phoneState?.score ?? 0} pts
        </span>
        {(phoneState?.streak ?? 0) >= 2 && (
          <span className="neo-pill px-3 py-1 bg-[#FF5D5D] text-white text-xs">
            🔥 {phoneState?.streak}x Streak!
          </span>
        )}
      </div>

      {/* Interactive Slingshot Pad */}
      <div
        ref={areaRef}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        className={`relative flex-1 w-full max-w-md rounded-3xl border-[4px] border-[#141413] shadow-[6px_6px_0_#141413] flex flex-col items-center justify-center overflow-hidden ${
          ready ? 'bg-[#FFFDF5]' : 'bg-neutral-200'
        }`}
      >
        {/* Aiming Arrow Preview */}
        <div
          className="absolute top-8 flex flex-col items-center pointer-events-none transition-transform duration-75"
          style={{
            transform: `rotate(${aimAngleDeg}deg)`,
            opacity: pull && pull.dy > 16 ? 1 : 0.25,
          }}
        >
          <div className="w-0 h-0 border-l-[14px] border-r-[14px] border-b-[24px] border-l-transparent border-r-transparent border-b-[#FF5D5D]" />
          <div
            className="w-2.5 bg-[#FF5D5D] rounded-b-full transition-all duration-75"
            style={{ height: `${24 + powerPct * 0.6}px` }}
          />
        </div>

        {/* Elastic Band + Ping Pong Ball */}
        <div
          className="w-20 h-20 rounded-full bg-[#FFD84D] border-[4px] border-[#141413] shadow-[4px_4px_0_#141413] flex items-center justify-center font-display text-3xl pointer-events-none transition-transform duration-75"
          style={{
            transform: pull ? `translate(${pull.dx}px, ${pull.dy}px)` : 'translate(0,0)',
          }}
        >
          🏓
        </div>

        <div className="absolute bottom-4 inset-x-4 text-center pointer-events-none">
          <div className="neo-pill px-4 py-1 bg-white text-xs">
            {!ready
              ? 'Ball in flight...'
              : pull
                ? `Power: ${powerPct}% — Release to shoot!`
                : phoneState?.message || 'DRAG DOWN & AIM, THEN RELEASE!'}
          </div>
        </div>
      </div>
    </div>
  );
}
