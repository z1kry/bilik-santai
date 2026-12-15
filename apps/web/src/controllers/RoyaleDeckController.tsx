import { useRef, useState } from 'react';
import type {
  LagendaRoyalePhoneState,
  PlayerInputPayload,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface RoyaleDeckControllerProps {
  phoneState: LagendaRoyalePhoneState | null;
  onInput: (input: PlayerInputPayload) => void;
}

const RARITY_CARD_STYLE: Record<string, string> = {
  Legendary: 'border-amber-400 bg-gradient-to-b from-amber-900/70 to-stone-950',
  Epic: 'border-purple-400/80 bg-gradient-to-b from-purple-950/70 to-stone-950',
  Rare: 'border-sky-400/80 bg-gradient-to-b from-sky-950/70 to-stone-950',
  Common: 'border-amber-700/75 bg-gradient-to-b from-stone-800/90 to-stone-950',
};

export function RoyaleDeckController({
  phoneState,
  onInput,
}: RoyaleDeckControllerProps) {
  const [selectedSlot, setSelectedSlot] = useState<number>(0);
  const [aimPos, setAimPos] = useState<{ nx: number; ny: number } | null>(null);
  const lastPreviewTsRef = useRef(0);
  const padRef = useRef<HTMLDivElement | null>(null);

  if (!phoneState) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center p-6 text-center bg-[#18110b] text-amber-50 rounded-3xl border-2 border-amber-600/60">
        <div className="text-5xl mb-3 animate-bounce">🏰</div>
        <h2 className="text-xl font-black text-amber-300">Lagenda Royale</h2>
        <p className="text-sm text-amber-200/70 mt-1">
          Connecting your deck to the Nusantara battleground...
        </p>
      </div>
    );
  }

  const isP1 = phoneState.role === 'p1';
  const isSpectator = phoneState.role === 'spectator';
  const activeCard = phoneState.hand[selectedSlot] ?? phoneState.hand[0] ?? null;

  // ==================== SETUP PHASE ====================
  if (phoneState.phase === 'setup') {
    return (
      <div className="min-h-[82vh] flex flex-col justify-between p-5 bg-gradient-to-b from-[#22170e] to-[#120c07] text-amber-50 rounded-3xl border-2 border-amber-500/70">
        <div className="space-y-4 text-center pt-2">
          <div className="text-5xl">
            {isSpectator ? '🥁' : isP1 ? '🐯' : '🦅'}
          </div>
          <div
            className={`inline-block px-3.5 py-1 rounded-full border text-xs font-black uppercase tracking-wider ${
              isSpectator
                ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                : isP1
                  ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                  : 'bg-rose-500/20 border-rose-400 text-rose-300'
            }`}
          >
            {isSpectator
              ? 'Spectator & Kompang Crowd'
              : isP1
                ? 'P1 Harimau Blue (Left Side)'
                : 'P2 Helang Red (Right Side)'}
          </div>
          <h2 className="text-2xl font-black text-amber-100">Lagenda Royale</h2>

          {/* Live Arena Preview Thumbnail */}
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

          <p className="text-xs text-amber-200/70 max-w-xs mx-auto">
            {isSpectator
              ? 'Cheer with Kompang bursts during battle and join the Winner-Stays-On challenger queue!'
              : 'Waiting for the Host TV to launch Sesi Undian or Quick Battle...'}
          </p>
        </div>

        {isSpectator && (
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
        )}
      </div>
    );
  }

  // ==================== DRAFT PHASE (ILLUSTRATED 4x4 SESI UNDIAN) ====================
  if (phoneState.phase === 'draft' && phoneState.draft) {
    const d = phoneState.draft;
    return (
      <div className="min-h-[84vh] flex flex-col gap-2.5 p-3 bg-gradient-to-b from-[#22170e] to-[#120c07] text-amber-50 rounded-3xl border-2 border-amber-500/75">
        <div
          className={`flex items-center justify-between px-3.5 py-2 rounded-2xl border-2 ${
            d.isMyTurn
              ? 'bg-amber-400/20 border-amber-400 animate-pulse'
              : 'bg-stone-950/80 border-amber-900/60'
          }`}
        >
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
              🏮 Sesi Undian Pasar Malam
            </div>
            <div className="text-sm font-black">
              {isSpectator
                ? d.activeTeam === 'p1'
                  ? `🐯 ${phoneState.p1Name} picking...`
                  : `🦅 ${phoneState.p2Name} picking...`
                : d.isMyTurn
                  ? `YOUR PICK! (${d.picksLeftInTurn} left)`
                  : 'Opponent picking...'}
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-black font-mono text-amber-300">
              {d.timerSec}s
            </div>
            {!isSpectator && (
              <div className="text-[10px] font-bold text-amber-200/75">
                Deck {d.myDeckCount}/8
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 flex-1">
          {d.pool.map((card) => {
            const disabled = Boolean(card.pickedBy) || !d.isMyTurn || isSpectator;
            return (
              <button
                key={card.id}
                disabled={disabled}
                onClick={() => {
                  triggerHaptic(22);
                  onInput({
                    gameId: 'lagenda-royale',
                    action: 'pick-draft',
                    cardId: card.id,
                  });
                }}
                className={`relative flex flex-col items-center justify-end rounded-xl border-2 overflow-hidden transition min-h-[76px] ${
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
                <span className="absolute top-0.5 right-0.5 z-10 w-5 h-5 rounded-full bg-amber-400 text-stone-950 text-[10px] font-black flex items-center justify-center shadow">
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
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center bg-gradient-to-b from-[#23180f] to-[#120c07] text-amber-50 rounded-3xl border-2 border-amber-400 space-y-4">
        <div className="text-6xl">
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

  // ==================== SPECTATOR BATTLE SCREEN ====================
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
      <div className="min-h-[82vh] flex flex-col justify-between gap-4 p-4 bg-gradient-to-b from-[#22170e] to-[#120c07] text-amber-50 rounded-3xl border-2 border-amber-500/70">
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

  // ==================== ACTIVE DUELIST ILLUSTRATED BATTLE CONTROLLER ====================
  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return { nx: isP1 ? 0.28 : 0.72, ny: 0.5 };
    const rect = el.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ny = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    return { nx, ny };
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedCoords(e.clientX, e.clientY);
    setAimPos(pt);
    onInput({
      gameId: 'lagenda-royale',
      action: 'preview',
      slotIndex: selectedSlot,
      nx: pt.nx,
      ny: pt.ny,
    });
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!aimPos) return;
    const pt = getNormalizedCoords(e.clientX, e.clientY);
    setAimPos(pt);
    const now = performance.now();
    if (now - lastPreviewTsRef.current >= 65) {
      lastPreviewTsRef.current = now;
      onInput({
        gameId: 'lagenda-royale',
        action: 'preview',
        slotIndex: selectedSlot,
        nx: pt.nx,
        ny: pt.ny,
      });
    }
  };

  const handlePadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!aimPos) return;
    const pt = getNormalizedCoords(e.clientX, e.clientY);
    setAimPos(null);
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

  const formatSec = (s: number) =>
    `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;

  return (
    <div className="min-h-[86vh] flex flex-col justify-between gap-2.5 p-3 bg-gradient-to-b from-[#22170e] to-[#120c07] text-amber-50 rounded-3xl border-2 border-amber-500/75 select-none">
      {/* Ornate Compact Top Bar */}
      <div className="flex items-center justify-between bg-stone-950/90 border border-amber-700/60 rounded-2xl px-3 py-1.5 text-xs">
        <div className="flex items-center gap-1.5 font-black">
          <span className={isP1 ? 'text-sky-400' : 'text-rose-400'}>
            {isP1 ? '🐯 YOU' : '🦅 YOU'}
          </span>
          <span className="text-amber-300">
            {isP1 ? phoneState.p1Crowns : phoneState.p2Crowns}👑
          </span>
          <span className="text-amber-700">-</span>
          <span className="text-stone-300">
            {isP1 ? phoneState.p2Crowns : phoneState.p1Crowns}👑
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono font-black text-sm text-amber-100">
            {formatSec(phoneState.secondsLeft)}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
              phoneState.semangatRateLabel === '3×'
                ? 'bg-rose-500 text-white'
                : phoneState.semangatRateLabel === '2×'
                  ? 'bg-amber-400 text-stone-950'
                  : 'bg-amber-900/80 text-amber-200'
            }`}
          >
            {phoneState.semangatRateLabel}
          </span>
        </div>
      </div>

      {/* Selected Hero Info Strip */}
      {activeCard && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-stone-950/85 border border-amber-700/50 text-[11px]">
          <img
            src={activeCard.portraitUrl}
            alt={activeCard.name}
            className="w-7 h-7 rounded-lg object-contain bg-stone-900 border border-amber-500/50 shrink-0"
          />
          <span className="font-black text-amber-300 shrink-0">
            {activeCard.name} ({activeCard.cost}⚡)
          </span>
          <span className="text-amber-100/75 truncate">{activeCard.shortTip}</span>
        </div>
      )}

      {/* REAL ILLUSTRATED ARENA TOUCHPAD MAP */}
      <div
        ref={padRef}
        onPointerDown={handlePadPointerDown}
        onPointerMove={handlePadPointerMove}
        onPointerUp={handlePadPointerUp}
        onPointerCancel={() => {
          setAimPos(null);
          onInput({ gameId: 'lagenda-royale', action: 'cancel-preview' });
        }}
        className="relative w-full aspect-video min-h-[185px] rounded-2xl overflow-hidden border-2 border-amber-500/80 bg-stone-950 touch-none shadow-2xl"
      >
        <img
          src={phoneState.arenaThumbUrl}
          alt={phoneState.arenaName}
          draggable={false}
          className="absolute inset-0 w-full h-full object-cover pointer-events-none brightness-90"
        />

        {/* Valid deploy zone highlight over real illustrated arena */}
        {activeCard?.isSpell ? (
          <div className="absolute inset-0 bg-amber-400/15 border-2 border-dashed border-amber-300/80 pointer-events-none" />
        ) : (
          <div
            className={`absolute top-0 bottom-0 pointer-events-none ${
              isP1
                ? 'left-0 right-1/2 bg-sky-400/18 border-r-2 border-dashed border-sky-300/90'
                : 'left-1/2 right-0 bg-rose-400/18 border-l-2 border-dashed border-rose-300/90'
            }`}
          />
        )}

        {/* Helper pill */}
        <div className="absolute top-1.5 inset-x-0 flex justify-center pointer-events-none">
          <span className="px-2.5 py-0.5 rounded-full bg-black/75 border border-amber-400/60 text-[10px] font-black uppercase tracking-wider text-amber-200">
            {activeCard?.isSpell
              ? '✨ SPELL: TAP / DRAG ANYWHERE!'
              : isP1
                ? '🐯 TAP / DRAG LEFT SIDE TO DEPLOY'
                : '🦅 TAP / DRAG RIGHT SIDE TO DEPLOY'}
          </span>
        </div>

        {/* Live Touch Reticle showing Selected Hero Cutout */}
        {aimPos && activeCard && (
          <div
            style={{
              left: `${aimPos.nx * 100}%`,
              top: `${aimPos.ny * 100}%`,
            }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border-4 flex items-center justify-center pointer-events-none shadow-2xl ${
              phoneState.semangat >= activeCard.cost
                ? isP1
                  ? 'border-sky-300 bg-sky-400/30'
                  : 'border-rose-300 bg-rose-400/30'
                : 'border-stone-400 bg-stone-500/30'
            }`}
          >
            <img
              src={activeCard.portraitUrl}
              alt={activeCard.name}
              className="w-12 h-12 object-contain drop-shadow"
            />
          </div>
        )}
      </div>

      {/* SEMANGAT CRYSTAL BAR (0-10) */}
      <div className="space-y-1">
        <div className="flex justify-between items-center text-xs font-black">
          <span className="text-amber-300">⚡ SEMANGAT</span>
          <span className="font-mono text-sm text-amber-100">
            {phoneState.semangat.toFixed(1)} / 10
          </span>
        </div>
        <div className="relative h-4 rounded-full bg-stone-900 border border-amber-700/70 overflow-hidden">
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

      {/* 4-CARD ILLUSTRATED ARCADE HAND + NEXT CARD */}
      <div className="flex items-stretch gap-1.5">
        <div className="grid grid-cols-4 gap-1.5 flex-1">
          {phoneState.hand.map((card, idx) => {
            const selected = idx === selectedSlot;
            const ready = phoneState.semangat >= card.cost;
            return (
              <button
                key={`${card.id}-${idx}`}
                onClick={() => {
                  triggerHaptic(12);
                  setSelectedSlot(idx);
                }}
                className={`relative h-20 rounded-2xl border-2 overflow-hidden flex flex-col items-center justify-end transition ${
                  selected
                    ? 'border-amber-300 ring-2 ring-amber-400/70 -translate-y-1.5 shadow-lg shadow-amber-500/25'
                    : ready
                      ? RARITY_CARD_STYLE[card.rarity]
                      : 'border-stone-800 bg-stone-950 opacity-45 grayscale'
                }`}
              >
                <img
                  src={card.portraitUrl}
                  alt={card.name}
                  className="absolute inset-0 w-full h-full object-contain p-1 pb-4"
                />
                <span className="relative z-10 w-full bg-black/80 text-[9px] font-black text-amber-100 py-0.5 px-0.5 truncate text-center">
                  {card.name.split(' ')[0]}
                </span>
                <span
                  className={`absolute top-1 right-1 z-10 w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shadow ${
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

        {/* Next Card Portrait Mini Slot */}
        {phoneState.nextCard && (
          <div className="w-13 rounded-2xl border border-amber-700/70 bg-stone-950/90 flex flex-col items-center justify-between p-1 text-center overflow-hidden">
            <span className="text-[8px] font-black uppercase text-amber-400">
              Next
            </span>
            <img
              src={phoneState.nextCard.portraitUrl}
              alt={phoneState.nextCard.name}
              className="w-10 h-10 object-contain"
            />
            <span className="text-[9px] font-black text-amber-300">
              {phoneState.nextCard.cost}⚡
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
