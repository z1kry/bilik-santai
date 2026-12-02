import { useCallback, useRef, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type SantaiSoccerInput,
  type SantaiSoccerPhoneState,
  type SoccerEntitySnapshot,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface TableSoccerControllerProps {
  phoneState: SantaiSoccerPhoneState | null;
  onInput: (input: SantaiSoccerInput) => void;
  onReact: (emoji: EmojiReaction) => void;
}

const VB_W = 400;
const VB_H = 240;
const PAD_X = 24;
const PAD_Y = 16;
const FIELD_W = VB_W - PAD_X * 2;
const FIELD_H = VB_H - PAD_Y * 2;
const MAX_PULL_VB = 74;

function toSvgPos(nx: number, nz: number) {
  return {
    x: PAD_X + ((nx + 1) / 2) * FIELD_W,
    y: PAD_Y + ((nz + 1) / 2) * FIELD_H,
  };
}

export function TableSoccerController({
  phoneState,
  onInput,
  onReact,
}: TableSoccerControllerProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const lastEmitRef = useRef(0);

  const [drag, setDrag] = useState<{
    puckId: string;
    puckX: number;
    puckY: number;
    dx: number;
    dz: number;
    power: number;
  } | null>(null);

  const emitAim = useCallback(
    (puckId: string, dx: number, dz: number, power: number, force = false) => {
      const now = performance.now();
      if (!force && now - lastEmitRef.current < 36) return;
      lastEmitRef.current = now;
      onInput({
        gameId: 'santai-soccer',
        action: 'aim',
        puckId,
        dx: Number(dx.toFixed(3)),
        dz: Number(dz.toFixed(3)),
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
            Look at the 3D pitch on the host screen!
          </p>
        </div>
      </div>
    );
  }

  const isSpectator = phoneState.role === 'spectator';
  const myTeam: 1 | 2 | 0 =
    phoneState.role === 'p1' ? 1 : phoneState.role === 'p2' ? 2 : 0;
  const canFlick =
    !isSpectator && phoneState.isMyTurn && phoneState.phase === 'aiming';

  const clientToSvg = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: VB_W / 2, y: VB_H / 2 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VB_W,
      y: ((clientY - rect.top) / rect.height) * VB_H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!canFlick || pointerIdRef.current !== null) return;
    e.preventDefault();
    const pt = clientToSvg(e.clientX, e.clientY);

    // Find closest puck belonging to myTeam within generous touch radius
    let nearest: { ent: SoccerEntitySnapshot; sx: number; sy: number; dist: number } | null = null;
    for (const ent of phoneState.entities) {
      if (ent.team !== myTeam) continue;
      const pos = toSvgPos(ent.nx, ent.nz);
      const dist = Math.hypot(pt.x - pos.x, pt.y - pos.y);
      if (dist < 42 && (!nearest || dist < nearest.dist)) {
        nearest = { ent, sx: pos.x, sy: pos.y, dist };
      }
    }

    if (!nearest) return;
    pointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    triggerHaptic(14);
    setDrag({
      puckId: nearest.ent.id,
      puckX: nearest.sx,
      puckY: nearest.sy,
      dx: 0,
      dz: 0,
      power: 0,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    const pt = clientToSvg(e.clientX, e.clientY);
    // Slingshot: pulling away shoots in opposite direction!
    const pullX = drag.puckX - pt.x;
    const pullY = drag.puckY - pt.y;
    const dist = Math.hypot(pullX, pullY);
    const power = Math.min(1, dist / MAX_PULL_VB);
    const dx = dist > 1 ? pullX / dist : 0;
    const dz = dist > 1 ? pullY / dist : 0;

    setDrag({ ...drag, dx, dz, power });
    emitAim(drag.puckId, dx, dz, power, false);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!drag || pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    pointerIdRef.current = null;

    if (drag.power >= 0.12) {
      triggerHaptic(38);
      onInput({
        gameId: 'santai-soccer',
        action: 'flick',
        puckId: drag.puckId,
        dx: Number(drag.dx.toFixed(3)),
        dz: Number(drag.dz.toFixed(3)),
        power: Number(drag.power.toFixed(3)),
      });
    } else {
      emitAim(drag.puckId, 0, 0, 0, true);
    }
    setDrag(null);
  };

  return (
    <div className="controller-surface flex-1 flex flex-col items-center justify-between p-3 gap-2.5 overflow-hidden max-w-2xl w-full mx-auto">
      {/* Live Score Header */}
      <div className="w-full flex items-center justify-between gap-2 text-xs font-extrabold">
        <span className="neo-pill px-3 py-1 bg-white flex items-center gap-1.5 truncate">
          <span
            className="w-3 h-3 rounded-full border border-black shrink-0"
            style={{ backgroundColor: phoneState.p1Color }}
          />
          <span className="truncate">{phoneState.p1Name}</span>
          <span className="font-display text-base">{phoneState.p1Goals}</span>
        </span>

        <span className="neo-pill px-2.5 py-0.5 bg-[#FFD84D] text-[11px] shrink-0">
          First to {phoneState.targetGoals}
        </span>

        <span className="neo-pill px-3 py-1 bg-white flex items-center gap-1.5 truncate">
          <span className="font-display text-base">{phoneState.p2Goals}</span>
          <span className="truncate">{phoneState.p2Name}</span>
          <span
            className="w-3 h-3 rounded-full border border-black shrink-0"
            style={{ backgroundColor: phoneState.p2Color }}
          />
        </span>
      </div>

      {/* Turn Status Banner */}
      <div
        className={`w-full rounded-2xl border-[3px] border-[#141413] px-3.5 py-2 text-center shadow-[3px_3px_0_#141413] ${
          isSpectator
            ? 'bg-[#FFD84D]'
            : phoneState.phase === 'goal'
              ? 'bg-[#FF5D5D] text-white'
              : canFlick
                ? 'bg-[#B8F83B]'
                : 'bg-white'
        }`}
      >
        <div className="font-display text-base sm:text-lg font-bold leading-tight">
          {isSpectator
            ? `👀 Spectating · ${phoneState.activePlayerName}’s flick`
            : phoneState.phase === 'goal'
              ? phoneState.message || '⚽ GOAL!!'
              : canFlick
                ? `YOUR TURN! (${phoneState.turnSecondsLeft}s) · Shoot ${myTeam === 1 ? 'RIGHT →' : '← LEFT'}`
                : phoneState.phase === 'rolling'
                  ? '⚽ Watch the 3D stadium!'
                  : `${phoneState.activePlayerName} is aiming...`}
        </div>
      </div>

      {/* Interactive Top-Down Plato-Style Flick Pitch */}
      <div className="w-full flex-1 flex items-center justify-center min-h-0">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${VB_W} ${VB_H}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full max-h-full aspect-[5/3] rounded-2xl border-[4px] border-[#141413] shadow-[5px_5px_0_#141413] bg-[#15803D] select-none touch-none"
        >
          {/* Pitch Stripes */}
          {Array.from({ length: 8 }).map((_, idx) => (
            <rect
              key={idx}
              x={PAD_X + (FIELD_W / 8) * idx}
              y={PAD_Y}
              width={FIELD_W / 8}
              height={FIELD_H}
              fill={idx % 2 === 0 ? '#16A34A' : '#15803D'}
            />
          ))}

          {/* Outer Pitch Lines */}
          <rect
            x={PAD_X}
            y={PAD_Y}
            width={FIELD_W}
            height={FIELD_H}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            rx="6"
          />
          <line
            x1={VB_W / 2}
            y1={PAD_Y}
            x2={VB_W / 2}
            y2={VB_H - PAD_Y}
            stroke="#FFFFFF"
            strokeWidth="2"
            opacity="0.7"
          />
          <circle
            cx={VB_W / 2}
            cy={VB_H / 2}
            r="28"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2"
            opacity="0.7"
          />

          {/* Left Goal (P1 defends) & Right Goal (P2 defends) */}
          <rect
            x={PAD_X - 16}
            y={VB_H / 2 - 34}
            width={16}
            height={68}
            fill="rgba(255,255,255,0.22)"
            stroke={phoneState.p1Color}
            strokeWidth="3.5"
            rx="4"
          />
          <rect
            x={VB_W - PAD_X}
            y={VB_H / 2 - 34}
            width={16}
            height={68}
            fill="rgba(255,255,255,0.22)"
            stroke={phoneState.p2Color}
            strokeWidth="3.5"
            rx="4"
          />

          {/* Live Slingshot Aim Arrow */}
          {drag && drag.power > 0.08 && (
            <g>
              {/* Pull-back rubber line */}
              <line
                x1={drag.puckX}
                y1={drag.puckY}
                x2={drag.puckX - drag.dx * drag.power * 52}
                y2={drag.puckY - drag.dz * drag.power * 52}
                stroke="#141413"
                strokeWidth="3"
                strokeDasharray="4 4"
                opacity="0.65"
              />
              {/* Forward shoot arrow */}
              <line
                x1={drag.puckX}
                y1={drag.puckY}
                x2={drag.puckX + drag.dx * (22 + drag.power * 78)}
                y2={drag.puckY + drag.dz * (22 + drag.power * 78)}
                stroke={
                  drag.power > 0.78
                    ? '#FF5D5D'
                    : drag.power > 0.42
                      ? '#FFD84D'
                      : '#B8F83B'
                }
                strokeWidth="6"
                strokeLinecap="round"
              />
              <circle
                cx={drag.puckX}
                cy={drag.puckY}
                r={16 + drag.power * 10}
                fill="none"
                stroke="#FFD84D"
                strokeWidth="2.5"
                strokeDasharray="5 4"
              />
            </g>
          )}

          {/* Render All 10 Pucks + Soccer Ball */}
          {phoneState.entities.map((ent) => {
            const pos = toSvgPos(ent.nx, ent.nz);
            if (ent.team === 0) {
              return (
                <g key={ent.id}>
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r="9.5"
                    fill="#FFFFFF"
                    stroke="#141413"
                    strokeWidth="2.5"
                  />
                  <circle cx={pos.x} cy={pos.y} r="3.5" fill="#141413" />
                </g>
              );
            }

            const isMine = ent.team === myTeam;
            const fill =
              ent.team === 1 ? phoneState.p1Color : phoneState.p2Color;
            const isDraggingThis = drag?.puckId === ent.id;

            return (
              <g key={ent.id}>
                {canFlick && isMine && (
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={isDraggingThis ? 18 : 16.5}
                    fill="none"
                    stroke="#B8F83B"
                    strokeWidth={isDraggingThis ? '3.5' : '2'}
                    opacity={isDraggingThis ? 1 : 0.75}
                  />
                )}
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r="13"
                  fill={fill}
                  stroke="#141413"
                  strokeWidth="2.8"
                />
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r="8"
                  fill="rgba(255,255,255,0.22)"
                />
                {ent.label && (
                  <text
                    x={pos.x}
                    y={pos.y + 4}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="800"
                    fill="#FFFFFF"
                  >
                    {ent.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom Hint OR Spectator Cheering Bar */}
      {isSpectator ? (
        <div className="w-full neo-card-sm p-2.5 bg-[#FFFDF5] shrink-0">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-600 mb-1.5 text-center">
            Send Live Crowd Cheer to the 3D Stadium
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
                className="h-10 rounded-xl border-2 border-[#141413] bg-white shadow-[2px_2px_0_#141413] active:translate-y-0.5 text-xl flex items-center justify-center cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="neo-pill px-4 py-1 bg-white text-xs shrink-0">
          {drag && drag.power >= 0.12
            ? `Power ${Math.round(drag.power * 100)}% — Release to flick!`
            : canFlick
              ? 'Touch any glowing puck, pull backward, and release!'
              : 'Wait for balls & pucks to stop...'}
        </div>
      )}
    </div>
  );
}
