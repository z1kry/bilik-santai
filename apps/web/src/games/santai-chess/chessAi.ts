import type { Chess, Move } from 'chess.js';

const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const CENTER_SQUARES = new Set(['d4', 'e4', 'd5', 'e5']);
const EXTENDED_CENTER = new Set([
  'c3',
  'd3',
  'e3',
  'f3',
  'c4',
  'f4',
  'c5',
  'f5',
  'c6',
  'd6',
  'e6',
  'f6',
]);

function evaluateBoard(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate()) return 0;

  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r += 1) {
    for (let f = 0; f < 8; f += 1) {
      const cell = board[r][f];
      if (!cell) continue;
      let val = PIECE_VALUES[cell.type] ?? 0;

      // Center control & pawn advancement bonuses
      if (CENTER_SQUARES.has(cell.square)) val += 28;
      else if (EXTENDED_CENTER.has(cell.square)) val += 12;

      if (cell.type === 'p') {
        val += cell.color === 'w' ? (6 - r) * 8 : (r - 1) * 8;
      }

      score += cell.color === 'w' ? val : -val;
    }
  }
  return score;
}

function minimax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
): number {
  if (depth === 0 || chess.isGameOver()) {
    return evaluateBoard(chess);
  }

  const moves = chess.moves({ verbose: true });
  // Order captures first for faster alpha-beta pruning
  moves.sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0));

  if (maximizingWhite) {
    let best = -Infinity;
    for (const m of moves) {
      chess.move(m);
      const val = minimax(chess, depth - 1, alpha, beta, false);
      chess.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of moves) {
      chess.move(m);
      const val = minimax(chess, depth - 1, alpha, beta, true);
      chess.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

export function chooseBestChessMove(chess: Chess): Move | null {
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;

  const isWhite = chess.turn() === 'w';
  let bestScore = isWhite ? -Infinity : Infinity;
  let candidates: Move[] = [];

  for (const m of moves) {
    chess.move(m);
    const val = minimax(chess, 1, -Infinity, Infinity, !isWhite);
    chess.undo();

    // Small jitter (+-12) so Bot games stay varied & fun
    const jittered = val + (Math.random() - 0.5) * 14;
    if (isWhite) {
      if (jittered > bestScore + 6) {
        bestScore = jittered;
        candidates = [m];
      } else if (Math.abs(jittered - bestScore) <= 6) {
        candidates.push(m);
      }
    } else {
      if (jittered < bestScore - 6) {
        bestScore = jittered;
        candidates = [m];
      } else if (Math.abs(jittered - bestScore) <= 6) {
        candidates.push(m);
      }
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)] ?? moves[0];
}
