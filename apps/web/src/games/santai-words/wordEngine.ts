import type {
  WordBoardCell,
  WordPlacementDraft,
  WordRackTile,
  WordsLangMode,
} from '@bilik-santai/shared';
import { BM_BOT_WORDS, EN_BOT_WORDS, isWordInDictionary } from './dictionaries';

export const BOARD_DIM = 15;
export const CENTER_RC = 7;
export const MAX_WORDS_PLAYERS = 4;
export const TURN_SECONDS = 90;
export const CHALLENGE_SECONDS = 8;

export type BonusType = 'NONE' | 'DL' | 'TL' | 'DW' | 'TW' | 'STAR';

// Classic 15×15 Symmetric Scrabble / Sahibba Premium Layout
const TW_COORDS = [
  [0, 0], [0, 7], [0, 14],
  [7, 0], [7, 14],
  [14, 0], [14, 7], [14, 14],
];

const DW_COORDS = [
  [1, 1], [2, 2], [3, 3], [4, 4],
  [1, 13], [2, 12], [3, 11], [4, 10],
  [13, 1], [12, 2], [11, 3], [10, 4],
  [13, 13], [12, 12], [11, 11], [10, 10],
];

const TL_COORDS = [
  [1, 5], [1, 9],
  [5, 1], [5, 5], [5, 9], [5, 13],
  [9, 1], [9, 5], [9, 9], [9, 13],
  [13, 5], [13, 9],
];

const DL_COORDS = [
  [0, 3], [0, 11],
  [2, 6], [2, 8],
  [3, 0], [3, 7], [3, 14],
  [6, 2], [6, 6], [6, 8], [6, 12],
  [7, 3], [7, 11],
  [8, 2], [8, 6], [8, 8], [8, 12],
  [11, 0], [11, 7], [11, 14],
  [12, 6], [12, 8],
  [14, 3], [14, 11],
];

export const BONUS_GRID: BonusType[][] = (() => {
  const g: BonusType[][] = Array.from({ length: BOARD_DIM }, () =>
    Array.from({ length: BOARD_DIM }, () => 'NONE' as BonusType),
  );
  for (const [r, c] of TW_COORDS) g[r][c] = 'TW';
  for (const [r, c] of DW_COORDS) g[r][c] = 'DW';
  for (const [r, c] of TL_COORDS) g[r][c] = 'TL';
  for (const [r, c] of DL_COORDS) g[r][c] = 'DL';
  g[CENTER_RC][CENTER_RC] = 'STAR';
  return g;
})();

export function getBonusLabel(bonus: BonusType, langMode: WordsLangMode): string {
  if (bonus === 'STAR') return '★';
  if (langMode === 'bm') {
    if (bonus === 'TW') return '3P';
    if (bonus === 'DW') return '2P';
    if (bonus === 'TL') return '3H';
    if (bonus === 'DL') return '2H';
    return '';
  }
  if (bonus === 'TW') return 'TW';
  if (bonus === 'DW') return 'DW';
  if (bonus === 'TL') return 'TL';
  if (bonus === 'DL') return 'DL';
  return '';
}

export function getRackLimit(langMode: WordsLangMode): number {
  return langMode === 'bm' ? 8 : 7;
}

export function getFullRackBonus(langMode: WordsLangMode): number {
  return langMode === 'bm' ? 40 : 50;
}

// Classic English 100-tile distribution
const EN_DISTRIBUTION: [string, number, number][] = [
  ['A', 9, 1], ['B', 2, 3], ['C', 2, 3], ['D', 4, 2], ['E', 12, 1],
  ['F', 2, 4], ['G', 3, 2], ['H', 2, 4], ['I', 9, 1], ['J', 1, 8],
  ['K', 1, 5], ['L', 4, 1], ['M', 2, 3], ['N', 6, 1], ['O', 8, 1],
  ['P', 2, 3], ['Q', 1, 10], ['R', 6, 1], ['S', 4, 1], ['T', 6, 1],
  ['U', 4, 1], ['V', 2, 4], ['W', 2, 4], ['X', 1, 8], ['Y', 2, 4],
  ['Z', 1, 10], ['*', 2, 0],
];

// Authentic SPM-style Bahasa Melayu 100-tile distribution
const BM_DISTRIBUTION: [string, number, number][] = [
  ['A', 19, 1], ['B', 3, 3], ['C', 2, 4], ['D', 3, 3], ['E', 7, 1],
  ['F', 1, 8], ['G', 4, 2], ['H', 3, 3], ['I', 7, 1], ['J', 2, 4],
  ['K', 6, 1], ['L', 4, 2], ['M', 5, 1], ['N', 8, 1], ['O', 2, 4],
  ['P', 3, 3], ['R', 5, 1], ['S', 5, 1], ['T', 5, 1], ['U', 7, 1],
  ['V', 1, 8], ['W', 1, 5], ['Y', 2, 4], ['Z', 1, 10], ['*', 2, 0],
];

export function createTileBag(langMode: WordsLangMode): WordRackTile[] {
  const dist = langMode === 'bm' ? BM_DISTRIBUTION : EN_DISTRIBUTION;
  const bag: WordRackTile[] = [];
  let seq = 1;
  for (const [letter, count, points] of dist) {
    for (let i = 0; i < count; i++) {
      bag.push({ id: `t_${langMode}_${seq++}`, letter, points });
    }
  }
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function createEmptyBoard(): (WordBoardCell | null)[][] {
  return Array.from({ length: BOARD_DIM }, () =>
    Array.from({ length: BOARD_DIM }, () => null),
  );
}

export function isBoardEmpty(board: (WordBoardCell | null)[][]): boolean {
  for (let r = 0; r < BOARD_DIM; r++) {
    for (let c = 0; c < BOARD_DIM; c++) {
      if (board[r][c]) return false;
    }
  }
  return true;
}

export interface EvaluatedMove {
  ok: boolean;
  error?: string;
  words: string[];
  unlistedWords: string[];
  points: number;
  isFullRackBonus: boolean;
}

export function evaluatePlacement(
  board: (WordBoardCell | null)[][],
  placements: WordPlacementDraft[],
  rack: WordRackTile[],
  langMode: WordsLangMode,
): EvaluatedMove {
  if (placements.length === 0) {
    return { ok: false, error: 'Place at least one tile first.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
  }

  // Validate tile ownership & unique coordinates
  const rackMap = new Map(rack.map((t) => [t.id, t]));
  const usedIds = new Set<string>();
  const placedMap = new Map<string, { row: number; col: number; letter: string; points: number; isBlank: boolean }>();

  for (const p of placements) {
    if (p.row < 0 || p.row >= BOARD_DIM || p.col < 0 || p.col >= BOARD_DIM) {
      return { ok: false, error: 'Tile out of bounds.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
    }
    const key = `${p.row},${p.col}`;
    if (placedMap.has(key) || board[p.row][p.col]) {
      return { ok: false, error: 'Square is already occupied.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
    }
    const rackTile = rackMap.get(p.tileId);
    if (!rackTile || usedIds.has(p.tileId)) {
      return { ok: false, error: 'Invalid tile selection.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
    }
    const chosen = (rackTile.letter === '*' ? p.letter : rackTile.letter).toUpperCase();
    if (!/^[A-Z]$/.test(chosen)) {
      return { ok: false, error: 'Pick a letter A–Z for your blank tile.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
    }
    usedIds.add(p.tileId);
    placedMap.set(key, {
      row: p.row,
      col: p.col,
      letter: chosen,
      points: rackTile.points,
      isBlank: rackTile.letter === '*',
    });
  }

  const allSameRow = placements.every((p) => p.row === placements[0].row);
  const allSameCol = placements.every((p) => p.col === placements[0].col);
  if (!allSameRow && !allSameCol) {
    return { ok: false, error: 'Tiles must be placed in a single straight row or column.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
  }

  const emptyBoard = isBoardEmpty(board);
  if (emptyBoard) {
    if (placements.length < 2) {
      return { ok: false, error: 'First word must be at least 2 letters long.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
    }
    if (!placedMap.has(`${CENTER_RC},${CENTER_RC}`)) {
      return { ok: false, error: 'First word must cover the center star (★).', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
    }
  }

  const getCell = (r: number, c: number) => {
    if (r < 0 || r >= BOARD_DIM || c < 0 || c >= BOARD_DIM) return null;
    const p = placedMap.get(`${r},${c}`);
    if (p) return { letter: p.letter, points: p.points, isNew: true };
    const b = board[r][c];
    if (b) return { letter: b.letter, points: b.points, isNew: false };
    return null;
  };

  // Determine main axis & verify contiguity
  let horizontal = allSameRow;
  if (placements.length === 1) {
    const { row, col } = placements[0];
    const hasHorizNeighbor = Boolean(getCell(row, col - 1) || getCell(row, col + 1));
    const hasVertNeighbor = Boolean(getCell(row - 1, col) || getCell(row + 1, col));
    horizontal = hasHorizNeighbor || !hasVertNeighbor;
  }

  if (horizontal) {
    const row = placements[0].row;
    const minC = Math.min(...placements.map((p) => p.col));
    const maxC = Math.max(...placements.map((p) => p.col));
    for (let c = minC; c <= maxC; c++) {
      if (!getCell(row, c)) {
        return { ok: false, error: 'No gaps allowed between placed letters.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
      }
    }
  } else {
    const col = placements[0].col;
    const minR = Math.min(...placements.map((p) => p.row));
    const maxR = Math.max(...placements.map((p) => p.row));
    for (let r = minR; r <= maxR; r++) {
      if (!getCell(r, col)) {
        return { ok: false, error: 'No gaps allowed between placed letters.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
      }
    }
  }

  // Verify orthogonal connection to existing tiles when board isn't empty
  if (!emptyBoard) {
    let connected = false;
    for (const p of placements) {
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dr, dc] of dirs) {
        const nr = p.row + dr;
        const nc = p.col + dc;
        if (nr >= 0 && nr < BOARD_DIM && nc >= 0 && nc < BOARD_DIM && board[nr][nc]) {
          connected = true;
          break;
        }
      }
      if (connected) break;
    }
    if (!connected) {
      return { ok: false, error: 'Word must connect to existing tiles on the board.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
    }
  }

  // Extract & score a word along (dr, dc) passing through (startR, startC)
  const extractWord = (startR: number, startC: number, dr: number, dc: number) => {
    let r = startR;
    let c = startC;
    while (getCell(r - dr, c - dc)) {
      r -= dr;
      c -= dc;
    }
    let word = '';
    let basePts = 0;
    let wordMult = 1;
    let count = 0;

    while (true) {
      const cell = getCell(r, c);
      if (!cell) break;
      word += cell.letter;
      let lp = cell.points;
      if (cell.isNew) {
        const bonus = BONUS_GRID[r][c];
        if (bonus === 'DL') lp *= 2;
        else if (bonus === 'TL') lp *= 3;
        else if (bonus === 'DW' || bonus === 'STAR') wordMult *= 2;
        else if (bonus === 'TW') wordMult *= 3;
      }
      basePts += lp;
      count++;
      r += dr;
      c += dc;
    }
    return { word, points: basePts * wordMult, length: count };
  };

  const words: string[] = [];
  let totalPoints = 0;

  const main = extractWord(
    placements[0].row,
    placements[0].col,
    horizontal ? 0 : 1,
    horizontal ? 1 : 0,
  );
  if (main.length >= 2) {
    words.push(main.word);
    totalPoints += main.points;
  }

  for (const p of placements) {
    const cross = extractWord(p.row, p.col, horizontal ? 1 : 0, horizontal ? 0 : 1);
    if (cross.length >= 2) {
      words.push(cross.word);
      totalPoints += cross.points;
    }
  }

  if (words.length === 0) {
    return { ok: false, error: 'Word must be at least 2 letters long.', words: [], unlistedWords: [], points: 0, isFullRackBonus: false };
  }

  const rackLimit = getRackLimit(langMode);
  const isFullRackBonus = placements.length >= rackLimit;
  if (isFullRackBonus) {
    totalPoints += getFullRackBonus(langMode);
  }

  const unlistedWords = words.filter((w) => !isWordInDictionary(w, langMode));

  return {
    ok: true,
    words,
    unlistedWords,
    points: totalPoints,
    isFullRackBonus,
  };
}

// ─── Smart Fast Bot AI Word Finder ──────────────────────────────────────
export function findBestBotMove(
  board: (WordBoardCell | null)[][],
  rack: WordRackTile[],
  langMode: WordsLangMode,
): { placements: WordPlacementDraft[]; points: number; words: string[] } | null {
  const dict = langMode === 'bm' ? BM_BOT_WORDS : EN_BOT_WORDS;
  const rackCounts: Record<string, WordRackTile[]> = {};
  const blanks: WordRackTile[] = [];

  for (const t of rack) {
    if (t.letter === '*') blanks.push(t);
    else {
      rackCounts[t.letter] = rackCounts[t.letter] ?? [];
      rackCounts[t.letter].push(t);
    }
  }

  const canBuildWordFromRack = (
    word: string,
    fixedIndices: Map<number, string>,
  ): WordPlacementDraft[] | null => {
    const usedPerLetter: Record<string, number> = {};
    let blanksUsed = 0;
    const drafts: { index: number; tileId: string; letter: string }[] = [];

    for (let i = 0; i < word.length; i++) {
      const fixed = fixedIndices.get(i);
      const ch = word[i];
      if (fixed !== undefined) {
        if (fixed !== ch) return null;
        continue;
      }
      const avail = rackCounts[ch];
      const already = usedPerLetter[ch] ?? 0;
      if (avail && already < avail.length) {
        drafts.push({ index: i, tileId: avail[already].id, letter: ch });
        usedPerLetter[ch] = already + 1;
      } else if (blanksUsed < blanks.length) {
        drafts.push({ index: i, tileId: blanks[blanksUsed].id, letter: ch });
        blanksUsed++;
      } else {
        return null;
      }
    }
    if (drafts.length === 0) return null;
    return drafts.map((d) => ({ row: d.index, col: 0, tileId: d.tileId, letter: d.letter }));
  };

  let best: { placements: WordPlacementDraft[]; points: number; words: string[] } | null = null;
  let bestScore = -1;
  const empty = isBoardEmpty(board);

  if (empty) {
    const emptyMap = new Map<number, string>();
    for (let i = 0; i < dict.length; i++) {
      const w = dict[i];
      if (w.length > rack.length) continue;
      const raw = canBuildWordFromRack(w, emptyMap);
      if (!raw) continue;
      const startCol = Math.max(0, CENTER_RC - Math.floor(w.length / 2));
      const placements: WordPlacementDraft[] = raw.map((d) => ({
        row: CENTER_RC,
        col: startCol + d.row,
        tileId: d.tileId,
        letter: d.letter,
      }));
      const ev = evaluatePlacement(board, placements, rack, langMode);
      if (ev.ok && ev.unlistedWords.length === 0 && (!best || ev.points > best.points)) {
        best = { placements, points: ev.points, words: ev.words };
      }
    }
    return best;
  }

  // Collect occupied anchors on the board
  const anchors: { r: number; c: number; letter: string }[] = [];
  for (let r = 0; r < BOARD_DIM; r++) {
    for (let c = 0; c < BOARD_DIM; c++) {
      const cell = board[r][c];
      if (cell) anchors.push({ r, c, letter: cell.letter });
    }
  }

  // Shuffle anchors & scan up to 18 anchors for brisk <25ms bot thinking
  for (let i = anchors.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [anchors[i], anchors[j]] = [anchors[j], anchors[i]];
  }
  const sampleAnchors = anchors.slice(0, 18);

  // Pre-filter dictionary to words containing at least one rack or anchor letter
  const rackLetters = new Set(rack.map((t) => t.letter));
  const hasBlank = blanks.length > 0;

  for (const anchor of sampleAnchors) {
    for (const horizontal of [true, false]) {
      const dr = horizontal ? 0 : 1;
      const dc = horizontal ? 1 : 0;

      for (let i = 0; i < dict.length; i++) {
        const w = dict[i];
        if (w.length > 7) continue;

        // Quick letter check against anchor letter
        let pos = w.indexOf(anchor.letter);
        while (pos !== -1) {
          const startR = anchor.r - dr * pos;
          const startC = anchor.c - dc * pos;
          const endR = startR + dr * (w.length - 1);
          const endC = startC + dc * (w.length - 1);

          if (
            startR >= 0 &&
            startC >= 0 &&
            endR < BOARD_DIM &&
            endC < BOARD_DIM &&
            !(startR - dr >= 0 && startC - dc >= 0 && board[startR - dr][startC - dc]) &&
            !(endR + dr < BOARD_DIM && endC + dc < BOARD_DIM && board[endR + dr][endC + dc])
          ) {
            const fixed = new Map<number, string>();
            let conflict = false;
            let quickFail = false;

            for (let k = 0; k < w.length; k++) {
              const rr = startR + dr * k;
              const cc = startC + dc * k;
              const existing = board[rr][cc];
              if (existing) {
                if (existing.letter !== w[k]) {
                  conflict = true;
                  break;
                }
                fixed.set(k, existing.letter);
              } else if (!hasBlank && !rackLetters.has(w[k])) {
                quickFail = true;
                break;
              }
            }

            if (!conflict && !quickFail && fixed.size < w.length) {
              const raw = canBuildWordFromRack(w, fixed);
              if (raw) {
                const placements: WordPlacementDraft[] = raw.map((d) => ({
                  row: startR + dr * d.row,
                  col: startC + dc * d.row,
                  tileId: d.tileId,
                  letter: d.letter,
                }));
                const ev = evaluatePlacement(board, placements, rack, langMode);
                if (ev.ok && ev.unlistedWords.length === 0) {
                  if (ev.points > bestScore) {
                    bestScore = ev.points;
                    best = { placements, points: ev.points, words: ev.words };
                  }
                }
              }
            }
          }

          pos = w.indexOf(anchor.letter, pos + 1);
        }
      }
    }
    if (bestScore >= 22) break;
  }

  return best;
}
