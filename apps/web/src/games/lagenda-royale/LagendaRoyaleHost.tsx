import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import type {
  LagendaArenaId,
  LagendaLiveBattleSnapshot,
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
import { LagendaIllustratedCanvas } from './LagendaIllustratedCanvas';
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

const RARITY_BORDER: Record<string, string> = {
  Legendary: 'border-amber-400 bg-gradient-to-b from-amber-900/60 to-stone-950/90',
  Epic: 'border-purple-400/80 bg-gradient-to-b from-purple-950/60 to-stone-950/90',
  Rare: 'border-sky-400/80 bg-gradient-to-b from-sky-950/60 to-stone-950/90',
  Common: 'border-amber-700/70 bg-gradient-to-b from-stone-800/80 to-stone-950/90',
};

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
  const rendererRef = useRef<LagendaIllustratedCanvas | null>(null);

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

  useEffect(() => {
    if (phase !== 'setup') return;
    if (room.players[0] && room.players[0].id !== p1Id) {
      setP1Id(room.players[0].id);
    }
    if (room.players[1] && !p2Id) {
      setP2Id(room.players[1].id);
    }
  }, [room.players, phase, p1Id, p2Id]);

  // Mount single crisp 2D Illustrated Arcade Canvas
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    const canvasRenderer = new LagendaIllustratedCanvas(host, activeArenaId);
    rendererRef.current = canvasRenderer;
    canvasRenderer.syncAndRender(matchRef.current);
    return () => {
      canvasRenderer.dispose();
      if (rendererRef.current === canvasRenderer) rendererRef.current = null;
    };
  }, []);

  // Live swap arena background cleanly without remounting canvas
  useEffect(() => {
    matchRef.current.arenaId = activeArenaId;
    rendererRef.current?.setArena(activeArenaId);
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

      const activeDraftTeam = SNAKE_DRAFT_TURNS[curDraft.pickIndex] ?? 'p1';
      let picksLeftInTurn = 0;
      for (let i = curDraft.pickIndex; i < SNAKE_DRAFT_TURNS.length; i++) {
        if (SNAKE_DRAFT_TURNS[i] === activeDraftTeam) picksLeftInTurn++;
        else break;
      }

      const poolView = LAGENDA_CARDS.map((c) => ({
        ...toCardSummary(c),
        pickedBy: curDraft.pickedBy[c.id] ?? null,
      }));

      // Build compact live battle snapshot for active mobile Clash Royale phone screens
      let liveSnapshot: LagendaLiveBattleSnapshot | undefined;
      if (curPhase === 'battle') {
        liveSnapshot = {
          frame: st.frame,
          lightningFlash: st.lightningFlash,
          towers: st.towers.map((t) => ({
            id: t.id,
            team: t.team,
            kind: t.kind,
            x: Math.round(t.x),
            y: Math.round(t.y),
            hp: Math.ceil(t.hp),
            maxHp: t.maxHp,
            alive: t.alive,
          })),
          units: st.units.map((u) => ({
            uid: u.uid,
            cardId: u.cardId,
            team: u.team,
            x: Math.round(u.x),
            y: Math.round(u.y),
            hp: Math.ceil(u.hp),
            maxHp: u.maxHp,
            layer: u.layer,
            frog: u.frogFrames > 0,
            stealth: u.stealthed,
            basah: u.basahFrames > 0,
            bisa: u.bisaStacks,
            kebal: u.kebalFrames > 0,
            stun: u.stunFrames > 0,
            jump: u.jumpFrames,
            parry: u.parryReady,
            swing: Math.round(u.attackSwing * 10) / 10,
          })),
          spells: st.spells.map((sp) => ({
            id: sp.id,
            cardId: sp.cardId,
            team: sp.team,
            x: Math.round(sp.x),
            y: Math.round(sp.y),
            radius: sp.radius,
            progress:
              Math.round((1 - sp.timer / Math.max(1, sp.maxTimer)) * 100) / 100,
          })),
          projectiles: st.projectiles.slice(-18).map((p) => ({
            x: Math.round(p.x),
            y: Math.round(p.y),
            kind: p.kind,
            team: p.team,
          })),
          fx: st.vfx
            .filter(
              (v) =>
                v.kind === 'water-jet' ||
                v.kind === 'lightning' ||
                v.kind === 'durian-slam' ||
                v.kind === 'tower-boom' ||
                v.kind === 'slash',
            )
            .slice(-10)
            .map((v) => ({
              id: v.id,
              kind: v.kind as
                | 'water-jet'
                | 'lightning'
                | 'durian-slam'
                | 'tower-boom'
                | 'slash',
              x: Math.round(v.x),
              y: Math.round(v.y),
              tx: v.tx !== undefined ? Math.round(v.tx) : undefined,
              ty: v.ty !== undefined ? Math.round(v.ty) : undefined,
              radius: v.radius,
              color: v.color,
            })),
        };
      }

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
          arenaThumbUrl: arenaMeta.thumbUrl,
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
          nextCard:
            deck.queue[0] && LAGENDA_CARDS_BY_ID[deck.queue[0]]
              ? toCardSummary(LAGENDA_CARDS_BY_ID[deck.queue[0]])
              : null,
          unlockedEnemyTop: unlocked.top,
          unlockedEnemyBot: unlocked.bot,
          live: role !== 'spectator' ? liveSnapshot : undefined,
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
      rendererRef.current?.setArena(arenaId);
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
      const nextP1 = activeTeam === 'p1' ? [...cur.p1Deck, cardId] : cur.p1Deck;
      const nextP2 = activeTeam === 'p2' ? [...cur.p2Deck, cardId] : cur.p2Deck;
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

  // Sesi Undian countdown + Bot auto-pick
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

  // Subscribe to phone inputs (positional signature!)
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
        const who = room.players.find((p) => p.id === playerId)?.name ?? 'Crowd';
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

  useEffect(() => {
    broadcastPhoneStates();
    if (phase === 'battle') return;
    const t = window.setInterval(() => broadcastPhoneStates(), 700);
    return () => window.clearInterval(t);
  }, [phase, draft.pickIndex, challengerQueue, activeArenaId, broadcastPhoneStates]);

  // 60 FPS Fixed-Timestep Loop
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
        st.frame++;
      }

      rendererRef.current?.syncAndRender(st);

      hudTick++;
      if (hudTick % 4 === 0 && phaseRef.current === 'battle') {
        broadcastPhoneStates();
      }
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
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [p2IsBot, broadcastPhoneStates]);

  // Exact arena-mapped desktop click-deploy (handy for solo/host play)
  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (phase !== 'battle' || desktopSlot === null || !rendererRef.current) return;
    const pt = rendererRef.current.screenToNormalized(e.clientX, e.clientY);
    const ok = deployCard(matchRef.current, 'p1', desktopSlot, pt.nx, pt.ny);
    if (ok) setDesktopSlot(null);
  };

  const handleWinnerStaysRematch = () => {
    const st = matchRef.current;
    const winnerId = st.winner === 'p2' && p2Player ? p2Player.id : p1IdActual;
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
  const hideHandsForPvp = !p1IsBot && !p2IsBot;

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0c0a09] select-none font-sans text-amber-50">
      {/* Crisp 2D Illustrated Malaysian Battleground Canvas */}
      <div
        ref={canvasHostRef}
        onClick={handleCanvasClick}
        className={`absolute inset-0 ${desktopSlot !== null && phase === 'battle' ? 'cursor-crosshair' : ''}`}
      />

      {/* ORNATE NUSANTARA TOP SCOREBOARD HUD */}
      {phase !== 'setup' && (
        <div className="pointer-events-none absolute top-2 inset-x-3 flex items-start justify-between gap-2 z-20">
          {/* P1 Harimau Blue Plaque */}
          <div className="flex items-center gap-2 bg-[#1a130c]/90 backdrop-blur-md border-2 border-sky-400/80 shadow-[0_4px_20px_rgba(14,165,233,0.3)] rounded-2xl px-2.5 py-1.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-sky-500/20 border border-sky-300 flex items-center justify-center text-lg shrink-0">
              🐯
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-extrabold text-sky-300">
                P1 HARIMAU
              </div>
              <div className="text-sm font-black leading-tight text-white truncate max-w-[105px]">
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

          {/* Center Nusantara Clock & Musim Banner */}
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="flex items-center gap-2 bg-[#1f150c]/95 backdrop-blur-md border-2 border-amber-400 shadow-[0_4px_20px_rgba(245,158,11,0.35)] rounded-2xl px-3.5 py-1">
              <span className="hidden md:inline text-xs font-black uppercase tracking-wider text-amber-300">
                {ARENA_THEMES[activeArenaId].emoji} {ARENA_THEMES[activeArenaId].name}
              </span>
              <span className="hidden md:inline text-amber-700">|</span>
              <span
                className={`font-mono text-xl font-black tracking-tight ${
                  hud.isOvertime
                    ? 'text-rose-400 animate-pulse'
                    : hud.rateLabel === '2×'
                      ? 'text-amber-300'
                      : 'text-amber-50'
                }`}
              >
                {hud.clock}
              </span>
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                  hud.rateLabel === '3×'
                    ? 'bg-rose-500 text-white animate-pulse'
                    : hud.rateLabel === '2×'
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-amber-900/80 text-amber-200 border border-amber-600/50'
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
              <div className="bg-amber-400 text-stone-950 font-black text-xs px-3 py-0.5 rounded-full shadow-lg border border-amber-200 animate-bounce">
                {hud.musimWarning}
              </div>
            )}
            {hud.musim !== 'none' && (
              <div className="bg-sky-600/95 text-white font-black text-xs px-3 py-0.5 rounded-full shadow-lg border border-sky-200">
                {MUSIM_LABELS[hud.musim]}
              </div>
            )}
          </div>

          {/* P2 Helang Red Plaque + Mute */}
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="flex items-center gap-2 bg-[#1a130c]/90 backdrop-blur-md border-2 border-rose-400/80 shadow-[0_4px_20px_rgba(239,68,68,0.3)] rounded-2xl px-2.5 py-1.5 min-w-0">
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
                <div className="text-sm font-black leading-tight text-white truncate max-w-[105px]">
                  {p2Name}
                </div>
              </div>
              <div className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-300 flex items-center justify-center text-lg shrink-0">
                🦅
              </div>
            </div>

            <button
              onClick={toggleMute}
              className="pointer-events-auto p-2 rounded-xl bg-[#1a130c]/90 border border-amber-600/60 hover:bg-stone-800 text-amber-200 shrink-0"
              title="Toggle SFX"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM DUAL SEMANGAT & ILLUSTRATED HAND BAR (Battle Phase) */}
      {phase === 'battle' && (
        <div className="pointer-events-none absolute bottom-2 inset-x-3 flex items-end justify-between gap-2 z-20">
          {/* P1 Semangat & Illustrated Hand */}
          <div className="pointer-events-auto bg-[#1a130c]/92 backdrop-blur-md border-2 border-amber-500/75 rounded-2xl p-1.5 flex items-center gap-2 shadow-2xl">
            <div className="w-20 sm:w-24">
              <div className="flex justify-between text-[10px] font-black text-sky-300 mb-0.5">
                <span>⚡</span>
                <span>{hud.p1Semangat.toFixed(1)}/10</span>
              </div>
              <div className="h-2.5 rounded-full bg-stone-900 overflow-hidden border border-amber-700/60">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 via-cyan-300 to-amber-300 transition-all duration-100"
                  style={{ width: `${(hud.p1Semangat / 10) * 100}%` }}
                />
              </div>
            </div>
            {!hideHandsForPvp ? (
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
                      className={`relative w-11 h-14 rounded-xl border-2 overflow-hidden flex flex-col items-center justify-end transition ${
                        selected
                          ? 'border-amber-300 ring-2 ring-amber-400/70 -translate-y-1.5 scale-105'
                          : canAfford
                            ? `${RARITY_BORDER[c.rarity]} hover:-translate-y-0.5`
                            : 'border-stone-700 bg-stone-900/80 opacity-45 grayscale'
                      }`}
                    >
                      <img
                        src={c.portraitUrl}
                        alt={c.name}
                        className="absolute inset-0 w-full h-full object-contain p-0.5"
                      />
                      <span className="relative z-10 w-full bg-black/75 text-[8px] font-black text-amber-100 truncate px-0.5 py-0.5 text-center">
                        {c.name.split(' ')[0]}
                      </span>
                      <span className="absolute top-0.5 right-0.5 z-10 w-4 h-4 rounded-full bg-amber-400 text-stone-950 text-[9px] font-black flex items-center justify-center shadow">
                        {c.cost}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="text-[10px] font-black uppercase tracking-wider text-sky-300/80 px-2">
                📱 Private Deck
              </span>
            )}
          </div>

          <button
            onClick={onExitToLobby}
            className="pointer-events-auto px-3 py-1.5 rounded-xl bg-[#1a130c]/90 border border-amber-600/60 text-[11px] font-black text-amber-200 hover:bg-stone-800 shrink-0"
          >
            Lobby
          </button>

          {/* P2 Semangat & Illustrated Hand (Hidden in 2P PvP to prevent screen-peeking!) */}
          <div className="bg-[#1a130c]/92 backdrop-blur-md border-2 border-amber-500/75 rounded-2xl p-1.5 flex items-center gap-2 shadow-2xl">
            {!hideHandsForPvp ? (
              <div className="hidden md:flex gap-1">
                {hud.p2Hand.map((cid, idx) => {
                  const c = LAGENDA_CARDS_BY_ID[cid];
                  if (!c) return null;
                  return (
                    <div
                      key={`${cid}-${idx}`}
                      className={`relative w-10 h-13 rounded-xl border overflow-hidden flex flex-col items-center justify-end ${RARITY_BORDER[c.rarity]}`}
                    >
                      <img
                        src={c.portraitUrl}
                        alt={c.name}
                        className="absolute inset-0 w-full h-full object-contain p-0.5"
                      />
                      <span className="relative z-10 w-full bg-black/75 text-[7px] font-black text-amber-100 truncate px-0.5 text-center">
                        {c.name.split(' ')[0]}
                      </span>
                      <span className="absolute top-0.5 right-0.5 z-10 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center">
                        {c.cost}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <span className="text-[10px] font-black uppercase tracking-wider text-rose-300/80 px-2">
                📱 Private Deck
              </span>
            )}
            <div className="w-20 sm:w-24">
              <div className="flex justify-between text-[10px] font-black text-rose-300 mb-0.5">
                <span>⚡</span>
                <span>{hud.p2Semangat.toFixed(1)}/10</span>
              </div>
              <div className="h-2.5 rounded-full bg-stone-900 overflow-hidden border border-amber-700/60">
                <div
                  className="h-full bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300 transition-all duration-100"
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
            className="absolute bottom-24 -translate-x-1/2 animate-bounce bg-gradient-to-r from-amber-400 to-yellow-300 text-stone-950 font-black text-sm px-4 py-1.5 rounded-full shadow-2xl border-2 border-white"
          >
            {ch.label} <span className="text-xs opacity-75">• {ch.playerName}</span>
          </div>
        ))}
      </div>

      {/* PHASE 1: ORNATE NUSANTARA SETUP OVERLAY (ALL 6 ARENAS!) */}
      {phase === 'setup' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-[3px] p-3 overflow-y-auto">
          <div className="w-full max-w-4xl bg-gradient-to-b from-[#23180f]/96 to-[#140e09]/96 border-2 border-amber-400/90 rounded-3xl p-4 sm:p-5 shadow-[0_0_60px_rgba(245,158,11,0.28)] space-y-3.5 my-auto">
            {/* Header */}
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/60 text-amber-300 text-[10px] font-black uppercase tracking-widest">
                  🏰 Pertarungan Nusantara • Illustrated Edition
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-amber-50 mt-0.5">
                  LAGENDA ROYALE
                </h1>
              </div>
              <button
                onClick={onExitToLobby}
                className="px-3 py-1.5 rounded-xl bg-stone-900 border border-amber-700/60 text-xs font-bold text-amber-200 hover:bg-stone-800"
              >
                Back to Lobby
              </button>
            </div>

            {/* Compact Matchup Bar */}
            <div className="grid grid-cols-3 items-center gap-2 bg-stone-950/80 border border-amber-700/50 rounded-2xl px-4 py-2">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🐯</span>
                <div className="min-w-0">
                  <div className="text-[10px] font-black text-sky-400 uppercase">
                    P1 Harimau
                  </div>
                  <div className="text-sm font-black truncate">{p1Name}</div>
                </div>
              </div>
              <div className="text-center font-black text-xl text-amber-400">VS</div>
              <div className="flex items-center justify-end gap-2.5">
                <div className="text-right min-w-0">
                  <div className="text-[10px] font-black text-rose-400 uppercase">
                    P2 Helang {p2IsBot ? '• Bot' : ''}
                  </div>
                  <div className="text-sm font-black truncate">{p2Name}</div>
                </div>
                <span className="text-2xl">🦅</span>
              </div>
            </div>

            {/* 6 Illustrated Malaysian Arenas + Random */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-300/90">
                Select Illustrated Battleground (6 Malaysian Arenas)
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
                {ARENA_LIST.map((a) => {
                  const active = selectedArenaChoice === a.id;
                  return (
                    <button
                      key={a.id}
                      onClick={() => {
                        setSelectedArenaChoice(a.id);
                        setActiveArenaId(a.id);
                      }}
                      className={`group relative rounded-xl overflow-hidden border-2 text-left transition ${
                        active
                          ? 'border-amber-400 ring-2 ring-amber-400/50 scale-[1.03] shadow-lg'
                          : 'border-amber-900/70 opacity-85 hover:opacity-100 hover:border-amber-500/80'
                      }`}
                    >
                      <div className="aspect-video w-full bg-stone-900 overflow-hidden">
                        <img
                          src={a.thumbUrl}
                          alt={a.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition"
                        />
                      </div>
                      <div className="p-1.5 bg-stone-950/90">
                        <div className="font-black text-[11px] leading-tight truncate text-amber-100">
                          {a.emoji} {a.name}
                        </div>
                      </div>
                    </button>
                  );
                })}
                <button
                  onClick={() => setSelectedArenaChoice('random')}
                  className={`rounded-xl border-2 p-2 flex flex-col items-center justify-center text-center transition ${
                    selectedArenaChoice === 'random'
                      ? 'border-amber-400 bg-amber-400/20 ring-2 ring-amber-400/50'
                      : 'border-amber-900/70 bg-stone-950/80 hover:border-amber-500/80'
                  }`}
                >
                  <span className="text-2xl">🎲</span>
                  <span className="font-black text-[11px] text-amber-100 mt-1">
                    Random
                  </span>
                </button>
              </div>
            </div>

            {/* Deck Mode + Start CTA Row */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 bg-stone-950/75 border border-amber-800/60 rounded-2xl px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="font-black text-xs sm:text-sm text-amber-100">
                  {useSnakeDraft
                    ? '🏮 Sesi Undian Pasar Malam (4×4 Snake Draft)'
                    : '⚡ Quick Battle (Auto-Balanced 8-Card Decks)'}
                </div>
                <div className="text-[11px] text-amber-200/65">
                  {useSnakeDraft
                    ? 'Draft 8 cards each in 1-2-2-2-2-2-2-2-1 order on your phones!'
                    : 'Jump straight into battle with balanced Malaysian decks.'}
                </div>
              </div>
              <div className="flex rounded-xl bg-stone-900 p-1 border border-amber-800/60 shrink-0">
                <button
                  onClick={() => setUseSnakeDraft(true)}
                  className={`px-3 py-1 rounded-lg text-xs font-black transition ${
                    useSnakeDraft
                      ? 'bg-amber-400 text-stone-950'
                      : 'text-amber-200/70 hover:text-white'
                  }`}
                >
                  Snake Draft
                </button>
                <button
                  onClick={() => setUseSnakeDraft(false)}
                  className={`px-3 py-1 rounded-lg text-xs font-black transition ${
                    !useSnakeDraft
                      ? 'bg-sky-400 text-stone-950'
                      : 'text-amber-200/70 hover:text-white'
                  }`}
                >
                  Quick Battle
                </button>
              </div>
            </div>

            <button
              onClick={handleStartFromSetup}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-500 text-stone-950 font-black text-lg tracking-wide shadow-[0_6px_25px_rgba(245,158,11,0.45)] hover:brightness-110 active:scale-[0.99] transition border-2 border-amber-200"
            >
              {useSnakeDraft
                ? '🏮 MULAKAN SESI UNDIAN PASAR MALAM!'
                : '⚔️ MULAKAN PERTARUNGAN!'}
            </button>
          </div>
        </div>
      )}

      {/* PHASE 2: SESI UNDIAN PASAR MALAM (ILLUSTRATED 4x4 SNAKE DRAFT) */}
      {phase === 'draft' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 pt-16">
          <div className="w-full max-w-6xl bg-gradient-to-b from-[#23180f]/96 to-[#140e09]/96 border-2 border-amber-400 rounded-3xl p-4 shadow-2xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-amber-300">
                  🏮 SESI UNDIAN PASAR MALAM (4×4 SNAKE DRAFT)
                </h2>
                <p className="text-xs text-amber-100/75">
                  Pick your 8 Malaysian legends on your phone — or click any card below!
                </p>
              </div>
              <div
                className={`flex items-center gap-3 px-4 py-1.5 rounded-2xl border-2 font-black text-sm ${
                  activeDraftTeam === 'p1'
                    ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                    : 'bg-rose-500/20 border-rose-400 text-rose-200'
                }`}
              >
                <span>
                  {activeDraftTeam === 'p1'
                    ? `🐯 ${p1Name}'s Turn`
                    : `🦅 ${p2Name}'s Turn`}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-stone-950 font-mono">
                  {Math.max(1, Math.ceil(draft.timerSec))}s
                </span>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-3">
              {/* P1 Drafted Deck */}
              <div className="col-span-3 bg-stone-950/85 border border-sky-500/50 rounded-2xl p-2.5 space-y-1">
                <div className="flex justify-between text-xs font-black text-sky-300 pb-1 border-b border-stone-800">
                  <span>🐯 {p1Name}</span>
                  <span>{draft.p1Deck.length} / 8</span>
                </div>
                {draft.p1Deck.map((id) => {
                  const c = LAGENDA_CARDS_BY_ID[id];
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-1.5 text-xs bg-sky-500/15 border border-sky-400/35 rounded-lg px-2 py-1"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <img
                          src={c.portraitUrl}
                          alt={c.name}
                          className="w-6 h-6 rounded object-contain bg-stone-900 shrink-0"
                        />
                        <span className="font-bold truncate">{c.name}</span>
                      </div>
                      <span className="font-black text-amber-300 shrink-0">{c.cost}</span>
                    </div>
                  );
                })}
              </div>

              {/* 4x4 Shared Illustrated Card Pool */}
              <div className="col-span-6 grid grid-cols-4 gap-2">
                {LAGENDA_CARDS.map((card) => {
                  const owner = draft.pickedBy[card.id];
                  return (
                    <button
                      key={card.id}
                      disabled={Boolean(owner)}
                      onClick={() => commitDraftPick(card.id)}
                      className={`relative text-left rounded-xl border-2 overflow-hidden transition ${
                        owner === 'p1'
                          ? 'border-sky-400 opacity-45 grayscale'
                          : owner === 'p2'
                            ? 'border-rose-400 opacity-45 grayscale'
                            : `${RARITY_BORDER[card.rarity]} hover:border-amber-300 hover:-translate-y-0.5`
                      }`}
                    >
                      <div className="h-20 w-full flex items-center justify-center p-1 bg-radial from-amber-500/10 to-transparent">
                        <img
                          src={card.portraitUrl}
                          alt={card.name}
                          className="h-full w-full object-contain drop-shadow"
                        />
                      </div>
                      <div className="px-2 py-1 bg-stone-950/90 border-t border-amber-900/50">
                        <div className="font-black text-[11px] truncate text-amber-100">
                          {card.name}
                        </div>
                        <div className="text-[9px] text-amber-200/70 truncate">
                          {card.shortTip}
                        </div>
                      </div>
                      <span className="absolute top-1 right-1 w-6 h-6 rounded-full bg-amber-400 text-stone-950 text-xs font-black flex items-center justify-center shadow">
                        {card.cost}
                      </span>
                      {owner && (
                        <span
                          className={`absolute top-1 left-1 text-[9px] font-black px-1.5 py-0.5 rounded ${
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
              <div className="col-span-3 bg-stone-950/85 border border-rose-500/50 rounded-2xl p-2.5 space-y-1">
                <div className="flex justify-between text-xs font-black text-rose-300 pb-1 border-b border-stone-800">
                  <span>🦅 {p2Name}</span>
                  <span>{draft.p2Deck.length} / 8</span>
                </div>
                {draft.p2Deck.map((id) => {
                  const c = LAGENDA_CARDS_BY_ID[id];
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-1.5 text-xs bg-rose-500/15 border border-rose-400/35 rounded-lg px-2 py-1"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <img
                          src={c.portraitUrl}
                          alt={c.name}
                          className="w-6 h-6 rounded object-contain bg-stone-900 shrink-0"
                        />
                        <span className="font-bold truncate">{c.name}</span>
                      </div>
                      <span className="font-black text-amber-300 shrink-0">{c.cost}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 4: ORNATE VICTORY CEREMONY + WINNER-STAYS-ON */}
      {phase === 'victory' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 backdrop-blur-md p-6">
          <div className="w-full max-w-2xl bg-gradient-to-b from-[#251a10]/96 to-[#140e09]/96 border-2 border-amber-400 rounded-3xl p-6 shadow-2xl text-center space-y-4">
            <div className="text-5xl">
              {hud.winner === 'p1' ? '🐯👑' : hud.winner === 'p2' ? '🦅👑' : '🤝'}
            </div>
            <div>
              <div className="text-xs font-black uppercase tracking-widest text-amber-400">
                {hud.winReason ?? 'MATCH COMPLETE'}
              </div>
              <h2 className="text-3xl sm:text-4xl font-black mt-1 text-white">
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
              <div className="bg-sky-500/10 border border-sky-400/50 rounded-2xl p-3 flex items-center gap-3">
                <img
                  src={hud.p1Mvp.portraitUrl}
                  alt={hud.p1Mvp.name}
                  className="w-16 h-16 rounded-xl object-contain bg-stone-950/80 border border-amber-500/50 p-1 shrink-0"
                />
                <div>
                  <div className="text-xs font-black text-sky-300">🐯 {p1Name}</div>
                  <div className="text-sm font-bold">
                    Damage: <span className="text-white">{hud.p1Damage.toLocaleString()}</span>
                  </div>
                  <div className="text-xs text-amber-200">
                    MVP: <strong>{hud.p1Mvp.name}</strong>
                  </div>
                </div>
              </div>
              <div className="bg-rose-500/10 border border-rose-400/50 rounded-2xl p-3 flex items-center gap-3">
                <img
                  src={hud.p2Mvp.portraitUrl}
                  alt={hud.p2Mvp.name}
                  className="w-16 h-16 rounded-xl object-contain bg-stone-950/80 border border-amber-500/50 p-1 shrink-0"
                />
                <div>
                  <div className="text-xs font-black text-rose-300">🦅 {p2Name}</div>
                  <div className="text-sm font-bold">
                    Damage: <span className="text-white">{hud.p2Damage.toLocaleString()}</span>
                  </div>
                  <div className="text-xs text-amber-200">
                    MVP: <strong>{hud.p2Mvp.name}</strong>
                  </div>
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
                className="py-3 rounded-2xl bg-stone-900 border-2 border-amber-400 text-amber-300 font-black text-base hover:bg-stone-800 transition"
              >
                {challengerQueue.length > 0 ? '⚔️ Next Challenger!' : '🔄 Rematch Duel'}
              </button>
              <button
                onClick={handleCompleteRoomRound}
                className="py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 text-stone-950 font-black text-base hover:brightness-110 transition"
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
