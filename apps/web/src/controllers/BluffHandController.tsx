import { useEffect, useState } from 'react';
import type {
  PlayingCard,
  PlayingSuit,
  SantaiBsInput,
  SantaiBsPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface BluffHandControllerProps {
  phoneState: SantaiBsPhoneState | null;
  onInput: (input: SantaiBsInput) => void;
}

const SUIT_GLYPH: Record<PlayingSuit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

function isRedSuit(suit: PlayingSuit): boolean {
  return suit === 'hearts' || suit === 'diamonds';
}

export function BluffHandController({
  phoneState,
  onInput,
}: BluffHandControllerProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!phoneState?.isMyTurn || phoneState.phase !== 'playing') {
      setSelectedIds([]);
    }
  }, [phoneState?.isMyTurn, phoneState?.phase, phoneState?.targetRank]);

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="text-4xl mb-2">🤥</div>
          <div className="font-display text-2xl font-bold">
            Shuffling 52-Card Deck...
          </div>
          <p className="text-sm font-semibold text-neutral-600 mt-1">
            Look at the 3D bluff table on the host screen!
          </p>
        </div>
      </div>
    );
  }

  const canSelect = phoneState.phase === 'playing' && phoneState.isMyTurn;

  const toggleCard = (card: PlayingCard) => {
    if (!canSelect) return;
    triggerHaptic(14);
    setSelectedIds((prev) => {
      if (prev.includes(card.id)) {
        return prev.filter((id) => id !== card.id);
      }
      if (prev.length >= 4) return prev;
      return [...prev, card.id];
    });
  };

  const selectedCards = phoneState.hand.filter((c) =>
    selectedIds.includes(c.id),
  );
  const isTruth =
    selectedCards.length > 0 &&
    selectedCards.every((c) => c.rank === phoneState.targetRank);

  const handlePlay = () => {
    if (!canSelect || selectedIds.length === 0) return;
    triggerHaptic(32);
    onInput({
      gameId: 'santai-bs',
      action: 'play',
      cardIds: selectedIds,
    });
    setSelectedIds([]);
  };

  const handleCallBs = () => {
    if (!phoneState.canCallBs) return;
    triggerHaptic(55);
    onInput({ gameId: 'santai-bs', action: 'call-bs' });
  };

  return (
    <div className="flex-1 flex flex-col p-3 gap-2.5 overflow-hidden max-w-2xl w-full mx-auto">
      {/* Top Status Banner */}
      <div
        className={`rounded-2xl border-[3px] border-[#141413] px-3.5 py-2.5 flex items-center justify-between gap-2 shadow-[3px_3px_0_#141413] ${
          phoneState.phase === 'challenge'
            ? 'bg-[#FFD84D] text-[#141413]'
            : phoneState.phase === 'reveal'
              ? 'bg-[#A855F7] text-white'
              : canSelect
                ? 'bg-[#B8F83B] text-[#141413]'
                : 'bg-white text-[#141413]'
        }`}
      >
        <div className="min-w-0">
          <div className="font-display text-lg sm:text-xl font-bold leading-tight truncate">
            {phoneState.phase === 'reveal'
              ? phoneState.revealBanner || 'FLIPPING CARDS...'
              : phoneState.phase === 'challenge' && phoneState.lastClaim
                ? `${phoneState.lastClaim.playerName} claims ${phoneState.lastClaim.count}× ${phoneState.lastClaim.rank}!`
                : canSelect
                  ? `YOUR TURN · Play as "${phoneState.targetRank}" (${phoneState.secondsLeft}s)`
                  : `${phoneState.activePlayerName}’s turn (Rank: ${phoneState.targetRank})`}
          </div>
          <div className="text-[11px] font-extrabold opacity-80">
            Center Pile: {phoneState.pileCount}{' '}
            {phoneState.pileCount === 1 ? 'card' : 'cards'}
            {phoneState.phase === 'challenge'
              ? ` · ${phoneState.secondsLeft}s to challenge`
              : ''}
          </div>
        </div>

        <span className="neo-pill px-3 py-1 bg-white text-[#141413] font-display text-base shrink-0">
          Rank: {phoneState.targetRank}
        </span>
      </div>

      {/* Primary Action Area: Giant CALL BS! OR Play Face-Down CTA */}
      {phoneState.phase === 'challenge' && phoneState.canCallBs ? (
        <button
          type="button"
          onClick={handleCallBs}
          className="neo-btn w-full py-5 text-2xl bg-[#FF5D5D] text-white animate-pulse shrink-0"
        >
          🚨 CALL BS! ({phoneState.secondsLeft}s)
        </button>
      ) : canSelect ? (
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={handlePlay}
          className={`neo-btn w-full py-3.5 text-lg shrink-0 ${
            selectedIds.length === 0
              ? 'bg-neutral-200 text-neutral-500'
              : isTruth
                ? 'bg-[#B8F83B] text-[#141413]'
                : 'bg-[#A855F7] text-white'
          }`}
        >
          {selectedIds.length === 0
            ? `Tap 1–4 cards to play as "${phoneState.targetRank}"`
            : isTruth
              ? `✅ Play ${selectedIds.length}× ${phoneState.targetRank} (Truth)`
              : `🤥 Bluff ${selectedIds.length}× ${phoneState.targetRank} (Face-Down)`}
        </button>
      ) : phoneState.phase === 'challenge' ? (
        <div className="neo-card-sm p-3 text-center font-display text-base font-bold bg-[#FFFDF5] shrink-0">
          Poker face! Waiting to see if anyone calls BS ({phoneState.secondsLeft}s)...
        </div>
      ) : null}

      {/* Secret Sorted Playing Card Hand */}
      <div className="flex-1 overflow-y-auto pt-1 pb-2 pr-0.5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-600 mb-2 flex items-center justify-between">
          <span>Your Secret Hand ({phoneState.hand.length})</span>
          {canSelect && (
            <span className="text-[#141413]">
              Selected: {selectedIds.length} / 4
            </span>
          )}
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-5 landscape:grid-cols-6 gap-2">
          {phoneState.hand.map((card) => {
            const selected = selectedIds.includes(card.id);
            const matchesRank = card.rank === phoneState.targetRank;
            const red = isRedSuit(card.suit);
            const glyph = SUIT_GLYPH[card.suit];

            return (
              <button
                key={card.id}
                type="button"
                disabled={!canSelect}
                onClick={() => toggleCard(card)}
                className={`relative aspect-[5/7] rounded-2xl border-[3px] border-[#141413] bg-white flex flex-col items-center justify-center transition select-none ${
                  selected
                    ? '-translate-y-1.5 ring-4 ring-[#B8F83B] bg-[#FFFDF5] shadow-[4px_6px_0_#141413]'
                    : canSelect
                      ? 'shadow-[3px_3px_0_#141413] cursor-pointer active:translate-y-0.5'
                      : 'opacity-75 shadow-[2px_2px_0_#141413] cursor-default'
                }`}
              >
                {/* Truth indicator dot on your turn */}
                {canSelect && matchesRank && (
                  <span className="absolute -top-2 right-1 px-1.5 py-0.5 rounded-full bg-[#B8F83B] border-2 border-[#141413] text-[9px] font-extrabold text-[#141413]">
                    MATCH
                  </span>
                )}

                <span
                  className={`absolute top-1.5 left-1.5 font-display text-xs font-bold leading-none ${
                    red ? 'text-red-600' : 'text-[#141413]'
                  }`}
                >
                  {card.rank}
                </span>

                <span
                  className={`font-display text-2xl sm:text-3xl font-bold leading-none ${
                    red ? 'text-red-600' : 'text-[#141413]'
                  }`}
                >
                  {card.rank}
                </span>
                <span
                  className={`text-xl leading-none mt-0.5 ${
                    red ? 'text-red-600' : 'text-[#141413]'
                  }`}
                >
                  {glyph}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
