import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  FleetPlacedShip,
  FleetShot,
  SantaiFleetInput,
  SantaiFleetPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import {
  GRID_SIZE,
  doesShipOverlap,
  generateRandomFleet,
  tryRotateShip,
} from '../games/santai-fleet/fleetLogic';
import {
  HitBlastMarker,
  MiniShipPill,
  MissXMarker,
  PlatoOceanBackdrop,
  WarshipSprite,
} from '../games/santai-fleet/fleetArt';
import { fleetAudio } from '../games/santai-fleet/fleetAudio';

interface FleetBoardControllerProps {
  phoneState: SantaiFleetPhoneState | null;
  onInput: (input: SantaiFleetInput) => void;
}

interface DragState {
  shipId: string;
  startX: number;
  startY: number;
  grabOffsetCol: number;
  grabOffsetRow: number;
  origRow: number;
  origCol: number;
  previewRow: number;
  previewCol: number;
  moved: boolean;
  valid: boolean;
}

export function FleetBoardController({ phoneState, onInput }: FleetBoardControllerProps) {
  const setupGridRef = useRef<HTMLDivElement | null>(null);
  const [localShips, setLocalShips] = useState<FleetPlacedShip[]>([]);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [flashBadShipId, setFlashBadShipId] = useState<string | null>(null);
  const [aimCell, setAimCell] = useState<{ row: number; col: number } | null>(null);
  const lastSoundSeqRef = useRef(0);
  const syncedModeRef = useRef<string | null>(null);

  // Initialize / re-sync local setup ships whenever we enter setup or Host switches Plato/Classic mode
  useEffect(() => {
    if (!phoneState || phoneState.role === 'spectator') return;
    const syncKey = `${phoneState.phase}:${phoneState.mode}:${phoneState.myShips.length}`;
    if (
      phoneState.phase === 'setup' &&
      (localShips.length === 0 || syncedModeRef.current !== syncKey)
    ) {
      syncedModeRef.current = syncKey;
      setLocalShips(phoneState.myShips);
    }
  }, [phoneState, localShips.length]);

  // Play crisp naval audio cues on phone when shots land!
  useEffect(() => {
    if (!phoneState) return;
    if (phoneState.lastEventSeq > lastSoundSeqRef.current) {
      lastSoundSeqRef.current = phoneState.lastEventSeq;
      if (phoneState.lastEventKind === 'sunk') fleetAudio.playShipSunk();
      else if (phoneState.lastEventKind === 'hit') fleetAudio.playExplosion();
      else if (phoneState.lastEventKind === 'miss') fleetAudio.playSplash();
      else if (phoneState.lastEventKind === 'turn') fleetAudio.playSonarPing();
    }
  }, [phoneState]);

  const attackShotMap = useMemo(() => {
    const m = new Map<string, FleetShot>();
    for (const s of phoneState?.attackShots ?? []) m.set(`${s.row},${s.col}`, s);
    return m;
  }, [phoneState?.attackShots]);

  const incomingShotMap = useMemo(() => {
    const m = new Map<string, FleetShot>();
    for (const s of phoneState?.incomingShots ?? []) m.set(`${s.row},${s.col}`, s);
    return m;
  }, [phoneState?.incomingShots]);

  if (!phoneState) {
    return (
      <div className="relative flex-1 flex items-center justify-center text-white p-4 overflow-hidden">
        <PlatoOceanBackdrop />
        <div className="relative z-10 rounded-2xl bg-slate-950/75 border-2 border-[#38BDF8] p-5 text-center max-w-xs">
          <div className="text-4xl mb-2">⚓</div>
          <div className="font-display text-xl font-black text-[#FDE047]">
            Preparing Santai Fleet...
          </div>
          <p className="text-xs font-bold text-sky-200 mt-1">
            Stand by for fleet deployment orders!
          </p>
        </div>
      </div>
    );
  }

  const isP1 = phoneState.role === 'p1';
  const isP2 = phoneState.role === 'p2';
  const isMyTurn =
    phoneState.phase === 'battle' &&
    ((isP1 && phoneState.activeTurn === 'p1') || (isP2 && phoneState.activeTurn === 'p2'));

  const p1TimerPct =
    phoneState.phase === 'setup'
      ? (phoneState.timerSec / phoneState.maxTimerSec) * 100
      : phoneState.activeTurn === 'p1'
        ? (phoneState.timerSec / phoneState.maxTimerSec) * 100
        : 0;
  const p2TimerPct =
    phoneState.phase === 'setup'
      ? (phoneState.timerSec / phoneState.maxTimerSec) * 100
      : phoneState.activeTurn === 'p2'
        ? (phoneState.timerSec / phoneState.maxTimerSec) * 100
        : 0;

  // ─── SETUP DRAG & TAP-TO-ROTATE HANDLERS ────────────────────────
  const handleShipPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    ship: FleetPlacedShip,
  ) => {
    if (phoneState.myReady || !setupGridRef.current) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = setupGridRef.current.getBoundingClientRect();
    const cellW = rect.width / GRID_SIZE;
    const cellH = rect.height / GRID_SIZE;
    const pointerCol = (e.clientX - rect.left) / cellW;
    const pointerRow = (e.clientY - rect.top) / cellH;

    setDrag({
      shipId: ship.id,
      startX: e.clientX,
      startY: e.clientY,
      grabOffsetCol: pointerCol - ship.col,
      grabOffsetRow: pointerRow - ship.row,
      origRow: ship.row,
      origCol: ship.col,
      previewRow: ship.row,
      previewCol: ship.col,
      moved: false,
      valid: true,
    });
  };

  const handleShipPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag || !setupGridRef.current) return;
    const ship = localShips.find((s) => s.id === drag.shipId);
    if (!ship) return;

    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    const moved = drag.moved || dist > 7;
    if (!moved) return;

    const rect = setupGridRef.current.getBoundingClientRect();
    const cellW = rect.width / GRID_SIZE;
    const cellH = rect.height / GRID_SIZE;
    const rawCol = (e.clientX - rect.left) / cellW - drag.grabOffsetCol;
    const rawRow = (e.clientY - rect.top) / cellH - drag.grabOffsetRow;

    const previewCol = Math.max(0, Math.min(GRID_SIZE - ship.width, Math.round(rawCol)));
    const previewRow = Math.max(0, Math.min(GRID_SIZE - ship.height, Math.round(rawRow)));
    const valid = !doesShipOverlap(
      { id: ship.id, row: previewRow, col: previewCol, width: ship.width, height: ship.height },
      localShips,
    );

    setDrag((prev) => (prev ? { ...prev, moved: true, previewRow, previewCol, valid } : null));
  };

  const handleShipPointerUp = () => {
    if (!drag) return;
    const currentDrag = drag;
    setDrag(null);

    if (!currentDrag.moved) {
      // Clean TAP -> Rotate 90deg in place!
      const rotated = tryRotateShip(localShips, currentDrag.shipId);
      if (rotated) {
        triggerHaptic(14);
        fleetAudio.playSonarPing();
        setLocalShips(rotated);
        onInput({ gameId: 'santai-fleet', action: 'place-ships', ships: rotated, ready: false });
      } else {
        triggerHaptic(30);
        setFlashBadShipId(currentDrag.shipId);
        window.setTimeout(() => setFlashBadShipId(null), 350);
      }
      return;
    }

    if (currentDrag.valid) {
      const updated = localShips.map((s) =>
        s.id === currentDrag.shipId
          ? { ...s, row: currentDrag.previewRow, col: currentDrag.previewCol }
          : s,
      );
      triggerHaptic(12);
      setLocalShips(updated);
      onInput({ gameId: 'santai-fleet', action: 'place-ships', ships: updated, ready: false });
    } else {
      triggerHaptic(30);
      setFlashBadShipId(currentDrag.shipId);
      window.setTimeout(() => setFlashBadShipId(null), 350);
    }
  };

  const handleRandomize = () => {
    if (phoneState.myReady) return;
    triggerHaptic(18);
    fleetAudio.playSonarPing();
    const fresh = generateRandomFleet(phoneState.mode);
    setLocalShips(fresh);
    onInput({ gameId: 'santai-fleet', action: 'place-ships', ships: fresh, ready: false });
  };

  const handleToggleReady = () => {
    triggerHaptic(26);
    fleetAudio.playSonarPing();
    const nextReady = !phoneState.myReady;
    const shipsToSend = localShips.length > 0 ? localShips : phoneState.myShips;
    onInput({ gameId: 'santai-fleet', action: 'place-ships', ships: shipsToSend, ready: nextReady });
  };

  const handleFireCell = (row: number, col: number) => {
    if (!isMyTurn) return;
    if (attackShotMap.has(`${row},${col}`)) return;
    triggerHaptic(22);
    fleetAudio.playLaunch();
    onInput({ gameId: 'santai-fleet', action: 'fire', row, col });
  };

  // Personalized Plato-style status copy on phone
  const phoneStatusText = (() => {
    if (phoneState.phase === 'victory') return phoneState.statusText;
    if (phoneState.role === 'spectator') return phoneState.statusText;
    const oppName = isP1 ? phoneState.p2.name : phoneState.p1.name;
    if (phoneState.statusTone === 'miss') {
      return isMyTurn ? `${oppName} missed. Your turn!` : `You missed. It's ${oppName}'s turn.`;
    }
    if (phoneState.statusTone === 'hit') {
      return isMyTurn
        ? `🔥 Direct hit! Attack again!`
        : `${oppName} hit a ship! ${oppName} can attack again.`;
    }
    if (phoneState.statusTone === 'sunk') {
      return phoneState.statusText;
    }
    return isMyTurn ? `Your turn! Tap any square to fire.` : `Waiting for ${oppName}...`;
  })();

  return (
    <div className="relative flex-1 flex flex-col text-white overflow-y-auto overflow-x-hidden select-none">
      <PlatoOceanBackdrop />

      {/* ─── TOP PLATO VERSUS HEADER (Avatars + VS + Yellow Timer Bar) ─── */}
      <div className="relative z-10 flex items-center justify-between px-3 pt-2.5 pb-1.5">
        {/* Player 1 */}
        <div className="flex flex-col items-center w-[42%]">
          <div className="flex items-center gap-1 mb-0.5">
            <span className="text-[10px]">⏱</span>
            <div className="w-16 h-2 rounded-full bg-slate-950/65 border border-white/30 overflow-hidden">
              <div
                className="h-full bg-[#FACC15] transition-all duration-500"
                style={{ width: `${Math.max(0, Math.min(100, p1TimerPct))}%` }}
              />
            </div>
          </div>
          <div
            className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-display font-black text-base shadow-md ${
              phoneState.phase === 'battle' && phoneState.activeTurn === 'p1'
                ? 'border-[#FACC15] ring-2 ring-[#FACC15]/50'
                : 'border-white/75'
            }`}
            style={{ backgroundColor: phoneState.p1.color }}
          >
            {phoneState.p1.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="mt-0.5 flex items-center gap-1 max-w-full">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80] shrink-0" />
            <span className="text-[11px] font-extrabold text-white truncate">
              {phoneState.p1.name}
            </span>
          </div>
        </div>

        <div className="font-display font-black text-sm text-sky-100/90 tracking-widest">VS</div>

        {/* Player 2 */}
        <div className="flex flex-col items-center w-[42%]">
          <div className="flex items-center gap-1 mb-0.5">
            <span className="text-[10px]">⏱</span>
            <div className="w-16 h-2 rounded-full bg-slate-950/65 border border-white/30 overflow-hidden">
              <div
                className="h-full bg-[#FACC15] transition-all duration-500"
                style={{ width: `${Math.max(0, Math.min(100, p2TimerPct))}%` }}
              />
            </div>
          </div>
          <div
            className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-display font-black text-base shadow-md ${
              phoneState.phase === 'battle' && phoneState.activeTurn === 'p2'
                ? 'border-[#FACC15] ring-2 ring-[#FACC15]/50'
                : 'border-white/75'
            }`}
            style={{ backgroundColor: phoneState.p2.color }}
          >
            {phoneState.p2.isBot ? '🤖' : phoneState.p2.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="mt-0.5 flex items-center gap-1 max-w-full">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4ADE80] shrink-0" />
            <span className="text-[11px] font-extrabold text-white truncate">
              {phoneState.p2.name}
            </span>
          </div>
        </div>
      </div>

      {/* ─── SPECTATOR MODE (Players 3–8) ─── */}
      {phoneState.role === 'spectator' ? (
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-4 gap-4 text-center">
          <div className="w-full max-w-sm rounded-2xl bg-slate-950/60 border-2 border-sky-300/40 p-4 space-y-2">
            <div className="text-xs font-black uppercase tracking-wider text-sky-300">
              👀 Spectator Bridge · Watch the TV!
            </div>
            <div className="font-display font-black text-base text-white">
              {phoneState.statusText}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs font-extrabold">
              <div className="rounded-xl bg-slate-900/75 p-2 border border-white/15">
                <div className="text-sky-200 truncate">{phoneState.p1.name}</div>
                <div className="text-lg font-black text-[#FDE047]">
                  🚢 {phoneState.p1.shipsRemaining}/{phoneState.p1.totalShips}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/75 p-2 border border-white/15">
                <div className="text-amber-200 truncate">{phoneState.p2.name}</div>
                <div className="text-lg font-black text-[#FDE047]">
                  🚢 {phoneState.p2.shipsRemaining}/{phoneState.p2.totalShips}
                </div>
              </div>
            </div>
          </div>

          <div className="w-full max-w-sm grid grid-cols-2 gap-2.5">
            {(
              [
                ['boom', '💥 BOOM!'],
                ['sonar', '📡 SONAR!'],
                ['salute', '🫡 SALUTE!'],
                ['wave', '🌊 SPLASH!'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  triggerHaptic(18);
                  fleetAudio.playSonarPing();
                  onInput({ gameId: 'santai-fleet', action: 'cheer', cheerId: id });
                }}
                className="rounded-xl bg-slate-900/80 border-2 border-sky-300/50 py-3 font-display font-black text-sm text-white active:scale-95 transition cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ) : phoneState.phase === 'setup' ? (
        /* ─── PHASE 1: EXACT PLATO SETUP SCREEN (Drag + Tap Rotate + RANDOM + READY) ─── */
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-3 pb-4 gap-3">
          <div
            ref={setupGridRef}
            className="relative w-full max-w-[356px] aspect-square border border-white/45 touch-none shadow-[0_10px_24px_rgba(4,20,40,0.4)]"
            style={{ backgroundColor: 'rgba(14, 92, 145, 0.30)' }}
          >
            {/* 10x10 Translucent Grid */}
            <div className="grid grid-cols-10 grid-rows-10 w-full h-full pointer-events-none">
              {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, i) => (
                <div key={i} className="border-[0.5px] border-white/28" />
              ))}
            </div>

            {/* Draggable & Tappable Warships */}
            {localShips.map((ship) => {
              const isDragging = drag?.shipId === ship.id && drag.moved;
              const dispRow = isDragging ? drag.previewRow : ship.row;
              const dispCol = isDragging ? drag.previewCol : ship.col;
              const isInvalid = (isDragging && !drag.valid) || flashBadShipId === ship.id;

              return (
                <div
                  key={ship.id}
                  onPointerDown={(e) => handleShipPointerDown(e, ship)}
                  onPointerMove={handleShipPointerMove}
                  onPointerUp={handleShipPointerUp}
                  onPointerCancel={handleShipPointerUp}
                  className={`absolute p-[2px] transition-shadow ${
                    phoneState.myReady ? 'cursor-default opacity-90' : 'cursor-grab active:cursor-grabbing'
                  } ${
                    isInvalid
                      ? 'z-30 ring-2 ring-red-400 bg-red-500/35 rounded-md'
                      : isDragging
                        ? 'z-30 ring-2 ring-[#84CC16] bg-[#84CC16]/25 rounded-md scale-[1.03]'
                        : 'z-10'
                  }`}
                  style={{
                    left: `${dispCol * 10}%`,
                    top: `${dispRow * 10}%`,
                    width: `${ship.width * 10}%`,
                    height: `${ship.height * 10}%`,
                  }}
                >
                  <WarshipSprite kind={ship.kind} rotated={ship.rotated} />
                </div>
              );
            })}
          </div>

          <p className="font-display font-bold text-sm text-center text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.65)] max-w-[320px]">
            {phoneState.myReady
              ? '✅ Fleet locked! Waiting for opponent...'
              : 'Drag and drop to place ships. Tap to rotate a ship.'}
          </p>

          {/* Exact Plato RANDOM + Green READY Buttons */}
          <div className="flex items-center justify-center gap-4 w-full max-w-[320px] pt-1">
            <button
              type="button"
              disabled={phoneState.myReady}
              onClick={handleRandomize}
              className="flex-1 py-3 rounded-lg bg-[#1E3A4C] border border-white/20 font-display font-black text-sm tracking-wider text-white shadow-lg active:scale-95 transition disabled:opacity-45 cursor-pointer"
            >
              RANDOM
            </button>
            <button
              type="button"
              onClick={handleToggleReady}
              className={`flex-1 py-3 rounded-lg font-display font-black text-sm tracking-wider shadow-lg active:scale-95 transition cursor-pointer ${
                phoneState.myReady
                  ? 'bg-amber-400 text-[#0F172A]'
                  : 'bg-[#84CC16] text-white border border-[#BEF264]/50'
              }`}
            >
              {phoneState.myReady ? 'EDIT FLEET' : 'READY'}
            </button>
          </div>
        </div>
      ) : (
        /* ─── PHASE 2 & 3: EXACT PLATO BATTLE SCREEN (Big Attack Grid + Banner + Mini Fleet) ─── */
        <div className="relative z-10 flex-1 flex flex-col items-center justify-between px-3 pb-3 gap-2">
          {/* BIG TOP 10x10 ENEMY ATTACK GRID (Instant 1-Tap Fire!) */}
          <div
            className={`relative w-full max-w-[356px] aspect-square border-2 shadow-[0_10px_24px_rgba(4,20,40,0.42)] transition ${
              isMyTurn
                ? 'border-[#FACC15] ring-2 ring-[#FACC15]/40'
                : 'border-white/40 opacity-92'
            }`}
            style={{ backgroundColor: 'rgba(14, 92, 145, 0.30)' }}
          >
            {/* Revealed Sunken Enemy Ships (or All Ships on Victory!) */}
            <div className="pointer-events-none absolute inset-0">
              {phoneState.revealedEnemyShips.map((ship) => (
                <div
                  key={ship.id}
                  className="absolute p-[2px]"
                  style={{
                    left: `${ship.col * 10}%`,
                    top: `${ship.row * 10}%`,
                    width: `${ship.width * 10}%`,
                    height: `${ship.height * 10}%`,
                  }}
                >
                  <WarshipSprite kind={ship.kind} rotated={ship.rotated} sunk={ship.sunk} />
                </div>
              ))}
            </div>

            {/* Interactive 10x10 Firing Cells */}
            <div className="relative z-10 grid grid-cols-10 grid-rows-10 w-full h-full">
              {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
                const r = Math.floor(idx / GRID_SIZE);
                const c = idx % GRID_SIZE;
                const shot = attackShotMap.get(`${r},${c}`);
                const isAim = aimCell?.row === r && aimCell?.col === c;
                const canShoot = isMyTurn && !shot;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!canShoot}
                    onPointerEnter={() => canShoot && setAimCell({ row: r, col: c })}
                    onPointerLeave={() => setAimCell(null)}
                    onClick={() => handleFireCell(r, c)}
                    aria-label={`Fire row ${r + 1} col ${c + 1}`}
                    className={`relative border-[0.5px] border-white/28 flex items-center justify-center p-0 m-0 bg-transparent transition ${
                      canShoot
                        ? 'cursor-crosshair active:bg-[#FACC15]/35 hover:bg-white/15'
                        : 'cursor-default'
                    } ${isAim && canShoot ? 'bg-[#FACC15]/20 ring-1 ring-inset ring-[#FACC15]' : ''}`}
                  >
                    {shot ? (
                      shot.hit ? (
                        <HitBlastMarker fresh={shot.seq === phoneState.lastEventSeq} />
                      ) : (
                        <MissXMarker fresh={shot.seq === phoneState.lastEventSeq} />
                      )
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>

          {/* CENTER STATUS BANNER (Exact Plato Copy Position!) */}
          <div className="px-2 py-0.5 text-center">
            <div
              className={`font-display font-black text-sm sm:text-base leading-snug drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)] ${
                phoneState.statusTone === 'win'
                  ? 'text-[#4ADE80]'
                  : phoneState.statusTone === 'sunk'
                    ? 'text-[#FDE047]'
                    : isMyTurn
                      ? 'text-white'
                      : 'text-sky-100'
              }`}
            >
              {phoneStatusText}
            </div>
          </div>

          {/* COMPACT BOTTOM 10x10 YOUR OWN FLEET GRID */}
          <div className="flex flex-col items-center gap-1.5">
            <div
              className="relative w-[196px] sm:w-[216px] aspect-square border border-white/45 shadow-lg"
              style={{ backgroundColor: 'rgba(14, 92, 145, 0.34)' }}
            >
              <div className="grid grid-cols-10 grid-rows-10 w-full h-full pointer-events-none">
                {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
                  const r = Math.floor(idx / GRID_SIZE);
                  const c = idx % GRID_SIZE;
                  const shot = incomingShotMap.get(`${r},${c}`);
                  return (
                    <div
                      key={idx}
                      className="relative border-[0.5px] border-white/25 flex items-center justify-center"
                    >
                      {shot && !shot.hit && <MissXMarker fresh={shot.seq === phoneState.lastEventSeq} />}
                    </div>
                  );
                })}
              </div>

              {/* Your Own Ships */}
              <div className="pointer-events-none absolute inset-0">
                {phoneState.myShips.map((ship) => (
                  <div
                    key={ship.id}
                    className="absolute p-[1px]"
                    style={{
                      left: `${ship.col * 10}%`,
                      top: `${ship.row * 10}%`,
                      width: `${ship.width * 10}%`,
                      height: `${ship.height * 10}%`,
                    }}
                  >
                    <WarshipSprite kind={ship.kind} rotated={ship.rotated} sunk={ship.sunk} />
                  </div>
                ))}
              </div>

              {/* Incoming Hits & Smoke on top of your ships */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-10 grid-rows-10">
                {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
                  const r = Math.floor(idx / GRID_SIZE);
                  const c = idx % GRID_SIZE;
                  const shot = incomingShotMap.get(`${r},${c}`);
                  return (
                    <div key={idx} className="relative flex items-center justify-center">
                      {shot?.hit && (
                        <HitBlastMarker compact fresh={shot.seq === phoneState.lastEventSeq} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Compact Enemy Ships Remaining Pill Strip */}
            <div className="flex flex-wrap items-center justify-center gap-1 max-w-[320px]">
              {phoneState.revealedEnemyShips.map((s) => (
                <MiniShipPill key={s.id} ship={s} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
