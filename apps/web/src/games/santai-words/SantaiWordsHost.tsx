import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AlertTriangle, Maximize2, Minimize2, Trophy } from 'lucide-react';
import type {
  SantaiWordsInput,
  SantaiWordsPhoneState,
  WordBoardCell,
  WordChallengeBanner,
  WordPlacementDraft,
  WordPlayerStanding,
  WordRackTile,
  WordsLangMode,
} from '@bilik-santai/shared';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import {
  BOARD_DIM,
  BONUS_GRID,
  CHALLENGE_SECONDS,
  MAX_WORDS_PLAYERS,
  TURN_SECONDS,
  createEmptyBoard,
  createTileBag,
  evaluatePlacement,
  findBestBotMove,
  getBonusLabel,
  getRackLimit,
  isBoardEmpty,
} from './wordEngine';

interface WordPlayer {
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  score: number;
  rack: WordRackTile[];
}

interface PendingChallenge {
  playerIndex: number;
  playerId: string;
  playerName: string;
  placements: WordPlacementDraft[];
  removedTiles: WordRackTile[];
  drawnTiles: WordRackTile[];
  words: string[];
  unlistedWords: string[];
  points: number;
  secondsLeft: number;
}

interface ScoreBurst {
  id: number;
  text: string;
  sub: string;
  tone: 'good' | 'warn' | 'bad';
  expiresAt: number;
}

interface HudState {
  langMode: WordsLangMode;
  canSwitchLang: boolean;
  phase: 'playing' | 'challenge' | 'game-over';
  activePlayerId: string;
  activePlayerName: string;
  activePlayerColor: string;
  turnSecondsLeft: number;
  bagCount: number;
  standings: WordPlayerStanding[];
  challenge: WordChallengeBanner | null;
  spectatorCount: number;
  lastEvent: string;
  burst: ScoreBurst | null;
}

// ─── 3D Board Geometry & Procedural Textures ────────────────────────────
const GRID_WORLD = 14.4;
const CELL_WORLD = GRID_WORLD / BOARD_DIM; // 0.96

function cellToWorld(row: number, col: number): { x: number; z: number } {
  const half = GRID_WORLD / 2;
  return {
    x: -half + (col + 0.5) * CELL_WORLD,
    z: -half + (row + 0.5) * CELL_WORLD,
  };
}

function createBoardTexture(langMode: WordsLangMode): THREE.CanvasTexture {
  const size = 1200;
  const cell = size / BOARD_DIM;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#E8DFCA';
  ctx.fillRect(0, 0, size, size);

  const bonusColors: Record<string, { bg: string; fg: string }> = {
    NONE: { bg: '#F3ECE0', fg: '#64748B' },
    DL: { bg: '#BAE6FD', fg: '#0369A1' },
    TL: { bg: '#2563EB', fg: '#FFFFFF' },
    DW: { bg: '#FDBA74', fg: '#9A3412' },
    TW: { bg: '#EF4444', fg: '#FFFFFF' },
    STAR: { bg: '#FFC83D', fg: '#0F172A' },
  };

  for (let r = 0; r < BOARD_DIM; r++) {
    for (let c = 0; c < BOARD_DIM; c++) {
      const b = BONUS_GRID[r][c];
      const pal = bonusColors[b];
      const x = c * cell;
      const y = r * cell;

      ctx.fillStyle = pal.bg;
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);

      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);

      const label = getBonusLabel(b, langMode);
      if (label) {
        ctx.fillStyle = pal.fg;
        ctx.font = b === 'STAR' ? '900 42px system-ui, sans-serif' : '900 24px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + cell / 2, y + cell / 2 + 1);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const tileTextureCache = new Map<string, THREE.CanvasTexture>();

function getTileFaceTexture(
  letter: string,
  points: number,
  isBlank: boolean,
  highlight: 'none' | 'new' | 'challenge',
): THREE.CanvasTexture {
  const key = `${letter}_${points}_${isBlank ? 'b' : 'n'}_${highlight}`;
  const existing = tileTextureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Warm ivory wood face
  ctx.fillStyle =
    highlight === 'challenge'
      ? '#FEF08A'
      : highlight === 'new'
        ? '#FFF7ED'
        : '#FDF8EC';
  ctx.fillRect(0, 0, 160, 160);

  // Subtle wood bevel & border
  ctx.strokeStyle =
    highlight === 'challenge'
      ? '#EF4444'
      : highlight === 'new'
        ? '#FF7A1A'
        : '#B48A5A';
  ctx.lineWidth = highlight === 'none' ? 8 : 14;
  ctx.strokeRect(7, 7, 146, 146);

  // Crisp letter
  ctx.fillStyle = isBlank ? '#0284C7' : '#0F172A';
  ctx.font = '900 94px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 74, 78);

  // Bottom-right points subscript
  ctx.fillStyle = isBlank ? '#0284C7' : '#334155';
  ctx.font = '900 32px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillText(String(points), 140, 142);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tileTextureCache.set(key, tex);
  return tex;
}

interface DropTileAnim {
  mesh: THREE.Mesh;
  startY: number;
  targetY: number;
  elapsed: number;
  duration: number;
}

export function SantaiWordsHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const finishRef = useRef(onFinishRound);
  finishRef.current = onFinishRound;
  const sendPhoneRef = useRef(onSendPhoneState);
  sendPhoneRef.current = onSendPhoneState;

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hud, setHud] = useState<HudState>({
    langMode: 'bm',
    canSwitchLang: true,
    phase: 'playing',
    activePlayerId: '',
    activePlayerName: '',
    activePlayerColor: '#FF7A1A',
    turnSecondsLeft: TURN_SECONDS,
    bagCount: 100,
    standings: [],
    challenge: null,
    spectatorCount: Math.max(0, room.players.length - MAX_WORDS_PLAYERS),
    lastEvent: 'Bahasa Melayu (8-tile) mode ready — Play the first word on ★!',
    burst: null,
  });

  const switchLangRef = useRef<((mode: WordsLangMode) => void) | null>(null);
  const finishNowRef = useRef<(() => void) | null>(null);
  const hostChallengeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  useEffect(() => {
    const mount = canvasWrapRef.current;
    if (!mount) return;

    const activeRoomPlayers = room.players.slice(0, MAX_WORDS_PLAYERS);
    const spectatorRoomPlayers = room.players.slice(MAX_WORDS_PLAYERS);

    // ─── Authoritative Game State ───────────────────────────────────
    let langMode: WordsLangMode = 'bm';
    let bag: WordRackTile[] = [];
    let board: (WordBoardCell | null)[][] = createEmptyBoard();
    let players: WordPlayer[] = [];
    let turnIndex = 0;
    let phase: 'playing' | 'challenge' | 'game-over' = 'playing';
    let turnTimer = TURN_SECONDS;
    let consecutivePasses = 0;
    let recentWords: { playerName: string; word: string; points: number }[] = [];
    let lastEvent = '';
    let pendingChallenge: PendingChallenge | null = null;
    let burstSeq = 1;
    let currentBurst: ScoreBurst | null = null;
    let botCooldown = 1.1;
    let gameOver = false;

    // ─── Three.js Scene Setup ───────────────────────────────────────
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B132B');
    scene.fog = new THREE.Fog('#0B132B', 26, 48);

    const width = mount.clientWidth || 1280;
    const height = mount.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 16.5, 11.4);
    camera.lookAt(0, 0, 0.6);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight('#FFFBEB', '#0F172A', 1.0));
    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.45);
    keyLight.position.set(8, 22, 10);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 48;
    keyLight.shadow.camera.left = -11;
    keyLight.shadow.camera.right = 11;
    keyLight.shadow.camera.top = 11;
    keyLight.shadow.camera.bottom = -11;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#00D4FF', 0.45);
    rimLight.position.set(-12, 10, -10);
    scene.add(rimLight);

    // Table surface
    const tableMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 17, 0.5, 48),
      new THREE.MeshStandardMaterial({ color: '#13203D', roughness: 0.8 }),
    );
    tableMesh.position.y = -0.65;
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    // Sculpted Walnut Wooden Board Frame
    const frameOuter = new THREE.Mesh(
      new THREE.BoxGeometry(GRID_WORLD + 1.25, 0.46, GRID_WORLD + 1.25),
      new THREE.MeshStandardMaterial({ color: '#4A2C1D', roughness: 0.45, metalness: 0.08 }),
    );
    frameOuter.position.y = -0.22;
    frameOuter.castShadow = true;
    frameOuter.receiveShadow = true;
    scene.add(frameOuter);

    // Brass corner accents
    const brassMat = new THREE.MeshStandardMaterial({ color: '#FFC83D', roughness: 0.25, metalness: 0.65 });
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.08, 16), brassMat);
        stud.position.set(sx * (GRID_WORLD / 2 + 0.36), 0.04, sz * (GRID_WORLD / 2 + 0.36));
        scene.add(stud);
      }
    }

    // 15×15 Board Surface Plane
    let boardTex = createBoardTexture(langMode);
    const boardPlaneMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.55 });
    const boardPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(GRID_WORLD, GRID_WORLD),
      boardPlaneMat,
    );
    boardPlane.rotation.x = -Math.PI / 2;
    boardPlane.position.y = 0.02;
    boardPlane.receiveShadow = true;
    scene.add(boardPlane);

    // 3D Tile Meshes Group
    const tilesGroup = new THREE.Group();
    scene.add(tilesGroup);
    const tileMeshMap = new Map<string, THREE.Mesh>();
    const dropAnims: DropTileAnim[] = [];
    const tileWoodSideMat = new THREE.MeshStandardMaterial({ color: '#D6B88D', roughness: 0.5 });
    const sharedTileGeo = new THREE.BoxGeometry(CELL_WORLD * 0.88, 0.24, CELL_WORLD * 0.88);

    const rebuild3DTiles = (animateKeys?: Set<string>) => {
      // Remove meshes for cleared squares (e.g., reverted challenge or mode switch)
      for (const [key, mesh] of tileMeshMap.entries()) {
        const [rs, cs] = key.split(',');
        const cell = board[Number(rs)][Number(cs)];
        if (!cell) {
          tilesGroup.remove(mesh);
          tileMeshMap.delete(key);
        }
      }

      const challengeKeys = new Set(
        pendingChallenge?.placements.map((p) => `${p.row},${p.col}`) ?? [],
      );

      for (let r = 0; r < BOARD_DIM; r++) {
        for (let c = 0; c < BOARD_DIM; c++) {
          const cell = board[r][c];
          if (!cell) continue;
          const key = `${r},${c}`;
          const highlight: 'none' | 'new' | 'challenge' = challengeKeys.has(key)
            ? 'challenge'
            : cell.isNew
              ? 'new'
              : 'none';
          const topTex = getTileFaceTexture(cell.letter, cell.points, cell.isBlank, highlight);

          let mesh = tileMeshMap.get(key);
          if (!mesh) {
            const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.32 });
            mesh = new THREE.Mesh(sharedTileGeo, [
              tileWoodSideMat,
              tileWoodSideMat,
              topMat,
              tileWoodSideMat,
              tileWoodSideMat,
              tileWoodSideMat,
            ]);
            const pos = cellToWorld(r, c);
            mesh.position.set(pos.x, 0.14, pos.z);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            tilesGroup.add(mesh);
            tileMeshMap.set(key, mesh);

            if (animateKeys?.has(key)) {
              mesh.position.y = 2.6;
              dropAnims.push({
                mesh,
                startY: 2.6,
                targetY: 0.14,
                elapsed: 0,
                duration: 0.34,
              });
            }
          } else {
            const mats = mesh.material as THREE.MeshStandardMaterial[];
            if (mats[2].map !== topTex) {
              mats[2].map = topTex;
              mats[2].needsUpdate = true;
            }
          }
        }
      }
    };

    // ─── Helper Logic ───────────────────────────────────────────────
    const drawTiles = (count: number): WordRackTile[] => {
      const drawn: WordRackTile[] = [];
      for (let i = 0; i < count && bag.length > 0; i++) {
        drawn.push(bag.pop()!);
      }
      return drawn;
    };

    const showBurst = (text: string, sub: string, tone: 'good' | 'warn' | 'bad' = 'good') => {
      currentBurst = {
        id: burstSeq++,
        text,
        sub,
        tone,
        expiresAt: performance.now() + 3400,
      };
    };

    const initFreshGame = (mode: WordsLangMode) => {
      langMode = mode;
      bag = createTileBag(mode);
      board = createEmptyBoard();
      const rackLimit = getRackLimit(mode);
      players = activeRoomPlayers.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
        score: 0,
        rack: drawTiles(rackLimit),
      }));
      turnIndex = 0;
      phase = 'playing';
      turnTimer = TURN_SECONDS;
      consecutivePasses = 0;
      recentWords = [];
      pendingChallenge = null;
      botCooldown = 1.0;
      lastEvent =
        mode === 'bm'
          ? `Bahasa Melayu (8-tile) mode — ${players[0]?.name ?? 'Player 1'} plays first on ★!`
          : `English Scrabble (7-tile) mode — ${players[0]?.name ?? 'Player 1'} plays first on ★!`;

      // Swap board texture for BM / EN bonus labels
      const nextTex = createBoardTexture(mode);
      boardPlaneMat.map = nextTex;
      boardPlaneMat.needsUpdate = true;
      boardTex.dispose();
      boardTex = nextTex;

      rebuild3DTiles();
      syncAll(players[0]?.id, 20);
    };

    const buildStandings = (): WordPlayerStanding[] =>
      players.map((p, idx) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        score: p.score,
        rackCount: p.rack.length,
        isActive: idx === turnIndex && !gameOver,
      }));

    const buildChallengeBanner = (): WordChallengeBanner | null =>
      pendingChallenge
        ? {
            playerId: pendingChallenge.playerId,
            playerName: pendingChallenge.playerName,
            words: pendingChallenge.words,
            unlistedWords: pendingChallenge.unlistedWords,
            points: pendingChallenge.points,
            secondsLeft: Math.max(0, Math.ceil(pendingChallenge.secondsLeft)),
          }
        : null;

    const syncAll = (vibratePlayerId?: string, vibrateMs?: number, errorForPlayer?: { id: string; msg: string }) => {
      const active = players[turnIndex] ?? players[0];
      const standings = buildStandings();
      const challengeBanner = buildChallengeBanner();
      const emptyBoard = isBoardEmpty(board);

      if (currentBurst && currentBurst.expiresAt <= performance.now()) {
        currentBurst = null;
      }

      setHud({
        langMode,
        canSwitchLang: emptyBoard && phase === 'playing' && !gameOver,
        phase,
        activePlayerId: active?.id ?? '',
        activePlayerName: active?.name ?? '',
        activePlayerColor: active?.color ?? '#FF7A1A',
        turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
        bagCount: bag.length,
        standings,
        challenge: challengeBanner,
        spectatorCount: spectatorRoomPlayers.length,
        lastEvent,
        burst: currentBurst,
      });

      const rackLimit = getRackLimit(langMode);

      for (const p of players) {
        if (p.isBot) continue;
        const isMyTurn = p.id === active?.id && phase === 'playing' && !gameOver;
        const canChallenge =
          phase === 'challenge' &&
          pendingChallenge !== null &&
          pendingChallenge.playerId !== p.id;
        const state: SantaiWordsPhoneState = {
          gameId: 'santai-words',
          role: 'player',
          langMode,
          phase,
          isMyTurn,
          activePlayerId: active?.id ?? '',
          activePlayerName: active?.name ?? '',
          activePlayerColor: active?.color ?? '#FF7A1A',
          turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
          bagCount: bag.length,
          rackLimit,
          myRack: p.rack,
          myScore: p.score,
          board,
          standings,
          challenge: challengeBanner,
          canChallenge,
          recentWords: recentWords.slice(-6),
          lastEvent,
          errorToast: errorForPlayer?.id === p.id ? errorForPlayer.msg : undefined,
          vibrate: vibratePlayerId === p.id ? vibrateMs : undefined,
        };
        sendPhoneRef.current(state, p.id);
      }

      for (const spec of spectatorRoomPlayers) {
        if (spec.isBot) continue;
        const specState: SantaiWordsPhoneState = {
          gameId: 'santai-words',
          role: 'spectator',
          langMode,
          phase,
          isMyTurn: false,
          activePlayerId: active?.id ?? '',
          activePlayerName: active?.name ?? '',
          activePlayerColor: active?.color ?? '#FF7A1A',
          turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
          bagCount: bag.length,
          rackLimit,
          myRack: [],
          myScore: 0,
          board,
          standings,
          challenge: challengeBanner,
          canChallenge: false,
          recentWords: recentWords.slice(-6),
          lastEvent,
        };
        sendPhoneRef.current(specState, spec.id);
      }
    };

    // ─── Finish & End-Rack Scoring ──────────────────────────────────
    const concludeMatch = (finisherId?: string, headlineOverride?: string) => {
      if (gameOver) return;
      gameOver = true;
      phase = 'game-over';
      pendingChallenge = null;
      sfx.victory();

      // Classic end-rack adjustment if a player emptied their rack
      if (finisherId) {
        const finisher = players.find((p) => p.id === finisherId);
        let bonusFromRacks = 0;
        for (const p of players) {
          if (p.id === finisherId) continue;
          const leftPts = p.rack.reduce((sum, t) => sum + t.points, 0);
          p.score = Math.max(0, p.score - leftPts);
          bonusFromRacks += leftPts;
        }
        if (finisher) finisher.score += bonusFromRacks;
      }

      const ranked = [...players].sort((a, b) => b.score - a.score);
      const winner = ranked[0];
      const rankPts = [500, 350, 250, 180];
      const scores: Record<string, { points: number; badge?: string }> = {};

      ranked.forEach((p, idx) => {
        scores[p.id] = {
          points: rankPts[idx] ?? 150,
          badge: idx === 0 ? `🏆 Wordmaster (${p.score} pts)` : `${p.score} pts`,
        };
      });
      for (const spec of spectatorRoomPlayers) {
        scores[spec.id] = { points: 80, badge: '👀 Word Fan' };
      }

      const headline =
        headlineOverride ?? `${winner.name} wins Santai Words with ${winner.score} pts!`;
      lastEvent = headline;
      syncAll();

      setTimeout(() => {
        finishRef.current({
          gameId: 'santai-words',
          headline,
          scores,
        });
      }, 1400);
    };

    finishNowRef.current = () => concludeMatch();

    const advanceTurn = () => {
      if (gameOver) return;
      phase = 'playing';
      pendingChallenge = null;
      turnIndex = (turnIndex + 1) % players.length;
      turnTimer = TURN_SECONDS;
      botCooldown = 1.0;
      const next = players[turnIndex];
      syncAll(next?.id, 18);
    };

    const clearIsNewFlags = () => {
      for (let r = 0; r < BOARD_DIM; r++) {
        for (let c = 0; c < BOARD_DIM; c++) {
          const cell = board[r][c];
          if (cell?.isNew) cell.isNew = false;
        }
      }
    };

    const finalizeChallengeAccepted = () => {
      if (!pendingChallenge) return;
      const pc = pendingChallenge;
      const mover = players[pc.playerIndex];
      mover.score += pc.points;
      recentWords.push({
        playerName: mover.name,
        word: pc.words[0],
        points: pc.points,
      });
      sfx.powerup();
      lastEvent = `✅ "${pc.words.join(', ')}" stood unchallenged (+${pc.points} pts)!`;
      showBurst(`+${pc.points} PTS!`, `${mover.name}: ${pc.words[0]}`, 'good');
      pendingChallenge = null;
      rebuild3DTiles();

      if (mover.rack.length === 0 && bag.length === 0) {
        concludeMatch(mover.id);
        return;
      }
      advanceTurn();
    };

    const triggerChallengeRejection = (challengerName: string) => {
      if (phase !== 'challenge' || !pendingChallenge) return;
      const pc = pendingChallenge;
      const mover = players[pc.playerIndex];

      // Remove placed tiles from board
      for (const p of pc.placements) {
        board[p.row][p.col] = null;
      }
      // Return newly drawn tiles to bag and restore original tiles to rack
      const drawnIds = new Set(pc.drawnTiles.map((t) => t.id));
      mover.rack = mover.rack.filter((t) => !drawnIds.has(t.id));
      bag.push(...pc.drawnTiles);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      mover.rack.push(...pc.removedTiles);

      sfx.foul();
      lastEvent = `🚨 ${challengerName} CHALLENGED "${pc.unlistedWords.join(', ')}"! Tiles returned to ${mover.name}.`;
      showBurst('CHALLENGED!', `"${pc.unlistedWords[0]}" rejected — turn lost!`, 'bad');
      pendingChallenge = null;
      rebuild3DTiles();
      advanceTurn();
    };

    hostChallengeRef.current = () => triggerChallengeRejection('Host');

    // ─── Handle Player / Bot Moves ──────────────────────────────────
    const handlePlayMove = (player: WordPlayer, placements: WordPlacementDraft[]) => {
      if (phase !== 'playing' || gameOver) return;
      const ev = evaluatePlacement(board, placements, player.rack, langMode);
      if (!ev.ok) {
        sfx.wrong();
        syncAll(player.id, 40, { id: player.id, msg: ev.error ?? 'Invalid placement.' });
        return;
      }

      clearIsNewFlags();
      const usedIds = new Set(placements.map((p) => p.tileId));
      const removedTiles: WordRackTile[] = [];
      const rackMap = new Map(player.rack.map((t) => [t.id, t]));
      const animateKeys = new Set<string>();

      for (const p of placements) {
        const tile = rackMap.get(p.tileId)!;
        removedTiles.push(tile);
        const chosen = (tile.letter === '*' ? p.letter : tile.letter).toUpperCase();
        board[p.row][p.col] = {
          letter: chosen,
          points: tile.points,
          isBlank: tile.letter === '*',
          ownerColor: player.color,
          isNew: true,
        };
        animateKeys.add(`${p.row},${p.col}`);
      }

      player.rack = player.rack.filter((t) => !usedIds.has(t.id));
      const drawnTiles = drawTiles(getRackLimit(langMode) - player.rack.length);
      player.rack.push(...drawnTiles);
      consecutivePasses = 0;

      // If any formed word is unlisted, open 8s Rival Challenge window!
      if (ev.unlistedWords.length > 0) {
        phase = 'challenge';
        pendingChallenge = {
          playerIndex: turnIndex,
          playerId: player.id,
          playerName: player.name,
          placements,
          removedTiles,
          drawnTiles,
          words: ev.words,
          unlistedWords: ev.unlistedWords,
          points: ev.points,
          secondsLeft: CHALLENGE_SECONDS,
        };
        sfx.countdownTick();
        lastEvent = `⚠️ ${player.name} played unlisted "${ev.unlistedWords.join(', ')}" (+${ev.points} pts) — 8s to Challenge!`;
        showBurst(`"${ev.unlistedWords[0]}"?`, 'Unlisted word — 8s Rival Challenge!', 'warn');
        rebuild3DTiles(animateKeys);
        syncAll();
        return;
      }

      // Valid dictionary word — lock in immediately!
      player.score += ev.points;
      recentWords.push({
        playerName: player.name,
        word: ev.words[0],
        points: ev.points,
      });
      sfx.powerup();
      const bonusTag = ev.isFullRackBonus ? ' 🔥 FULL RACK BONUS!' : '';
      lastEvent = `✓ ${player.name} played "${ev.words.join(' + ')}" for +${ev.points} pts!${bonusTag}`;
      showBurst(`+${ev.points} PTS!`, `${player.name}: ${ev.words[0]}${bonusTag}`, 'good');
      rebuild3DTiles(animateKeys);

      if (player.rack.length === 0 && bag.length === 0) {
        concludeMatch(player.id);
        return;
      }
      advanceTurn();
    };

    const handleInput = (playerId: string, input: SantaiWordsInput) => {
      if (gameOver) return;

      if (input.action === 'challenge') {
        if (phase !== 'challenge' || !pendingChallenge || pendingChallenge.playerId === playerId) return;
        const challenger = players.find((p) => p.id === playerId);
        triggerChallengeRejection(challenger?.name ?? 'Rival');
        return;
      }

      const active = players[turnIndex];
      if (!active || active.id !== playerId || phase !== 'playing') return;

      if (input.action === 'play') {
        handlePlayMove(active, input.placements);
        return;
      }

      if (input.action === 'swap') {
        if (bag.length < 7 || input.tileIds.length === 0) {
          syncAll(active.id, 30, { id: active.id, msg: 'Need at least 7 tiles in bag to swap.' });
          return;
        }
        const swapSet = new Set(input.tileIds);
        const toReturn = active.rack.filter((t) => swapSet.has(t.id));
        if (toReturn.length === 0) return;

        active.rack = active.rack.filter((t) => !swapSet.has(t.id));
        const replacements = drawTiles(toReturn.length);
        bag.push(...toReturn);
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        active.rack.push(...replacements);
        consecutivePasses = 0;
        sfx.pop();
        lastEvent = `🔄 ${active.name} swapped ${toReturn.length} tile${toReturn.length > 1 ? 's' : ''}.`;
        advanceTurn();
        return;
      }

      if (input.action === 'pass') {
        consecutivePasses += 1;
        sfx.pop();
        lastEvent = `⏭️ ${active.name} passed their turn.`;
        if (consecutivePasses >= players.length * 2) {
          concludeMatch(undefined, 'All players passed twice — Highest score wins!');
          return;
        }
        advanceTurn();
      }
    };

    switchLangRef.current = (mode: WordsLangMode) => {
      if (!isBoardEmpty(board) || phase !== 'playing' || gameOver) return;
      sfx.pop();
      initFreshGame(mode);
    };

    const unsubscribe = subscribeInputs((playerId, payload) => {
      if (payload.gameId !== 'santai-words') return;
      handleInput(playerId, payload);
    });

    // Boot in default Bahasa Melayu (8-tile) mode
    initFreshGame('bm');

    // ─── 60fps Loop ─────────────────────────────────────────────────
    const onResize = () => {
      const w = mount.clientWidth || 1280;
      const h = mount.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let lastNow = performance.now();
    let hudTickAcc = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;

      // Animate dropping 3D wooden tiles
      for (let i = dropAnims.length - 1; i >= 0; i--) {
        const a = dropAnims[i];
        a.elapsed += dt;
        const t = Math.min(1, a.elapsed / a.duration);
        const easeOutBounce =
          t < 0.72
            ? 1 - Math.pow(1 - t / 0.72, 2.2)
            : 1 - Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.14;
        a.mesh.position.y = a.startY + (a.targetY - a.startY) * easeOutBounce;
        if (t >= 1) {
          a.mesh.position.y = a.targetY;
          dropAnims.splice(i, 1);
        }
      }

      // Challenge countdown
      if (phase === 'challenge' && pendingChallenge && !gameOver) {
        const prevSec = Math.ceil(pendingChallenge.secondsLeft);
        pendingChallenge.secondsLeft -= dt;
        const nextSec = Math.ceil(pendingChallenge.secondsLeft);
        if (nextSec !== prevSec && nextSec > 0) {
          syncAll();
        }
        if (pendingChallenge.secondsLeft <= 0) {
          finalizeChallengeAccepted();
        }
      }

      // Playing turn timer & Bot AI
      if (phase === 'playing' && !gameOver) {
        const active = players[turnIndex];
        if (active?.isBot) {
          botCooldown -= dt;
          if (botCooldown <= 0) {
            botCooldown = 1.0;
            const move = findBestBotMove(board, active.rack, langMode);
            if (move) {
              handlePlayMove(active, move.placements);
            } else if (bag.length >= 7 && active.rack.length >= 3) {
              handleInput(active.id, {
                gameId: 'santai-words',
                action: 'swap',
                tileIds: active.rack.slice(0, 3).map((t) => t.id),
              });
            } else {
              handleInput(active.id, { gameId: 'santai-words', action: 'pass' });
            }
          }
        } else if (active) {
          turnTimer -= dt;
          hudTickAcc += dt;
          if (hudTickAcc >= 1) {
            hudTickAcc = 0;
            setHud((prev) => ({
              ...prev,
              turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
              burst:
                prev.burst && prev.burst.expiresAt <= performance.now()
                  ? null
                  : prev.burst,
            }));
          }
          if (turnTimer <= 0) {
            handleInput(active.id, { gameId: 'santai-words', action: 'pass' });
          }
        }
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      unsubscribe();
      boardTex.dispose();
      sharedTileGeo.dispose();
      tileWoodSideMat.dispose();
      renderer.dispose();
    };
  }, [room.players, subscribeInputs]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[100dvh] bg-[#0B132B] overflow-hidden select-none flex flex-col"
    >
      {/* Clean Two-Row Neo-Brutalist Top HUD */}
      <div className="relative z-20 px-3 py-2 bg-[#0F172A]/95 border-b-[3px] border-[#00D4FF]/40 flex flex-col gap-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="neo-pill bg-[#FF7A1A] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold shrink-0">
              🔤 Santai Words
            </span>

            {/* Interactive BM / EN Language Switch (enabled before Turn 1) */}
            <div className="inline-flex rounded-full border-2 border-[#0F172A] bg-slate-800 p-0.5 text-[11px] font-extrabold shrink-0">
              <button
                type="button"
                disabled={!hud.canSwitchLang}
                onClick={() => switchLangRef.current?.('bm')}
                className={`px-2.5 py-0.5 rounded-full transition ${
                  hud.langMode === 'bm'
                    ? 'bg-[#FFC83D] text-[#0F172A]'
                    : 'text-slate-300 hover:text-white'
                } ${hud.canSwitchLang ? 'cursor-pointer' : 'opacity-80 cursor-default'}`}
                title="Bahasa Melayu (8-tile rack)"
              >
                BM (8)
              </button>
              <button
                type="button"
                disabled={!hud.canSwitchLang}
                onClick={() => switchLangRef.current?.('en')}
                className={`px-2.5 py-0.5 rounded-full transition ${
                  hud.langMode === 'en'
                    ? 'bg-[#00D4FF] text-[#0F172A]'
                    : 'text-slate-300 hover:text-white'
                } ${hud.canSwitchLang ? 'cursor-pointer' : 'opacity-80 cursor-default'}`}
                title="English Crossword (7-tile rack)"
              >
                EN (7)
              </button>
            </div>

            <span className="neo-pill bg-white text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold shrink-0">
              🎒 Bag: {hud.bagCount}
            </span>
            {hud.spectatorCount > 0 && (
              <span className="neo-pill bg-slate-800 text-white border-slate-500 px-2 py-0.5 text-xs font-bold shrink-0">
                👀 {hud.spectatorCount}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => finishNowRef.current?.()}
              className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              Tally Winner
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="neo-pill bg-slate-800 text-white border-slate-500 px-2 py-0.5 text-xs font-bold cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={onExitToLobby}
              className="neo-pill bg-white text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold cursor-pointer"
            >
              Lobby
            </button>
          </div>
        </div>

        {/* Row 2: Live Player Score Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {hud.standings.map((p) => (
            <div
              key={p.id}
              className={`px-2.5 py-0.5 rounded-lg border-2 flex items-center gap-1.5 text-[11px] font-extrabold shrink-0 transition ${
                p.isActive
                  ? 'bg-[#FFC83D] border-white text-[#0F172A] shadow-[0_0_10px_rgba(255,200,61,0.5)]'
                  : 'bg-slate-900 border-slate-600 text-white'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-white shrink-0"
                style={{ backgroundColor: p.color }}
              />
              <span className="truncate max-w-[85px]">{p.name}</span>
              <span className={p.isActive ? 'text-[#0F172A]' : 'text-[#00D4FF]'}>
                {p.score} pts
              </span>
              <span className="opacity-70 text-[10px]">({p.rackCount} tiles)</span>
            </div>
          ))}
        </div>
      </div>

      {/* 3D Three.js Canvas Mount */}
      <div className="relative flex-1 min-h-0">
        <div ref={canvasWrapRef} className="w-full h-full" />

        {/* Score Burst Toast Top-Center */}
        {hud.burst && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 animate-pop">
            <div
              className={`neo-card-sm px-5 py-2 text-center ${
                hud.burst.tone === 'good'
                  ? 'bg-[#22C55E] text-[#0F172A]'
                  : hud.burst.tone === 'warn'
                    ? 'bg-[#FFC83D] text-[#0F172A]'
                    : 'bg-[#EF4444] text-white'
              }`}
            >
              <div className="font-display text-xl font-extrabold leading-none">
                {hud.burst.text}
              </div>
              <div className="text-xs font-extrabold mt-0.5">{hud.burst.sub}</div>
            </div>
          </div>
        )}

        {/* 8-Second Rival Challenge Banner */}
        {hud.challenge && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 max-w-md w-[92%]">
            <div className="neo-card bg-[#FFC83D] text-[#0F172A] p-4 flex items-center justify-between gap-3 animate-pop">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>Unlisted Word · {hud.challenge.secondsLeft}s to Challenge</span>
                </div>
                <div className="font-display text-lg font-extrabold truncate">
                  {hud.challenge.playerName}: “{hud.challenge.unlistedWords.join(', ')}” (+
                  {hud.challenge.points} pts)
                </div>
              </div>
              <button
                type="button"
                onClick={() => hostChallengeRef.current?.()}
                className="neo-btn bg-[#EF4444] text-white px-3.5 py-2 text-xs font-extrabold shrink-0 cursor-pointer"
              >
                🚨 Challenge!
              </button>
            </div>
          </div>
        )}

        {/* Compact Bottom-Center Event Ticker */}
        <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 max-w-[92%]">
          <div className="neo-pill bg-[#0F172A]/92 border-[#00D4FF] text-white px-3.5 py-1.5 flex items-center gap-2.5 text-xs font-bold shadow-lg">
            <span
              className="w-3 h-3 rounded-full border border-white shrink-0"
              style={{ backgroundColor: hud.activePlayerColor }}
            />
            <span className="font-extrabold text-[#FFC83D] shrink-0">
              {hud.activePlayerName} ({hud.turnSecondsLeft}s)
            </span>
            <span className="text-slate-400">·</span>
            <span className="truncate max-w-[460px]">{hud.lastEvent}</span>
          </div>
        </div>

        {/* Floating Spectator / Player Emoji Cheers */}
        {reactions.length > 0 && (
          <div className="pointer-events-none absolute bottom-12 right-4 z-20 flex flex-col items-end gap-2">
            {reactions.slice(-4).map((r) => (
              <div
                key={r.id}
                className="neo-pill bg-white text-[#0F172A] px-3 py-1 text-sm font-extrabold animate-pop"
              >
                <span className="text-xl">{r.emoji}</span>
                <span>{r.playerName}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
