import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type PoolGroup,
  type SantaiPoolInput,
  type SantaiPoolPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface PoolCueControllerProps {
  phoneState: SantaiPoolPhoneState | null;
  onInput: (input: SantaiPoolInput) => void;
  onReact: (emoji: EmojiReaction) => void;
}

function groupBadge(group: PoolGroup, solidsLeft: number, stripesLeft: number): string {
  if (group === 'solids') return solidsLeft > 0 ? `Solids (${solidsLeft})` : 'On 8-Ball 🎱';
  if (group === 'stripes') return stripesLeft > 0 ? `Stripes (${stripesLeft})` : 'On 8-Ball 🎱';
  return 'Open Table';
}

export function PoolCueController({
  phoneState,
  onInput,
  onReact,
}: PoolCueControllerProps) {
  const angleRef = useRef(0);
  const lastAimXRef = useRef<number | null>(null);
  const aimPointerIdRef = useRef<number | null>(null);
  const powerPointerIdRef = useRef<number | null>(null);
  const powerStartYRef = useRef<number | null>(null);
  const lastEmitRef = useRef(0);

  const [pullPct, setPullPct] = useState(0);
  const [angleDegDisplay, setAngleDegDisplay] = useState(0);

  // Sync initial angle from host when our turn starts
  useEffect(() => {
    if (phoneState && phoneState.isMyTurn && phoneState.phase === 'aiming') {
      angleRef.current = phoneState.aimAngle;
      setAngleDegDisplay(
        ((Math.round((phoneState.aimAngle * 180) / Math.PI) % 360) + 360) % 360,
      );
      setPullPct(0);
    }
  }, [phoneState?.isMyTurn, phoneState?.phase]);

  const emitAim = useCallback(
    (pull: number, force = false) => {
      const now = performance.now();
      if (!force && now - lastEmitRef.current < 36) return;
      lastEmitRef.current = now;
      onInput({
        gameId: 'santai-pool',
        action: 'aim',
        angle: Number(angleRef.current.toFixed(4)),
        pull: Number(pull.toFixed(3)),
      });
    },
    [onInput],
  );

  const nudgeAngle = (degDelta: number) => {
    angleRef.current += (degDelta * Math.PI) / 180;
    setAngleDegDisplay(
      ((Math.round((angleRef.current * 180) / Math.PI) % 360) + 360) % 360,
    );
    triggerHaptic(10);
    emitAim(pullPct / 100, true);
  };

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="text-4xl mb-2">🎱</div>
          <div className="font-display text-2xl font-bold">
            Racking 15 Balls...
          </div>
          <p className="text-sm font-semibold text-neutral-600 mt-1">
            Look at the 3D pool table on the host screen!
          </p>
        </div>
      </div>
    );
  }

  const isSpectator = phoneState.role === 'spectator';

  const handleAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!phoneState.isMyTurn || phoneState.phase !== 'aiming') return;
    if (aimPointerIdRef.current !== null) return;
    e.preventDefault();
    aimPointerIdRef.current = e.pointerId;
    lastAimXRef.current = e.clientX;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerIdRef.current !== e.pointerId || lastAimXRef.current === null) {
      return;
    }
    e.preventDefault();
    const dx = e.clientX - lastAimXRef.current;
    lastAimXRef.current = e.clientX;
    // Dragging right rotates aim clockwise smoothly
    angleRef.current += dx * 0.008;
    setAngleDegDisplay(
      ((Math.round((angleRef.current * 180) / Math.PI) % 360) + 360) % 360,
    );
    emitAim(pullPct / 100, false);
  };

  const handleAimUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (aimPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    aimPointerIdRef.current = null;
    lastAimXRef.current = null;
    emitAim(pullPct / 100, true);
  };

  const handlePowerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!phoneState.isMyTurn || phoneState.phase !== 'aiming') return;
    if (powerPointerIdRef.current !== null) return;
    e.preventDefault();
    powerPointerIdRef.current = e.pointerId;
    powerStartYRef.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
    triggerHaptic(14);
  };

  const handlePowerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      powerPointerIdRef.current !== e.pointerId ||
      powerStartYRef.current === null
    ) {
      return;
    }
    e.preventDefault();
    const dy = Math.max(0, e.clientY - powerStartYRef.current);
    const ratio = Math.min(1, dy / 145);
    setPullPct(Math.round(ratio * 100));
    emitAim(ratio, false);
  };

  const handlePowerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (powerPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    powerPointerIdRef.current = null;
    powerStartYRef.current = null;

    if (pullPct >= 10) {
      const power = Math.min(1, Math.max(0.12, pullPct / 100));
      triggerHaptic(40);
      onInput({
        gameId: 'santai-pool',
        action: 'shoot',
        angle: Number(angleRef.current.toFixed(4)),
        power: Number(power.toFixed(3)),
      });
    } else {
      emitAim(0, true);
    }
    setPullPct(0);
  };

  const handlePlaceTap = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!phoneState.isMyTurn || phoneState.phase !== 'placing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const nz = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    triggerHaptic(28);
    onInput({
      gameId: 'santai-pool',
      action: 'place-cue',
      nx: Number(Math.max(-0.92, Math.min(0.92, nx)).toFixed(3)),
      nz: Number(Math.max(-0.88, Math.min(0.88, nz)).toFixed(3)),
    });
  };

  return (
    <div className="controller-surface flex-1 flex flex-col p-3 gap-2.5 overflow-hidden max-w-xl w-full mx-auto">
      {/* Match Score Strip */}
      <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="neo-pill px-2.5 py-1 bg-white truncate">
          {phoneState.p1Name}: {groupBadge(phoneState.p1Group, phoneState.solidsLeft, phoneState.stripesLeft)}
        </span>
        <span className="neo-pill px-2.5 py-1 bg-white truncate">
          {phoneState.p2Name}: {groupBadge(phoneState.p2Group, phoneState.solidsLeft, phoneState.stripesLeft)}
        </span>
      </div>

      {/* Turn / Phase Status Banner */}
      <div
        className={`rounded-2xl border-[3px] border-[#141413] px-3.5 py-2 text-center shadow-[3px_3px_0_#141413] ${
          isSpectator
            ? 'bg-[#FFD84D]'
            : phoneState.isMyTurn
              ? phoneState.phase === 'placing'
                ? 'bg-[#38BDF8]'
                : 'bg-[#B8F83B]'
              : 'bg-white'
        }`}
      >
        <div className="font-display text-lg font-bold leading-tight">
          {isSpectator
            ? `👀 Spectating · ${phoneState.activePlayerName}’s shot`
            : phoneState.isMyTurn
              ? phoneState.phase === 'placing'
                ? '⚪ BALL IN HAND! Tap table to place Cue Ball'
                : phoneState.phase === 'rolling'
                  ? '🎱 Balls rolling...'
                  : `YOUR SHOT! (${groupBadge(phoneState.myGroup, phoneState.solidsLeft, phoneState.stripesLeft)})`
              : `${phoneState.activePlayerName} is lining up...`}
        </div>
        {phoneState.message && (
          <div className="text-[11px] font-extrabold opacity-85">
            {phoneState.message}
          </div>
        )}
      </div>

      {/* Spectator Mode */}
      {isSpectator ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <div className="neo-card p-5 bg-white text-center w-full max-w-sm">
            <div className="text-4xl mb-2">🎱</div>
            <div className="font-display text-2xl font-bold">
              Poolside Cheering
            </div>
            <p className="text-xs font-bold text-neutral-600 mt-1">
              Solids left: {phoneState.solidsLeft} · Stripes left: {phoneState.stripesLeft}
            </p>
          </div>
          <div className="w-full max-w-sm neo-card-sm p-3 bg-[#FFFDF5]">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-600 mb-2 text-center">
              Send Live Reaction to the 3D Pool Hall
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {EMOJI_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    triggerHaptic(18);
                    onReact(emoji);
                  }}
                  className="h-11 rounded-xl border-2 border-[#141413] bg-white shadow-[2px_2px_0_#141413] active:translate-y-0.5 text-2xl flex items-center justify-center cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : phoneState.isMyTurn && phoneState.phase === 'placing' ? (
        /* Ball-in-Hand Tap Table */
        <div className="flex-1 flex flex-col items-center justify-center gap-3">
          <div
            onPointerDown={handlePlaceTap}
            className="w-full aspect-[2/1] rounded-2xl bg-[#15803D] border-[5px] border-[#78350F] shadow-[5px_5px_0_#141413] relative flex items-center justify-center cursor-crosshair"
          >
            <div className="absolute inset-3 border-2 border-dashed border-white/35 rounded-xl pointer-events-none" />
            <span className="neo-pill px-4 py-1.5 bg-white text-xs pointer-events-none">
              Tap anywhere on the felt to drop the Cue Ball
            </span>
          </div>
        </div>
      ) : !phoneState.isMyTurn || phoneState.phase === 'rolling' ? (
        /* Waiting / Rolling */
        <div className="flex-1 flex items-center justify-center">
          <div className="neo-card p-6 bg-white text-center max-w-xs w-full">
            <div className="text-4xl mb-2">
              {phoneState.phase === 'rolling' ? '💥' : '👀'}
            </div>
            <div className="font-display text-2xl font-bold">
              {phoneState.phase === 'rolling'
                ? 'Watch the TV!'
                : 'Wait for your turn'}
            </div>
            <p className="text-xs font-bold text-neutral-600 mt-1">
              Solids left: {phoneState.solidsLeft} · Stripes left: {phoneState.stripesLeft}
            </p>
          </div>
        </div>
      ) : (
        /* Active Aiming + Pull-Back Cue Controls */
        <div className="flex-1 flex flex-col gap-2.5 min-h-0">
          {/* Precision Aim Trackpad */}
          <div className="flex-1 flex flex-col gap-1.5 min-h-[110px]">
            <div
              onPointerDown={handleAimDown}
              onPointerMove={handleAimMove}
              onPointerUp={handleAimUp}
              onPointerCancel={handleAimUp}
              className="flex-1 rounded-2xl bg-white border-[3.5px] border-[#141413] shadow-[4px_4px_0_#141413] flex flex-col items-center justify-center px-4 text-center relative overflow-hidden"
            >
              <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-500">
                ← Swipe Left / Right to Aim 3D Cue →
              </div>
              <div className="font-display text-3xl font-bold text-[#141413] mt-0.5">
                {angleDegDisplay}°
              </div>
              <div className="text-[11px] font-bold text-neutral-500">
                Watch the dotted ghost-ball line on TV
              </div>
            </div>

            {/* Fine-tune Angle Arrows */}
            <div className="grid grid-cols-4 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => nudgeAngle(-5)}
                className="neo-btn py-2 text-xs bg-white"
              >
                ◀◀ -5°
              </button>
              <button
                type="button"
                onClick={() => nudgeAngle(-1)}
                className="neo-btn py-2 text-xs bg-[#FFFDF5]"
              >
                ◀ -1°
              </button>
              <button
                type="button"
                onClick={() => nudgeAngle(1)}
                className="neo-btn py-2 text-xs bg-[#FFFDF5]"
              >
                +1° ▶
              </button>
              <button
                type="button"
                onClick={() => nudgeAngle(5)}
                className="neo-btn py-2 text-xs bg-white"
              >
                +5° ▶▶
              </button>
            </div>
          </div>

          {/* Pull-Back Power Cue Handle */}
          <div
            onPointerDown={handlePowerDown}
            onPointerMove={handlePowerMove}
            onPointerUp={handlePowerUp}
            onPointerCancel={handlePowerUp}
            className={`h-36 sm:h-40 rounded-3xl border-[4px] border-[#141413] shadow-[5px_5px_0_#141413] relative overflow-hidden flex flex-col items-center justify-center shrink-0 transition-colors ${
              pullPct >= 75
                ? 'bg-[#FF5D5D] text-white'
                : pullPct >= 35
                  ? 'bg-[#FFD84D] text-[#141413]'
                  : pullPct >= 10
                    ? 'bg-[#B8F83B] text-[#141413]'
                    : 'bg-[#141413] text-white'
            }`}
          >
            {/* Dynamic fill bar */}
            <div
              className="absolute inset-x-0 bottom-0 bg-white/15 pointer-events-none transition-all duration-75"
              style={{ height: `${pullPct}%` }}
            />
            <div className="relative z-10 text-center pointer-events-none">
              <div className="font-display text-3xl font-bold">
                {pullPct >= 10
                  ? `POWER ${pullPct}% — RELEASE!`
                  : 'PULL DOWN TO SHOOT'}
              </div>
              <div className="text-xs font-extrabold uppercase tracking-wider opacity-85 mt-1">
                {pullPct >= 10
                  ? 'Slide back up to cancel'
                  : 'Drag downward like pulling a real cue stick'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
