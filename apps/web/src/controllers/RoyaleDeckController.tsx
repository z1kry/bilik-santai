import { useEffect, useRef, useState } from 'react';
import type {
  LagendaRoyalePhoneState,
  PlayerInputPayload,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import type { LandscapeRotation } from '../lib/useLandscapeMode';
import {
  RoyalePhoneArenaCanvas,
  type PhoneAimPreview,
} from './RoyalePhoneArenaCanvas';

interface RoyaleDeckControllerProps {
  phoneState: LagendaRoyalePhoneState | null;
  onInput: (input: PlayerInputPayload) => void;
  rotationDeg?: LandscapeRotation;
  onFirstInteract?: () => void;
}

const RARITY_CARD_STYLE: Record<string, string> = {
  Legendary: 'border-amber-400 bg-gradient-to-b from-amber-900/75 to-stone-950',
  Epic: 'border-purple-400/80 bg-gradient-to-b from-purple-950/75 to-stone-950',
  Rare: 'border-sky-400/80 bg-gradient-to-b from-sky-950/75 to-stone-950',
  Common: 'border-amber-700/75 bg-gradient-to-b from-stone-800/90 to-stone-950',
};

export function RoyaleDeckController({
  phoneState,
  onInput,
  rotationDeg = 0,
  onFirstInteract,
}: RoyaleDeckControllerProps) {
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [draggingCardSlot, setDraggingCardSlot] = useState<number | null>(null);
  const [aimPreview, setAimPreview] = useState<PhoneAimPreview | null>(null);

  const arenaHostRef = useRef<HTMLDivElement | null>(null);
  const arenaCanvasRef = useRef<RoyalePhoneArenaCanvas | null>(null);
  const lastPreviewTsRef = useRef(0);
  const dragOriginRef = useRef<{ x: number; y: number; slot: number; moved: boolean } | null>(
    null,
  );
  const arenaPointerActiveRef = useRef(false);

  const isP1 = phoneState?.role === 'p1';
  const isSpectator = phoneState?.role === 'spectator';
  const isActiveBattle =
    Boolean(phoneState) && phoneState?.phase === 'battle' && !isSpectator;

  const activeSlot = draggingCardSlot ?? selectedSlot;
  const activeCard =
    phoneState?.hand[activeSlot] ?? phoneState?.hand[0] ?? null;

  // Mount & sync the 60 FPS Landscape 16:9 Live Canvas during active battle
  useEffect(() => {
    if (!isActiveBattle || !phoneState) {
      arenaCanvasRef.current?.dispose();
      arenaCanvasRef.current = null;
      return;
    }
    const host = arenaHostRef.current;
    if (!host) return;

    if (!arenaCanvasRef.current) {
      arenaCanvasRef.current = new RoyalePhoneArenaCanvas(host, {
        arenaId: phoneState.arenaId,
        role: phoneState.role === 'p2' ? 'p2' : 'p1',
        musim: phoneState.musim,
        unlockedEnemyTop: phoneState.unlockedEnemyTop,
        unlockedEnemyBot: phoneState.unlockedEnemyBot,
        selectedCard: activeCard,
        aim: aimPreview,
        live: phoneState.live ?? null,
      });
    }
    return () => {
      arenaCanvasRef.current?.dispose();
      arenaCanvasRef.current = null;
    };
  }, [isActiveBattle]);

  useEffect(() => {
    if (!isActiveBattle || !phoneState || !arenaCanvasRef.current) return;
    arenaCanvasRef.current.updateState({
      arenaId: phoneState.arenaId,
      role: phoneState.role === 'p2' ? 'p2' : 'p1',
      musim: phoneState.musim,
      unlockedEnemyTop: phoneState.unlockedEnemyTop,
      unlockedEnemyBot: phoneState.unlockedEnemyBot,
      selectedCard: activeCard,
      aim: aimPreview,
      live: phoneState.live ?? null,
    });
  }, [isActiveBattle, phoneState, activeCard, aimPreview]);

  if (!phoneState) {
    return (
      <div
        onPointerDown={onFirstInteract}
        className="flex-1 flex flex-col items-center justify-center p-4 text-center bg-[#18110b] text-amber-50"
      >
        <div className="text-4xl mb-2 animate-bounce">🏰</div>
        <h2 className="text-lg font-black text-amber-300">Lagenda Royale</h2>
        <p className="text-xs text-amber-200/70 mt-1">
          Connecting your deck to the Nusantara battleground...
        </p>
      </div>
    );
  }

  // ==================== SETUP PHASE (Landscape for P1/P2, Portrait for Spectators) ====================
  if (phoneState.phase === 'setup') {
    if (isSpectator) {
      return (
        <div className="flex-1 flex flex-col justify-between p-5 bg-gradient-to-b from-[#22170e] to-[#120c07] text-amber-50 overflow-y-auto">
          <div className="space-y-4 text-center pt-2">
            <div className="text-5xl">🥁</div>
            <div className="inline-block px-3.5 py-1 rounded-full bg-amber-400/20 border border-amber-400 text-amber-300 text-xs font-black uppercase tracking-wider">
              Spectator & Kompang Crowd
            </div>
            <h2 className="text-2xl font-black text-amber-100">Lagenda Royale</h2>
            <div className="mx-auto max-w-xs rounded-2xl overflow-hidden border-2 border-amber-500/80 shadow-xl">
              <img
                src={phoneState.arenaThumbUrl}
                alt={phoneState.arenaName}
                className="w-full aspect-video object-cover"
              />
              <div className="bg-stone-950/90 py-1.5 text-xs font-black text-amber-300">
                🗺️ {phoneState.arenaName}
              </div>
            </div>
            <p className="text-xs text-amber-200/75 max-w-xs mx-auto">
              Cheer with Kompang bursts during battle and join the Winner-Stays-On challenger queue!
            </p>
          </div>
          <button
            onClick={() => {
              triggerHaptic(20);
              onInput({ gameId: 'lagenda-royale', action: 'toggle-queue' });
            }}
            className={`w-full py-4 rounded-2xl font-black text-base transition ${
              phoneState.inQueue
                ? 'bg-emerald-500 text-stone-950'
                : 'bg-gradient-to-r from-amber-400 to-orange-500 text-stone-950'
            }`}
          >
            {phoneState.inQueue
              ? `✅ Queued as Challenger #${phoneState.queuePosition ?? 1} (Tap to Leave)`
              : '⚔️ Join Winner-Stays-On Queue'}
          </button>
        </div>
      );
    }

    // Active Duelist Landscape Setup Preview
    return (
      <div
        onPointerDown={onFirstInteract}
        className="flex-1 flex items-center justify-center gap-6 px-6 py-3 bg-gradient-to-r from-[#22170e] via-[#1a120b] to-[#120c07] text-amber-50 overflow-hidden"
      >
        <div className="w-[46%] max-w-sm rounded-2xl overflow-hidden border-2 border-amber-500/80 shadow-2xl shrink-0">
          <img
            src={phoneState.arenaThumbUrl}
            alt={phoneState.arenaName}
            className="w-full aspect-video object-cover"
          />
          <div className="bg-stone-950/90 py-1 text-center text-xs font-black text-amber-300">
            🗺️ {phoneState.arenaName}
          </div>
        </div>
        <div className="space-y-2.5 max-w-sm">
          <div
            className={`inline-block px-3 py-1 rounded-full border text-xs font-black uppercase tracking-wider ${
              isP1
                ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                : 'bg-rose-500/20 border-rose-400 text-rose-300'
            }`}
          >
            {isP1 ? '🐯 P1 Harimau Blue (Left Side)' : '🦅 P2 Helang Red (Right Side)'}
          </div>
          <h2 className="text-2xl font-black text-amber-100">Lagenda Royale</h2>
          <p className="text-xs text-amber-200/80">
            Landscape Battle Mode ready! Waiting for the Host TV to launch Sesi Undian or Quick Battle...
          </p>
        </div>
      </div>
    );
  }

  // ==================== DRAFT PHASE (8x2 Spacious Landscape Grid for Duelists, 4x4 for Spectators) ====================
  if (phoneState.phase === 'draft' && phoneState.draft) {
    const d = phoneState.draft;
    return (
      <div
        onPointerDown={onFirstInteract}
        className="flex-1 flex flex-col gap-2 p-2.5 bg-gradient-to-b from-[#22170e] to-[#120c07] text-amber-50 overflow-hidden"
      >
        <div
          className={`flex items-center justify-between px-3 py-1.5 rounded-xl border-2 shrink-0 ${
            d.isMyTurn
              ? 'bg-amber-400/20 border-amber-400 animate-pulse'
              : 'bg-stone-950/80 border-amber-900/60'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-black uppercase tracking-wider text-amber-300 shrink-0">
              🏮 Sesi Undian
            </span>
            <span className="text-xs sm:text-sm font-black truncate">
              {isSpectator
                ? d.activeTeam === 'p1'
                  ? `🐯 ${phoneState.p1Name} picking...`
                  : `🦅 ${phoneState.p2Name} picking...`
                : d.isMyTurn
                  ? `YOUR PICK! (${d.picksLeftInTurn} left)`
                  : 'Opponent picking...'}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {!isSpectator && (
              <span className="text-xs font-bold text-amber-200/80">
                Deck {d.myDeckCount}/8
              </span>
            )}
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 text-xs font-black font-mono">
              {d.timerSec}s
            </span>
          </div>
        </div>

        <div
          className={`grid gap-1.5 flex-1 min-h-0 ${
            isSpectator ? 'grid-cols-4' : 'grid-cols-8'
          }`}
        >
          {d.pool.map((card) => {
            const disabled = Boolean(card.pickedBy) || !d.isMyTurn || isSpectator;
            return (
              <button
                key={card.id}
                disabled={disabled}
                onClick={() => {
                  onFirstInteract?.();
                  triggerHaptic(22);
                  onInput({
                    gameId: 'lagenda-royale',
                    action: 'pick-draft',
                    cardId: card.id,
                  });
                }}
                className={`relative flex flex-col items-center justify-end rounded-xl border-2 overflow-hidden transition ${
                  card.pickedBy === 'p1'
                    ? 'border-sky-500/60 opacity-40 grayscale'
                    : card.pickedBy === 'p2'
                      ? 'border-rose-500/60 opacity-40 grayscale'
                      : d.isMyTurn && !isSpectator
                        ? `${RARITY_CARD_STYLE[card.rarity]} active:scale-95`
                        : 'border-stone-700 bg-stone-900/80 opacity-75'
                }`}
              >
                <img
                  src={card.portraitUrl}
                  alt={card.name}
                  className="absolute inset-0 w-full h-full object-contain p-1 pb-4"
                />
                <span className="relative z-10 w-full bg-black/80 text-[9px] font-black text-amber-100 leading-tight py-0.5 px-0.5 truncate text-center">
                  {card.name.split(' ')[0]}
                </span>
                <span className="absolute top-0.5 right-0.5 z-10 w-4 h-4 rounded-full bg-amber-400 text-stone-950 text-[9px] font-black flex items-center justify-center shadow">
                  {card.cost}
                </span>
                {card.pickedBy && (
                  <span
                    className={`absolute top-0.5 left-0.5 z-10 text-[8px] font-black px-1 rounded ${
                      card.pickedBy === 'p1' ? 'bg-sky-500' : 'bg-rose-500'
                    }`}
                  >
                    {card.pickedBy.toUpperCase()}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ==================== VICTORY PHASE ====================
  if (phoneState.phase === 'victory') {
    const iWon =
      !isSpectator &&
      ((isP1 && phoneState.winnerSide === 'p1') ||
        (!isP1 && phoneState.winnerSide === 'p2'));
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#23180f] to-[#120c07] text-amber-50 space-y-2.5">
        <div className="text-5xl">
          {isSpectator ? '🏆' : iWon ? '👑' : phoneState.winnerSide === 'draw' ? '🤝' : '💥'}
        </div>
        <h2 className="text-3xl font-black text-amber-300">
          {isSpectator
            ? `${phoneState.winnerName ?? 'Winner'} Wins!`
            : iWon
              ? 'VICTORY!'
              : phoneState.winnerSide === 'draw'
                ? 'EPIC DRAW!'
                : 'DEFEAT!'}
        </h2>
        <div className="text-xl font-black">
          🐯 {phoneState.p1Crowns} — {phoneState.p2Crowns} 🦅
        </div>
        <p className="text-xs text-amber-200/75">
          Look at the Host TV for Winner-Stays-On Rematch or Room Points!
        </p>
      </div>
    );
  }

  // ==================== SPECTATOR BATTLE SCREEN (Portrait) ====================
  if (isSpectator) {
    const cheerButtons: Array<{
      kind: 'kompang' | 'horn' | 'fire' | 'clap';
      label: string;
      emoji: string;
      cls: string;
    }> = [
      { kind: 'kompang', label: 'KOMPANG!', emoji: '🥁', cls: 'bg-amber-400 text-stone-950' },
      { kind: 'horn', label: 'HON!', emoji: '📯', cls: 'bg-sky-400 text-stone-950' },
      { kind: 'fire', label: 'GEMPAK!', emoji: '🔥', cls: 'bg-rose-500 text-white' },
      { kind: 'clap', label: 'PADU!', emoji: '👏', cls: 'bg-emerald-400 text-stone-950' },
    ];
    return (
      <div className="flex-1 flex flex-col justify-between gap-4 p-4 bg-gradient-to-b from-[#22170e] to-[#120c07] text-amber-50">
        <div className="bg-stone-950/85 border border-amber-700/60 rounded-2xl p-3.5 text-center space-y-2">
          <div className="text-xs font-black text-amber-300 uppercase">
            Live Match • {phoneState.arenaName}
          </div>
          <div className="flex items-center justify-around text-base font-black">
            <span className="text-sky-300">
              🐯 {phoneState.p1Name} ({phoneState.p1Crowns}👑)
            </span>
            <span className="text-amber-600">vs</span>
            <span className="text-rose-300">
              🦅 {phoneState.p2Name} ({phoneState.p2Crowns}👑)
            </span>
          </div>
          <div className="text-xs font-bold text-amber-200/80">
            {phoneState.musimLabel} • {phoneState.semangatRateLabel} Semangat
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-black uppercase text-center text-amber-300/80">
            Tap to Cheer on the TV!
          </div>
          <div className="grid grid-cols-2 gap-3">
            {cheerButtons.map((b) => (
              <button
                key={b.kind}
                onClick={() => {
                  triggerHaptic(18);
                  onInput({ gameId: 'lagenda-royale', action: 'cheer', kind: b.kind });
                }}
                className={`py-5 rounded-2xl font-black text-lg flex flex-col items-center justify-center active:scale-95 transition shadow-lg ${b.cls}`}
              >
                <span className="text-3xl">{b.emoji}</span>
                <span className="mt-1">{b.label}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => {
            triggerHaptic(20);
            onInput({ gameId: 'lagenda-royale', action: 'toggle-queue' });
          }}
          className={`w-full py-3.5 rounded-2xl font-black text-sm transition ${
            phoneState.inQueue
              ? 'bg-emerald-500 text-stone-950'
              : 'bg-stone-900 border-2 border-amber-400 text-amber-300'
          }`}
        >
          {phoneState.inQueue
            ? `✅ Challenger Queue #${phoneState.queuePosition ?? 1} (Tap to Leave)`
            : '⚔️ Queue Next Challenger (Winner-Stays-On)'}
        </button>
      </div>
    );
  }

  // ==================== LANDSCAPE 16:9 BATTLE + RIGHT-SIDE 2x2 THUMB DECK ====================
  const sendThrottledPreview = (slot: number, nx: number, ny: number, force = false) => {
    const now = performance.now();
    if (!force && now - lastPreviewTsRef.current < 65) return;
    lastPreviewTsRef.current = now;
    onInput({
      gameId: 'lagenda-royale',
      action: 'preview',
      slotIndex: slot,
      nx,
      ny,
    });
  };

  // Gesture 1: Tap-or-Drag directly on the Full-Height 16:9 Live Arena Canvas
  const handleArenaPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onFirstInteract?.();
    const canvas = arenaCanvasRef.current;
    if (!canvas || !activeCard) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    arenaPointerActiveRef.current = true;
    const pt = canvas.clientToArena(e.clientX, e.clientY, rotationDeg, 0);
    setAimPreview({
      card: activeCard,
      ax: pt.ax,
      ay: pt.ay,
      canAfford: phoneState.semangat >= activeCard.cost,
    });
    sendThrottledPreview(selectedSlot, pt.nx, pt.ny, true);
  };

  const handleArenaPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!arenaPointerActiveRef.current || !arenaCanvasRef.current || !activeCard) return;
    const pt = arenaCanvasRef.current.clientToArena(e.clientX, e.clientY, rotationDeg, 0);
    setAimPreview({
      card: activeCard,
      ax: pt.ax,
      ay: pt.ay,
      canAfford: phoneState.semangat >= activeCard.cost,
    });
    sendThrottledPreview(selectedSlot, pt.nx, pt.ny);
  };

  const handleArenaPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!arenaPointerActiveRef.current || !arenaCanvasRef.current) return;
    arenaPointerActiveRef.current = false;
    const pt = arenaCanvasRef.current.clientToArena(e.clientX, e.clientY, rotationDeg, 0);
    setAimPreview(null);
    if (activeCard && phoneState.semangat >= activeCard.cost) {
      triggerHaptic(28);
      onInput({
        gameId: 'lagenda-royale',
        action: 'deploy',
        slotIndex: selectedSlot,
        nx: pt.nx,
        ny: pt.ny,
      });
    } else {
      triggerHaptic(10);
      onInput({ gameId: 'lagenda-royale', action: 'cancel-preview' });
    }
  };

  // Gesture 2: Drag-from-Card leftward straight off the Right-Side Thumb Deck onto the Arena!
  const handleCardPointerDown = (
    slotIdx: number,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    onFirstInteract?.();
    e.currentTarget.setPointerCapture(e.pointerId);
    triggerHaptic(12);
    setSelectedSlot(slotIdx);
    dragOriginRef.current = {
      x: e.clientX,
      y: e.clientY,
      slot: slotIdx,
      moved: false,
    };
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const orig = dragOriginRef.current;
    const canvas = arenaCanvasRef.current;
    if (!orig || !canvas) return;
    const card = phoneState.hand[orig.slot];
    if (!card) return;

    const distMoved = Math.hypot(e.clientX - orig.x, e.clientY - orig.y);
    if (!orig.moved && distMoved < 16) return;
    orig.moved = true;
    setDraggingCardSlot(orig.slot);

    const pt = canvas.clientToArena(e.clientX, e.clientY, rotationDeg, 24);
    if (pt.inside) {
      setAimPreview({
        card,
        ax: pt.ax,
        ay: pt.ay,
        canAfford: phoneState.semangat >= card.cost,
      });
      sendThrottledPreview(orig.slot, pt.nx, pt.ny);
    } else {
      setAimPreview(null);
    }
  };

  const handleCardPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const orig = dragOriginRef.current;
    dragOriginRef.current = null;
    setDraggingCardSlot(null);
    setAimPreview(null);

    if (!orig || !orig.moved || !arenaCanvasRef.current) return;
    const card = phoneState.hand[orig.slot];
    const pt = arenaCanvasRef.current.clientToArena(e.clientX, e.clientY, rotationDeg, 24);
    if (pt.inside && card && phoneState.semangat >= card.cost) {
      triggerHaptic(28);
      onInput({
        gameId: 'lagenda-royale',
        action: 'deploy',
        slotIndex: orig.slot,
        nx: pt.nx,
        ny: pt.ny,
      });
    } else {
      onInput({ gameId: 'lagenda-royale', action: 'cancel-preview' });
    }
  };

  const formatSec = (s: number) =>
    `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  return (
    <div className="flex-1 min-h-0 flex flex-row bg-[#0c0a09] text-amber-50 select-none overflow-hidden">
      {/* LEFT: FULL-HEIGHT 16:9 HAND-DRAWN LIVE BATTLEFIELD */}
      <div
        ref={arenaHostRef}
        onPointerDown={handleArenaPointerDown}
        onPointerMove={handleArenaPointerMove}
        onPointerUp={handleArenaPointerUp}
        onPointerCancel={() => {
          arenaPointerActiveRef.current = false;
          setAimPreview(null);
          onInput({ gameId: 'lagenda-royale', action: 'cancel-preview' });
        }}
        className="relative flex-1 min-w-0 h-full touch-none overflow-hidden bg-[#0c0a09]"
      >
        {/* Slim Floating Top Scoreboard Pill (zero obstruction of lanes/bridges!) */}
        <div className="pointer-events-none absolute top-1.5 inset-x-2 z-20 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 bg-stone-950/85 backdrop-blur-sm border border-sky-400/75 rounded-xl px-2 py-0.5 text-[10px] font-black shadow">
            <span className="text-sky-300">
              🐯 {isP1 ? 'YOU' : phoneState.p1Name}
            </span>
            <span className="text-amber-300">{phoneState.p1Crowns}👑</span>
          </div>

          <div className="flex items-center gap-1.5 bg-stone-950/90 backdrop-blur-sm border border-amber-400 rounded-xl px-2.5 py-0.5 shadow">
            <span className="font-mono text-xs font-black text-amber-100">
              {formatSec(phoneState.secondsLeft)}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${
                phoneState.semangatRateLabel === '3×'
                  ? 'bg-rose-500 text-white animate-pulse'
                  : phoneState.semangatRateLabel === '2×'
                    ? 'bg-amber-400 text-stone-950'
                    : 'bg-amber-900/90 text-amber-200'
              }`}
            >
              {phoneState.semangatRateLabel}
            </span>
            {phoneState.musim !== 'none' && (
              <span className="text-[9px] font-black text-sky-300 pl-1 border-l border-amber-800">
                {phoneState.musim === 'hujan-lebat' ? '🌧️ +25%⚡' : '🍈 DURIAN!'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 bg-stone-950/85 backdrop-blur-sm border border-rose-400/75 rounded-xl px-2 py-0.5 text-[10px] font-black shadow">
            <span className="text-amber-300">{phoneState.p2Crowns}👑</span>
            <span className="text-rose-300">
              {!isP1 ? 'YOU' : phoneState.p2Name} 🦅
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT: ORNATE NUSANTARA 2x2 THUMB DECK (~200px) */}
      <div className="w-[192px] sm:w-[216px] shrink-0 h-full bg-gradient-to-b from-[#24180e] to-[#130c07] border-l-2 border-amber-500/80 p-2 flex flex-col justify-between gap-1.5 shadow-[-8px_0_24px_rgba(0,0,0,0.65)]">
        {/* Semangat Crystal Gauge */}
        <div className="space-y-1 shrink-0">
          <div className="flex items-center justify-between text-[11px] font-black">
            <span className="text-amber-300">⚡ SEMANGAT</span>
            <span className="font-mono text-amber-100">
              {phoneState.semangat.toFixed(1)}/10
            </span>
          </div>
          <div className="relative h-3 rounded-full bg-stone-950 border border-amber-700/80 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-cyan-300 transition-all duration-100"
              style={{ width: `${(phoneState.semangat / 10) * 100}%` }}
            />
            <div className="absolute inset-0 grid grid-cols-10 pointer-events-none">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="border-r border-stone-950/60 last:border-r-0" />
              ))}
            </div>
          </div>
        </div>

        {/* 2x2 Illustrated Draggable / Tappable Card Grid */}
        <div className="grid grid-cols-2 grid-rows-2 gap-1.5 flex-1 min-h-0">
          {phoneState.hand.map((card, idx) => {
            const selected = idx === activeSlot;
            const ready = phoneState.semangat >= card.cost;
            return (
              <button
                key={`${card.id}-${idx}`}
                onPointerDown={(e) => handleCardPointerDown(idx, e)}
                onPointerMove={handleCardPointerMove}
                onPointerUp={handleCardPointerUp}
                onPointerCancel={() => {
                  dragOriginRef.current = null;
                  setDraggingCardSlot(null);
                  setAimPreview(null);
                }}
                className={`relative rounded-xl border-2 overflow-hidden flex flex-col items-center justify-end touch-none transition ${
                  selected
                    ? 'border-amber-300 ring-2 ring-amber-400/80 scale-[1.03] shadow-lg shadow-amber-500/30 z-10'
                    : ready
                      ? RARITY_CARD_STYLE[card.rarity]
                      : 'border-stone-800 bg-stone-950 opacity-45 grayscale'
                }`}
              >
                <img
                  src={card.portraitUrl}
                  alt={card.name}
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-contain p-1 pb-4 pointer-events-none"
                />
                <span className="relative z-10 w-full bg-black/80 text-[9px] font-black text-amber-100 py-0.5 px-1 truncate text-center pointer-events-none">
                  {card.name.split(' ')[0]}
                </span>
                <span
                  className={`absolute top-1 right-1 z-10 w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shadow pointer-events-none ${
                    ready
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-stone-700 text-stone-300'
                  }`}
                >
                  {card.cost}
                </span>
              </button>
            );
          })}
        </div>

        {/* Bottom Info Row: Selected Hero Tip + Next Card Mini Slot */}
        <div className="shrink-0 flex items-center gap-1.5 bg-stone-950/85 border border-amber-800/70 rounded-xl p-1.5">
          {phoneState.nextCard && (
            <div className="w-10 h-10 rounded-lg border border-amber-700/70 bg-stone-900 flex flex-col items-center justify-center relative shrink-0 overflow-hidden">
              <img
                src={phoneState.nextCard.portraitUrl}
                alt={phoneState.nextCard.name}
                className="w-8 h-8 object-contain"
              />
              <span className="absolute bottom-0 inset-x-0 bg-black/80 text-[7px] font-black text-amber-300 text-center">
                NEXT {phoneState.nextCard.cost}⚡
              </span>
            </div>
          )}
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[10px] font-black text-amber-300 truncate">
              {activeCard?.name ?? 'Select Card'}
            </div>
            <div className="text-[9px] font-semibold text-amber-100/75 line-clamp-2">
              {activeCard?.shortTip ?? 'Drag left or tap arena to deploy'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
