import { useEffect, useMemo, useRef } from 'react';
import { Shuffle } from 'lucide-react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type PlayerInputPayload,
  type SantaiDonkeyPhoneState,
} from '@bilik-santai/shared';
import {
  getDonkeyCardBackDataUrl,
  getDonkeyCardDataUrl,
} from '../games/santai-donkey/donkeyCardArt';
import { triggerHaptic } from '../lib/sfx';

interface DonkeyHandControllerProps {
  phoneState: SantaiDonkeyPhoneState | null;
  onInput: (input: PlayerInputPayload) => void;
  onReact: (emoji: EmojiReaction) => void;
}

export function DonkeyHandController({
  phoneState,
  onInput,
  onReact,
}: DonkeyHandControllerProps) {
  const cardBackUrl = useMemo(() => getDonkeyCardBackDataUrl(), []);
  const prevSecretRef = useRef(false);
  const prevSlamRef = useRef<string | null>(null);
  const fanContainerRef = useRef<HTMLDivElement | null>(null);
  const lastHoverSentRef = useRef<number>(-1);

  // Trigger one-shot haptics on key dramatic moments
  useEffect(() => {
    const isSecret = Boolean(phoneState?.secretDonkeyAlert);
    if (isSecret && !prevSecretRef.current) {
      triggerHaptic(120);
    }
    prevSecretRef.current = isSecret;

    const slamKey = phoneState?.pendingSlamPair?.animalId ?? null;
    if (slamKey && slamKey !== prevSlamRef.current) {
      triggerHaptic(75);
    }
    prevSlamRef.current = slamKey;
  }, [phoneState?.secretDonkeyAlert, phoneState?.pendingSlamPair]);

  if (!phoneState) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center bg-[#0F2A1F] text-amber-50">
        <div className="text-5xl mb-3 animate-bounce">🫏</div>
        <div className="font-display text-xl font-extrabold text-amber-200">
          Dealing Santai Donkey...
        </div>
        <p className="text-sm text-amber-100/75 mt-1">
          Clearing opening pairs on the 3D table!
        </p>
      </div>
    );
  }

  const sendHover = (idx: number) => {
    if (idx === lastHoverSentRef.current) return;
    lastHoverSentRef.current = idx;
    triggerHaptic(10);
    onInput({ gameId: 'santai-donkey', action: 'hover', cardIndex: idx });
  };

  const handleFanPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phoneState.role !== 'picker' || phoneState.victimCardCount <= 0) return;
    const rect = fanContainerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(0.999, (e.clientX - rect.left) / rect.width));
    const idx = Math.floor(ratio * phoneState.victimCardCount);
    sendHover(idx);
  };

  // 1. Celebratory SLAM PAIR! Prompt
  if (phoneState.pendingSlamPair) {
    const { animalId, name, secondsLeft } = phoneState.pendingSlamPair;
    const faceUrl = getDonkeyCardDataUrl(animalId);
    return (
      <div className="flex-1 flex flex-col items-center justify-between p-5 bg-gradient-to-b from-[#14532D] via-[#0F2A1F] to-[#1C1917] text-white">
        <div className="text-center mt-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-[#1C1917] font-black text-xs uppercase tracking-wider">
            ✨ Matching Pair Found!
          </div>
          <h2 className="font-display text-3xl font-black text-[#FEF08A] mt-2">
            {name}
          </h2>
        </div>

        <div className="flex items-center justify-center my-4">
          <img
            src={faceUrl}
            alt={name}
            className="w-32 h-44 rounded-2xl shadow-2xl border-[3px] border-[#FEF08A] -rotate-6 -mr-6 object-cover"
          />
          <img
            src={faceUrl}
            alt={name}
            className="w-32 h-44 rounded-2xl shadow-2xl border-[3px] border-[#FEF08A] rotate-6 -ml-6 object-cover"
          />
        </div>

        <div className="w-full max-w-sm pb-3">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(85);
              onInput({ gameId: 'santai-donkey', action: 'slam-pair' });
            }}
            className="w-full py-5 rounded-3xl bg-gradient-to-b from-[#FDE047] to-[#F59E0B] text-[#1C1917] border-4 border-[#1C1917] shadow-[0_6px_0_#1C1917] active:translate-y-1 active:shadow-[0_2px_0_#1C1917] font-display text-2xl font-black tracking-wide cursor-pointer"
          >
            💥 SLAM PAIR!
          </button>
          <p className="text-center text-xs font-bold text-amber-200/80 mt-2">
            Auto-slams onto the 3D table in {secondsLeft}s
          </p>
        </div>
      </div>
    );
  }

  // 2. Donkey Loser Finale Screen
  if (phoneState.role === 'donkey-loser') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#7F1D1D] to-[#1C1917] text-amber-50">
        <div className="text-5xl animate-bounce mb-2">🫏</div>
        <h2 className="font-display text-3xl font-black text-[#FEF08A]">
          HEE-HAW!!
        </h2>
        <p className="font-bold text-base text-amber-100 mt-1 mb-4">
          You got stuck holding THE DONKEY!
        </p>
        <img
          src={getDonkeyCardDataUrl('donkey')}
          alt="THE DONKEY"
          className="w-44 h-64 rounded-2xl shadow-2xl border-4 border-[#FACC15] object-cover"
        />
        <p className="text-xs font-bold text-amber-200/80 mt-4">
          Look at the TV for your Donkey Ears spotlight!
        </p>
      </div>
    );
  }

  // 3. Escaped SAFE! Cheer Pad
  if (phoneState.role === 'safe') {
    return (
      <div className="flex-1 flex flex-col items-center justify-between p-5 text-center bg-gradient-to-b from-[#065F46] to-[#0F172A] text-white">
        <div className="mt-4">
          <div className="text-5xl mb-2">🏆</div>
          <h2 className="font-display text-3xl font-black text-[#86EFAC]">
            YOU ESCAPED SAFE!
          </h2>
          <div className="inline-block mt-2 px-4 py-1 rounded-full bg-emerald-400/20 border border-emerald-300 font-extrabold text-sm text-emerald-100">
            Finished Safe #{phoneState.escapedRank ?? 1} · {phoneState.activeRemaining} still sweating!
          </div>
          <p className="text-sm text-emerald-100/85 mt-3">
            Now watching: <strong>{phoneState.pickerName}</strong> picking from{' '}
            <strong>{phoneState.victimName}</strong>
          </p>
        </div>

        <div className="w-full max-w-sm bg-black/25 border-2 border-emerald-400/40 rounded-3xl p-4 mb-4">
          <div className="text-xs uppercase tracking-wider font-extrabold text-emerald-200 mb-3">
            Cheer & Roast on the TV!
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(22);
                  onReact(emoji);
                }}
                className="py-3 rounded-2xl bg-white/10 hover:bg-white/20 active:scale-95 border-2 border-white/20 text-3xl cursor-pointer transition"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 4. Active PICKER Turn — Slide across Victim's face-down fan & pull!
  if (phoneState.role === 'picker' && phoneState.phase === 'picking') {
    const count = Math.max(1, phoneState.victimCardCount);
    const hovered = Math.max(0, Math.min(count - 1, phoneState.hoverIndex));
    const nudged = phoneState.victimNudgedIndex;

    return (
      <div className="flex-1 flex flex-col justify-between p-3.5 bg-gradient-to-b from-[#0F3D29] to-[#111827] text-white overflow-hidden">
        {/* Top Turn Banner */}
        <div className="bg-[#1C1917]/90 border-2 border-[#FACC15] rounded-2xl px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider font-black text-[#FACC15]">
              🎯 Your Turn to Pick!
            </div>
            <div className="font-display font-extrabold text-base truncate">
              Pull 1 from {phoneState.victimName}
            </div>
          </div>
          <div className="px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-300/60 font-black text-amber-200 text-sm shrink-0">
            ⏱ {phoneState.turnSecondsLeft}s
          </div>
        </div>

        {/* Victim's Interactive Face-Down Fan */}
        <div className="flex-1 flex flex-col items-center justify-center my-2">
          <div className="text-xs font-bold text-amber-100/85 mb-5 text-center">
            Slide or tap a card to aim live on TV — then tap{' '}
            <span className="text-[#FACC15] font-extrabold">PICK!</span>
          </div>

          <div
            ref={fanContainerRef}
            onPointerMove={handleFanPointerMove}
            onPointerDown={handleFanPointerMove}
            className="relative w-full max-w-md h-44 pt-6 flex items-end justify-center touch-none px-2"
          >
            {Array.from({ length: count }).map((_, i) => {
              const isAimed = i === hovered;
              const isBaited = nudged === i;
              const overlapMargin = count > 6 ? '-18px' : count > 4 ? '-10px' : '4px';

              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    if (isAimed) {
                      triggerHaptic(55);
                      onInput({
                        gameId: 'santai-donkey',
                        action: 'pick',
                        cardIndex: i,
                      });
                    } else {
                      sendHover(i);
                    }
                  }}
                  style={{
                    marginLeft: i === 0 ? 0 : overlapMargin,
                    zIndex: isAimed ? 30 : isBaited ? 20 : 10 + i,
                  }}
                  className={`relative w-20 h-28 sm:w-24 sm:h-36 rounded-xl transition-all duration-150 cursor-pointer shrink-0 ${
                    isAimed
                      ? '-translate-y-4 scale-105 ring-4 ring-[#FACC15] shadow-[0_14px_24px_rgba(250,204,21,0.45)]'
                      : isBaited
                        ? '-translate-y-2.5 rotate-2 ring-2 ring-orange-400 animate-pulse'
                        : 'translate-y-0 opacity-95'
                  }`}
                >
                  {isAimed && (
                    <span className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#FACC15] text-[#1C1917] font-black text-[10px] whitespace-nowrap shadow">
                      ▼ AIM
                    </span>
                  )}
                  {isBaited && !isAimed && (
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-orange-500 text-white font-black text-[9px] whitespace-nowrap shadow">
                      👀 BAIT?
                    </span>
                  )}
                  <img
                    src={cardBackUrl}
                    alt={`Card ${i + 1}`}
                    draggable={false}
                    className="w-full h-full rounded-xl object-cover shadow-lg border border-amber-200/40"
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic(60);
              onInput({
                gameId: 'santai-donkey',
                action: 'pick',
                cardIndex: hovered,
              });
            }}
            className="mt-3 w-full max-w-xs py-3.5 rounded-2xl bg-gradient-to-b from-[#FDE047] to-[#F59E0B] text-[#1C1917] border-[3px] border-[#1C1917] shadow-[0_5px_0_#1C1917] active:translate-y-1 font-display text-lg font-black cursor-pointer"
          >
            ✋ PICK CARD #{hovered + 1}
          </button>
        </div>

        {/* Your Private Hand Peek Strip */}
        <div className="bg-black/35 border border-white/15 rounded-2xl p-2 shrink-0">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-200/80 mb-1.5 flex justify-between px-1">
            <span>Your Hand ({phoneState.hand.length})</span>
            <span>Hoping to match one of these!</span>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {phoneState.hand.map((card) => (
              <div key={card.id} className="shrink-0 relative">
                <img
                  src={getDonkeyCardDataUrl(card.animalId)}
                  alt={card.name}
                  className={`w-12 h-16 rounded-lg object-cover border ${
                    card.isDonkey
                      ? 'border-red-500 ring-2 ring-amber-400'
                      : 'border-white/30'
                  }`}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 5. Active VICTIM Turn (Being Picked!) OR Waiting Turn
  const isVictim = phoneState.role === 'victim' && phoneState.phase === 'picking';
  const shuffleSec = Math.ceil(phoneState.shuffleCooldownMs / 1000);

  return (
    <div
      className={`flex-1 flex flex-col justify-between p-3.5 text-white overflow-hidden ${
        isVictim
          ? 'bg-gradient-to-b from-[#7C2D12] via-[#1C1917] to-[#0F172A]'
          : 'bg-gradient-to-b from-[#0F2F24] to-[#0F172A]'
      }`}
    >
      {/* Top Status Banner */}
      <div
        className={`rounded-2xl px-3.5 py-2.5 border-2 shrink-0 ${
          isVictim
            ? 'bg-orange-950/90 border-orange-400'
            : 'bg-[#1C1917]/85 border-emerald-400/50'
        }`}
      >
        {isVictim ? (
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider font-black text-orange-300">
                😰 Mind-Game Time!
              </div>
              <div className="font-display font-extrabold text-base text-white">
                {phoneState.pickerName} is picking from YOU!
              </div>
              <div className="text-xs text-orange-100/85">
                Tap any card to <strong>BAIT / NUDGE</strong> it forward, or shuffle!
              </div>
            </div>
            <div className="px-2.5 py-1 rounded-xl bg-orange-400/20 border border-orange-300/60 font-black text-orange-200 text-sm shrink-0">
              ⏱ {phoneState.turnSecondsLeft}s
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider font-black text-emerald-300">
                🛋️ Poker Face Ready
              </div>
              <div className="font-display font-bold text-sm text-white">
                {phoneState.phase === 'opening-pairs'
                  ? 'Clearing opening pairs on the 3D table...'
                  : `${phoneState.pickerName} is picking from ${phoneState.victimName}`}
              </div>
            </div>
            <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-white/10 text-amber-200 shrink-0">
              {phoneState.activeRemaining} left
            </span>
          </div>
        )}
      </div>

      {/* Private Secret Donkey Warning Banner (ONLY shown on the player who just drew it!) */}
      {phoneState.secretDonkeyAlert && (
        <div className="mt-2 rounded-2xl bg-red-900/95 border-2 border-[#FACC15] px-3.5 py-2 text-center shadow-lg animate-pulse shrink-0">
          <div className="font-display font-black text-sm text-[#FEF08A]">
            🫏 SHHH... YOU JUST DREW THE DONKEY!
          </div>
          <div className="text-[11px] font-bold text-amber-100">
            Keep a straight poker face — nobody else saw it!
          </div>
        </div>
      )}

      {/* Your Private Face-Up Vintage Animal Hand */}
      <div className="flex-1 flex flex-col items-center justify-center my-2 min-h-0">
        <div className="text-xs font-bold text-amber-100/85 mb-2">
          Your Secret Hand ({phoneState.hand.length} card
          {phoneState.hand.length === 1 ? '' : 's'})
          {isVictim && ' · Tap a card to BAIT!'}
        </div>

        <div className="w-full overflow-x-auto py-5 px-3">
          <div className="flex items-end justify-center gap-2 min-w-max mx-auto">
            {phoneState.hand.map((card, i) => {
              const isAimed = isVictim && phoneState.hoverIndex === i;
              const isNudged = isVictim && phoneState.victimNudgedIndex === i;

              return (
                <button
                  key={card.id}
                  type="button"
                  disabled={!isVictim}
                  onClick={() => {
                    if (!isVictim) return;
                    triggerHaptic(28);
                    onInput({
                      gameId: 'santai-donkey',
                      action: 'nudge',
                      cardId: isNudged ? null : card.id,
                    });
                  }}
                  className={`relative w-24 h-36 sm:w-28 sm:h-40 rounded-2xl transition-all duration-150 shrink-0 ${
                    isVictim ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isNudged
                      ? '-translate-y-5 scale-105 ring-4 ring-orange-400 shadow-[0_12px_24px_rgba(251,146,60,0.45)]'
                      : isAimed
                        ? '-translate-y-2 ring-4 ring-[#FACC15]'
                        : card.isDonkey
                          ? 'ring-2 ring-red-500/90'
                          : ''
                  }`}
                >
                  {isAimed && (
                    <span className="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#FACC15] text-[#1C1917] font-black text-[10px] whitespace-nowrap shadow z-20">
                      👀 AIMED!
                    </span>
                  )}
                  {isNudged && (
                    <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-orange-500 text-white font-black text-[10px] whitespace-nowrap shadow z-20">
                      👆 BAITING
                    </span>
                  )}
                  <img
                    src={getDonkeyCardDataUrl(card.animalId)}
                    alt={card.name}
                    draggable={false}
                    className="w-full h-full rounded-2xl object-cover shadow-xl border border-black/30"
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Action Bar: Shuffle + Quick React */}
      <div className="shrink-0 flex items-center gap-2 pt-1">
        <button
          type="button"
          disabled={phoneState.hand.length < 2 || shuffleSec > 0}
          onClick={() => {
            triggerHaptic(35);
            onInput({ gameId: 'santai-donkey', action: 'shuffle' });
          }}
          className={`flex-1 py-3.5 rounded-2xl border-[3px] border-[#1C1917] font-display font-black text-base flex items-center justify-center gap-2 transition ${
            phoneState.hand.length < 2 || shuffleSec > 0
              ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
              : 'bg-[#FEF3C7] text-[#1C1917] shadow-[0_4px_0_#1C1917] active:translate-y-1 cursor-pointer'
          }`}
        >
          <Shuffle className="w-5 h-5" />
          {shuffleSec > 0 ? `Shuffle (${shuffleSec}s)` : 'SHUFFLE HAND'}
        </button>

        {!isVictim && (
          <div className="flex gap-1.5">
            {(['😂', '😱', '🔥'] as const).map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => {
                  triggerHaptic(18);
                  onReact(e);
                }}
                className="w-12 h-12 rounded-2xl bg-white/10 border-2 border-white/20 text-2xl active:scale-95 cursor-pointer"
              >
                {e}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
