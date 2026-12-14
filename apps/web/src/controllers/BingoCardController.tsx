import { useEffect, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type SantaiBingoInput,
  type SantaiBingoPhoneState,
} from '@bilik-santai/shared';
import {
  BINGO_COLUMN_META,
  BINGO_LETTERS,
  PATTERN_LABELS,
  formatBall,
  getBallColor,
} from '../games/santai-bingo/bingoEngine';
import { triggerHaptic } from '../lib/sfx';

interface BingoCardControllerProps {
  phoneState: SantaiBingoPhoneState | null;
  onInput: (input: SantaiBingoInput) => void;
  onReact: (emoji: EmojiReaction) => void;
}

export function BingoCardController({
  phoneState,
  onInput,
  onReact,
}: BingoCardControllerProps) {
  const [localToast, setLocalToast] = useState<string | null>(null);

  useEffect(() => {
    if (!phoneState?.toast) return;
    setLocalToast(phoneState.toast);
    const id = window.setTimeout(() => setLocalToast(null), 2400);
    return () => window.clearTimeout(id);
  }, [phoneState?.toast]);

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white max-w-xs w-full">
          <div className="text-4xl mb-2">🎱</div>
          <div className="font-display text-2xl font-bold">Dealing Your Card...</div>
          <p className="text-sm font-semibold text-slate-600 mt-1">
            Look at the Host TV while the 3D Brass Bingo Cage spins up!
          </p>
        </div>
      </div>
    );
  }

  const locked = phoneState.lockoutSecondsLeft > 0;
  const winSet = new Set(
    (phoneState.winningCells || []).map(([r, c]) => `${r},${c}`),
  );

  return (
    <div className="flex-1 flex flex-col p-3 gap-2.5 select-none overflow-y-auto bg-[#EEF6FF]">
      {/* Top Latest-Call & Pattern Strip */}
      <div className="neo-card-sm bg-white px-3 py-2 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-11 h-11 rounded-full border-[3px] border-[#0F172A] flex flex-col items-center justify-center text-white shrink-0 shadow"
            style={{
              backgroundColor: phoneState.currentBall
                ? getBallColor(phoneState.currentBall)
                : '#64748B',
            }}
          >
            <span className="text-[9px] font-black leading-none">
              {phoneState.currentBall
                ? formatBall(phoneState.currentBall).split('-')[0]
                : 'WAIT'}
            </span>
            <span className="font-display text-base font-black leading-none">
              {phoneState.currentBall ?? '--'}
            </span>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-slate-500">
              Goal: {PATTERN_LABELS[phoneState.pattern].name}
              {phoneState.autoDaub ? ' · Auto-Daub' : ''}
            </div>
            <div className="flex items-center gap-1 mt-0.5 overflow-hidden">
              {phoneState.recentBalls.slice(1, 4).map((b) => (
                <span
                  key={b}
                  className="px-1.5 py-0.5 rounded-full text-[10px] font-black text-white"
                  style={{ backgroundColor: getBallColor(b) }}
                >
                  {formatBall(b)}
                </span>
              ))}
              {phoneState.recentBalls.length <= 1 && (
                <span className="text-xs font-bold text-slate-500">
                  Watch the TV Cage!
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end shrink-0">
          <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2 py-0.5 text-[11px] font-black">
            ⭐ {phoneState.myScore}
          </span>
          {phoneState.oneAway && !phoneState.canShoutBingo && (
            <span className="text-[10px] font-black text-rose-600 animate-pulse mt-0.5">
              🔥 1 AWAY!
            </span>
          )}
        </div>
      </div>

      {/* Transient Daub / False-Bingo Feedback Toast */}
      {localToast && (
        <div className="neo-card-sm bg-[#0F172A] text-[#FDE68A] px-3 py-1.5 text-center text-xs font-extrabold shrink-0">
          {localToast}
        </div>
      )}

      {/* Interactive 5x5 B-I-N-G-O Card */}
      <div className="neo-card bg-white p-2.5 flex flex-col gap-1.5 shrink-0">
        {/* B-I-N-G-O Column Headers */}
        <div className="grid grid-cols-5 gap-1.5">
          {BINGO_LETTERS.map((letter) => (
            <div
              key={letter}
              className="py-1.5 rounded-xl border-[2.5px] border-[#0F172A] text-center font-display text-xl font-black text-white shadow-[2px_2px_0_#0F172A]"
              style={{ backgroundColor: BINGO_COLUMN_META[letter].color }}
            >
              {letter}
            </div>
          ))}
        </div>

        {/* 5x5 Number Grid with Tactile Circular Ink-Dauber Stamps */}
        <div className="grid grid-cols-5 gap-1.5">
          {phoneState.card.map((row, r) =>
            row.map((val, c) => {
              const isFree = val === null;
              const isDaubed = phoneState.daubed[r]?.[c] ?? false;
              const isWinCell = winSet.has(`${r},${c}`);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  disabled={locked || isFree || isDaubed || Boolean(phoneState.winnerName)}
                  onClick={() => {
                    triggerHaptic(18);
                    onInput({
                      gameId: 'santai-bingo',
                      action: 'daub',
                      row: r,
                      col: c,
                    });
                  }}
                  className={`relative aspect-square rounded-xl border-[2.5px] border-[#0F172A] flex items-center justify-center font-display text-xl font-black transition-transform active:scale-95 ${
                    isWinCell
                      ? 'bg-[#FEF08A] ring-2 ring-[#F59E0B]'
                      : isFree
                        ? 'bg-[#FEF3C7]'
                        : isDaubed
                          ? 'bg-slate-50'
                          : 'bg-white hover:bg-slate-50 cursor-pointer'
                  }`}
                >
                  {/* Circular Translucent Ink-Dauber Stamp */}
                  {isDaubed && (
                    <span
                      className="absolute inset-1.5 rounded-full opacity-80 border-2 border-[#0F172A]/40 pointer-events-none"
                      style={{
                        backgroundColor: isFree
                          ? '#F59E0B'
                          : phoneState.daubColor || '#0EA5E9',
                      }}
                    />
                  )}
                  <span
                    className={`relative z-10 ${
                      isDaubed ? 'text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]' : 'text-[#0F172A]'
                    }`}
                  >
                    {isFree ? '★' : val}
                  </span>
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Dramatic SHOUT BINGO! Button */}
      <button
        type="button"
        disabled={locked || Boolean(phoneState.winnerName)}
        onClick={() => {
          triggerHaptic(35);
          onInput({ gameId: 'santai-bingo', action: 'claim-bingo' });
        }}
        className={`neo-btn py-3.5 px-4 font-display text-xl font-black tracking-wide shrink-0 transition-all ${
          locked
            ? 'bg-rose-600 text-white cursor-not-allowed opacity-90'
            : phoneState.canShoutBingo
              ? 'bg-[#22C55E] text-[#0F172A] animate-bounce cursor-pointer shadow-[4px_4px_0_#0F172A]'
              : 'bg-[#FFC83D] text-[#0F172A] cursor-pointer hover:brightness-105'
        }`}
      >
        {phoneState.winnerName
          ? `🏆 ${phoneState.winnerName} WON BINGO!`
          : locked
            ? `🚫 FALSE BINGO LOCKOUT (${phoneState.lockoutSecondsLeft}s)`
            : phoneState.canShoutBingo
              ? '🎉 SHOUT BINGO NOW!! 🎉'
              : '📣 SHOUT BINGO!'}
      </button>

      {/* Quick Living-Room Cheer Strip */}
      <div className="flex items-center justify-center gap-2 pt-0.5 shrink-0">
        {EMOJI_REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => {
              triggerHaptic(14);
              onReact(emoji);
            }}
            className="neo-btn bg-white text-xl w-11 h-10 flex items-center justify-center cursor-pointer"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
