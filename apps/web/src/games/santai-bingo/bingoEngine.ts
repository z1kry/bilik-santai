import type { BingoColumnLetter, BingoPattern } from '@bilik-santai/shared';

export const BINGO_LETTERS: BingoColumnLetter[] = ['B', 'I', 'N', 'G', 'O'];

export const BINGO_COLUMN_META: Record<
  BingoColumnLetter,
  { letter: BingoColumnLetter; min: number; max: number; color: string; bg: string }
> = {
  B: { letter: 'B', min: 1, max: 15, color: '#0EA5E9', bg: '#E0F2FE' },
  I: { letter: 'I', min: 16, max: 30, color: '#EF4444', bg: '#FEE2E2' },
  N: { letter: 'N', min: 31, max: 45, color: '#F59E0B', bg: '#FEF3C7' },
  G: { letter: 'G', min: 46, max: 60, color: '#22C55E', bg: '#DCFCE7' },
  O: { letter: 'O', min: 61, max: 75, color: '#A855F7', bg: '#F3E8FF' },
};

export const PATTERN_LABELS: Record<BingoPattern, { name: string; short: string; bonus: number }> = {
  'single-line': { name: 'Quick Line', short: '1 Line', bonus: 500 },
  'double-line': { name: 'Double Line', short: '2 Lines', bonus: 750 },
  'full-house': { name: 'Full House', short: 'Blackout', bonus: 1000 },
};

export function getBallColumn(num: number): BingoColumnLetter {
  if (num <= 15) return 'B';
  if (num <= 30) return 'I';
  if (num <= 45) return 'N';
  if (num <= 60) return 'G';
  return 'O';
}

export function getBallColor(num: number): string {
  return BINGO_COLUMN_META[getBallColumn(num)].color;
}

export function formatBall(num: number): string {
  return `${getBallColumn(num)}-${num}`;
}

export function createShuffledDeck(): number[] {
  const arr: number[] = [];
  for (let i = 1; i <= 75; i++) arr.push(i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateBingoCard(): {
  card: (number | null)[][];
  daubed: boolean[][];
} {
  const cols: number[][] = BINGO_LETTERS.map((letter) => {
    const { min, max } = BINGO_COLUMN_META[letter];
    const pool: number[] = [];
    for (let n = min; n <= max; n++) pool.push(n);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, 5);
  });

  const card: (number | null)[][] = [];
  const daubed: boolean[][] = [];
  for (let r = 0; r < 5; r++) {
    const row: (number | null)[] = [];
    const dRow: boolean[] = [];
    for (let c = 0; c < 5; c++) {
      if (r === 2 && c === 2) {
        row.push(null); // Classic FREE center
        dRow.push(true);
      } else {
        row.push(cols[c][r]);
        dRow.push(false);
      }
    }
    card.push(row);
    daubed.push(dRow);
  }
  return { card, daubed };
}

const ALL_LINES: [number, number][][] = (() => {
  const lines: [number, number][][] = [];
  for (let r = 0; r < 5; r++) {
    lines.push([
      [r, 0],
      [r, 1],
      [r, 2],
      [r, 3],
      [r, 4],
    ]);
  }
  for (let c = 0; c < 5; c++) {
    lines.push([
      [0, c],
      [1, c],
      [2, c],
      [3, c],
      [4, c],
    ]);
  }
  lines.push([
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 4],
  ]);
  lines.push([
    [0, 4],
    [1, 3],
    [2, 2],
    [3, 1],
    [4, 0],
  ]);
  return lines;
})();

export interface CardEvaluation {
  isWinner: boolean;
  winningCells: [number, number][];
  completedLineCount: number;
  neededToWin: number; // 0 if winner, 1 if "1 AWAY!"
  daubedCount: number;
}

export function evaluateCard(
  card: (number | null)[][],
  daubed: boolean[][],
  calledSet: Set<number>,
  pattern: BingoPattern,
): CardEvaluation {
  const isCellValid = (r: number, c: number): boolean => {
    const val = card[r][c];
    if (val === null) return true;
    return daubed[r][c] && calledSet.has(val);
  };

  let daubedCount = 0;
  let uncalledOrUndaubed = 0;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (card[r][c] !== null && isCellValid(r, c)) {
        daubedCount++;
      } else if (card[r][c] !== null) {
        uncalledOrUndaubed++;
      }
    }
  }

  if (pattern === 'full-house') {
    const allCells: [number, number][] = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) allCells.push([r, c]);
    }
    return {
      isWinner: uncalledOrUndaubed === 0,
      winningCells: uncalledOrUndaubed === 0 ? allCells : [],
      completedLineCount: uncalledOrUndaubed === 0 ? 12 : 0,
      neededToWin: uncalledOrUndaubed,
      daubedCount,
    };
  }

  const lineMissing: { line: [number, number][]; missing: number }[] = ALL_LINES.map((line) => {
    let missing = 0;
    for (const [r, c] of line) {
      if (!isCellValid(r, c)) missing++;
    }
    return { line, missing };
  });

  const completeLines = lineMissing.filter((l) => l.missing === 0);
  const targetLines = pattern === 'double-line' ? 2 : 1;

  if (completeLines.length >= targetLines) {
    const seen = new Set<string>();
    const winCells: [number, number][] = [];
    for (const cl of completeLines) {
      for (const [r, c] of cl.line) {
        const key = `${r},${c}`;
        if (!seen.has(key)) {
          seen.add(key);
          winCells.push([r, c]);
        }
      }
    }
    return {
      isWinner: true,
      winningCells: winCells,
      completedLineCount: completeLines.length,
      neededToWin: 0,
      daubedCount,
    };
  }

  // Compute minimum cells needed to reach targetLines
  const sorted = [...lineMissing].sort((a, b) => a.missing - b.missing);
  let neededToWin = sorted[0].missing;
  if (pattern === 'double-line') {
    neededToWin = sorted[0].missing + sorted[1].missing;
  }

  return {
    isWinner: false,
    winningCells: [],
    completedLineCount: completeLines.length,
    neededToWin,
    daubedCount,
  };
}
