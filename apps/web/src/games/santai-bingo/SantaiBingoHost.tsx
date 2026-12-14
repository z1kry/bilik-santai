import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Flag,
  LogOut,
  Pause,
  Play,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  BingoPattern,
  FinishRoundPayload,
  SantaiBingoPhoneState,
} from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import { BingoCage3D } from './BingoCage3D';
import {
  BINGO_COLUMN_META,
  BINGO_LETTERS,
  PATTERN_LABELS,
  createShuffledDeck,
  evaluateCard,
  formatBall,
  generateBingoCard,
  getBallColor,
  getBallColumn,
} from './bingoEngine';

interface PlayerBingoBoard {
  playerId: string;
  name: string;
  color: string;
  accessory: HostGameProps['room']['players'][number]['accessory'];
  isBot: boolean;
  card: (number | null)[][];
  daubed: boolean[][];
  score: number;
  falseClaims: number;
  lockoutUntil: number;
  toast?: string;
}

type DrawSpeedMode = 'fast' | 'normal' | 'chill' | 'manual';

const SPEED_MS: Record<Exclude<DrawSpeedMode, 'manual'>, number> = {
  fast: 3000,
  normal: 4500,
  chill: 6200,
};

const SPEED_LABEL: Record<DrawSpeedMode, string> = {
  fast: 'Fast 3s',
  normal: '4.5s',
  chill: 'Chill 6s',
  manual: 'Manual',
};

function speakBallCallout(ball: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const letter = getBallColumn(ball);
    const u = new SpeechSynthesisUtterance(`${letter}, ${ball}`);
    u.rate = 0.96;
    u.pitch = 1.05;
    u.volume = 0.95;
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore speech synthesis errors on restricted browsers
  }
}

export function SantaiBingoHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const cageMountRef = useRef<HTMLDivElement | null>(null);
  const cageRef = useRef<BingoCage3D | null>(null);

  const deckRef = useRef<number[]>(createShuffledDeck());
  const calledListRef = useRef<number[]>([]);
  const calledSetRef = useRef<Set<number>>(new Set());
  const lastBallAtRef = useRef<number>(0);
  const boardsRef = useRef<Map<string, PlayerBingoBoard>>(new Map());
  const finishedRef = useRef(false);

  const [pattern, setPattern] = useState<BingoPattern>('single-line');
  const patternRef = useRef<BingoPattern>('single-line');
  patternRef.current = pattern;

  const [speedMode, setSpeedMode] = useState<DrawSpeedMode>('normal');
  const speedModeRef = useRef<DrawSpeedMode>('normal');
  speedModeRef.current = speedMode;

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  pausedRef.current = paused;

  const [voiceOn, setVoiceOn] = useState(true);
  const voiceOnRef = useRef(true);
  voiceOnRef.current = voiceOn;

  const [autoDaub, setAutoDaub] = useState(false);
  const autoDaubRef = useRef(false);
  autoDaubRef.current = autoDaub;

  const [calledList, setCalledList] = useState<number[]>([]);
  const [countdownRatio, setCountdownRatio] = useState(1);
  const [banner, setBanner] = useState('Spinning up the 3D Brass Bingo Cage...');
  const [winnerReveal, setWinnerReveal] = useState<{
    board: PlayerBingoBoard;
    winningCells: [number, number][];
    pattern: BingoPattern;
  } | null>(null);
  const [, forceTick] = useState(0);

  const nextDrawAtRef = useRef<number>(Date.now() + 2600);

  // Initialize unique 5x5 Bingo cards for all room players
  useEffect(() => {
    const map = new Map<string, PlayerBingoBoard>();
    for (const p of room.players) {
      const { card, daubed } = generateBingoCard();
      map.set(p.id, {
        playerId: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        card,
        daubed,
        score: 0,
        falseClaims: 0,
        lockoutUntil: 0,
      });
    }
    boardsRef.current = map;
    forceTick((n) => n + 1);
  }, [room.players]);

  // Mount Three.js 3D Brass Bingo Cage
  useEffect(() => {
    const el = cageMountRef.current;
    if (!el) return;
    const cage = new BingoCage3D(el);
    cageRef.current = cage;
    return () => {
      cage.dispose();
      cageRef.current = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const broadcastPhoneStates = useCallback(
    (vibrateTargetId?: string, vibrateMs?: number) => {
      const now = Date.now();
      const called = calledListRef.current;
      const currentBall = called.length > 0 ? called[called.length - 1] : null;
      const recentBalls = called.slice(-5).reverse();
      const curPattern = patternRef.current;
      const winnerName = winnerReveal?.board.name ?? null;

      for (const b of boardsRef.current.values()) {
        if (b.isBot) continue;
        const evalRes = evaluateCard(b.card, b.daubed, calledSetRef.current, curPattern);
        const lockoutSec = Math.max(0, Math.ceil((b.lockoutUntil - now) / 1000));
        const st: SantaiBingoPhoneState = {
          gameId: 'santai-bingo',
          card: b.card,
          daubed: b.daubed,
          calledCount: called.length,
          currentBall,
          recentBalls,
          pattern: curPattern,
          autoDaub: autoDaubRef.current,
          paused: pausedRef.current,
          lockoutSecondsLeft: lockoutSec,
          canShoutBingo: evalRes.isWinner && lockoutSec === 0,
          oneAway: evalRes.neededToWin === 1,
          myScore: b.score,
          daubColor: b.color,
          winningCells: evalRes.isWinner ? evalRes.winningCells : undefined,
          winnerName,
          toast: b.toast,
          vibrate: vibrateTargetId === b.playerId ? vibrateMs : undefined,
        };
        onSendPhoneState(st, b.playerId);
        if (b.toast) {
          b.toast = undefined;
        }
      }
    },
    [onSendPhoneState, winnerReveal],
  );

  const finishWithWinner = useCallback(
    (winner: PlayerBingoBoard, winningCells: [number, number][]) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const curPat = patternRef.current;
      const bonus = PATTERN_LABELS[curPat].bonus;
      winner.score += bonus;

      sfx.victory();
      cageRef.current?.triggerCelebration();
      if (voiceOnRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(
            new SpeechSynthesisUtterance(`BINGO! ${winner.name} wins!`),
          );
        } catch {
          // ignore
        }
      }

      setBanner(`🎉 BINGO!! ${winner.name} completed ${PATTERN_LABELS[curPat].name}!`);
      setWinnerReveal({ board: winner, winningCells, pattern: curPat });
      broadcastPhoneStates(winner.playerId, 60);

      window.setTimeout(() => {
        const scores: FinishRoundPayload['scores'] = {};
        for (const b of boardsRef.current.values()) {
          const ev = evaluateCard(b.card, b.daubed, calledSetRef.current, curPat);
          const pts = Math.max(40, b.score + ev.daubedCount * 10);
          scores[b.playerId] = {
            points: pts,
            badge:
              b.playerId === winner.playerId
                ? `🏆 BINGO! (${PATTERN_LABELS[curPat].short})`
                : ev.neededToWin === 1
                  ? '🔥 1 Away Heartbreak'
                  : `🎱 ${ev.daubedCount} Daubs`,
          };
        }
        onFinishRound({
          gameId: 'santai-bingo',
          headline: `🎉 BINGO! ${winner.name} won ${PATTERN_LABELS[curPat].name}!`,
          scores,
        });
      }, 3400);
    },
    [broadcastPhoneStates, onFinishRound],
  );

  const drawNextBall = useCallback(() => {
    if (finishedRef.current) return;
    if (deckRef.current.length === 0) {
      // Exhausted all 75 balls — tally by most daubs
      finishedRef.current = true;
      const scores: FinishRoundPayload['scores'] = {};
      for (const b of boardsRef.current.values()) {
        const ev = evaluateCard(b.card, b.daubed, calledSetRef.current, patternRef.current);
        scores[b.playerId] = {
          points: Math.max(60, b.score + ev.daubedCount * 15),
          badge: `🎱 ${ev.daubedCount} Daubs`,
        };
      }
      onFinishRound({
        gameId: 'santai-bingo',
        headline: 'All 75 Bingo Balls Drawn!',
        scores,
      });
      return;
    }

    const ball = deckRef.current.pop()!;
    calledListRef.current = [...calledListRef.current, ball];
    calledSetRef.current.add(ball);
    lastBallAtRef.current = Date.now();
    setCalledList(calledListRef.current);

    cageRef.current?.drawBall(ball);
    sfx.pop();
    if (voiceOnRef.current) {
      speakBallCallout(ball);
    }

    // Apply Auto-Daub if Host toggled it on
    if (autoDaubRef.current) {
      for (const b of boardsRef.current.values()) {
        if (b.isBot) continue;
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 5; c++) {
            if (b.card[r][c] === ball && !b.daubed[r][c]) {
              b.daubed[r][c] = true;
              b.score += 15;
            }
          }
        }
      }
    }

    // Schedule natural Bot daubs & BINGO shouts
    for (const b of boardsRef.current.values()) {
      if (!b.isBot) continue;
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          if (b.card[r][c] === ball && !b.daubed[r][c]) {
            const delay = 1100 + Math.random() * 1400;
            window.setTimeout(() => {
              if (finishedRef.current) return;
              b.daubed[r][c] = true;
              b.score += 15;
              const ev = evaluateCard(
                b.card,
                b.daubed,
                calledSetRef.current,
                patternRef.current,
              );
              forceTick((n) => n + 1);
              if (ev.isWinner) {
                window.setTimeout(() => {
                  if (!finishedRef.current) {
                    finishWithWinner(b, ev.winningCells);
                  }
                }, 700);
              }
            }, delay);
          }
        }
      }
    }

    const label = formatBall(ball);
    setBanner(`🎱 Ball #${calledListRef.current.length}: ${label} called!`);
    if (speedModeRef.current !== 'manual') {
      nextDrawAtRef.current = Date.now() + SPEED_MS[speedModeRef.current];
    }
    broadcastPhoneStates();
    forceTick((n) => n + 1);
  }, [broadcastPhoneStates, finishWithWinner, onFinishRound]);

  // Auto-draw countdown loop
  useEffect(() => {
    const id = window.setInterval(() => {
      if (finishedRef.current || pausedRef.current || speedModeRef.current === 'manual') {
        return;
      }
      const now = Date.now();
      const interval = SPEED_MS[speedModeRef.current];
      const rem = nextDrawAtRef.current - now;
      if (rem <= 0) {
        drawNextBall();
      } else {
        setCountdownRatio(Math.max(0, Math.min(1, rem / interval)));
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [drawNextBall]);

  // Periodic phone sync so lockout countdowns tick cleanly
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!finishedRef.current) {
        broadcastPhoneStates();
        forceTick((n) => n + 1);
      }
    }, 800);
    return () => window.clearInterval(id);
  }, [broadcastPhoneStates]);

  // Handle Player Phone Inputs (daub & claim-bingo)
  useEffect(() => {
    return subscribeInputs((playerId, input) => {
      if (input.gameId !== 'santai-bingo' || finishedRef.current) return;
      const board = boardsRef.current.get(playerId);
      if (!board) return;
      const now = Date.now();
      if (board.lockoutUntil > now) {
        broadcastPhoneStates(playerId, 20);
        return;
      }

      if (input.action === 'daub') {
        const { row, col } = input;
        if (row < 0 || row > 4 || col < 0 || col > 4) return;
        const val = board.card[row][col];
        if (val === null) return;
        if (!calledSetRef.current.has(val)) {
          board.toast = `${formatBall(val)} hasn't been called yet!`;
          sfx.wrong();
          broadcastPhoneStates(playerId, 28);
          return;
        }
        if (board.daubed[row][col]) return;

        board.daubed[row][col] = true;
        const isFastDaub =
          calledListRef.current[calledListRef.current.length - 1] === val &&
          now - lastBallAtRef.current <= 4200;
        board.score += isFastDaub ? 25 : 15;
        board.toast = isFastDaub
          ? `⚡ FAST DAUB ${formatBall(val)} (+25)!`
          : `✓ Stamped ${formatBall(val)}!`;

        const ev = evaluateCard(
          board.card,
          board.daubed,
          calledSetRef.current,
          patternRef.current,
        );
        if (ev.neededToWin === 1) {
          setBanner(`🔥 ${board.name} is 1 AWAY from BINGO!`);
          sfx.powerup();
        } else {
          sfx.pop();
        }
        broadcastPhoneStates(playerId, 18);
        forceTick((n) => n + 1);
        return;
      }

      if (input.action === 'claim-bingo') {
        const ev = evaluateCard(
          board.card,
          board.daubed,
          calledSetRef.current,
          patternRef.current,
        );
        if (ev.isWinner) {
          finishWithWinner(board, ev.winningCells);
        } else {
          board.falseClaims += 1;
          board.score = Math.max(0, board.score - 30);
          board.lockoutUntil = now + 6000;
          board.toast = '🚨 FALSE BINGO! Locked for 6 seconds (-30 pts)!';
          setBanner(
            `🚨 FALSE BINGO! ${board.name} jumped the gun — 6s penalty timeout!`,
          );
          sfx.foul();
          broadcastPhoneStates(playerId, 80);
          forceTick((n) => n + 1);
        }
      }
    });
  }, [broadcastPhoneStates, finishWithWinner, subscribeInputs]);

  const handleEndEarly = () => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const scores: FinishRoundPayload['scores'] = {};
    for (const b of boardsRef.current.values()) {
      const ev = evaluateCard(b.card, b.daubed, calledSetRef.current, patternRef.current);
      scores[b.playerId] = {
        points: Math.max(50, b.score + ev.daubedCount * 15),
        badge: `🎱 ${ev.daubedCount} Daubs`,
      };
    }
    onFinishRound({
      gameId: 'santai-bingo',
      headline: 'Santai Bingo Tallied!',
      scores,
    });
  };

  const currentBall =
    calledList.length > 0 ? calledList[calledList.length - 1] : null;
  const recentBalls = calledList.slice(-6, -1).reverse();
  const boards = Array.from(boardsRef.current.values());
  const now = Date.now();

  return (
    <div className="h-[100dvh] bg-[#0B1120] text-white flex flex-col overflow-hidden select-none relative">
      {/* Top Bingo Hall Header */}
      <header className="px-4 py-2 bg-[#111827] border-b-[3px] border-[#F59E0B] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-2xl">🎱</span>
          <div>
            <h1 className="font-display text-xl font-extrabold tracking-tight text-[#FDE68A] leading-none">
              Santai Bingo
            </h1>
            <p className="text-[11px] font-bold text-slate-300 truncate mt-0.5">
              {banner}
            </p>
          </div>
        </div>

        {/* Pattern Selector Pills */}
        <div className="flex items-center gap-1.5 shrink-0">
          {(['single-line', 'double-line', 'full-house'] as BingoPattern[]).map(
            (pat) => (
              <button
                key={pat}
                type="button"
                onClick={() => {
                  setPattern(pat);
                  patternRef.current = pat;
                  setBanner(`Win Pattern switched to ${PATTERN_LABELS[pat].name}!`);
                  broadcastPhoneStates();
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-extrabold border-2 transition-colors cursor-pointer ${
                  pattern === pat
                    ? 'bg-[#F59E0B] text-[#0F172A] border-[#FDE68A]'
                    : 'bg-slate-800 text-slate-300 border-slate-600 hover:border-slate-400'
                }`}
              >
                {PATTERN_LABELS[pat].short}
              </button>
            ),
          )}
          <div className="w-px h-5 bg-slate-700 mx-1" />
          <button
            type="button"
            onClick={handleEndEarly}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFC83D] text-[#0F172A] text-xs font-extrabold cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
            Tally
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 border border-slate-600 text-xs font-extrabold cursor-pointer hover:bg-slate-700"
          >
            <LogOut className="w-3.5 h-3.5" />
            Lobby
          </button>
        </div>
      </header>

      {/* Main Split Hall: Left 3D Brass Cage + Controls | Right 75-Number Master Board + Player Rail */}
      <div className="flex-1 grid grid-cols-12 gap-3 p-3 min-h-0 overflow-hidden">
        {/* Left Stage: Three.js 3D Brass Bingo Cage + Current Ball Spotlight */}
        <div className="col-span-5 flex flex-col gap-2.5 min-h-0">
          <div className="flex-1 relative rounded-2xl border-[3px] border-[#F59E0B]/70 bg-[radial-gradient(circle_at_50%_40%,#1E293B_0%,#0B1120_75%)] overflow-hidden min-h-0">
            <div ref={cageMountRef} className="w-full h-full" />

            {/* Floating Current Call Ball Badge (Top-Left of 3D Stage) */}
            <div className="absolute top-3 left-3 flex items-center gap-2.5 pointer-events-none">
              <div
                className="w-16 h-16 rounded-full border-[4px] border-white shadow-xl flex flex-col items-center justify-center"
                style={{
                  backgroundColor: currentBall
                    ? getBallColor(currentBall)
                    : '#334155',
                }}
              >
                <span className="text-[11px] font-black leading-none text-white/95">
                  {currentBall ? getBallColumn(currentBall) : 'READY'}
                </span>
                <span className="font-display text-2xl font-black leading-none text-white">
                  {currentBall ?? '--'}
                </span>
              </div>
              <div>
                <div className="text-[10px] font-black uppercase tracking-widest text-[#FDE68A]">
                  Current Ball ({calledList.length}/75)
                </div>
                <div className="flex items-center gap-1 mt-1 flex-wrap">
                  {recentBalls.map((b) => (
                    <span
                      key={b}
                      className="px-2 py-0.5 rounded-full text-[11px] font-black text-white border border-white/40 whitespace-nowrap"
                      style={{ backgroundColor: getBallColor(b) }}
                    >
                      {formatBall(b)}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Next Draw Progress Bar */}
            {speedMode !== 'manual' && !paused && !winnerReveal && (
              <div className="absolute bottom-2 left-3 right-3 h-2 rounded-full bg-slate-900/90 border border-slate-600 overflow-hidden">
                <div
                  className="h-full bg-[#F59E0B] transition-all duration-100"
                  style={{ width: `${Math.round(countdownRatio * 100)}%` }}
                />
              </div>
            )}
          </div>

          {/* Host Pacing, Voice Caller & Auto-Daub Dock */}
          <div className="rounded-xl bg-[#111827] border-2 border-slate-700 p-2 flex flex-wrap items-center justify-between gap-1.5 shrink-0">
            <button
              type="button"
              onClick={drawNextBall}
              disabled={Boolean(winnerReveal)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#22C55E] text-[#0F172A] text-xs font-extrabold cursor-pointer hover:brightness-105 disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Spin Next Ball
            </button>

            <button
              type="button"
              onClick={() => {
                setPaused((p) => {
                  const next = !p;
                  pausedRef.current = next;
                  if (!next && speedModeRef.current !== 'manual') {
                    nextDrawAtRef.current = Date.now() + SPEED_MS[speedModeRef.current];
                  }
                  broadcastPhoneStates();
                  return next;
                });
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-xs font-extrabold cursor-pointer"
            >
              {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {paused ? 'Resume' : 'Pause'}
            </button>

            <button
              type="button"
              onClick={() => {
                const order: DrawSpeedMode[] = ['fast', 'normal', 'chill', 'manual'];
                const next = order[(order.indexOf(speedMode) + 1) % order.length];
                setSpeedMode(next);
                speedModeRef.current = next;
                if (next !== 'manual') {
                  nextDrawAtRef.current = Date.now() + SPEED_MS[next];
                }
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-600 text-xs font-extrabold text-[#FDE68A] cursor-pointer"
            >
              ⏱ {SPEED_LABEL[speedMode]}
            </button>

            <button
              type="button"
              onClick={() => setVoiceOn((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer ${
                voiceOn
                  ? 'bg-[#0EA5E9] text-[#0F172A] border-[#7DD3FC]'
                  : 'bg-slate-800 text-slate-400 border-slate-600'
              }`}
            >
              {voiceOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              Voice
            </button>

            <button
              type="button"
              onClick={() => {
                setAutoDaub((a) => {
                  const next = !a;
                  autoDaubRef.current = next;
                  if (next) {
                    for (const b of boardsRef.current.values()) {
                      if (b.isBot) continue;
                      for (let r = 0; r < 5; r++) {
                        for (let c = 0; c < 5; c++) {
                          const v = b.card[r][c];
                          if (v !== null && calledSetRef.current.has(v)) {
                            b.daubed[r][c] = true;
                          }
                        }
                      }
                    }
                  }
                  broadcastPhoneStates();
                  return next;
                });
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-extrabold cursor-pointer ${
                autoDaub
                  ? 'bg-[#A855F7] text-white border-[#D8B4FE]'
                  : 'bg-slate-800 text-slate-300 border-slate-600'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto-Daub
            </button>
          </div>
        </div>

        {/* Right Stage: 75-Number Glowing Master Call Board + Live Player Tension Rail */}
        <div className="col-span-7 flex flex-col gap-2.5 min-h-0">
          {/* 75-Number Master Call Board */}
          <div className="flex-1 rounded-2xl bg-[#111827] border-[3px] border-slate-700 p-3 flex flex-col justify-between gap-1.5 min-h-0">
            {BINGO_LETTERS.map((letter) => {
              const meta = BINGO_COLUMN_META[letter];
              const nums: number[] = [];
              for (let n = meta.min; n <= meta.max; n++) nums.push(n);
              return (
                <div key={letter} className="flex items-center gap-1.5 flex-1">
                  <div
                    className="w-10 h-full min-h-[34px] rounded-xl flex items-center justify-center font-display text-xl font-black text-white shadow shrink-0"
                    style={{ backgroundColor: meta.color }}
                  >
                    {letter}
                  </div>
                  <div
                    className="flex-1 grid gap-1 h-full"
                    style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))' }}
                  >
                    {nums.map((n) => {
                      const isCalled = calledSetRef.current.has(n);
                      const isCurrent = n === currentBall;
                      return (
                        <div
                          key={n}
                          className={`rounded-lg flex items-center justify-center font-extrabold text-sm transition-all duration-200 ${
                            isCurrent
                              ? 'scale-110 ring-[3px] ring-[#FDE68A] text-white shadow-lg z-10'
                              : isCalled
                                ? 'text-white shadow-sm'
                                : 'bg-slate-800/70 text-slate-500 border border-slate-700/60'
                          }`}
                          style={
                            isCalled ? { backgroundColor: meta.color } : undefined
                          }
                        >
                          {n}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live Player Tension Rail ("1 AWAY!" Alerts) */}
          <div className="rounded-2xl bg-[#111827] border-2 border-slate-700 p-2.5 shrink-0">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                Live Players · Target: {PATTERN_LABELS[pattern].name}
              </span>
              <span className="text-[11px] font-extrabold text-[#FDE68A]">
                ROOM {room.code}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {boards.map((b) => {
                const ev = evaluateCard(
                  b.card,
                  b.daubed,
                  calledSetRef.current,
                  pattern,
                );
                const lockedSec = Math.max(
                  0,
                  Math.ceil((b.lockoutUntil - now) / 1000),
                );
                return (
                  <div
                    key={b.playerId}
                    className={`rounded-xl px-3 py-1.5 border-2 flex items-center gap-2 min-w-[155px] overflow-hidden ${
                      ev.neededToWin === 1
                        ? 'bg-amber-950/70 border-[#F59E0B] animate-pulse'
                        : lockedSec > 0
                          ? 'bg-rose-950/70 border-rose-500'
                          : 'bg-slate-800/80 border-slate-700'
                    }`}
                  >
                    <Avatar color={b.color} accessory={b.accessory} size={28} />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-extrabold truncate">
                        {b.name} {b.isBot ? '🤖' : ''}
                      </div>
                      <div className="text-[10px] font-bold text-slate-300 flex items-center gap-1.5 whitespace-nowrap">
                        <span>{ev.daubedCount}/24</span>
                        {lockedSec > 0 ? (
                          <span className="text-rose-400 font-black">
                            🚫 {lockedSec}s
                          </span>
                        ) : ev.neededToWin === 1 ? (
                          <span className="text-[#FDE68A] font-black">
                            🔥 1 AWAY!
                          </span>
                        ) : ev.isWinner ? (
                          <span className="text-emerald-400 font-black">
                            🏆 BINGO!
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Emoji Reactions */}
      {reactions.length > 0 && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 flex items-center gap-2 z-30">
          {reactions.slice(-5).map((r) => (
            <div
              key={r.id}
              className="px-3 py-1 rounded-full bg-white text-[#0F172A] border-2 border-[#0F172A] text-sm font-extrabold shadow-lg animate-bounce"
            >
              <span className="text-lg mr-1">{r.emoji}</span>
              {r.playerName}
            </div>
          ))}
        </div>
      )}

      {/* Dramatic Winning Card Verification Reveal Overlay */}
      {winnerReveal && (
        <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="rounded-3xl bg-[#111827] border-[4px] border-[#F59E0B] p-6 max-w-md w-full text-center shadow-2xl">
            <div className="text-4xl mb-1">🎉🏆🎉</div>
            <h2 className="font-display text-3xl font-black text-[#FDE68A]">
              BINGO! {winnerReveal.board.name} WINS!
            </h2>
            <p className="text-xs font-bold text-slate-300 mt-1">
              Verified {PATTERN_LABELS[winnerReveal.pattern].name} · +
              {PATTERN_LABELS[winnerReveal.pattern].bonus} pts
            </p>

            {/* Winner's Verified 5x5 Card */}
            <div className="mt-4 grid grid-cols-5 gap-1.5">
              {BINGO_LETTERS.map((l) => (
                <div
                  key={l}
                  className="py-1 rounded-lg font-display text-sm font-black text-white"
                  style={{ backgroundColor: BINGO_COLUMN_META[l].color }}
                >
                  {l}
                </div>
              ))}
              {winnerReveal.board.card.map((row, r) =>
                row.map((val, c) => {
                  const isWinCell = winnerReveal.winningCells.some(
                    ([wr, wc]) => wr === r && wc === c,
                  );
                  const isDaubed = winnerReveal.board.daubed[r][c];
                  return (
                    <div
                      key={`${r}-${c}`}
                      className={`aspect-square rounded-lg flex items-center justify-center text-sm font-black border-2 ${
                        isWinCell
                          ? 'bg-[#F59E0B] text-[#0F172A] border-white scale-105'
                          : isDaubed
                            ? 'bg-emerald-700/80 text-white border-emerald-400'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}
                    >
                      {val === null ? '★' : val}
                    </div>
                  );
                }),
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
