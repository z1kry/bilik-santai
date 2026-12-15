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
      <div className="min-h-[75vh] flex flex-col items-center justify-center p-6 text-center bg-slate-950 text-white rounded-3xl">
        <div className="text-5xl mb-3 animate-bounce">🏰</div>
        <h2 className="text-xl font-black">Lagenda Royale</h2>
        <p className="text-sm text-slate-400 mt-1">
          Connecting your deck to the 3D arena...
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
      <div className="min-h-[82vh] flex flex-col justify-between p-5 bg-slate-950 text-white rounded-3xl border border-slate-800">
        <div className="space-y-4 text-center pt-4">
          <div className="text-5xl">
            {isSpectator ? '🥁' : isP1 ? '🐯' : '🦅'}
          </div>
          <div className="inline-block px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-xs font-black uppercase tracking-wider">
            {isSpectator
              ? 'Spectator & Kompang Crowd'
              : isP1
                ? 'P1 Harimau Blue (Left Side)'
                : 'P2 Helang Red (Right Side)'}
          </div>
          <h2 className="text-2xl font-black">Lagenda Royale</h2>
          <p className="text-sm text-slate-300">
            Arena: <strong className="text-amber-300">{phoneState.arenaName}</strong>
          </p>
          <p className="text-xs text-slate-400 max-w-xs mx-auto">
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
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-amber-400 text-slate-950'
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

  // ==================== DRAFT PHASE (SESI UNDIAN PASAR MALAM) ====================
  if (phoneState.phase === 'draft' && phoneState.draft) {
    const d = phoneState.draft;
    return (
      <div className="min-h-[84vh] flex flex-col gap-3 p-3.5 bg-slate-950 text-white rounded-3xl border border-slate-800">
        <div
          className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border-2 ${
            d.isMyTurn
              ? 'bg-amber-400/20 border-amber-400 animate-pulse'
              : 'bg-slate-900 border-slate-700'
          }`}
        >
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-amber-300">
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
              <div className="text-[10px] font-bold text-slate-300">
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
                className={`relative flex flex-col items-center justify-center p-1.5 rounded-xl border-2 text-center transition ${
                  card.pickedBy === 'p1'
                    ? 'border-sky-500/50 bg-sky-500/20 opacity-45'
                    : card.pickedBy === 'p2'
                      ? 'border-rose-500/50 bg-rose-500/20 opacity-45'
                      : d.isMyTurn && !isSpectator
                        ? 'border-amber-400/80 bg-slate-800 active:scale-95'
                        : 'border-slate-700 bg-slate-900 opacity-80'
                }`}
              >
                <span className="text-2xl leading-none">{card.icon}</span>
                <span className="text-[10px] font-black leading-tight mt-1 line-clamp-1">
                  {card.name.split(' ')[0]}
                </span>
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black flex items-center justify-center">
                  {card.cost}
                </span>
                {card.pickedBy && (
                  <span
                    className={`absolute bottom-0.5 right-0.5 text-[8px] font-black px-1 rounded ${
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
      <div className="min-h-[80vh] flex flex-col items-center justify-center p-6 text-center bg-slate-950 text-white rounded-3xl border border-amber-400/50 space-y-4">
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
        <p className="text-xs text-slate-400">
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
      { kind: 'kompang', label: 'KOMPANG!', emoji: '🥁', cls: 'bg-amber-400 text-slate-950' },
      { kind: 'horn', label: 'HON!', emoji: '📯', cls: 'bg-sky-400 text-slate-950' },
      { kind: 'fire', label: 'GEMPAK!', emoji: '🔥', cls: 'bg-rose-500 text-white' },
      { kind: 'clap', label: 'PADU!', emoji: '👏', cls: 'bg-emerald-400 text-slate-950' },
    ];
    return (
      <div className="min-h-[82vh] flex flex-col justify-between gap-4 p-4 bg-slate-950 text-white rounded-3xl border border-slate-800">
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4 text-center space-y-2">
          <div className="text-xs font-black text-amber-300 uppercase">
            Live Match • {phoneState.arenaName}
          </div>
          <div className="flex items-center justify-around text-lg font-black">
            <span className="text-sky-300">
              🐯 {phoneState.p1Name} ({phoneState.p1Crowns}👑)
            </span>
            <span className="text-slate-500">vs</span>
            <span className="text-rose-300">
              🦅 {phoneState.p2Name} ({phoneState.p2Crowns}👑)
            </span>
          </div>
          <div className="text-xs font-bold text-slate-300">
            {phoneState.musimLabel} • {phoneState.semangatRateLabel} Semangat
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-black uppercase text-center text-slate-400">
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
              ? 'bg-emerald-500 text-slate-950'
              : 'bg-slate-800 border-2 border-amber-400 text-amber-300'
          }`}
        >
          {phoneState.inQueue
            ? `✅ Challenger Queue #${phoneState.queuePosition ?? 1} (Tap to Leave)`
            : '⚔️ Queue Next Challenger (Winner-Stays-On)'}
        </button>
      </div>
    );
  }

  // ==================== ACTIVE DUELIST BATTLE CONTROLLER ====================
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
    <div className="min-h-[86vh] flex flex-col justify-between gap-2.5 p-3 bg-slate-950 text-white rounded-3xl border border-slate-800 select-none">
      {/* Compact Top Status Bar */}
      <div className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5 font-black">
          <span className={isP1 ? 'text-sky-400' : 'text-rose-400'}>
            {isP1 ? '🐯 YOU' : '🦅 YOU'}
          </span>
          <span className="text-amber-300">
            {isP1 ? phoneState.p1Crowns : phoneState.p2Crowns}👑
          </span>
          <span className="text-slate-600">-</span>
          <span className="text-slate-300">
            {isP1 ? phoneState.p2Crowns : phoneState.p1Crowns}👑
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="font-mono font-black text-sm">
            {formatSec(phoneState.secondsLeft)}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
              phoneState.semangatRateLabel === '3×'
                ? 'bg-rose-500 text-white'
                : phoneState.semangatRateLabel === '2×'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-700 text-slate-200'
            }`}
          >
            {phoneState.semangatRateLabel}
          </span>
        </div>
      </div>

      {/* Active Card Hint Banner */}
      {activeCard && (
        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-800 text-[11px]">
          <span className="font-black text-amber-300">
            {activeCard.icon} {activeCard.name} ({activeCard.cost}⚡)
          </span>
          <span className="text-slate-300 truncate ml-2">{activeCard.shortTip}</span>
        </div>
      )}

      {/* INTERACTIVE TOUCHPAD LANE MAP (Synced 1:1 to TV Orientation) */}
      <div
        ref={padRef}
        onPointerDown={handlePadPointerDown}
        onPointerMove={handlePadPointerMove}
        onPointerUp={handlePadPointerUp}
        onPointerCancel={() => {
          setAimPos(null);
          onInput({ gameId: 'lagenda-royale', action: 'cancel-preview' });
        }}
        className="relative flex-1 min-h-[210px] rounded-2xl overflow-hidden border-2 border-slate-700 bg-emerald-950/90 touch-none shadow-inner"
      >
        {/* Valid deploy zone highlight */}
        {activeCard?.isSpell ? (
          <div className="absolute inset-0 bg-amber-400/12 border-2 border-dashed border-amber-400/50 pointer-events-none" />
        ) : (
          <div
            className={`absolute top-0 bottom-0 pointer-events-none ${
              isP1
                ? 'left-0 right-1/2 bg-sky-400/15 border-r-2 border-dashed border-sky-400/60'
                : 'left-1/2 right-0 bg-rose-400/15 border-l-2 border-dashed border-rose-400/60'
            }`}
          />
        )}

        {/* Central River + Twin Bridges */}
        <div className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-5 bg-cyan-700/80 pointer-events-none" />
        <div className="absolute top-[28%] left-1/2 -translate-x-1/2 w-9 h-7 rounded bg-amber-800 border border-amber-600 pointer-events-none" />
        <div className="absolute bottom-[28%] left-1/2 -translate-x-1/2 w-9 h-7 rounded bg-amber-800 border border-amber-600 pointer-events-none" />

        {/* Lane dashed guides */}
        <div className="absolute top-[31%] inset-x-4 border-t border-dashed border-white/15 pointer-events-none" />
        <div className="absolute bottom-[31%] inset-x-4 border-t border-dashed border-white/15 pointer-events-none" />

        {/* Tower markers */}
        <div className="absolute left-2 top-1/2 -translate-y-1/2 text-lg pointer-events-none">🏰</div>
        <div className="absolute left-9 top-[26%] text-sm pointer-events-none">🗼</div>
        <div className="absolute left-9 bottom-[26%] text-sm pointer-events-none">🗼</div>
        <div className="absolute right-2 top-1/2 -translate-y-1/2 text-lg pointer-events-none">🏰</div>
        <div className="absolute right-9 top-[26%] text-sm pointer-events-none">🗼</div>
        <div className="absolute right-9 bottom-[26%] text-sm pointer-events-none">🗼</div>

        {/* Helper caption */}
        <div className="absolute top-1.5 inset-x-0 text-center text-[10px] font-black uppercase tracking-wider text-white/75 pointer-events-none">
          {activeCard?.isSpell
            ? '✨ SPELL: TAP OR DRAG ANYWHERE!'
            : isP1
              ? '🐯 TAP / DRAG LEFT SIDE TO DEPLOY'
              : '🦅 TAP / DRAG RIGHT SIDE TO DEPLOY'}
        </div>

        {/* Live touch reticle on phone */}
        {aimPos && (
          <div
            style={{
              left: `${aimPos.nx * 100}%`,
              top: `${aimPos.ny * 100}%`,
            }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full border-4 flex items-center justify-center pointer-events-none ${
              activeCard && phoneState.semangat >= activeCard.cost
                ? isP1
                  ? 'border-sky-300 bg-sky-400/30'
                  : 'border-rose-300 bg-rose-400/30'
                : 'border-slate-400 bg-slate-500/30'
            }`}
          >
            <span className="text-xl">{activeCard?.icon}</span>
          </div>
        )}
      </div>

      {/* SEMANGAT BAR (0-10) */}
      <div className="space-y-1">
        <div className="flex justify-between items-center text-xs font-black">
          <span className="text-amber-300">⚡ SEMANGAT</span>
          <span className="font-mono text-sm">
            {phoneState.semangat.toFixed(1)} / 10
          </span>
        </div>
        <div className="relative h-4 rounded-full bg-slate-800 border border-slate-700 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-amber-500 via-yellow-400 to-cyan-300 transition-all duration-100"
            style={{ width: `${(phoneState.semangat / 10) * 100}%` }}
          />
          <div className="absolute inset-0 grid grid-cols-10 pointer-events-none">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="border-r border-slate-950/50 last:border-r-0" />
            ))}
          </div>
        </div>
      </div>

      {/* 4-CARD ARCADE HAND + NEXT CARD */}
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
                className={`relative flex flex-col items-center justify-center py-2.5 px-1 rounded-2xl border-2 transition ${
                  selected
                    ? 'border-amber-400 bg-amber-400/20 -translate-y-1 shadow-lg shadow-amber-500/20'
                    : ready
                      ? 'border-slate-600 bg-slate-800/90'
                      : 'border-slate-800 bg-slate-900 opacity-50'
                }`}
              >
                <span className="text-2xl leading-none">{card.icon}</span>
                <span className="text-[10px] font-black mt-1 truncate max-w-full">
                  {card.name.split(' ')[0]}
                </span>
                <span
                  className={`absolute -top-1.5 -right-1 w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                    ready
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {card.cost}
                </span>
              </button>
            );
          })}
        </div>

        {/* Next Card Mini Slot */}
        {phoneState.nextCard && (
          <div className="w-12 rounded-2xl border border-slate-700 bg-slate-900/90 flex flex-col items-center justify-center p-1 text-center">
            <span className="text-[8px] font-black uppercase text-slate-400">
              Next
            </span>
            <span className="text-lg leading-none mt-0.5">
              {phoneState.nextCard.icon}
            </span>
            <span className="text-[9px] font-black text-amber-300">
              {phoneState.nextCard.cost}⚡
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
