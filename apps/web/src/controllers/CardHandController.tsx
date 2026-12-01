import { useState } from 'react';
import type {
  SantaiUnoInput,
  SantaiUnoPhoneState,
  UnoCard,
  UnoCardColor,
  UnoCardValue,
  UnoColor,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface CardHandControllerProps {
  phoneState: SantaiUnoPhoneState | null;
  onInput: (input: SantaiUnoInput) => void;
}

const UNO_HEX: Record<UnoColor, { bg: string; label: string; text: string }> = {
  red: { bg: '#EF4444', label: 'Red', text: '#FFFFFF' },
  blue: { bg: '#2563EB', label: 'Blue', text: '#FFFFFF' },
  green: { bg: '#16A34A', label: 'Green', text: '#FFFFFF' },
  yellow: { bg: '#FACC15', label: 'Yellow', text: '#141413' },
};

function cardSymbol(val: UnoCardValue): string {
  switch (val) {
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return '🌈';
    case 'wild4':
      return '+4';
    default:
      return val;
  }
}

function cardShortLabel(val: UnoCardValue): string {
  switch (val) {
    case 'skip':
      return 'SKIP';
    case 'reverse':
      return 'REV';
    case 'draw2':
      return '+2';
    case 'wild':
      return 'WILD';
    case 'wild4':
      return 'WILD +4';
    default:
      return val;
  }
}

function cardBackground(color: UnoCardColor): string {
  if (color === 'wild') return '#18181B';
  return UNO_HEX[color].bg;
}

export function CardHandController({
  phoneState,
  onInput,
}: CardHandControllerProps) {
  const [pendingWildCard, setPendingWildCard] = useState<UnoCard | null>(null);

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="text-4xl mb-2">🃏</div>
          <div className="font-display text-2xl font-bold">Dealing Cards...</div>
          <p className="text-sm font-semibold text-neutral-600 mt-1">
            Look at the 3D table on the host screen!
          </p>
        </div>
      </div>
    );
  }

  const playableSet = new Set(phoneState.playableCardIds);
  const activeHex = UNO_HEX[phoneState.activeColor];

  const handleCardClick = (card: UnoCard) => {
    if (!phoneState.isMyTurn || !playableSet.has(card.id)) return;
    triggerHaptic(22);
    if (card.color === 'wild') {
      setPendingWildCard(card);
      return;
    }
    onInput({
      gameId: 'santai-uno',
      action: 'play',
      cardId: card.id,
    });
  };

  const handlePickWildColor = (chosenColor: UnoColor) => {
    if (!pendingWildCard) return;
    triggerHaptic(32);
    onInput({
      gameId: 'santai-uno',
      action: 'play',
      cardId: pendingWildCard.id,
      chosenColor,
    });
    setPendingWildCard(null);
  };

  return (
    <div className="flex-1 flex flex-col p-3 gap-2.5 overflow-hidden relative max-w-2xl w-full mx-auto">
      {/* Turn & Active Card Header */}
      <div
        className={`rounded-2xl border-[3px] border-[#141413] px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-[3px_3px_0_#141413] transition ${
          phoneState.isMyTurn
            ? phoneState.pendingDraw > 0
              ? 'bg-[#FF5D5D] text-white'
              : 'bg-[#B8F83B] text-[#141413]'
            : 'bg-white text-[#141413]'
        }`}
      >
        <div className="min-w-0">
          <div className="font-display text-lg sm:text-xl font-bold leading-tight truncate">
            {phoneState.isMyTurn
              ? phoneState.pendingDraw > 0
                ? `STACK +${phoneState.pendingDraw} OR DRAW!`
                : `YOUR TURN! (${phoneState.turnSecondsLeft}s)`
              : `${phoneState.activePlayerName}’s turn`}
          </div>
          {phoneState.message && (
            <div className="text-[11px] font-extrabold opacity-85 truncate">
              {phoneState.message}
            </div>
          )}
        </div>

        {/* Active Color + Top Card Pill */}
        <div
          className="neo-pill px-3 py-1 text-xs shrink-0 shadow-[2px_2px_0_#141413]"
          style={{ backgroundColor: activeHex.bg, color: activeHex.text }}
        >
          <span>{phoneState.direction === 1 ? '↻' : '↺'}</span>
          <span>
            {activeHex.label} {cardShortLabel(phoneState.topCard.value)}
          </span>
        </div>
      </div>

      {/* Action Buttons Row: Draw + Shout UNO + Catch */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          disabled={!phoneState.isMyTurn}
          onClick={() => {
            triggerHaptic(24);
            setPendingWildCard(null);
            onInput({ gameId: 'santai-uno', action: 'draw' });
          }}
          className={`neo-btn flex-1 py-2.5 text-sm ${
            phoneState.isMyTurn && phoneState.pendingDraw > 0
              ? 'bg-[#FF5D5D] text-white'
              : 'bg-[#FFD84D] text-[#141413]'
          }`}
        >
          {phoneState.pendingDraw > 0
            ? `Take +${phoneState.pendingDraw} Cards`
            : 'Draw Card'}
        </button>

        {phoneState.canCallUno && !phoneState.calledUno && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(45);
              onInput({ gameId: 'santai-uno', action: 'call-uno' });
            }}
            className="neo-btn px-4 py-2.5 text-sm bg-[#FF5D5D] text-white animate-bounce"
          >
            📢 UNO!
          </button>
        )}

        {phoneState.calledUno && (
          <span className="neo-pill px-3 py-2 bg-[#B8F83B] text-xs">
            UNO SAFE ✓
          </span>
        )}

        {phoneState.catchablePlayer && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(45);
              onInput({
                gameId: 'santai-uno',
                action: 'catch-uno',
                targetPlayerId: phoneState.catchablePlayer!.id,
              });
            }}
            className="neo-btn px-3.5 py-2.5 text-xs bg-[#A855F7] text-white animate-pulse"
          >
            🚨 Catch {phoneState.catchablePlayer.name}!
          </button>
        )}
      </div>

      {/* Secret Hand Grid (Scrollable if large) */}
      <div className="flex-1 overflow-y-auto pt-1 pb-2 pr-0.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 mb-2 flex items-center justify-between">
          <span>Your Secret Hand ({phoneState.hand.length})</span>
          {phoneState.isMyTurn && (
            <span className="text-[#141413]">
              {phoneState.playableCardIds.length} playable
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 landscape:grid-cols-5 gap-2.5">
          {phoneState.hand.map((card) => {
            const playable = phoneState.isMyTurn && playableSet.has(card.id);
            const bg = cardBackground(card.color);
            const textColor =
              card.color === 'yellow' ? '#141413' : '#FFFFFF';
            const sym = cardSymbol(card.value);

            return (
              <button
                key={card.id}
                type="button"
                disabled={!playable}
                onClick={() => handleCardClick(card)}
                style={{ backgroundColor: bg, color: textColor }}
                className={`relative aspect-[5/7] rounded-2xl border-[3px] border-[#141413] flex flex-col items-center justify-center overflow-hidden transition select-none ${
                  playable
                    ? 'shadow-[4px_4px_0_#141413] -translate-y-0.5 cursor-pointer active:translate-y-0.5 ring-2 ring-white'
                    : 'opacity-45 shadow-[2px_2px_0_#141413] cursor-default'
                }`}
              >
                {/* Classic tilted inner oval */}
                <div className="absolute inset-2 rounded-full border-2 border-white/45 bg-white/15 -rotate-12 pointer-events-none" />

                {/* Corner pips */}
                <span className="absolute top-1.5 left-2 font-display text-xs font-bold leading-none">
                  {sym}
                </span>
                <span className="absolute bottom-1.5 right-2 font-display text-xs font-bold leading-none rotate-180">
                  {sym}
                </span>

                {/* Big center symbol */}
                <span
                  className="font-display text-3xl sm:text-4xl font-bold relative z-10"
                  style={{
                    textShadow:
                      card.color === 'yellow'
                        ? 'none'
                        : '2px 2px 0 rgba(0,0,0,0.45)',
                  }}
                >
                  {sym}
                </span>

                {(card.value === 'wild' || card.value === 'wild4') && (
                  <div className="absolute bottom-2 flex gap-0.5 z-10">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] border border-black" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] border border-black" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] border border-black" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FACC15] border border-black" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Wild Color Picker Modal */}
      {pendingWildCard && (
        <div className="absolute inset-0 z-30 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="neo-card p-5 bg-[#FFFDF5] w-full max-w-xs space-y-3 animate-pop text-center">
            <h3 className="font-display text-2xl font-bold">
              Choose Wild Color
            </h3>
            <div className="grid grid-cols-2 gap-3">
              {(['red', 'blue', 'green', 'yellow'] as UnoColor[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => handlePickWildColor(c)}
                  style={{
                    backgroundColor: UNO_HEX[c].bg,
                    color: UNO_HEX[c].text,
                  }}
                  className="neo-btn py-4 text-lg rounded-2xl"
                >
                  {UNO_HEX[c].label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPendingWildCard(null)}
              className="text-xs font-extrabold text-neutral-500 underline pt-1 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
