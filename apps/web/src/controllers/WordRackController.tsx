import { useEffect, useMemo, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type SantaiWordsInput,
  type SantaiWordsPhoneState,
  type WordPlacementDraft,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import {
  BOARD_DIM,
  BONUS_GRID,
  CENTER_RC,
  evaluatePlacement,
  getBonusLabel,
} from '../games/santai-words/wordEngine';

interface WordRackControllerProps {
  phoneState: SantaiWordsPhoneState | null;
  onInput: (input: SantaiWordsInput) => void;
  onReact: (emoji: EmojiReaction) => void;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const BONUS_CELL_STYLE: Record<string, string> = {
  NONE: 'bg-[#F5EFE2] text-slate-400',
  DL: 'bg-[#BAE6FD] text-[#0369A1]',
  TL: 'bg-[#2563EB] text-white',
  DW: 'bg-[#FDBA74] text-[#9A3412]',
  TW: 'bg-[#EF4444] text-white',
  STAR: 'bg-[#FFC83D] text-[#0F172A]',
};

export function WordRackController({
  phoneState,
  onInput,
  onReact,
}: WordRackControllerProps) {
  const [zoomed, setZoomed] = useState(false);
  const [cursor, setCursor] = useState<{ row: number; col: number; dir: 'H' | 'V' }>({
    row: CENTER_RC,
    col: CENTER_RC,
    dir: 'H',
  });
  const [drafts, setDrafts] = useState<WordPlacementDraft[]>([]);
  const [rackOrder, setRackOrder] = useState<string[]>([]);
  const [pendingBlank, setPendingBlank] = useState<{ tileId: string; row: number; col: number } | null>(null);
  const [swapMode, setSwapMode] = useState(false);
  const [swapIds, setSwapIds] = useState<string[]>([]);

  // Clear drafts whenever turn ends or board/rack updates cleanly
  useEffect(() => {
    if (!phoneState) return;
    const validRackIds = new Set(phoneState.myRack.map((t) => t.id));
    setDrafts((prev) =>
      prev.filter(
        (d) => validRackIds.has(d.tileId) && !phoneState.board[d.row]?.[d.col],
      ),
    );
    setRackOrder((prev) => {
      const kept = prev.filter((id) => validRackIds.has(id));
      const added = phoneState.myRack.map((t) => t.id).filter((id) => !kept.includes(id));
      return [...kept, ...added];
    });
    if (!phoneState.isMyTurn) {
      setSwapMode(false);
      setSwapIds([]);
      setPendingBlank(null);
    }
  }, [phoneState]);

  const orderedRack = useMemo(() => {
    if (!phoneState) return [];
    const byId = new Map(phoneState.myRack.map((t) => [t.id, t]));
    const list = rackOrder.map((id) => byId.get(id)).filter((t): t is NonNullable<typeof t> => Boolean(t));
    for (const t of phoneState.myRack) {
      if (!list.some((x) => x.id === t.id)) list.push(t);
    }
    return list;
  }, [phoneState, rackOrder]);

  const draftByCoord = useMemo(() => {
    const map = new Map<string, WordPlacementDraft>();
    for (const d of drafts) map.set(`${d.row},${d.col}`, d);
    return map;
  }, [drafts]);

  const usedTileIds = useMemo(() => new Set(drafts.map((d) => d.tileId)), [drafts]);

  const preview = useMemo(() => {
    if (!phoneState || drafts.length === 0) return null;
    return evaluatePlacement(phoneState.board, drafts, phoneState.myRack, phoneState.langMode);
  }, [phoneState, drafts]);

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white max-w-xs w-full">
          <div className="text-4xl mb-2">🔤</div>
          <div className="font-display text-2xl font-bold">Dealing Letter Tiles...</div>
          <p className="text-sm font-semibold text-slate-600 mt-1">
            Look up at the Host 3D wooden board — your private rack is arriving!
          </p>
        </div>
      </div>
    );
  }

  // ─── Spectator View ───────────────────────────────────────────────
  if (phoneState.role === 'spectator') {
    return (
      <div className="flex-1 flex flex-col p-4 gap-3 overflow-y-auto select-none">
        <div className="neo-card bg-white p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="neo-pill bg-[#FF7A1A] text-[#0F172A] px-2.5 py-0.5">
              👀 SPECTATOR · {phoneState.langMode === 'bm' ? 'BM (8)' : 'EN (7)'}
            </span>
            <span className="neo-pill bg-[#0F172A] text-white px-2.5 py-0.5">
              🎒 {phoneState.bagCount} tiles left
            </span>
          </div>
          <p className="text-xs font-bold text-slate-700 bg-[#EEF6FF] rounded-xl p-2.5 border-2 border-[#0F172A]">
            {phoneState.lastEvent}
          </p>
          <div className="space-y-1.5">
            {phoneState.standings.map((s) => (
              <div
                key={s.id}
                className={`rounded-xl border-2 border-[#0F172A] px-3 py-2 flex items-center justify-between text-xs font-extrabold ${
                  s.isActive ? 'bg-[#FFC83D]' : 'bg-[#F8FBFF]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full border border-[#0F172A] shrink-0"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="truncate">{s.name}</span>
                </div>
                <span>{s.score} pts</span>
              </div>
            ))}
          </div>
        </div>

        <div className="neo-card bg-[#F8FBFF] p-4 flex-1 flex flex-col justify-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 text-center mb-3">
            Cheer on the Wordsmiths!
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(18);
                  onReact(emoji);
                }}
                className="neo-btn bg-white py-4 text-3xl active:scale-95"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── Cursor & Placement Helpers ───────────────────────────────────
  const findNextOpenCell = (
    startR: number,
    startC: number,
    dir: 'H' | 'V',
    nextDrafts: WordPlacementDraft[],
  ): { row: number; col: number } => {
    const dSet = new Set(nextDrafts.map((d) => `${d.row},${d.col}`));
    let r = startR;
    let c = startC;
    const dr = dir === 'V' ? 1 : 0;
    const dc = dir === 'H' ? 1 : 0;
    while (r < BOARD_DIM && c < BOARD_DIM) {
      if (!phoneState.board[r][c] && !dSet.has(`${r},${c}`)) {
        return { row: r, col: c };
      }
      r += dr;
      c += dc;
    }
    return { row: Math.min(BOARD_DIM - 1, startR), col: Math.min(BOARD_DIM - 1, startC) };
  };

  const handleCellTap = (row: number, col: number) => {
    if (!phoneState.isMyTurn || swapMode) return;
    const key = `${row},${col}`;

    // If tapping a draft tile, recall it back to rack and place cursor there
    if (draftByCoord.has(key)) {
      triggerHaptic(12);
      setDrafts((prev) => prev.filter((d) => !(d.row === row && d.col === col)));
      setCursor((prev) => ({ row, col, dir: prev.dir }));
      return;
    }

    // Cannot start on an already locked tile
    if (phoneState.board[row][col]) return;

    triggerHaptic(10);
    setCursor((prev) =>
      prev.row === row && prev.col === col
        ? { row, col, dir: prev.dir === 'H' ? 'V' : 'H' }
        : { row, col, dir: prev.dir },
    );
  };

  const commitTileAtCursor = (tileId: string, letter: string, targetRow: number, targetCol: number) => {
    const nextDrafts = [...drafts, { row: targetRow, col: targetCol, tileId, letter }];
    setDrafts(nextDrafts);
    const nextPos = findNextOpenCell(targetRow, targetCol, cursor.dir, nextDrafts);
    setCursor((prev) => ({ ...prev, row: nextPos.row, col: nextPos.col }));
  };

  const handleRackTileTap = (tileId: string, tileLetter: string) => {
    if (swapMode) {
      triggerHaptic(12);
      setSwapIds((prev) =>
        prev.includes(tileId) ? prev.filter((id) => id !== tileId) : [...prev, tileId],
      );
      return;
    }

    if (!phoneState.isMyTurn || usedTileIds.has(tileId)) return;

    // Ensure target cell is empty; otherwise jump to next open along cursor
    const target =
      !phoneState.board[cursor.row][cursor.col] && !draftByCoord.has(`${cursor.row},${cursor.col}`)
        ? { row: cursor.row, col: cursor.col }
        : findNextOpenCell(cursor.row, cursor.col, cursor.dir, drafts);

    if (phoneState.board[target.row][target.col] || draftByCoord.has(`${target.row},${target.col}`)) {
      return;
    }

    triggerHaptic(16);
    if (tileLetter === '*') {
      setPendingBlank({ tileId, row: target.row, col: target.col });
      return;
    }

    commitTileAtCursor(tileId, tileLetter, target.row, target.col);
  };

  const handleShuffle = () => {
    triggerHaptic(14);
    setRackOrder((prev) => {
      const arr = [...prev];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      return arr;
    });
  };

  const handleSubmitWord = () => {
    if (!preview?.ok) return;
    triggerHaptic(32);
    onInput({ gameId: 'santai-words', action: 'play', placements: drafts });
    setDrafts([]);
  };

  const handleConfirmSwap = () => {
    if (swapIds.length === 0) return;
    triggerHaptic(22);
    onInput({ gameId: 'santai-words', action: 'swap', tileIds: swapIds });
    setSwapMode(false);
    setSwapIds([]);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 select-none overflow-hidden relative">
      {/* Compact Top Status Strip */}
      <div className="px-2.5 pt-2 pb-1.5 shrink-0 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`neo-pill px-2.5 py-0.5 text-[11px] font-extrabold shrink-0 ${
              phoneState.isMyTurn ? 'bg-[#FFC83D] text-[#0F172A]' : 'bg-white text-[#0F172A]'
            }`}
          >
            {phoneState.isMyTurn ? '⭐ YOUR TURN' : `${phoneState.activePlayerName}'s turn`} ·{' '}
            {phoneState.turnSecondsLeft}s
          </span>
          <span className="neo-pill bg-[#0F172A] text-white px-2 py-0.5 text-[11px] font-extrabold shrink-0">
            {phoneState.myScore} pts
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="neo-pill bg-white text-[#0F172A] px-2 py-0.5 text-[10px] font-extrabold">
            {phoneState.langMode === 'bm' ? 'BM' : 'EN'} · 🎒{phoneState.bagCount}
          </span>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(12);
              setZoomed((z) => !z);
            }}
            className={`neo-pill px-2 py-0.5 text-[11px] font-extrabold cursor-pointer ${
              zoomed ? 'bg-[#00D4FF] text-[#0F172A]' : 'bg-white text-[#0F172A]'
            }`}
          >
            {zoomed ? '🔍 2×' : '🔍 1×'}
          </button>
        </div>
      </div>

      {/* Rival Challenge Banner (8-Second Window) */}
      {phoneState.challenge && (
        <div className="px-2.5 pb-1.5 shrink-0">
          <div className="neo-card-sm bg-[#FFC83D] px-3 py-2 flex items-center justify-between gap-2">
            <div className="text-xs font-extrabold leading-tight min-w-0">
              ⚠️ {phoneState.challenge.playerName}: “{phoneState.challenge.unlistedWords.join(', ')}” (
              {phoneState.challenge.secondsLeft}s)
            </div>
            {phoneState.canChallenge && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(40);
                  onInput({ gameId: 'santai-words', action: 'challenge' });
                }}
                className="neo-btn bg-[#EF4444] text-white px-3 py-1.5 text-xs font-extrabold shrink-0"
              >
                🚨 CHALLENGE!
              </button>
            )}
          </div>
        </div>
      )}

      {/* Error Toast */}
      {phoneState.errorToast && (
        <div className="px-2.5 pb-1 shrink-0">
          <div className="rounded-lg border-2 border-[#0F172A] bg-red-100 text-red-900 px-2.5 py-1 text-[11px] font-extrabold text-center">
            {phoneState.errorToast}
          </div>
        </div>
      )}

      {/* Interactive 15×15 Grid (1× Fit or 2× Scrollable Zoom) */}
      <div className="flex-1 min-h-0 px-2 overflow-auto flex items-center justify-center">
        <div
          className={`bg-[#4A2C1D] p-1 rounded-xl border-2 border-[#0F172A] shadow-md ${
            zoomed ? 'w-[620px] shrink-0 m-auto' : 'w-full max-w-[374px] aspect-square'
          }`}
        >
          <div
            className="grid gap-[1.5px] bg-[#94A3B8] p-[1.5px] rounded-lg aspect-square"
            style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}
          >
            {Array.from({ length: BOARD_DIM }).map((_, r) =>
              Array.from({ length: BOARD_DIM }).map((__, c) => {
                const locked = phoneState.board[r][c];
                const draft = draftByCoord.get(`${r},${c}`);
                const isCursor = phoneState.isMyTurn && cursor.row === r && cursor.col === c;
                const bonus = BONUS_GRID[r][c];

                if (locked) {
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleCellTap(r, c)}
                      className={`relative aspect-square rounded-[2px] flex items-center justify-center font-extrabold leading-none border ${
                        locked.isNew
                          ? 'bg-[#FFF7ED] border-[#FF7A1A]'
                          : 'bg-[#FDF8EC] border-[#B48A5A]'
                      } ${zoomed ? 'text-base' : 'text-[10px]'}`}
                    >
                      <span className={locked.isBlank ? 'text-[#0284C7]' : 'text-[#0F172A]'}>
                        {locked.letter}
                      </span>
                      {zoomed && (
                        <span className="absolute bottom-0.5 right-0.5 text-[8px] font-bold text-slate-500">
                          {locked.points}
                        </span>
                      )}
                    </button>
                  );
                }

                if (draft) {
                  const rackTile = phoneState.myRack.find((t) => t.id === draft.tileId);
                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleCellTap(r, c)}
                      className={`relative aspect-square rounded-[2px] flex items-center justify-center font-extrabold leading-none bg-[#FFC83D] border-2 border-[#0F172A] text-[#0F172A] ${
                        zoomed ? 'text-base' : 'text-[10px]'
                      }`}
                    >
                      <span>{draft.letter}</span>
                      {zoomed && rackTile && (
                        <span className="absolute bottom-0.5 right-0.5 text-[8px] font-bold">
                          {rackTile.points}
                        </span>
                      )}
                    </button>
                  );
                }

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onClick={() => handleCellTap(r, c)}
                    className={`relative aspect-square rounded-[2px] flex items-center justify-center font-extrabold leading-none ${
                      BONUS_CELL_STYLE[bonus]
                    } ${
                      isCursor ? 'ring-2 ring-[#0F172A] bg-[#00D4FF] text-[#0F172A] z-10' : ''
                    } ${zoomed ? 'text-xs' : 'text-[7px]'}`}
                  >
                    {isCursor ? (
                      <span className={zoomed ? 'text-base font-black' : 'text-[11px] font-black'}>
                        {cursor.dir === 'H' ? '→' : '↓'}
                      </span>
                    ) : (
                      getBonusLabel(bonus, phoneState.langMode)
                    )}
                  </button>
                );
              }),
            )}
          </div>
        </div>
      </div>

      {/* Live Preview Bar + Private Wooden Tile Rack + Actions */}
      <div className="px-2.5 pt-1.5 pb-2.5 bg-white border-t-[3px] border-[#0F172A] shrink-0 space-y-2">
        {/* Live Word & Score Preview */}
        <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold">
          {swapMode ? (
            <span className="text-[#0284C7]">
              🔄 Tap tiles to swap ({swapIds.length} selected)
            </span>
          ) : preview ? (
            preview.ok ? (
              <span className={preview.unlistedWords.length > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                {preview.words.join(' + ')} · +{preview.points} pts{' '}
                {preview.unlistedWords.length > 0 ? '⚠️ Unlisted (8s Challenge)' : '✓ Valid'}
              </span>
            ) : (
              <span className="text-red-600 truncate">{preview.error}</span>
            )
          ) : (
            <span className="text-slate-600 truncate">
              {phoneState.isMyTurn
                ? `Tap a cell (${cursor.dir === 'H' ? '→ Across' : '↓ Down'}), then tap rack tiles`
                : phoneState.lastEvent}
            </span>
          )}

          {phoneState.isMyTurn && !swapMode && (
            <button
              type="button"
              onClick={() => setCursor((c) => ({ ...c, dir: c.dir === 'H' ? 'V' : 'H' }))}
              className="neo-pill bg-[#EEF6FF] px-2 py-0.5 text-[10px] font-extrabold shrink-0 cursor-pointer"
            >
              Dir: {cursor.dir === 'H' ? '→' : '↓'}
            </button>
          )}
        </div>

        {/* Wooden Tile Rack (7 tiles EN / 8 tiles BM) */}
        <div
          className="grid gap-1.5 bg-[#4A2C1D] p-1.5 rounded-xl border-2 border-[#0F172A]"
          style={{
            gridTemplateColumns: `repeat(${Math.max(7, orderedRack.length)}, minmax(0, 1fr))`,
          }}
        >
          {orderedRack.map((tile) => {
            const isUsed = usedTileIds.has(tile.id);
            const isSwapSel = swapIds.includes(tile.id);
            return (
              <button
                key={tile.id}
                type="button"
                disabled={!swapMode && isUsed}
                onClick={() => handleRackTileTap(tile.id, tile.letter)}
                className={`relative aspect-square rounded-lg border-2 font-display font-extrabold flex items-center justify-center transition ${
                  isSwapSel
                    ? 'bg-[#00D4FF] border-white text-[#0F172A] -translate-y-1'
                    : isUsed
                      ? 'bg-[#3B2216] border-[#2C1810] text-transparent opacity-40'
                      : 'bg-[#FDF8EC] border-[#0F172A] text-[#0F172A] shadow-[0_2px_0_#0F172A] active:translate-y-0.5 cursor-pointer'
                }`}
              >
                <span className="text-lg leading-none">
                  {tile.letter === '*' ? '★' : tile.letter}
                </span>
                <span className="absolute bottom-0.5 right-1 text-[9px] font-sans font-extrabold text-slate-600 leading-none">
                  {tile.points}
                </span>
              </button>
            );
          })}
        </div>

        {/* Action Buttons Row */}
        {swapMode ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSwapMode(false);
                setSwapIds([]);
              }}
              className="neo-btn bg-white py-2.5 text-xs font-extrabold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={swapIds.length === 0}
              onClick={handleConfirmSwap}
              className="neo-btn bg-[#00D4FF] text-[#0F172A] py-2.5 text-xs font-extrabold disabled:opacity-45"
            >
              🔄 Swap {swapIds.length} Tile{swapIds.length === 1 ? '' : 's'}
            </button>
          </div>
        ) : phoneState.isMyTurn ? (
          <div className="grid grid-cols-12 gap-1.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(12);
                setDrafts([]);
              }}
              disabled={drafts.length === 0}
              className="col-span-2 neo-btn bg-white py-2.5 text-xs font-extrabold disabled:opacity-45"
              title="Recall all draft tiles"
            >
              ↩️
            </button>
            <button
              type="button"
              onClick={handleShuffle}
              className="col-span-2 neo-btn bg-white py-2.5 text-xs font-extrabold"
              title="Shuffle rack"
            >
              🔀
            </button>
            <button
              type="button"
              disabled={phoneState.bagCount < 7}
              onClick={() => {
                setDrafts([]);
                setSwapMode(true);
                setSwapIds([]);
              }}
              className="col-span-2 neo-btn bg-[#EEF6FF] py-2.5 text-xs font-extrabold disabled:opacity-40"
              title="Swap tiles"
            >
              🔄
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic(16);
                setDrafts([]);
                onInput({ gameId: 'santai-words', action: 'pass' });
              }}
              className="col-span-2 neo-btn bg-slate-200 py-2.5 text-xs font-extrabold"
              title="Pass turn"
            >
              ⏭️
            </button>
            <button
              type="button"
              disabled={!preview?.ok}
              onClick={handleSubmitWord}
              className="col-span-4 neo-btn bg-[#22C55E] text-[#0F172A] py-2.5 text-xs font-extrabold disabled:opacity-45"
            >
              {preview?.ok ? `✅ PLAY (+${preview.points})` : '✅ PLAY'}
            </button>
          </div>
        ) : (
          /* Quick Emoji Cheers while waiting for your turn */
          <div className="grid grid-cols-6 gap-1.5">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(14);
                  onReact(emoji);
                }}
                className="h-9 rounded-xl border-2 border-[#0F172A] bg-[#F8FBFF] shadow-[2px_2px_0_#0F172A] active:translate-y-0.5 text-lg flex items-center justify-center cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Wildcard Blank Tile A–Z Picker Modal */}
      {pendingBlank && (
        <div className="absolute inset-0 z-40 bg-black/65 flex items-center justify-center p-4">
          <div className="neo-card bg-white p-4 max-w-xs w-full space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-display text-lg font-extrabold">
                ★ Pick Wildcard Letter
              </div>
              <button
                type="button"
                onClick={() => setPendingBlank(null)}
                className="neo-pill bg-slate-200 px-2.5 py-0.5 text-xs font-extrabold"
              >
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {ALPHABET.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => {
                    triggerHaptic(18);
                    commitTileAtCursor(pendingBlank.tileId, ch, pendingBlank.row, pendingBlank.col);
                    setPendingBlank(null);
                  }}
                  className="aspect-square rounded-lg border-2 border-[#0F172A] bg-[#FDF8EC] font-display font-extrabold text-sm hover:bg-[#FFC83D] cursor-pointer"
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
