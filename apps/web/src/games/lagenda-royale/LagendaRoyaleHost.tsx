import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type {
  LagendaArenaId,
  LagendaPhase,
  LagendaRoyalePhoneState,
  Player,
} from '@bilik-santai/shared';
import type { HostGameProps } from '../types';
import {
  ARENA_LIST,
  ARENA_THEMES,
  LAGENDA_CARDS,
  LAGENDA_CARDS_BY_ID,
  MUSIM_LABELS,
  QUICK_DECK_P1,
  QUICK_DECK_P2,
  SNAKE_DRAFT_TURNS,
  toCardSummary,
} from './lagendaData';
import {
  clearPreviewCursor,
  createMatchState,
  deployCard,
  getMvpCard,
  getUnlockedEnemyLanes,
  pickBotDraftCard,
  setPreviewCursor,
  stepMatchFrame,
  type LagendaMatchState,
  type TeamSide,
} from './lagendaEngine';
import { LagendaRoyaleScene } from './LagendaRoyaleScene';
import { lagendaSfx } from './lagendaSfx';

interface CheerBubble {
  id: number;
  playerName: string;
  label: string;
  xPct: number;
}

interface DraftState {
  pickIndex: number;
  pickedBy: Record<string, TeamSide>;
  p1Deck: string[];
  p2Deck: string[];
  timerSec: number;
}

function formatClock(totalFrames: number): string {
  const secs = Math.max(0, Math.ceil(totalFrames / 60));
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function LagendaRoyaleHost({
  room,
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<LagendaRoyaleScene | null>(null);

  // Active duelists (supports Winner-Stays-On rotation!)
  const [p1Id, setP1Id] = useState<string>(() => room.players[0]?.id ?? 'host-p1');
  const [p2Id, setP2Id] = useState<string | null>(() => room.players[1]?.id ?? null);
  const [challengerQueue, setChallengerQueue] = useState<string[]>([]);

  const [selectedArenaChoice, setSelectedArenaChoice] = useState<
    LagendaArenaId | 'random'
  >('kampung-nelayan');
  const [activeArenaId, setActiveArenaId] = useState<LagendaArenaId>('kampung-nelayan');
  const [useSnakeDraft, setUseSnakeDraft] = useState(true);
  const [phase, setPhase] = useState<LagendaPhase>('setup');
  const [muted, setMuted] = useState(false);
  const [cheers, setCheers] = useState<CheerBubble[]>([]);
  const [desktopSlot, setDesktopSlot] = useState<number | null>(null);

  const [draft, setDraft] = useState<DraftState>({
    pickIndex: 0,
    pickedBy: {},
    p1Deck: [],
    p2Deck: [],
    timerSec: 3.5,
  });

  // Live HUD mirror (updated at ~10Hz so React never slows the 60FPS WebGL loop)
  const [hud, setHud] = useState({
    p1Crowns: 0,
    p2Crowns: 0,
    clock: '3:00',
    isOvertime: false,
    rateLabel: '1×' as '1×' | '2×' | '3×',
    musim: 'none' as LagendaMatchState['musim'],
    musimWarning: null as string | null,
    p1Semangat: 5,
    p2Semangat: 5,
    p1Hand: QUICK_DECK_P1.slice(0, 4),
    p2Hand: QUICK_DECK_P2.slice(0, 4),
    winner: null as LagendaMatchState['winner'],
    winReason: null as string | null,
    p1Damage: 0,
    p2Damage: 0,
    p1Mvp: LAGENDA_CARDS[0],
    p2Mvp: LAGENDA_CARDS[1],
  });

  const matchRef = useRef<LagendaMatchState>(
    createMatchState('kampung-nelayan', QUICK_DECK_P1, QUICK_DECK_P2),
  );
  const phaseRef = useRef<LagendaPhase>(phase);
  const draftRef = useRef<DraftState>(draft);
  const queueRef = useRef<string[]>(challengerQueue);
  const cheerIdRef = useRef(1);

  phaseRef.current = phase;
  draftRef.current = draft;
  queueRef.current = challengerQueue;

  const p1Player: Player | undefined = useMemo(
    () => room.players.find((p) => p.id === p1Id) ?? room.players[0],
    [room.players, p1Id],
  );
  const p2Player: Player | undefined = useMemo(
    () => (p2Id ? room.players.find((p) => p.id === p2Id) : undefined),
    [room.players, p2Id],
  );

  const p1Name = p1Player?.name ?? 'Harimau P1';
  const p2Name = p2Player?.name ?? 'Helang AI Bot';
  const p2IsBot = !p2Player || p2Player.isBot;
  const p1IsBot = Boolean(p1Player?.isBot);

  const p1IdActual = p1Player?.id ?? 'bot-p1';
  const p2IdActual = p2Player?.id ?? 'bot-p2';

  // Keep p1/p2 synced if new players join while still in setup
  useEffect(() => {
    if (phase !== 'setup') return;
    if (room.players[0] && room.players[0].id !== p1Id) {
      setP1Id(room.players[0].id);
    }
    if (room.players[1] && !p2Id) {
      setP2Id(room.players[1].id);
    }
  }, [room.players, phase, p1Id, p2Id]);

  // Mount & rebuild Three.js 2.5D Diorama whenever activeArenaId changes
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const scene = new LagendaRoyaleScene(host, activeArenaId);
    sceneRef.current = scene;
    // Initial preview render
    scene.syncAndRender(matchRef.current);
    return () => {
      scene.dispose();
      if (sceneRef.current === scene) sceneRef.current = null;
    };
  }, [activeArenaId]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    lagendaSfx.setMuted(next);
  };

  const pushCheerBubble = useCallback(
    (playerName: string, kind: 'kompang' | 'horn' | 'fire' | 'clap') => {
      lagendaSfx.cheer(kind);
      const labels: Record<typeof kind, string> = {
        kompang: '🥁 KOMPANG!',
        horn: '📯 HON GEMPAK!',
        fire: '🔥 MANTAP!',
        clap: '👏 PADU!',
      };
      const id = cheerIdRef.current++;
      setCheers((prev) => [
        ...prev.slice(-6),
        { id, playerName, label: labels[kind], xPct: 14 + Math.random() * 72 },
      ]);
      window.setTimeout(() => {
        setCheers((prev) => prev.filter((c) => c.id !== id));
      }, 2200);
    },
    [],
  );

  const broadcastPhoneStates = useCallback(
    (toast?: string, vibrate?: number) => {
      const st = matchRef.current;
      const curPhase = phaseRef.current;
      const curDraft = draftRef.current;
      const arenaMeta = ARENA_THEMES[st.arenaId];
      const framesLeft = st.isOvertime
        ? st.overtimeFramesLeft
        : st.regulationFramesLeft;
      const rateLabel: '1×' | '2×' | '3×' = st.isOvertime
        ? '3×'
        : st.regulationFramesLeft <= 60 * 60
          ? '2×'
          : '1×';

      const activeDraftTeam =
        SNAKE_DRAFT_TURNS[curDraft.pickIndex] ?? 'p1';
      let picksLeftInTurn = 0;
      for (let i = curDraft.pickIndex; i < SNAKE_DRAFT_TURNS.length; i++) {
        if (SNAKE_DRAFT_TURNS[i] === activeDraftTeam) picksLeftInTurn++;
        else break;
      }

      const poolView = LAGENDA_CARDS.map((c) => ({
        ...toCardSummary(c),
        pickedBy: curDraft.pickedBy[c.id] ?? null,
      }));

      for (const player of room.players) {
        if (player.isBot) continue;
        const role: 'p1' | 'p2' | 'spectator' =
          player.id === p1IdActual
            ? 'p1'
            : player.id === p2IdActual
              ? 'p2'
              : 'spectator';
        const teamSide: TeamSide = role === 'p2' ? 'p2' : 'p1';
        const deck = st.decks[teamSide];
        const unlocked = getUnlockedEnemyLanes(st, teamSide);
        const qIdx = queueRef.current.indexOf(player.id);

        const payload: LagendaRoyalePhoneState = {
          gameId: 'lagenda-royale',
          phase: curPhase,
          role,
          arenaId: st.arenaId,
          arenaName: arenaMeta.name,
          p1Name,
          p2Name,
          p1Crowns: st.p1Crowns,
          p2Crowns: st.p2Crowns,
          secondsLeft: Math.max(0, Math.ceil(framesLeft / 60)),
          isOvertime: st.isOvertime,
          semangatRateLabel: rateLabel,
          musim: st.musim,
          musimLabel: MUSIM_LABELS[st.musim],
          semangat: Math.round(deck.semangat * 10) / 10,
          hand: deck.hand
            .map((id) => LAGENDA_CARDS_BY_ID[id])
            .filter(Boolean)
            .map(toCardSummary),
          nextCard: deck.queue[0] && LAGENDA_CARDS_BY_ID[deck.queue[0]]
            ? toCardSummary(LAGENDA_CARDS_BY_ID[deck.queue[0]])
            : null,
          unlockedEnemyTop: unlocked.top,
          unlockedEnemyBot: unlocked.bot,
          draft:
            curPhase === 'draft'
              ? {
                  isMyTurn: role === activeDraftTeam,
                  activeTeam: activeDraftTeam,
                  picksLeftInTurn,
                  timerSec: Math.max(0, Math.ceil(curDraft.timerSec)),
                  pool: poolView,
                  myDeckCount:
                    role === 'p2'
                      ? curDraft.p2Deck.length
                      : curDraft.p1Deck.length,
                  oppDeckCount:
                    role === 'p2'
                      ? curDraft.p1Deck.length
                      : curDraft.p2Deck.length,
                }
              : undefined,
          inQueue: qIdx !== -1,
          queuePosition: qIdx !== -1 ? qIdx + 1 : null,
          winnerSide: st.winner,
          winnerName:
            st.winner === 'p1'
              ? p1Name
              : st.winner === 'p2'
                ? p2Name
                : st.winner === 'draw'
                  ? 'Draw'
                  : null,
          toast,
          vibrate,
        };
        onSendPhoneState(payload, player.id);
      }
    },
    [room.players, p1IdActual, p2IdActual, p1Name, p2Name, onSendPhoneState],
  );

  const launchBattle = useCallback(
    (arenaId: LagendaArenaId, p1Deck: string[], p2Deck: string[]) => {
      matchRef.current = createMatchState(arenaId, p1Deck, p2Deck);
      phaseRef.current = 'battle';
      setPhase('battle');
      lagendaSfx.kompangFanfare();
      broadcastPhoneStates('⚔️ PERTARUNGAN BERMULA!', 40);
    },
    [broadcastPhoneStates],
  );

  const handleStartFromSetup = () => {
    const chosenArena: LagendaArenaId =
      selectedArenaChoice === 'random'
        ? ARENA_LIST[Math.floor(Math.random() * ARENA_LIST.length)].id
        : selectedArenaChoice;
    setActiveArenaId(chosenArena);

    if (useSnakeDraft) {
      const freshDraft: DraftState = {
        pickIndex: 0,
        pickedBy: {},
        p1Deck: [],
        p2Deck: [],
        timerSec: 4,
      };
      draftRef.current = freshDraft;
      setDraft(freshDraft);
      phaseRef.current = 'draft';
      setPhase('draft');
      matchRef.current = createMatchState(chosenArena, QUICK_DECK_P1, QUICK_DECK_P2);
      lagendaSfx.draftPick();
      broadcastPhoneStates('🏮 Sesi Undian Pasar Malam!', 25);
    } else {
      launchBattle(chosenArena, QUICK_DECK_P1, QUICK_DECK_P2);
    }
  };

  const commitDraftPick = useCallback(
    (cardId: string, expectedTeam?: TeamSide) => {
      if (phaseRef.current !== 'draft') return;
      const cur = draftRef.current;
      if (cur.pickIndex >= SNAKE_DRAFT_TURNS.length) return;
      const activeTeam = SNAKE_DRAFT_TURNS[cur.pickIndex];
      if (expectedTeam && expectedTeam !== activeTeam) return;
      if (cur.pickedBy[cardId]) return;

      const nextPickedBy = { ...cur.pickedBy, [cardId]: activeTeam };
      const nextP1 =
        activeTeam === 'p1' ? [...cur.p1Deck, cardId] : cur.p1Deck;
      const nextP2 =
        activeTeam === 'p2' ? [...cur.p2Deck, cardId] : cur.p2Deck;
      const nextIdx = cur.pickIndex + 1;

      lagendaSfx.draftPick();

      if (nextIdx >= SNAKE_DRAFT_TURNS.length) {
        const finished: DraftState = {
          pickIndex: nextIdx,
          pickedBy: nextPickedBy,
          p1Deck: nextP1,
          p2Deck: nextP2,
          timerSec: 0,
        };
        draftRef.current = finished;
        setDraft(finished);
        launchBattle(activeArenaId, nextP1, nextP2);
      } else {
        const updated: DraftState = {
          pickIndex: nextIdx,
          pickedBy: nextPickedBy,
          p1Deck: nextP1,
          p2Deck: nextP2,
          timerSec: 4,
        };
        draftRef.current = updated;
        setDraft(updated);
        broadcastPhoneStates();
      }
    },
    [activeArenaId, launchBattle, broadcastPhoneStates],
  );

  // Sesi Undian countdown + Bot auto-pick timer
  useEffect(() => {
    if (phase !== 'draft') return;
    const interval = window.setInterval(() => {
      const cur = draftRef.current;
      if (cur.pickIndex >= SNAKE_DRAFT_TURNS.length) return;
      const activeTeam = SNAKE_DRAFT_TURNS[cur.pickIndex];
      const isBotTurn =
        (activeTeam === 'p1' && p1IsBot) || (activeTeam === 'p2' && p2IsBot);

      const remaining = LAGENDA_CARDS.map((c) => c.id).filter(
        (id) => !cur.pickedBy[id],
      );
      if (remaining.length === 0) return;

      if (isBotTurn && cur.timerSec <= 3.35) {
        const botDeck = activeTeam === 'p1' ? cur.p1Deck : cur.p2Deck;
        commitDraftPick(pickBotDraftCard(remaining, botDeck), activeTeam);
        return;
      }

      const nextSec = cur.timerSec - 0.25;
      if (nextSec <= 0) {
        const curDeck = activeTeam === 'p1' ? cur.p1Deck : cur.p2Deck;
        commitDraftPick(pickBotDraftCard(remaining, curDeck), activeTeam);
      } else {
        const upd = { ...cur, timerSec: nextSec };
        draftRef.current = upd;
        setDraft(upd);
      }
    }, 250);
    return () => window.clearInterval(interval);
  }, [phase, p1IsBot, p2IsBot, commitDraftPick]);

  // Subscribe to BilikSantai phone inputs (positional signature!)
  useEffect(() => {
    const unsubscribe = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'lagenda-royale') return;

      const role: 'p1' | 'p2' | 'spectator' =
        playerId === p1IdActual
          ? 'p1'
          : playerId === p2IdActual
            ? 'p2'
            : 'spectator';

      if (input.action === 'cheer') {
        const who =
          room.players.find((p) => p.id === playerId)?.name ?? 'Crowd';
        pushCheerBubble(who, input.kind);
        return;
      }

      if (input.action === 'toggle-queue' && role === 'spectator') {
        setChallengerQueue((prev) =>
          prev.includes(playerId)
            ? prev.filter((id) => id !== playerId)
            : [...prev, playerId],
        );
        return;
      }

      if (role === 'spectator') return;

      if (input.action === 'pick-draft' && phaseRef.current === 'draft') {
        commitDraftPick(input.cardId, role);
      } else if (input.action === 'preview' && phaseRef.current === 'battle') {
        setPreviewCursor(
          matchRef.current,
          role,
          input.slotIndex,
          input.nx,
          input.ny,
        );
      } else if (
        input.action === 'cancel-preview' &&
        phaseRef.current === 'battle'
      ) {
        clearPreviewCursor(matchRef.current, role);
      } else if (input.action === 'deploy' && phaseRef.current === 'battle') {
        const ok = deployCard(
          matchRef.current,
          role,
          input.slotIndex,
          input.nx,
          input.ny,
        );
        if (ok) {
          broadcastPhoneStates(undefined, 24);
        }
      }
    });
    return unsubscribe;
  }, [
    subscribeInputs,
    p1IdActual,
    p2IdActual,
    room.players,
    pushCheerBubble,
    commitDraftPick,
    broadcastPhoneStates,
  ]);

  // Broadcast phone state periodically during setup & draft
  useEffect(() => {
    broadcastPhoneStates();
    if (phase === 'battle') return;
    const t = window.setInterval(() => broadcastPhoneStates(), 700);
    return () => window.clearInterval(t);
  }, [phase, draft.pickIndex, challengerQueue, activeArenaId, broadcastPhoneStates]);

  // Main 60 FPS Three.js + Fixed-Timestep Simulation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let acc = 0;
    let hudTick = 0;
    const STEP_MS = 1000 / 60;

    const loop = (now: number) => {
      const dt = Math.min(80, now - lastTs);
      lastTs = now;

      const st = matchRef.current;
      if (phaseRef.current === 'battle') {
        acc += dt;
        let steps = 0;
        while (acc >= STEP_MS && steps < 4) {
          acc -= STEP_MS;
          steps++;
          stepMatchFrame(st, p2IsBot ? 'p2' : null);

          // Drain SFX queue
          for (const trig of st.audioQueue) {
            if (trig.type === 'deploy') lagendaSfx.deploy(false);
            else if (trig.type === 'deploy-heavy') lagendaSfx.deploy(true);
            else if (trig.type === 'durian-slam') lagendaSfx.durianSlam();
            else if (trig.type === 'lightning') lagendaSfx.lightning();
            else if (trig.type === 'water') lagendaSfx.waterSplash();
            else if (trig.type === 'parry') lagendaSfx.parry();
            else if (trig.type === 'frog') lagendaSfx.frogHex();
            else if (trig.type === 'steal') lagendaSfx.stealSemangat();
            else if (trig.type === 'frenzy') lagendaSfx.frenzyGong();
            else if (trig.type === 'tower-boom') lagendaSfx.towerDestroy();
            else if (trig.type === 'victory') lagendaSfx.kompangFanfare();
          }

          if (st.winner && phaseRef.current === 'battle') {
            phaseRef.current = 'victory';
            setPhase('victory');
            broadcastPhoneStates(st.winReason ?? 'MATCH COMPLETE!', 80);
            break;
          }
        }
      } else {
        // Gentle idle river shimmer in setup/draft/victory
        st.frame++;
      }

      sceneRef.current?.syncAndRender(st);

      hudTick++;
      if (hudTick % 6 === 0) {
        const framesLeft = st.isOvertime
          ? st.overtimeFramesLeft
          : st.regulationFramesLeft;
        const rateLabel: '1×' | '2×' | '3×' = st.isOvertime
          ? '3×'
          : st.regulationFramesLeft <= 60 * 60
            ? '2×'
            : '1×';
        setHud({
          p1Crowns: st.p1Crowns,
          p2Crowns: st.p2Crowns,
          clock: formatClock(framesLeft),
          isOvertime: st.isOvertime,
          rateLabel,
          musim: st.musim,
          musimWarning: st.musimWarning,
          p1Semangat: st.decks.p1.semangat,
          p2Semangat: st.decks.p2.semangat,
          p1Hand: [...st.decks.p1.hand],
          p2Hand: [...st.decks.p2.hand],
          winner: st.winner,
          winReason: st.winReason,
          p1Damage: Math.round(st.decks.p1.damageDealt),
          p2Damage: Math.round(st.decks.p2.damageDealt),
          p1Mvp: getMvpCard(st, 'p1'),
          p2Mvp: getMvpCard(st, 'p2'),
        });
        if (phaseRef.current === 'battle') {
          broadcastPhoneStates();
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [p2IsBot, broadcastPhoneStates]);

  // Desktop quick-click deploy on TV canvas (handy for solo/host testing)
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'battle' || desktopSlot === null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const ok = deployCard(matchRef.current, 'p1', desktopSlot, nx, ny);
    if (ok) setDesktopSlot(null);
  };

  // Winner-Stays-On Rematch rotation
  const handleWinnerStaysRematch = () => {
    const st = matchRef.current;
    const winnerId =
      st.winner === 'p2' && p2Player ? p2Player.id : p1IdActual;
    const nextChallenger = challengerQueue[0];
    if (nextChallenger) {
      setP1Id(winnerId);
      setP2Id(nextChallenger);
      setChallengerQueue((prev) => prev.slice(1));
    }
    phaseRef.current = 'setup';
    setPhase('setup');
  };

  const handleCompleteRoomRound = () => {
    const st = matchRef.current;
    const scores: Record<string, { points: number; badge?: string }> = {};
    for (const p of room.players) {
      if (p.id === p1IdActual) {
        const won = st.winner === 'p1';
        scores[p.id] = {
          points: won ? 100 + st.p1Crowns * 20 : 40 + st.p1Crowns * 15,
          badge: won ? '👑 Lagenda Champion' : '🐯 Harimau Duelist',
        };
      } else if (p.id === p2IdActual) {
        const won = st.winner === 'p2';
        scores[p.id] = {
          points: won ? 100 + st.p2Crowns * 20 : 40 + st.p2Crowns * 15,
          badge: won ? '👑 Lagenda Champion' : '🦅 Helang Duelist',
        };
      } else {
        scores[p.id] = { points: 25, badge: '🥁 Kompang Crowd' };
      }
    }
    const headline =
      st.winner === 'p1'
        ? `🐯 ${p1Name} wins Lagenda Royale (${st.p1Crowns}–${st.p2Crowns})!`
        : st.winner === 'p2'
          ? `🦅 ${p2Name} wins Lagenda Royale (${st.p2Crowns}–${st.p1Crowns})!`
          : `🤝 Epic Draw in Lagenda Royale (${st.p1Crowns}–${st.p2Crowns})!`;

    onFinishRound({
      gameId: 'lagenda-royale',
      headline,
      scores,
    });
  };

  const activeDraftTeam = SNAKE_DRAFT_TURNS[draft.pickIndex] ?? 'p1';

  return (
    <div className="relative w-full h-screen overflow-hidden bg-slate-950 select-none font-sans text-white">
      {/* Fullscreen Three.js 2.5D Malaysian Diorama */}
      <div
        ref={canvasHostRef}
        onClick={handleCanvasClick}
        className={`absolute inset-0 ${desktopSlot !== null && phase === 'battle' ? 'cursor-crosshair' : ''}`}
      />

      {/* TOP SCOREBOARD HUD (Battle & Victory) */}
      {phase !== 'setup' && (
        <div className="pointer-events-none absolute top-2.5 inset-x-3 flex items-start justify-between gap-2 z-20">
          {/* P1 Harimau Blue */}
          <div className="flex items-center gap-2 bg-slate-900/85 backdrop-blur-md border-2 border-sky-400/70 rounded-2xl px-2.5 py-1.5 shadow-xl min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-400 flex items-center justify-center text-lg shrink-0">
              🐯
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-extrabold text-sky-300">
                P1 HARIMAU
              </div>
              <div className="text-sm font-black leading-tight truncate max-w-[110px]">
                {p1Name}
              </div>
            </div>
            <div className="ml-1 flex items-center gap-0.5 text-base shrink-0">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className={i < hud.p1Crowns ? 'opacity-100 scale-110' : 'opacity-20 grayscale'}
                >
                  👑
                </span>
              ))}
            </div>
          </div>

          {/* Center Match Clock & Musim Banner */}
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="flex items-center gap-2 bg-slate-900/90 backdrop-blur-md border-2 border-amber-400/80 rounded-2xl px-3 py-1 shadow-xl">
              <span className="hidden md:inline text-xs font-black uppercase tracking-wider text-amber-300">
                {ARENA_THEMES[activeArenaId].emoji} {ARENA_THEMES[activeArenaId].name}
              </span>
              <span className="hidden md:inline text-slate-600">|</span>
              <span
                className={`font-mono text-xl font-black tracking-tight ${
                  hud.isOvertime
                    ? 'text-rose-400 animate-pulse'
                    : hud.rateLabel === '2×'
                      ? 'text-amber-300'
                      : 'text-white'
                }`}
              >
                {hud.clock}
              </span>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  hud.rateLabel === '3×'
                    ? 'bg-rose-500 text-white animate-pulse'
                    : hud.rateLabel === '2×'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-700 text-slate-200'
                }`}
              >
                {hud.isOvertime
                  ? '3× SD'
                  : hud.rateLabel === '2×'
                    ? '2× FRENZY'
                    : '1×'}
              </span>
            </div>

            {hud.musimWarning && (
              <div className="bg-amber-500 text-slate-950 font-black text-xs px-3 py-0.5 rounded-full shadow-lg animate-bounce">
                {hud.musimWarning}
              </div>
            )}
            {hud.musim !== 'none' && (
              <div className="bg-sky-500/90 text-white font-black text-xs px-3 py-0.5 rounded-full shadow-lg border border-white/40">
                {MUSIM_LABELS[hud.musim]}
              </div>
            )}
          </div>

          {/* P2 Helang Red + Audio Controls */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="flex items-center gap-2 bg-slate-900/85 backdrop-blur-md border-2 border-rose-400/70 rounded-2xl px-2.5 py-1.5 shadow-xl min-w-0">
              <div className="mr-1 flex items-center gap-0.5 text-base shrink-0">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className={i < hud.p2Crowns ? 'opacity-100 scale-110' : 'opacity-20 grayscale'}
                  >
                    👑
                  </span>
                ))}
              </div>
              <div className="text-right min-w-0">
                <div className="text-[10px] uppercase tracking-wider font-extrabold text-rose-300">
                  P2 HELANG {p2IsBot ? '• BOT' : ''}
                </div>
                <div className="text-sm font-black leading-tight truncate max-w-[110px]">
                  {p2Name}
                </div>
              </div>
              <div className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-400 flex items-center justify-center text-lg shrink-0">
                🦅
              </div>
            </div>

            <button
              onClick={toggleMute}
              className="pointer-events-auto p-2 rounded-xl bg-slate-900/85 border border-slate-700 hover:bg-slate-800 text-slate-200 shrink-0"
              title="Toggle SFX"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM DUAL SEMANGAT BAR & DESKTOP QUICK-PLAY DECK (Battle Phase) */}
      {phase === 'battle' && (
        <div className="pointer-events-none absolute bottom-2.5 inset-x-3 flex items-end justify-between gap-2 z-20">
          {/* P1 Semangat & Hand */}
          <div className="pointer-events-auto bg-slate-900/85 backdrop-blur-md border border-sky-400/60 rounded-2xl p-2 flex items-center gap-2 shadow-xl">
            <div className="w-24">
              <div className="flex justify-between text-[10px] font-black text-sky-300 mb-0.5">
                <span>⚡</span>
                <span>{hud.p1Semangat.toFixed(1)}/10</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-100"
                  style={{ width: `${(hud.p1Semangat / 10) * 100}%` }}
                />
              </div>
            </div>
            <div className="flex gap-1">
              {hud.p1Hand.map((cid, idx) => {
                const c = LAGENDA_CARDS_BY_ID[cid];
                if (!c) return null;
                const canAfford = hud.p1Semangat >= c.cost;
                const selected = desktopSlot === idx;
                return (
                  <button
                    key={`${cid}-${idx}`}
                    onClick={() => setDesktopSlot(selected ? null : idx)}
                    title={`${c.name} (${c.cost}) — Click then click arena to deploy`}
                    className={`relative w-10 h-12 rounded-xl border-2 flex flex-col items-center justify-center transition ${
                      selected
                        ? 'border-amber-400 bg-amber-500/25 -translate-y-1'
                        : canAfford
                          ? 'border-sky-400/70 bg-slate-800/90 hover:bg-slate-700'
                          : 'border-slate-700 bg-slate-900/70 opacity-50'
                    }`}
                  >
                    <span className="text-lg leading-none">{c.icon}</span>
                    <span className="text-[8px] font-bold truncate max-w-[36px] mt-0.5">
                      {c.name.split(' ')[0]}
                    </span>
                    <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-amber-400 text-slate-950 text-[9px] font-black flex items-center justify-center">
                      {c.cost}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            onClick={onExitToLobby}
            className="pointer-events-auto px-3 py-1.5 rounded-xl bg-slate-900/80 border border-slate-700 text-[11px] font-bold text-slate-300 hover:bg-slate-800 shrink-0"
          >
            Lobby
          </button>

          {/* P2 Semangat & Hand */}
          <div className="bg-slate-900/85 backdrop-blur-md border border-rose-400/60 rounded-2xl p-2 flex items-center gap-2 shadow-xl">
            <div className="hidden sm:flex gap-1">
              {hud.p2Hand.map((cid, idx) => {
                const c = LAGENDA_CARDS_BY_ID[cid];
                if (!c) return null;
                return (
                  <div
                    key={`${cid}-${idx}`}
                    className="relative w-10 h-12 rounded-xl border border-rose-400/40 bg-slate-800/80 flex flex-col items-center justify-center p-0.5"
                  >
                    <span className="text-base leading-none">{c.icon}</span>
                    <span className="text-[8px] font-bold text-slate-300 truncate max-w-[34px] mt-0.5">
                      {c.name.split(' ')[0]}
                    </span>
                    <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                      {c.cost}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="w-24">
              <div className="flex justify-between text-[10px] font-black text-rose-300 mb-0.5">
                <span>⚡</span>
                <span>{hud.p2Semangat.toFixed(1)}/10</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden border border-slate-700">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 to-orange-400 transition-all duration-100"
                  style={{ width: `${(hud.p2Semangat / 10) * 100}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SPECTATOR CROWD CHEER BUBBLES */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-30">
        {cheers.map((ch) => (
          <div
            key={ch.id}
            style={{ left: `${ch.xPct}%` }}
            className="absolute bottom-24 -translate-x-1/2 animate-bounce bg-amber-400 text-slate-950 font-black text-sm px-4 py-1.5 rounded-full shadow-2xl border-2 border-white"
          >
            {ch.label} <span className="text-xs opacity-75">• {ch.playerName}</span>
          </div>
        ))}
      </div>

      {/* PHASE 1: SETUP OVERLAY */}
      {phase === 'setup' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-6">
          <div className="w-full max-w-3xl bg-slate-900/95 border-2 border-amber-400/80 rounded-3xl p-7 shadow-2xl space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-xs font-black uppercase tracking-widest mb-2">
                  🏰 Pertarungan Nusantara • 3D Diorama
                </div>
                <h1 className="text-4xl font-black tracking-tight text-white">
                  LAGENDA ROYALE
                </h1>
                <p className="text-sm text-slate-300 mt-1">
                  Command 16 Malaysian legends across 2 lanes. Classic 3:00 duel + 2× Frenzy + Musim weather!
                </p>
              </div>
              <button
                onClick={onExitToLobby}
                className="px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-300 hover:bg-slate-700"
              >
                Back to Lobby
              </button>
            </div>

            {/* Matchup Banner */}
            <div className="grid grid-cols-3 items-center gap-3 bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border-2 border-sky-400 flex items-center justify-center text-2xl">
                  🐯
                </div>
                <div>
                  <div className="text-[11px] font-black text-sky-400 uppercase">
                    P1 Harimau
                  </div>
                  <div className="text-lg font-black">{p1Name}</div>
                </div>
              </div>
              <div className="text-center font-black text-2xl text-amber-400">
                VS
              </div>
              <div className="flex items-center justify-end gap-3">
                <div className="text-right">
                  <div className="text-[11px] font-black text-rose-400 uppercase">
                    P2 Helang {p2IsBot ? '(AI Bot)' : ''}
                  </div>
                  <div className="text-lg font-black">{p2Name}</div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border-2 border-rose-400 flex items-center justify-center text-2xl">
                  🦅
                </div>
              </div>
            </div>

            {/* Arena Picker */}
            <div className="space-y-2">
              <div className="text-xs font-black uppercase tracking-wider text-slate-400">
                Select 3D Malaysian Arena
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {ARENA_LIST.map((a) => {
                  const active = selectedArenaChoice === a.id;
                  return (
                    <button
                      key={a.id}
                      onClick={() => {
                        setSelectedArenaChoice(a.id);
                        setActiveArenaId(a.id);
                      }}
                      className={`text-left p-3 rounded-2xl border-2 transition ${
                        active
                          ? 'border-amber-400 bg-amber-400/15 shadow-lg'
                          : 'border-slate-700 bg-slate-800/60 hover:border-slate-500'
                      }`}
                    >
                      <div className="text-2xl">{a.emoji}</div>
                      <div className="font-black text-sm mt-1">{a.name}</div>
                      <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
                        {a.subtitle}
                      </div>
                    </button>
                  );
                })}
                <button
                  onClick={() => setSelectedArenaChoice('random')}
                  className={`text-left p-3 rounded-2xl border-2 transition ${
                    selectedArenaChoice === 'random'
                      ? 'border-amber-400 bg-amber-400/15 shadow-lg'
                      : 'border-slate-700 bg-slate-800/60 hover:border-slate-500'
                  }`}
                >
                  <div className="text-2xl">🎲</div>
                  <div className="font-black text-sm mt-1">Random Arena</div>
                  <div className="text-[11px] text-slate-400 leading-tight mt-0.5">
                    Surprise Malaysian battlefield!
                  </div>
                </button>
              </div>
            </div>

            {/* Deck Mode Toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-800/60 border border-slate-700 rounded-2xl p-3.5">
              <div>
                <div className="font-black text-sm">
                  {useSnakeDraft
                    ? '🏮 Sesi Undian Pasar Malam (4×4 Snake Draft)'
                    : '⚡ Quick Battle (Auto-Balanced 8-Card Decks)'}
                </div>
                <div className="text-xs text-slate-400">
                  {useSnakeDraft
                    ? 'Draft 8 cards each in 1-2-2-2-2-2-2-2-1 snake order on your phones!'
                    : 'Jump straight into the 3D arena with balanced Malaysian decks.'}
                </div>
              </div>
              <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-700">
                <button
                  onClick={() => setUseSnakeDraft(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition ${
                    useSnakeDraft
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Snake Draft
                </button>
                <button
                  onClick={() => setUseSnakeDraft(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition ${
                    !useSnakeDraft
                      ? 'bg-sky-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Quick Battle
                </button>
              </div>
            </div>

            <button
              onClick={handleStartFromSetup}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-rose-500 text-slate-950 font-black text-xl tracking-wide shadow-xl hover:brightness-110 active:scale-[0.99] transition"
            >
              {useSnakeDraft
                ? '🏮 MULAKAN SESI UNDIAN PASAR MALAM!'
                : '⚔️ MULAKAN PERTARUNGAN!'}
            </button>
          </div>
        </div>
      )}

      {/* PHASE 2: SESI UNDIAN PASAR MALAM (4x4 SNAKE DRAFT) */}
      {phase === 'draft' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/78 backdrop-blur-md p-6 pt-20">
          <div className="w-full max-w-6xl bg-slate-900/95 border-2 border-amber-400/70 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-black text-amber-300">
                  🏮 SESI UNDIAN PASAR MALAM (4×4 SNAKE DRAFT)
                </h2>
                <p className="text-xs text-slate-300">
                  Pick your 8-card battle deck on your phone — or click a card below!
                </p>
              </div>
              <div
                className={`flex items-center gap-3 px-4 py-2 rounded-2xl border-2 font-black ${
                  activeDraftTeam === 'p1'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                    : 'bg-rose-500/20 border-rose-400 text-rose-300'
                }`}
              >
                <span>
                  {activeDraftTeam === 'p1'
                    ? `🐯 ${p1Name}'s Turn`
                    : `🦅 ${p2Name}'s Turn`}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-mono">
                  {Math.max(1, Math.ceil(draft.timerSec))}s
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-4">
              {/* P1 Drafted Deck */}
              <div className="col-span-3 bg-slate-950/80 border border-sky-500/40 rounded-2xl p-3 space-y-1.5">
                <div className="flex justify-between text-xs font-black text-sky-300 pb-1 border-b border-slate-800">
                  <span>🐯 {p1Name}</span>
                  <span>{draft.p1Deck.length} / 8</span>
                </div>
                {draft.p1Deck.map((id) => {
                  const c = LAGENDA_CARDS_BY_ID[id];
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between text-xs bg-sky-500/15 border border-sky-400/30 rounded-lg px-2.5 py-1.5"
                    >
                      <span className="font-bold">
                        {c.icon} {c.name}
                      </span>
                      <span className="font-black text-amber-300">{c.cost}</span>
                    </div>
                  );
                })}
              </div>

              {/* 4x4 Shared Card Pool */}
              <div className="col-span-6 grid grid-cols-4 gap-2">
                {LAGENDA_CARDS.map((card) => {
                  const owner = draft.pickedBy[card.id];
                  return (
                    <button
                      key={card.id}
                      disabled={Boolean(owner)}
                      onClick={() => commitDraftPick(card.id)}
                      className={`relative text-left p-2.5 rounded-xl border-2 transition ${
                        owner === 'p1'
                          ? 'border-sky-400 bg-sky-500/25 opacity-60'
                          : owner === 'p2'
                            ? 'border-rose-400 bg-rose-500/25 opacity-60'
                            : 'border-slate-700 bg-slate-800/90 hover:border-amber-400 hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-2xl">{card.icon}</span>
                        <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center">
                          {card.cost}
                        </span>
                      </div>
                      <div className="font-black text-xs mt-1 truncate">
                        {card.name}
                      </div>
                      <div className="text-[10px] text-slate-400 leading-tight mt-0.5 line-clamp-2">
                        {card.shortTip}
                      </div>
                      {owner && (
                        <span
                          className={`absolute top-1.5 left-1.5 text-[9px] font-black px-1.5 py-0.5 rounded ${
                            owner === 'p1'
                              ? 'bg-sky-500 text-white'
                              : 'bg-rose-500 text-white'
                          }`}
                        >
                          {owner === 'p1' ? 'P1' : 'P2'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* P2 Drafted Deck */}
              <div className="col-span-3 bg-slate-950/80 border border-rose-500/40 rounded-2xl p-3 space-y-1.5">
                <div className="flex justify-between text-xs font-black text-rose-300 pb-1 border-b border-slate-800">
                  <span>🦅 {p2Name}</span>
                  <span>{draft.p2Deck.length} / 8</span>
                </div>
                {draft.p2Deck.map((id) => {
                  const c = LAGENDA_CARDS_BY_ID[id];
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between text-xs bg-rose-500/15 border border-rose-400/30 rounded-lg px-2.5 py-1.5"
                    >
                      <span className="font-bold">
                        {c.icon} {c.name}
                      </span>
                      <span className="font-black text-amber-300">{c.cost}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 4: VICTORY CEREMONY + WINNER-STAYS-ON */}
      {phase === 'victory' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-6">
          <div className="w-full max-w-2xl bg-slate-900/95 border-2 border-amber-400 rounded-3xl p-7 shadow-2xl text-center space-y-5">
            <div className="text-5xl">
              {hud.winner === 'p1' ? '🐯👑' : hud.winner === 'p2' ? '🦅👑' : '🤝'}
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-widest text-amber-400">
                {hud.winReason ?? 'MATCH COMPLETE'}
              </div>
              <h2 className="text-4xl font-black mt-1">
                {hud.winner === 'p1'
                  ? `${p1Name} MENANG!`
                  : hud.winner === 'p2'
                    ? `${p2Name} MENANG!`
                    : 'SERI HEBAT!'}
              </h2>
              <div className="text-2xl font-black text-amber-300 mt-1">
                👑 {hud.p1Crowns} — {hud.p2Crowns} 👑
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-left">
              <div className="bg-sky-500/10 border border-sky-400/40 rounded-2xl p-4 space-y-1">
                <div className="text-xs font-black text-sky-300">🐯 {p1Name}</div>
                <div className="text-sm font-bold">
                  Damage Dealt: <span className="text-white">{hud.p1Damage.toLocaleString()}</span>
                </div>
                <div className="text-xs text-slate-300">
                  MVP Card: {hud.p1Mvp.icon} <strong>{hud.p1Mvp.name}</strong>
                </div>
              </div>
              <div className="bg-rose-500/10 border border-rose-400/40 rounded-2xl p-4 space-y-1">
                <div className="text-xs font-black text-rose-300">🦅 {p2Name}</div>
                <div className="text-sm font-bold">
                  Damage Dealt: <span className="text-white">{hud.p2Damage.toLocaleString()}</span>
                </div>
                <div className="text-xs text-slate-300">
                  MVP Card: {hud.p2Mvp.icon} <strong>{hud.p2Mvp.name}</strong>
                </div>
              </div>
            </div>

            {challengerQueue.length > 0 && (
              <div className="bg-amber-400/15 border border-amber-400/50 rounded-xl px-4 py-2 text-xs font-bold text-amber-200">
                🔥 Winner-Stays-On Queue: {challengerQueue.length} challenger(s) waiting! Next up:{' '}
                <strong>
                  {room.players.find((p) => p.id === challengerQueue[0])?.name ?? 'Challenger'}
                </strong>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                onClick={handleWinnerStaysRematch}
                className="py-3.5 rounded-2xl bg-slate-800 border-2 border-amber-400 text-amber-300 font-black text-base hover:bg-slate-700 transition"
              >
                {challengerQueue.length > 0
                  ? '⚔️ Next Challenger!'
                  : '🔄 Rematch Duel'}
              </button>
              <button
                onClick={handleCompleteRoomRound}
                className="py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-base hover:brightness-110 transition"
              >
                🏆 Award Room Points
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
