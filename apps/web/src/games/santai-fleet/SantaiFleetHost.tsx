import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  FleetMode,
  FleetPhase,
  FleetPlacedShip,
  FleetPlayerSummary,
  FleetShot,
  SantaiFleetInput,
  SantaiFleetPhoneState,
} from '@bilik-santai/shared';
import type { HostGameProps } from '../types';
import {
  GRID_SIZE,
  generateRandomFleet,
  pickBotTarget,
  pickRandomOpenCell,
  resolveShot,
  validateFleetPlacement,
} from './fleetLogic';
import {
  HitBlastMarker,
  MiniShipPill,
  MissXMarker,
  PlatoOceanBackdrop,
  WarshipSprite,
} from './fleetArt';
import { fleetAudio } from './fleetAudio';

const SETUP_SECONDS = 45;
const TURN_SECONDS = 25;
const BOT_ID = '__admiral_bot__';

interface FlyingMissile {
  id: number;
  fromSide: 'p1' | 'p2';
  toSide: 'p1' | 'p2';
  row: number;
  col: number;
  hit: boolean;
}

interface CheerToast {
  id: number;
  from: string;
  label: string;
}

const CHEER_LABELS: Record<'boom' | 'sonar' | 'salute' | 'wave', string> = {
  boom: '💥 DIRECT HIT!',
  sonar: '📡 PING! FOUND EM!',
  salute: '🫡 ADMIRAL SALUTE!',
  wave: '🌊 ALL HANDS ON DECK!',
};

interface FleetMatchState {
  mode: FleetMode;
  phase: FleetPhase;
  p1Id: string;
  p1Name: string;
  p1Color: string;
  p2Id: string;
  p2Name: string;
  p2Color: string;
  p2IsBot: boolean;
  p1Ships: FleetPlacedShip[];
  p2Ships: FleetPlacedShip[];
  p1Ready: boolean;
  p2Ready: boolean;
  shotsAtP1: FleetShot[];
  shotsAtP2: FleetShot[];
  p1Hits: number;
  p1Shots: number;
  p1Streak: number;
  p1BestStreak: number;
  p2Hits: number;
  p2Shots: number;
  p2Streak: number;
  p2BestStreak: number;
  activeTurn: 'p1' | 'p2';
  timerSec: number;
  maxTimerSec: number;
  statusText: string;
  statusTone: 'neutral' | 'hit' | 'miss' | 'sunk' | 'win';
  lastEventSeq: number;
  lastEventKind?: 'miss' | 'hit' | 'sunk' | 'turn';
  winnerSide?: 'p1' | 'p2';
}

function buildInitialState(
  roomPlayers: HostGameProps['room']['players'],
  mode: FleetMode,
  p1Idx = 0,
  p2Idx = 1,
): FleetMatchState {
  const p1 = roomPlayers[p1Idx] ?? roomPlayers[0];
  const p2 = roomPlayers.length >= 2 ? roomPlayers[p2Idx] ?? roomPlayers[1] : undefined;
  const p2IsBot = !p2;

  return {
    mode,
    phase: 'setup',
    p1Id: p1?.id ?? 'p1',
    p1Name: p1?.name ?? 'Captain 1',
    p1Color: p1?.color ?? '#38BDF8',
    p2Id: p2 ? p2.id : BOT_ID,
    p2Name: p2 ? p2.name : 'Admiral Bot',
    p2Color: p2 ? p2.color : '#F59E0B',
    p2IsBot,
    p1Ships: generateRandomFleet(mode),
    p2Ships: generateRandomFleet(mode),
    p1Ready: false,
    p2Ready: p2IsBot,
    shotsAtP1: [],
    shotsAtP2: [],
    p1Hits: 0,
    p1Shots: 0,
    p1Streak: 0,
    p1BestStreak: 0,
    p2Hits: 0,
    p2Shots: 0,
    p2Streak: 0,
    p2BestStreak: 0,
    activeTurn: 'p1',
    timerSec: SETUP_SECONDS,
    maxTimerSec: SETUP_SECONDS,
    statusText: p2IsBot
      ? `Deploy your fleet on your phone! Admiral Bot is ready.`
      : `Both captains: drag & rotate your fleet on your phone, then tap READY!`,
    statusTone: 'neutral',
    lastEventSeq: 0,
  };
}

function toSummary(st: FleetMatchState, side: 'p1' | 'p2'): FleetPlayerSummary {
  const ships = side === 'p1' ? st.p1Ships : st.p2Ships;
  return {
    id: side === 'p1' ? st.p1Id : st.p2Id,
    name: side === 'p1' ? st.p1Name : st.p2Name,
    color: side === 'p1' ? st.p1Color : st.p2Color,
    isBot: side === 'p2' ? st.p2IsBot : false,
    ready: side === 'p1' ? st.p1Ready : st.p2Ready,
    shipsRemaining: ships.filter((s) => !s.sunk).length,
    totalShips: ships.length,
    hits: side === 'p1' ? st.p1Hits : st.p2Hits,
    shots: side === 'p1' ? st.p1Shots : st.p2Shots,
    streak: side === 'p1' ? st.p1Streak : st.p2Streak,
  };
}

export function SantaiFleetHost({
  room,
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const [match, setMatch] = useState<FleetMatchState>(() =>
    buildInitialState(room.players, 'plato'),
  );
  const matchRef = useRef<FleetMatchState>(match);
  matchRef.current = match;

  const roomPlayersRef = useRef(room.players);
  roomPlayersRef.current = room.players;

  const [missile, setMissile] = useState<FlyingMissile | null>(null);
  const [shakeSide, setShakeSide] = useState<'p1' | 'p2' | null>(null);
  const [cheers, setCheers] = useState<CheerToast[]>([]);
  const missileTimerRef = useRef<number | null>(null);
  const botTimerRef = useRef<number | null>(null);
  const finishedReportedRef = useRef(false);

  const p1Summary = useMemo(() => toSummary(match, 'p1'), [match]);
  const p2Summary = useMemo(() => toSummary(match, 'p2'), [match]);

  // Broadcast tailored private PhoneState to every player in the room
  const broadcastAll = useCallback(
    (st: FleetMatchState, vibrateTarget?: { id: string; ms: number }) => {
      const p1Sum = toSummary(st, 'p1');
      const p2Sum = toSummary(st, 'p2');
      const players = roomPlayersRef.current;

      for (const pl of players) {
        const isP1 = pl.id === st.p1Id;
        const isP2 = pl.id === st.p2Id;
        const role: 'p1' | 'p2' | 'spectator' = isP1 ? 'p1' : isP2 ? 'p2' : 'spectator';

        const myShips = isP1 ? st.p1Ships : isP2 ? st.p2Ships : [];
        const enemyShips = isP1 ? st.p2Ships : st.p1Ships;
        const revealedEnemyShips =
          st.phase === 'victory' ? enemyShips : enemyShips.filter((s) => s.sunk);

        const payload: SantaiFleetPhoneState = {
          gameId: 'santai-fleet',
          phase: st.phase,
          mode: st.mode,
          role,
          p1: p1Sum,
          p2: p2Sum,
          activeTurn: st.activeTurn,
          timerSec: st.timerSec,
          maxTimerSec: st.maxTimerSec,
          statusText: st.statusText,
          statusTone: st.statusTone,
          myReady: isP1 ? st.p1Ready : isP2 ? st.p2Ready : false,
          myShips,
          incomingShots: isP1 ? st.shotsAtP1 : isP2 ? st.shotsAtP2 : st.shotsAtP1,
          attackShots: isP1 ? st.shotsAtP2 : isP2 ? st.shotsAtP1 : st.shotsAtP2,
          revealedEnemyShips,
          lastEventSeq: st.lastEventSeq,
          lastEventKind: st.lastEventKind,
          winnerSide: st.winnerSide,
          vibrate: vibrateTarget && vibrateTarget.id === pl.id ? vibrateTarget.ms : undefined,
        };
        onSendPhoneState(payload, pl.id);
      }
    },
    [onSendPhoneState],
  );

  // Sync state to newly joined/reconnected phones whenever player list or match state changes
  useEffect(() => {
    broadcastAll(match);
  }, [match, room.players, broadcastAll]);

  const commitState = useCallback(
    (next: FleetMatchState, vibrateTarget?: { id: string; ms: number }) => {
      matchRef.current = next;
      setMatch(next);
      broadcastAll(next, vibrateTarget);
    },
    [broadcastAll],
  );

  // Core Shot Execution (Human, Timeout, or Admiral Bot)
  const executeShot = useCallback(
    (shooterSide: 'p1' | 'p2', row: number, col: number) => {
      const st = matchRef.current;
      if (st.phase !== 'battle' || st.activeTurn !== shooterSide) return;

      const targetSide: 'p1' | 'p2' = shooterSide === 'p1' ? 'p2' : 'p1';
      const defenderShips = targetSide === 'p1' ? st.p1Ships : st.p2Ships;
      const existingShots = targetSide === 'p1' ? st.shotsAtP1 : st.shotsAtP2;
      const seq = st.lastEventSeq + 1;

      const res = resolveShot(defenderShips, existingShots, row, col, seq);
      if (!res.valid || !res.shot) return;

      const shooterName = shooterSide === 'p1' ? st.p1Name : st.p2Name;
      const defenderName = targetSide === 'p1' ? st.p1Name : st.p2Name;

      // Launch missile animation across TV war table!
      fleetAudio.playLaunch();
      if (missileTimerRef.current) window.clearTimeout(missileTimerRef.current);
      setMissile({
        id: seq,
        fromSide: shooterSide,
        toSide: targetSide,
        row,
        col,
        hit: res.hit,
      });
      missileTimerRef.current = window.setTimeout(() => {
        setMissile(null);
        if (res.sunkShip) {
          fleetAudio.playShipSunk();
          setShakeSide(targetSide);
          window.setTimeout(() => setShakeSide(null), 420);
        } else if (res.hit) {
          fleetAudio.playExplosion();
          setShakeSide(targetSide);
          window.setTimeout(() => setShakeSide(null), 260);
        } else {
          fleetAudio.playSplash();
        }
      }, 280);

      const nextShotsAtP1 = targetSide === 'p1' ? [...st.shotsAtP1, res.shot] : st.shotsAtP1;
      const nextShotsAtP2 = targetSide === 'p2' ? [...st.shotsAtP2, res.shot] : st.shotsAtP2;
      const nextP1Ships = targetSide === 'p1' ? res.updatedShips : st.p1Ships;
      const nextP2Ships = targetSide === 'p2' ? res.updatedShips : st.p2Ships;

      const nextP1Shots = shooterSide === 'p1' ? st.p1Shots + 1 : st.p1Shots;
      const nextP2Shots = shooterSide === 'p2' ? st.p2Shots + 1 : st.p2Shots;
      const nextP1Hits = shooterSide === 'p1' && res.hit ? st.p1Hits + 1 : st.p1Hits;
      const nextP2Hits = shooterSide === 'p2' && res.hit ? st.p2Hits + 1 : st.p2Hits;

      const nextP1Streak =
        shooterSide === 'p1' ? (res.hit ? st.p1Streak + 1 : 0) : st.p1Streak;
      const nextP2Streak =
        shooterSide === 'p2' ? (res.hit ? st.p2Streak + 1 : 0) : st.p2Streak;

      const nextP1Best = Math.max(st.p1BestStreak, nextP1Streak);
      const nextP2Best = Math.max(st.p2BestStreak, nextP2Streak);

      let nextPhase: FleetPhase = 'battle';
      let nextTurn: 'p1' | 'p2' = res.hit ? shooterSide : targetSide;
      let statusText = '';
      let statusTone: FleetMatchState['statusTone'] = 'neutral';
      let eventKind: FleetMatchState['lastEventKind'] = res.hit ? 'hit' : 'miss';
      let winnerSide: 'p1' | 'p2' | undefined;

      if (res.allSunk) {
        nextPhase = 'victory';
        winnerSide = shooterSide;
        statusText = `🏆 ${shooterName} sank the entire enemy fleet!`;
        statusTone = 'win';
        eventKind = 'sunk';
        window.setTimeout(() => fleetAudio.playVictory(), 420);
      } else if (res.sunkShip) {
        statusText = `💥 ${shooterName} sank ${defenderName}'s ${res.sunkShip.name}! ${shooterName} attacks again!`;
        statusTone = 'sunk';
        eventKind = 'sunk';
      } else if (res.hit) {
        const curStreak = shooterSide === 'p1' ? nextP1Streak : nextP2Streak;
        statusText =
          curStreak >= 3
            ? `🔥 ${curStreak}× STREAK! ${shooterName} hit a ship and attacks again!`
            : `${shooterName} hit a ship! ${shooterName} can attack again.`;
        statusTone = 'hit';
      } else {
        statusText = `${shooterName} missed. It's ${defenderName}'s turn.`;
        statusTone = 'miss';
      }

      const nextState: FleetMatchState = {
        ...st,
        phase: nextPhase,
        p1Ships: nextP1Ships,
        p2Ships: nextP2Ships,
        shotsAtP1: nextShotsAtP1,
        shotsAtP2: nextShotsAtP2,
        p1Hits: nextP1Hits,
        p1Shots: nextP1Shots,
        p1Streak: nextP1Streak,
        p1BestStreak: nextP1Best,
        p2Hits: nextP2Hits,
        p2Shots: nextP2Shots,
        p2Streak: nextP2Streak,
        p2BestStreak: nextP2Best,
        activeTurn: nextTurn,
        timerSec: TURN_SECONDS,
        maxTimerSec: TURN_SECONDS,
        statusText,
        statusTone,
        lastEventSeq: seq,
        lastEventKind: eventKind,
        winnerSide,
      };

      const defenderId = targetSide === 'p1' ? st.p1Id : st.p2Id;
      commitState(
        nextState,
        res.hit ? { id: defenderId, ms: res.sunkShip ? 80 : 35 } : undefined,
      );
    },
    [commitState],
  );

  // Subscribe to Phone Inputs
  useEffect(() => {
    return subscribeInputs((playerId, payload) => {
      if (payload.gameId !== 'santai-fleet') return;
      const input = payload as SantaiFleetInput;
      const st = matchRef.current;

      if (input.action === 'cheer') {
        const sender = roomPlayersRef.current.find((p) => p.id === playerId);
        const toast: CheerToast = {
          id: Date.now() + Math.random(),
          from: sender?.name ?? 'Spectator',
          label: CHEER_LABELS[input.cheerId] ?? '⚓ CHEER!',
        };
        setCheers((prev) => [...prev.slice(-3), toast]);
        window.setTimeout(() => {
          setCheers((prev) => prev.filter((c) => c.id !== toast.id));
        }, 2800);
        return;
      }

      const side: 'p1' | 'p2' | null =
        playerId === st.p1Id ? 'p1' : playerId === st.p2Id ? 'p2' : null;
      if (!side) return;

      if (input.action === 'place-ships' && st.phase === 'setup') {
        if (!validateFleetPlacement(input.ships, st.mode)) return;
        const cleanShips = input.ships.map((s) => ({ ...s, sunk: false }));
        const nextP1Ships = side === 'p1' ? cleanShips : st.p1Ships;
        const nextP2Ships = side === 'p2' ? cleanShips : st.p2Ships;
        const nextP1Ready = side === 'p1' ? input.ready : st.p1Ready;
        const nextP2Ready = side === 'p2' ? input.ready : st.p2Ready;

        if (input.ready) fleetAudio.playSonarPing();

        if (nextP1Ready && nextP2Ready) {
          commitState({
            ...st,
            phase: 'battle',
            p1Ships: nextP1Ships,
            p2Ships: nextP2Ships,
            p1Ready: true,
            p2Ready: true,
            activeTurn: 'p1',
            timerSec: TURN_SECONDS,
            maxTimerSec: TURN_SECONDS,
            statusText: `⚓ Battle stations! It's ${st.p1Name}'s turn to fire.`,
            statusTone: 'neutral',
            lastEventSeq: st.lastEventSeq + 1,
            lastEventKind: 'turn',
          });
        } else {
          const waitingName = !nextP1Ready ? st.p1Name : st.p2Name;
          commitState({
            ...st,
            p1Ships: nextP1Ships,
            p2Ships: nextP2Ships,
            p1Ready: nextP1Ready,
            p2Ready: nextP2Ready,
            statusText: `Waiting for ${waitingName} to lock in their fleet...`,
            statusTone: 'neutral',
          });
        }
        return;
      }

      if (input.action === 'fire' && st.phase === 'battle') {
        executeShot(side, input.row, input.col);
      }
    });
  }, [subscribeInputs, commitState, executeShot]);

  // 1-Second Setup & Turn Countdown Timer
  useEffect(() => {
    const iv = window.setInterval(() => {
      const st = matchRef.current;
      if (st.phase === 'victory') return;

      if (st.timerSec > 1) {
        commitState({ ...st, timerSec: st.timerSec - 1 });
        return;
      }

      // Timer expired!
      if (st.phase === 'setup') {
        fleetAudio.playSonarPing();
        commitState({
          ...st,
          phase: 'battle',
          p1Ready: true,
          p2Ready: true,
          activeTurn: 'p1',
          timerSec: TURN_SECONDS,
          maxTimerSec: TURN_SECONDS,
          statusText: `⏱️ Setup complete! It's ${st.p1Name}'s turn to fire.`,
          statusTone: 'neutral',
          lastEventSeq: st.lastEventSeq + 1,
          lastEventKind: 'turn',
        });
      } else if (st.phase === 'battle') {
        const shots = st.activeTurn === 'p1' ? st.shotsAtP2 : st.shotsAtP1;
        const cell = pickRandomOpenCell(shots);
        executeShot(st.activeTurn, cell.row, cell.col);
      }
    }, 1000);

    return () => window.clearInterval(iv);
  }, [commitState, executeShot]);

  // Smart Admiral Bot Turn Runner (fires smoothly after 900ms think time!)
  useEffect(() => {
    if (botTimerRef.current) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    if (match.phase === 'battle' && match.p2IsBot && match.activeTurn === 'p2') {
      botTimerRef.current = window.setTimeout(() => {
        const st = matchRef.current;
        if (st.phase !== 'battle' || !st.p2IsBot || st.activeTurn !== 'p2') return;
        const revealedP1Sunk = st.p1Ships.filter((s) => s.sunk);
        const target = pickBotTarget(st.shotsAtP1, revealedP1Sunk);
        executeShot('p2', target.row, target.col);
      }, 920);
    }
    return () => {
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, [match.phase, match.p2IsBot, match.activeTurn, match.lastEventSeq, executeShot]);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (missileTimerRef.current) window.clearTimeout(missileTimerRef.current);
      if (botTimerRef.current) window.clearTimeout(botTimerRef.current);
    };
  }, []);

  const handleModeSwitch = (nextMode: FleetMode) => {
    if (match.phase !== 'setup' || match.mode === nextMode) return;
    fleetAudio.playSonarPing();
    commitState(buildInitialState(room.players, nextMode));
  };

  const handleRematch = (swapChallenger = false) => {
    finishedReportedRef.current = false;
    let p1Idx = 0;
    let p2Idx = 1;
    if (swapChallenger && room.players.length > 2) {
      const winnerIdx = room.players.findIndex(
        (p) => p.id === (match.winnerSide === 'p2' ? match.p2Id : match.p1Id),
      );
      p1Idx = winnerIdx >= 0 ? winnerIdx : 0;
      const nextChallenger = room.players.findIndex(
        (p, idx) => idx !== p1Idx && p.id !== match.p1Id && p.id !== match.p2Id,
      );
      p2Idx = nextChallenger >= 0 ? nextChallenger : (p1Idx + 1) % room.players.length;
    }
    fleetAudio.playSonarPing();
    commitState(buildInitialState(room.players, match.mode, p1Idx, p2Idx));
  };

  const handleFinishToPodium = () => {
    if (finishedReportedRef.current) return;
    finishedReportedRef.current = true;
    const scores: Record<string, { points: number; badge?: string }> = {};
    for (const pl of room.players) {
      if (pl.id === match.p1Id) {
        scores[pl.id] = {
          points: (match.winnerSide === 'p1' ? 100 : 35) + match.p1Hits * 3,
          badge: match.winnerSide === 'p1' ? '⚓ Fleet Admiral' : '🚢 Captain',
        };
      } else if (pl.id === match.p2Id) {
        scores[pl.id] = {
          points: (match.winnerSide === 'p2' ? 100 : 35) + match.p2Hits * 3,
          badge: match.winnerSide === 'p2' ? '⚓ Fleet Admiral' : '🚢 Captain',
        };
      } else {
        scores[pl.id] = { points: 15, badge: '📡 Lookout' };
      }
    }
    onFinishRound({
      gameId: 'santai-fleet',
      headline: match.statusText,
      scores,
    });
  };

  const p1TimerPct =
    match.phase === 'setup'
      ? (match.timerSec / match.maxTimerSec) * 100
      : match.activeTurn === 'p1'
        ? (match.timerSec / match.maxTimerSec) * 100
        : 0;

  const p2TimerPct =
    match.phase === 'setup'
      ? (match.timerSec / match.maxTimerSec) * 100
      : match.activeTurn === 'p2'
        ? (match.timerSec / match.maxTimerSec) * 100
        : 0;

  return (
    <div className="relative w-full h-full min-h-[540px] flex flex-col text-white overflow-hidden select-none rounded-2xl border-[3px] border-[#0F172A]">
      <PlatoOceanBackdrop />

      {/* ─── TOP PLATO VERSUS HEADER ─── */}
      <div className="relative z-20 flex items-center justify-between gap-4 px-5 py-3 bg-slate-950/35 backdrop-blur-xs border-b border-white/15">
        {/* Left: Player 1 */}
        <div className="flex items-center gap-3 min-w-[210px]">
          <div
            className={`w-11 h-11 rounded-full border-[3px] flex items-center justify-center font-display font-black text-lg shadow-lg ${
              match.phase === 'battle' && match.activeTurn === 'p1'
                ? 'border-[#FACC15] ring-4 ring-[#FACC15]/35 scale-105'
                : 'border-white/70'
            }`}
            style={{ backgroundColor: match.p1Color }}
          >
            {match.p1Name.slice(0, 1).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#4ADE80]" />
              <span className="font-display font-black text-base truncate">{match.p1Name}</span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <div className="w-24 h-2.5 rounded-full bg-slate-900/80 border border-white/25 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#FACC15] to-[#FDE047] transition-all duration-700"
                  style={{ width: `${Math.max(0, Math.min(100, p1TimerPct))}%` }}
                />
              </div>
              <span className="text-[11px] font-extrabold text-sky-100">
                🚢 {p1Summary.shipsRemaining}/{p1Summary.totalShips}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Mode Switcher (in Setup) OR Status Banner */}
        <div className="flex-1 flex flex-col items-center justify-center text-center px-2">
          {match.phase === 'setup' ? (
            <div className="flex items-center gap-2 bg-slate-950/55 border border-white/20 rounded-full p-1">
              <button
                type="button"
                onClick={() => handleModeSwitch('plato')}
                className={`px-3.5 py-1 rounded-full text-xs font-black transition cursor-pointer ${
                  match.mode === 'plato'
                    ? 'bg-[#84CC16] text-[#0F172A] shadow'
                    : 'text-sky-100 hover:bg-white/10'
                }`}
              >
                ⚓ Plato 6-Ship (2×5 Carrier)
              </button>
              <button
                type="button"
                onClick={() => handleModeSwitch('classic')}
                className={`px-3.5 py-1 rounded-full text-xs font-black transition cursor-pointer ${
                  match.mode === 'classic'
                    ? 'bg-[#38BDF8] text-[#0F172A] shadow'
                    : 'text-sky-100 hover:bg-white/10'
                }`}
              >
                🚢 Classic 5-Ship
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="font-display text-xs font-black uppercase tracking-widest text-sky-200">
                ⚓ SANTAI FLEET
              </span>
              <span className="px-2 py-0.5 rounded-full bg-slate-900/65 border border-white/20 text-[11px] font-black text-[#FDE047]">
                {match.phase === 'victory' ? 'MATCH COMPLETE' : `⏱ ${match.timerSec}s`}
              </span>
            </div>
          )}
          <div
            className={`mt-1 font-display font-black text-sm sm:text-base drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)] ${
              match.statusTone === 'sunk'
                ? 'text-[#FDE047]'
                : match.statusTone === 'hit'
                  ? 'text-[#FCA5A5]'
                  : match.statusTone === 'win'
                    ? 'text-[#4ADE80]'
                    : 'text-white'
            }`}
          >
            {match.statusText}
          </div>
        </div>

        {/* Right: Player 2 / Admiral Bot */}
        <div className="flex items-center justify-end gap-3 min-w-[210px]">
          <div className="flex-1 min-w-0 text-right">
            <div className="flex items-center justify-end gap-1.5">
              <span className="font-display font-black text-base truncate">
                {match.p2IsBot ? '🤖 ' : ''}
                {match.p2Name}
              </span>
              <span className="w-2 h-2 rounded-full bg-[#4ADE80]" />
            </div>
            <div className="mt-1 flex items-center justify-end gap-2">
              <span className="text-[11px] font-extrabold text-sky-100">
                🚢 {p2Summary.shipsRemaining}/{p2Summary.totalShips}
              </span>
              <div className="w-24 h-2.5 rounded-full bg-slate-900/80 border border-white/25 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#FACC15] to-[#FDE047] transition-all duration-700 ml-auto"
                  style={{ width: `${Math.max(0, Math.min(100, p2TimerPct))}%` }}
                />
              </div>
            </div>
          </div>
          <div
            className={`w-11 h-11 rounded-full border-[3px] flex items-center justify-center font-display font-black text-lg shadow-lg ${
              match.phase === 'battle' && match.activeTurn === 'p2'
                ? 'border-[#FACC15] ring-4 ring-[#FACC15]/35 scale-105'
                : 'border-white/70'
            }`}
            style={{ backgroundColor: match.p2Color }}
          >
            {match.p2IsBot ? '🤖' : match.p2Name.slice(0, 1).toUpperCase()}
          </div>
        </div>
      </div>

      {/* ─── MAIN SIDE-BY-SIDE FOG-OF-WAR OCEAN WAR TABLE ─── */}
      <div className="relative z-10 flex-1 grid grid-cols-2 gap-6 px-6 py-4 items-center min-h-0">
        {/* LEFT SEA: Player 1's Ocean (P2 attacks here) */}
        <TvOceanBoard
          ownerName={match.p1Name}
          isUnderFire={match.phase === 'battle' && match.activeTurn === 'p2'}
          isSetup={match.phase === 'setup'}
          isReady={match.p1Ready}
          ships={match.p1Ships}
          revealAllShips={match.phase === 'victory'}
          shots={match.shotsAtP1}
          latestSeq={match.lastEventSeq}
          shaking={shakeSide === 'p1'}
        />

        {/* RIGHT SEA: Player 2's Ocean (P1 attacks here) */}
        <TvOceanBoard
          ownerName={match.p2Name}
          isUnderFire={match.phase === 'battle' && match.activeTurn === 'p1'}
          isSetup={match.phase === 'setup'}
          isReady={match.p2Ready}
          ships={match.p2Ships}
          revealAllShips={match.phase === 'victory'}
          shots={match.shotsAtP2}
          latestSeq={match.lastEventSeq}
          shaking={shakeSide === 'p2'}
        />

        {/* Animated Glowing Missile Arc across the TV Ocean! */}
        {missile && (
          <svg
            viewBox="0 0 1000 500"
            className="pointer-events-none absolute inset-0 w-full h-full z-30"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="missileTrail" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(250,204,21,0)" />
                <stop offset="100%" stopColor={missile.hit ? '#EF4444' : '#38BDF8'} />
              </linearGradient>
            </defs>
            {(() => {
              const startX = missile.fromSide === 'p1' ? 250 : 750;
              const endX =
                (missile.toSide === 'p1' ? 60 : 540) + (missile.col + 0.5) * 40;
              const endY = 65 + (missile.row + 0.5) * 37;
              const ctrlX = (startX + endX) * 0.5;
              const ctrlY = Math.min(startX, endY) * 0.15;
              return (
                <g>
                  <path
                    d={`M ${startX} 250 Q ${ctrlX} ${ctrlY} ${endX} ${endY}`}
                    fill="none"
                    stroke="url(#missileTrail)"
                    strokeWidth="6"
                    strokeDasharray="14 8"
                    strokeLinecap="round"
                  />
                  <circle
                    cx={endX}
                    cy={endY}
                    r="16"
                    fill={missile.hit ? 'rgba(239,68,68,0.55)' : 'rgba(56,189,248,0.55)'}
                    stroke="#FEF08A"
                    strokeWidth="4"
                  />
                </g>
              );
            })()}
          </svg>
        )}

        {/* Spectator Cheer Toasts */}
        {cheers.length > 0 && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5">
            {cheers.map((c) => (
              <div
                key={c.id}
                className="px-4 py-1.5 rounded-full bg-slate-950/85 border-2 border-[#38BDF8] text-xs font-black text-white shadow-xl animate-pop"
              >
                <span className="text-[#FDE047]">{c.from}:</span> {c.label}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── VICTORY ACTION BAR (Full Fleets Revealed Above!) ─── */}
      {match.phase === 'victory' && (
        <div className="relative z-30 flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-slate-950/85 border-t-2 border-[#FACC15]">
          <div className="flex items-center gap-4 text-xs sm:text-sm font-bold">
            <span className="font-display font-black text-base text-[#FDE047]">
              🏆 {match.winnerSide === 'p1' ? match.p1Name : match.p2Name} WINS!
            </span>
            <span className="text-sky-200">
              {match.p1Name}: {match.p1Shots > 0 ? Math.round((match.p1Hits / match.p1Shots) * 100) : 0}% acc · Best Streak {match.p1BestStreak}
            </span>
            <span className="text-amber-200">
              {match.p2Name}: {match.p2Shots > 0 ? Math.round((match.p2Hits / match.p2Shots) * 100) : 0}% acc · Best Streak {match.p2BestStreak}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleRematch(false)}
              className="neo-btn bg-[#84CC16] text-[#0F172A] px-4 py-1.5 text-xs font-black cursor-pointer"
            >
              🔄 Rematch
            </button>
            {room.players.length > 2 && (
              <button
                type="button"
                onClick={() => handleRematch(true)}
                className="neo-btn bg-[#38BDF8] text-[#0F172A] px-4 py-1.5 text-xs font-black cursor-pointer"
              >
                ⚔️ Next Challenger
              </button>
            )}
            <button
              type="button"
              onClick={handleFinishToPodium}
              className="neo-btn bg-[#FFC83D] text-[#0F172A] px-4 py-1.5 text-xs font-black cursor-pointer"
            >
              🏆 Award Points
            </button>
            <button
              type="button"
              onClick={onExitToLobby}
              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-white/20 text-xs font-bold text-slate-200 cursor-pointer"
            >
              Lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function TvOceanBoard({
  ownerName,
  isUnderFire,
  isSetup,
  isReady,
  ships,
  revealAllShips,
  shots,
  latestSeq,
  shaking,
}: {
  ownerName: string;
  isUnderFire: boolean;
  isSetup: boolean;
  isReady: boolean;
  ships: FleetPlacedShip[];
  revealAllShips: boolean;
  shots: FleetShot[];
  latestSeq: number;
  shaking: boolean;
}) {
  const shotByKey = useMemo(() => {
    const m = new Map<string, FleetShot>();
    for (const s of shots) m.set(`${s.row},${s.col}`, s);
    return m;
  }, [shots]);

  // Strict Fog-of-War: NEVER show un-hit ships during battle on the TV!
  const visibleShips = revealAllShips ? ships : ships.filter((s) => s.sunk);

  return (
    <div
      className={`flex flex-col items-center gap-2 transition-transform ${
        shaking ? 'translate-x-1 -translate-y-0.5' : ''
      }`}
    >
      {/* Sea Label */}
      <div className="flex items-center justify-between w-full max-w-[400px] px-1">
        <span className="font-display font-black text-xs uppercase tracking-wider text-sky-100 drop-shadow">
          {ownerName}&apos;s Fleet
        </span>
        {isUnderFire && (
          <span className="px-2 py-0.5 rounded-full bg-red-500/85 text-[10px] font-black text-white animate-pulse">
            🎯 TARGET ZONE
          </span>
        )}
      </div>

      {/* 10x10 Plato Translucent Ocean Grid */}
      <div
        className={`relative w-full max-w-[400px] aspect-square rounded-lg border-2 overflow-hidden shadow-[0_12px_28px_rgba(4,20,40,0.45)] ${
          isUnderFire ? 'border-[#FACC15] ring-4 ring-[#FACC15]/30' : 'border-white/45'
        }`}
        style={{ backgroundColor: 'rgba(14, 92, 145, 0.34)' }}
      >
        {/* Grid Cells */}
        <div className="grid grid-cols-10 grid-rows-10 w-full h-full">
          {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
            const r = Math.floor(idx / GRID_SIZE);
            const c = idx % GRID_SIZE;
            const shot = shotByKey.get(`${r},${c}`);
            return (
              <div
                key={idx}
                className="relative border-[0.5px] border-white/28 flex items-center justify-center"
              >
                {shot && !shot.hit && <MissXMarker fresh={shot.seq === latestSeq} />}
              </div>
            );
          })}
        </div>

        {/* Sunk Ships (or All Ships on Victory Reveal!) */}
        <div className="pointer-events-none absolute inset-0">
          {visibleShips.map((ship) => (
            <div
              key={ship.id}
              className="absolute p-[2px]"
              style={{
                left: `${ship.col * 10}%`,
                top: `${ship.row * 10}%`,
                width: `${ship.width * 10}%`,
                height: `${ship.height * 10}%`,
              }}
            >
              <WarshipSprite kind={ship.kind} rotated={ship.rotated} sunk={ship.sunk} />
            </div>
          ))}
        </div>

        {/* Hit Blast Rings & Smoke drawn ON TOP of revealed ships (exact Plato look!) */}
        <div className="pointer-events-none absolute inset-0 grid grid-cols-10 grid-rows-10">
          {Array.from({ length: GRID_SIZE * GRID_SIZE }).map((_, idx) => {
            const r = Math.floor(idx / GRID_SIZE);
            const c = idx % GRID_SIZE;
            const shot = shotByKey.get(`${r},${c}`);
            return (
              <div key={idx} className="relative flex items-center justify-center">
                {shot?.hit && <HitBlastMarker fresh={shot.seq === latestSeq} />}
              </div>
            );
          })}
        </div>

        {/* Setup Phase Radar Overlay (keeps placements 100% secret!) */}
        {isSetup && (
          <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 p-4 text-center">
            <div
              className={`w-16 h-16 rounded-full border-4 flex items-center justify-center text-3xl ${
                isReady
                  ? 'border-[#84CC16] bg-[#84CC16]/20'
                  : 'border-[#38BDF8] bg-[#38BDF8]/15 animate-pulse'
              }`}
            >
              {isReady ? '✅' : '📡'}
            </div>
            <div className="font-display font-black text-lg text-white">
              {isReady ? 'FLEET READY!' : 'Deploying Secret Fleet...'}
            </div>
            <p className="text-xs font-bold text-sky-200 max-w-[240px]">
              {isReady
                ? 'Positions locked under Fog of War.'
                : 'Arrange & rotate ships privately on your phone.'}
            </p>
          </div>
        )}
      </div>

      {/* Fleet Status Roster Strip (shows afloat vs sunk ships without leaking coordinates!) */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-[400px]">
        {ships.map((s) => (
          <MiniShipPill key={s.id} ship={s} />
        ))}
      </div>
    </div>
  );
}
