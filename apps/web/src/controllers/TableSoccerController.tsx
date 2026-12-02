import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type SantaiSoccerInput,
  type SantaiSoccerPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface TableSoccerControllerProps {
  phoneState: SantaiSoccerPhoneState | null;
  onInput: (input: SantaiSoccerInput) => void;
  onReact: (emoji: EmojiReaction) => void;
}

const MAX_DRAG_PX = 108;
const CANCEL_POWER = 0.12;

export function TableSoccerController({
  phoneState,
  onInput,
  onReact,
}: TableSoccerControllerProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const lastEmitRef = useRef(0);
  const activePointerRef = useRef<number | null>(null);

  const [selectedPuckId, setSelectedPuckId] = useState<string | null>(null);
  const [drag, setDrag] = useState<{
    startX: number;
    startY: number;
    pullX: number;
    pullY: number;
    ux: number;
    uy: number;
    power: number;
  } | null>(null);

  // Sync host auto-selected puck whenever turn or host selection updates
  useEffect(() => {
    if (phoneState?.selectedPuckId) {
      setSelectedPuckId(phoneState.selectedPuckId);
    } else if (phoneState?.myPucks.length && !selectedPuckId) {
      setSelectedPuckId(phoneState.myPucks[0].id);
    }
  }, [phoneState?.selectedPuckId, phoneState?.isMyTurn]);

  // Clear active drag if turn ends or phase leaves aiming
  useEffect(() => {
    if (!phoneState?.isMyTurn || phoneState.phase !== 'aiming') {
      activePointerRef.current = null;
      setDrag(null);
    }
  }, [phoneState?.isMyTurn, phoneState?.phase]);

  const emitAim = useCallback(
    (puckId: string, ux: number, uy: number, power: number, force = false) => {
      const now = performance.now();
      if (!force && now - lastEmitRef.current < 32) return;
      lastEmitRef.current = now;
      onInput({
        gameId: 'santai-soccer',
        action: 'aim',
        puckId,
        ux: Number(ux.toFixed(4)),
        uy: Number(uy.toFixed(4)),
        power: Number(power.toFixed(3)),
      });
    },
    [onInput],
  );

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="text-4xl mb-2">⚽</div>
          <div className="font-display text-2xl font-bold">
            Setting Up Stadium...
          </div>
          <p className="text-sm font-semibold text-neutral-600 mt-1">
            Look up at the 3D pitch on the host screen!
          </p>
        </div>
      </div>
    );
  }

  const isSpectator = phoneState.role === 'spectator';
  const myFlag = phoneState.role === 'p1' ? phoneState.p1Flag : phoneState.p2Flag;
  const canControl = phoneState.isMyTurn && phoneState.phase === 'aiming';
  const myPucks = phoneState.myPucks;
  const activePuckId = selectedPuckId ?? myPucks[0]?.id ?? null;
  const activePuck = myPucks.find((p) => p.id === activePuckId) ?? myPucks[0];

  const handleSelectPuck = (puckId: string) => {
    if (!canControl) return;
    setSelectedPuckId(puckId);
    setDrag(null);
    triggerHaptic(12);
    onInput({
      gameId: 'santai-soccer',
      action: 'select',
      puckId,
    });
  };

  const cyclePuck = (delta: -1 | 1) => {
    if (!canControl || myPucks.length === 0) return;
    const idx = Math.max(
      0,
      myPucks.findIndex((p) => p.id === activePuckId),
    );
    const next = myPucks[(idx + delta + myPucks.length) % myPucks.length];
    if (next) handleSelectPuck(next.id);
  };

  // ─── Pure Slingshot Pad Pointer Handlers ────────────────────────
  const handlePadDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canControl || !activePuckId) return;
    if (activePointerRef.current !== null) return;
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.preventDefault();
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    triggerHaptic(10);

    const startX = e.clientX - rect.left;
    const startY = e.clientY - rect.top;
    setDrag({
      startX,
      startY,
      pullX: 0,
      pullY: 0,
      ux: 0,
      uy: 1,
      power: 0,
    });
  };

  const handlePadMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId || !drag || !activePuckId) {
      return;
    }
    const rect = padRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.preventDefault();

    const curX = e.clientX - rect.left;
    const curY = e.clientY - rect.top;
    const rawDx = curX - drag.startX;
    const rawDy = curY - drag.startY;
    const dist = Math.hypot(rawDx, rawDy);
    const clampedDist = Math.min(MAX_DRAG_PX, dist);
    const power = clampedDist / MAX_DRAG_PX;

    // Clamped visual pull offset inside pad
    const scale = dist > 0.001 ? clampedDist / dist : 0;
    const pullX = rawDx * scale;
    const pullY = rawDy * scale;

    // Slingshot shoots OPPOSITE to drag:
    // Dragging DOWN (rawDy > 0) -> shoot UP (+uy)
    // Dragging LEFT (rawDx < 0) -> shoot RIGHT (+ux)
    const ux = dist > 2 ? -rawDx / dist : 0;
    const uy = dist > 2 ? rawDy / dist : 1;

    setDrag({
      ...drag,
      pullX,
      pullY,
      ux,
      uy,
      power,
    });

    if (power >= CANCEL_POWER) {
      emitAim(activePuckId, ux, uy, power, false);
    } else {
      emitAim(activePuckId, 0, 1, 0, false);
    }
  };

  const handlePadUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerRef.current !== e.pointerId || !drag || !activePuckId) {
      return;
    }
    e.preventDefault();
    activePointerRef.current = null;
    const finalDrag = drag;
    setDrag(null);

    if (finalDrag.power >= CANCEL_POWER) {
      triggerHaptic(34);
      onInput({
        gameId: 'santai-soccer',
        action: 'flick',
        puckId: activePuckId,
        ux: Number(finalDrag.ux.toFixed(4)),
        uy: Number(finalDrag.uy.toFixed(4)),
        power: Number(Math.min(1, finalDrag.power).toFixed(3)),
      });
    } else {
      emitAim(activePuckId, 0, 1, 0, true);
    }
  };

  // ─── Spectator Mode: Pure Cheer Pad (Zero Animated Pitch) ───────
  if (isSpectator) {
    return (
      <div className="flex-1 flex flex-col justify-between p-4 gap-4 select-none">
        {/* Live Match Scoreboard */}
        <div className="neo-card bg-white p-4 text-center">
          <div className="inline-flex items-center gap-1.5 neo-pill bg-[#FFD84D] text-[#141413] text-xs font-bold mb-3">
            👀 SPECTATOR · FIRST TO {phoneState.targetGoals}
          </div>

          <div className="flex items-center justify-center gap-3">
            <div className="flex-1 text-right">
              <span
                className="inline-block px-2 py-0.5 rounded-md text-xs font-extrabold text-white border-2 border-[#141413] mb-1"
                style={{ backgroundColor: phoneState.p1Flag.accent }}
              >
                {phoneState.p1Flag.code}
              </span>
              <div className="font-display font-bold text-sm truncate">
                {phoneState.p1Name}
              </div>
            </div>

            <div className="rounded-xl border-[3px] border-[#141413] bg-[#141413] text-white shadow-[3px_3px_0_#B8F83B] px-4 py-2 font-display text-3xl font-extrabold tracking-wide">
              {phoneState.p1Goals} – {phoneState.p2Goals}
            </div>

            <div className="flex-1 text-left">
              <span
                className="inline-block px-2 py-0.5 rounded-md text-xs font-extrabold text-white border-2 border-[#141413] mb-1"
                style={{ backgroundColor: phoneState.p2Flag.accent }}
              >
                {phoneState.p2Flag.code}
              </span>
              <div className="font-display font-bold text-sm truncate">
                {phoneState.p2Name}
              </div>
            </div>
          </div>

          <p className="text-xs font-bold text-neutral-600 mt-3">
            {phoneState.phase === 'goal'
              ? '⚽ GOAL SCORED! Watch the 3D stadium!'
              : `${phoneState.activePlayerName}'s turn · Eyes on the TV!`}
          </p>
        </div>

        {/* Big 6-Emoji Cheer Pad */}
        <div className="neo-card bg-[#F4F3E8] p-4 flex-1 flex flex-col justify-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-600 text-center mb-3">
            Tap to Cheer on the Big Screen
          </div>
          <div className="grid grid-cols-3 gap-3">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => {
                  triggerHaptic(18);
                  onReact(emoji);
                }}
                className="neo-btn bg-white py-5 text-4xl active:scale-95 transition-transform"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── Active Player Pure Controller ──────────────────────────────
  const powerPct = drag ? Math.round(drag.power * 100) : 0;
  const isCancelling = drag !== null && drag.power < CANCEL_POWER;

  return (
    <div className="flex-1 flex flex-col p-3 gap-3 select-none overflow-hidden">
      {/* Compact Flag Scoreboard & Turn Status */}
      <div className="neo-card bg-white px-3 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="px-1.5 py-0.5 rounded-md text-[11px] font-extrabold text-white border border-[#141413]"
            style={{ backgroundColor: phoneState.p1Flag.accent }}
          >
            {phoneState.p1Flag.code}
          </span>
          <span className="font-display font-extrabold text-lg">
            {phoneState.p1Goals} – {phoneState.p2Goals}
          </span>
          <span
            className="px-1.5 py-0.5 rounded-md text-[11px] font-extrabold text-white border border-[#141413]"
            style={{ backgroundColor: phoneState.p2Flag.accent }}
          >
            {phoneState.p2Flag.code}
          </span>
          <span className="text-[11px] font-bold text-neutral-500 hidden sm:inline">
            First to {phoneState.targetGoals}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="neo-pill bg-[#F4F3E8] text-[#141413] text-[11px] font-bold py-0.5 px-2">
            {myFlag.name}
          </span>
          {canControl && (
            <span
              className={`neo-pill text-xs font-extrabold py-0.5 px-2 ${
                phoneState.turnSecondsLeft <= 5
                  ? 'bg-[#FF5D5D] text-white animate-pulse'
                  : 'bg-[#B8F83B] text-[#141413]'
              }`}
            >
              {phoneState.turnSecondsLeft}s
            </span>
          )}
        </div>
      </div>

      {/* Puck Selector Strip (◀ #1–#6 ▶) */}
      <div className="neo-card bg-white p-2.5">
        <div className="flex items-center justify-between mb-2 px-0.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600">
            Select Puck (Watch TV)
          </span>
          {activePuck && (
            <span className="text-xs font-extrabold text-[#141413]">
              #{activePuck.num} · {activePuck.roleTag}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!canControl}
            onClick={() => cyclePuck(-1)}
            aria-label="Previous puck"
            className="neo-btn bg-[#F4F3E8] text-[#141413] p-2 disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="grid grid-cols-6 gap-1.5 flex-1">
            {myPucks.map((pk) => {
              const isSelected = pk.id === activePuckId;
              const isGk = pk.num === 1;
              return (
                <button
                  key={pk.id}
                  type="button"
                  disabled={!canControl}
                  onClick={() => handleSelectPuck(pk.id)}
                  className={`rounded-xl border-[2.5px] border-[#141413] py-1.5 flex flex-col items-center justify-center transition-all disabled:opacity-45 ${
                    isSelected
                      ? 'bg-[#B8F83B] text-[#141413] shadow-[2px_2px_0_#141413] -translate-y-0.5'
                      : isGk
                        ? 'bg-[#FEF3C7] text-[#141413]'
                        : 'bg-[#F4F3E8] text-[#141413]'
                  }`}
                >
                  <span className="font-display font-extrabold text-base leading-none">
                    {pk.num}
                  </span>
                  <span className="text-[9px] font-extrabold opacity-80 mt-0.5">
                    {isGk ? '🧤GK' : pk.roleTag}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={!canControl}
            onClick={() => cyclePuck(1)}
            aria-label="Next puck"
            className="neo-btn bg-[#F4F3E8] text-[#141413] p-2 disabled:opacity-40"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Pure Tactile Pull-Back Slingshot Pad */}
      <div
        ref={padRef}
        onPointerDown={handlePadDown}
        onPointerMove={handlePadMove}
        onPointerUp={handlePadUp}
        onPointerCancel={handlePadUp}
        className={`relative flex-1 min-h-[220px] rounded-2xl border-[3px] border-[#141413] shadow-[4px_4px_0_#141413] overflow-hidden touch-none flex flex-col items-center justify-center transition-colors ${
          canControl
            ? 'bg-[#1D2D1E] text-white cursor-grab active:cursor-grabbing'
            : 'bg-[#262624] text-white/75'
        }`}
      >
        {/* Subtle decorative crosshair grid (controller feel, NOT a pitch) */}
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle, #ffffff 1.5px, transparent 1.5px)',
            backgroundSize: '24px 24px',
          }}
        />

        {/* Shoot Direction Up Indicator or NICE PASS! Bonus Banner */}
        {canControl && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 pointer-events-none flex flex-col items-center gap-1 z-10">
            {phoneState.bonusTurnBanner ? (
              <div className="neo-pill bg-[#FFD84D] text-[#141413] px-3 py-0.5 text-xs font-extrabold whitespace-nowrap animate-bounce">
                {phoneState.bonusTurnBanner}
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#B8F83B]/90 whitespace-nowrap">
                <span>▲</span>
                <span>Shoot Up Toward Goal</span>
                <span>▲</span>
              </div>
            )}
          </div>
        )}

        {/* Active Slingshot Tactile Feedback */}
        {canControl && drag ? (
          <>
            {/* Anchor ring & pulled thumb knob (pure controller gauge) */}
            <div
              className="absolute w-12 h-12 -ml-6 -mt-6 rounded-full border-2 border-dashed border-white/50 pointer-events-none"
              style={{ left: drag.startX, top: drag.startY }}
            />
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <line
                x1={drag.startX}
                y1={drag.startY}
                x2={drag.startX + drag.pullX}
                y2={drag.startY + drag.pullY}
                stroke={isCancelling ? '#94A3B8' : '#B8F83B'}
                strokeWidth="5"
                strokeLinecap="round"
              />
            </svg>
            <div
              className={`absolute w-14 h-14 -ml-7 -mt-7 rounded-full border-[3px] border-[#141413] flex items-center justify-center font-display font-extrabold text-sm pointer-events-none shadow-lg ${
                isCancelling
                  ? 'bg-neutral-300 text-[#141413]'
                  : powerPct > 85
                    ? 'bg-[#FFD84D] text-[#141413]'
                    : 'bg-[#B8F83B] text-[#141413]'
              }`}
              style={{
                left: drag.startX + drag.pullX,
                top: drag.startY + drag.pullY,
              }}
            >
              {isCancelling ? '✕' : `${powerPct}%`}
            </div>

            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 pointer-events-none neo-pill bg-black/75 text-white border-white/25 text-xs font-bold whitespace-nowrap">
              {isCancelling
                ? 'Release to cancel shot'
                : `Power ${powerPct}% · Release to flick #${activePuck?.num ?? ''}!`}
            </div>
          </>
        ) : canControl ? (
          <div className="text-center px-6 pointer-events-none z-10">
            <div
              className="w-16 h-16 mx-auto mb-3 rounded-full border-[3px] border-[#B8F83B] flex items-center justify-center font-display font-extrabold text-xl text-white shadow-md"
              style={{ backgroundColor: myFlag.accent }}
            >
              {myFlag.code}
            </div>
            <div className="font-display text-2xl font-extrabold text-[#B8F83B]">
              PULL BACK & FLICK
            </div>
            <p className="text-xs font-semibold text-white/80 mt-1 max-w-[230px] mx-auto">
              Touch anywhere here & drag backward while watching puck{' '}
              <span className="text-[#FFD84D] font-extrabold">
                #{activePuck?.num ?? 1}
              </span>{' '}
              on the TV!
            </p>
          </div>
        ) : (
          <div className="text-center px-6 pointer-events-none z-10">
            <div className="text-4xl mb-2">
              {phoneState.phase === 'goal'
                ? '🎉'
                : phoneState.phase === 'rolling'
                  ? '⚽'
                  : '⏳'}
            </div>
            <div className="font-display text-xl font-bold text-white">
              {phoneState.phase === 'goal'
                ? 'GOAL!'
                : phoneState.phase === 'rolling'
                  ? 'Watch the 3D Stadium!'
                  : `${phoneState.activePlayerName}'s Turn`}
            </div>
            <p className="text-xs font-semibold text-white/70 mt-1">
              {phoneState.phase === 'rolling'
                ? 'Waiting for ball & pucks to stop...'
                : 'Get ready for your next flick!'}
            </p>
          </div>
        )}
      </div>

      {/* Quick Compact Emoji Cheer Row */}
      <div className="flex items-center justify-between gap-1.5">
        {EMOJI_REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => {
              triggerHaptic(12);
              onReact(emoji);
            }}
            className="flex-1 neo-btn bg-white py-1.5 text-lg active:scale-95"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
