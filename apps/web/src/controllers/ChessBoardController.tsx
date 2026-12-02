import { useMemo, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type ChessPromotion,
  type EmojiReaction,
  type SantaiChessInput,
  type SantaiChessPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface ChessBoardControllerProps {
  phoneState: SantaiChessPhoneState | null;
  onInput: (input: SantaiChessInput) => void;
  onReact: (emoji: EmojiReaction) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const PIECE_GLYPH: Record<string, string> = {
  K: '♔',
  Q: '♕',
  R: '♖',
  B: '♗',
  N: '♘',
  P: '♙',
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
};

function formatClock(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseFenPieces(fen: string): Record<string, string> {
  const boardPart = fen.split(' ')[0] ?? '';
  const rows = boardPart.split('/');
  const map: Record<string, string> = {};
  rows.forEach((row, rIdx) => {
    const rank = 8 - rIdx;
    let fileIdx = 0;
    for (const ch of row) {
      const n = Number(ch);
      if (n >= 1 && n <= 8) {
        fileIdx += n;
      } else {
        const sq = `${FILES[fileIdx]}${rank}`;
        map[sq] = ch;
        fileIdx += 1;
      }
    }
  });
  return map;
}

export function ChessBoardController({
  phoneState,
  onInput,
  onReact,
}: ChessBoardControllerProps) {
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);

  const pieces = useMemo(
    () => (phoneState ? parseFenPieces(phoneState.fen) : {}),
    [phoneState?.fen],
  );

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="text-4xl mb-2">♟️</div>
          <div className="font-display text-2xl font-bold">
            Setting Up 3D Board...
          </div>
          <p className="text-sm font-semibold text-neutral-600 mt-1">
            Look at the host screen!
          </p>
        </div>
      </div>
    );
  }

  const isSpectator = phoneState.role === 'spectator';
  const isFlipped = phoneState.role === 'b';
  const isMyTurn = !isSpectator && phoneState.turn === phoneState.role;

  const legalTargets =
    isMyTurn && selectedSquare
      ? new Set(phoneState.legalMovesBySquare[selectedSquare] ?? [])
      : new Set<string>();

  const ranks = isFlipped ? [1, 2, 3, 4, 5, 6, 7, 8] : [8, 7, 6, 5, 4, 3, 2, 1];
  const files = isFlipped ? [...FILES].reverse() : FILES;

  const topPlayer = isFlipped
    ? { name: phoneState.whiteName, ms: phoneState.whiteMs, side: 'w' as const }
    : { name: phoneState.blackName, ms: phoneState.blackMs, side: 'b' as const };
  const bottomPlayer = isFlipped
    ? { name: phoneState.blackName, ms: phoneState.blackMs, side: 'b' as const }
    : { name: phoneState.whiteName, ms: phoneState.whiteMs, side: 'w' as const };

  const handleSquareTap = (sq: string) => {
    if (!isMyTurn) return;
    setConfirmResign(false);

    // If tapping a highlighted destination square, submit move!
    if (selectedSquare && legalTargets.has(sq)) {
      const promoTargets = phoneState.promotionSquares[selectedSquare] ?? [];
      if (promoTargets.includes(sq)) {
        triggerHaptic(22);
        setPendingPromo({ from: selectedSquare, to: sq });
        return;
      }
      triggerHaptic(26);
      onInput({
        gameId: 'santai-chess',
        action: 'move',
        from: selectedSquare,
        to: sq,
      });
      setSelectedSquare(null);
      return;
    }

    // Otherwise select own piece if it has legal moves
    if (phoneState.legalMovesBySquare[sq]?.length) {
      triggerHaptic(14);
      setSelectedSquare(sq === selectedSquare ? null : sq);
    } else {
      setSelectedSquare(null);
    }
  };

  const handlePromotion = (promo: ChessPromotion) => {
    if (!pendingPromo) return;
    triggerHaptic(32);
    onInput({
      gameId: 'santai-chess',
      action: 'move',
      from: pendingPromo.from,
      to: pendingPromo.to,
      promotion: promo,
    });
    setPendingPromo(null);
    setSelectedSquare(null);
  };

  const opponentOfferedDraw =
    !isSpectator &&
    phoneState.drawOfferedBy &&
    phoneState.drawOfferedBy !== phoneState.role;

  return (
    <div className="flex-1 flex flex-col items-center justify-between p-3 gap-2 max-w-md w-full mx-auto overflow-y-auto relative">
      {/* Top Status & Opponent Clock */}
      <div className="w-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-3.5 h-3.5 rounded-full border-2 border-[#141413] shrink-0 ${
              topPlayer.side === 'w' ? 'bg-white' : 'bg-[#141413]'
            }`}
          />
          <span className="font-bold text-sm truncate">{topPlayer.name}</span>
          {phoneState.turn === topPlayer.side && (
            <span className="neo-pill px-2 py-0.5 bg-[#FFD84D] text-[10px]">
              THINKING
            </span>
          )}
        </div>
        <span
          className={`neo-pill px-3 py-0.5 font-display text-sm ${
            phoneState.turn === topPlayer.side
              ? 'bg-[#141413] text-[#B8F83B]'
              : 'bg-white text-[#141413]'
          }`}
        >
          {formatClock(topPlayer.ms)}
        </span>
      </div>

      {/* Turn / Spectator Banner */}
      <div
        className={`w-full rounded-xl border-2 border-[#141413] px-3 py-1.5 text-center font-display text-sm font-bold shadow-[2px_2px_0_#141413] ${
          isSpectator
            ? 'bg-[#FFD84D]'
            : isMyTurn
              ? phoneState.inCheck
                ? 'bg-[#FF5D5D] text-white'
                : 'bg-[#B8F83B]'
              : 'bg-white'
        }`}
      >
        {isSpectator
          ? `👀 Spectating · ${phoneState.turn === 'w' ? phoneState.whiteName : phoneState.blackName}'s move`
          : isMyTurn
            ? phoneState.inCheck
              ? '⚠️ YOU ARE IN CHECK! Move your King!'
              : `YOUR TURN (${phoneState.role === 'w' ? 'White' : 'Black'}) — Tap a piece!`
            : `Waiting for ${phoneState.turn === 'w' ? phoneState.whiteName : phoneState.blackName}...`}
      </div>

      {/* Interactive 8x8 Board */}
      <div className="w-full aspect-square max-w-[390px] rounded-2xl overflow-hidden border-[3.5px] border-[#141413] shadow-[5px_5px_0_#141413] grid grid-cols-8 grid-rows-8 select-none">
        {ranks.map((rank) =>
          files.map((file) => {
            const sq = `${file}${rank}`;
            const fIdx = FILES.indexOf(file);
            const isLight = (fIdx + rank) % 2 === 1;
            const piece = pieces[sq];
            const isWhitePiece = piece ? piece === piece.toUpperCase() : false;
            const isSelected = selectedSquare === sq;
            const isTarget = legalTargets.has(sq);
            const isLast =
              phoneState.lastMove?.from === sq ||
              phoneState.lastMove?.to === sq;

            let bg = isLight ? '#F5F0DC' : '#4D7C6F';
            if (isLast) bg = isLight ? '#FDE68A' : '#84CC16';
            if (isSelected) bg = '#B8F83B';

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleSquareTap(sq)}
                style={{ backgroundColor: bg }}
                className={`relative flex items-center justify-center p-0 border-0 ${
                  isMyTurn ? 'cursor-pointer' : 'cursor-default'
                }`}
              >
                {/* Target dot or capture ring */}
                {isTarget && !piece && (
                  <span className="w-3.5 h-3.5 rounded-full bg-[#141413]/45 pointer-events-none" />
                )}
                {isTarget && piece && (
                  <span className="absolute inset-0.5 rounded-full border-[3.5px] border-[#FF5D5D] pointer-events-none" />
                )}

                {piece && (
                  <span
                    className="text-[28px] sm:text-[32px] leading-none pointer-events-none"
                    style={{
                      color: isWhitePiece ? '#FFFFFF' : '#141413',
                      textShadow: isWhitePiece
                        ? '0 0 2px #141413, 0 1.5px 0 #141413, 1px 0 0 #141413, -1px 0 0 #141413, 0 -1px 0 #141413'
                        : '0 1px 0 rgba(255,255,255,0.45)',
                    }}
                  >
                    {PIECE_GLYPH[piece]}
                  </span>
                )}
              </button>
            );
          }),
        )}
      </div>

      {/* Bottom Clock */}
      <div className="w-full flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-3.5 h-3.5 rounded-full border-2 border-[#141413] shrink-0 ${
              bottomPlayer.side === 'w' ? 'bg-white' : 'bg-[#141413]'
            }`}
          />
          <span className="font-bold text-sm truncate">
            {bottomPlayer.name} {!isSpectator ? '(You)' : ''}
          </span>
        </div>
        <span
          className={`neo-pill px-3 py-0.5 font-display text-sm ${
            phoneState.turn === bottomPlayer.side
              ? 'bg-[#141413] text-[#B8F83B]'
              : 'bg-white text-[#141413]'
          }`}
        >
          {formatClock(bottomPlayer.ms)}
        </span>
      </div>

      {/* Bottom Action Bar: Draw/Resign for Players OR Live Cheering for Spectators */}
      {isSpectator ? (
        <div className="w-full neo-card-sm p-2.5 bg-[#FFFDF5]">
          <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-600 mb-1.5 text-center">
            Send Live Cheer to the 3D Table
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
        <div className="w-full flex items-center gap-2">
          {opponentOfferedDraw ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(30);
                onInput({ gameId: 'santai-chess', action: 'accept-draw' });
              }}
              className="neo-btn flex-1 py-2 text-xs bg-[#B8F83B]"
            >
              🤝 Accept Draw Offer
            </button>
          ) : (
            <button
              type="button"
              disabled={phoneState.drawOfferedBy === phoneState.role}
              onClick={() => {
                triggerHaptic(20);
                onInput({ gameId: 'santai-chess', action: 'offer-draw' });
              }}
              className="neo-btn flex-1 py-2 text-xs bg-white"
            >
              {phoneState.drawOfferedBy === phoneState.role
                ? 'Draw Offered...'
                : '🤝 Offer Draw'}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!confirmResign) {
                setConfirmResign(true);
                setTimeout(() => setConfirmResign(false), 3000);
                return;
              }
              triggerHaptic(50);
              onInput({ gameId: 'santai-chess', action: 'resign' });
            }}
            className={`neo-btn px-4 py-2 text-xs ${
              confirmResign
                ? 'bg-[#FF5D5D] text-white'
                : 'bg-[#FFFDF5] text-[#141413]'
            }`}
          >
            {confirmResign ? 'Tap Again to Resign' : '🏳️ Resign'}
          </button>
        </div>
      )}

      {/* Pawn Promotion Picker Modal */}
      {pendingPromo && (
        <div className="absolute inset-0 z-30 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="neo-card p-5 bg-[#FFFDF5] w-full max-w-xs space-y-3 animate-pop text-center">
            <h3 className="font-display text-2xl font-bold">Promote Pawn</h3>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { id: 'q', label: 'Queen', icon: '♕' },
                  { id: 'r', label: 'Rook', icon: '♖' },
                  { id: 'b', label: 'Bishop', icon: '♗' },
                  { id: 'n', label: 'Knight', icon: '♘' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handlePromotion(p.id)}
                  className="neo-btn py-3 text-base bg-[#B8F83B] rounded-2xl"
                >
                  <span className="text-2xl">{p.icon}</span>
                  <span>{p.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
