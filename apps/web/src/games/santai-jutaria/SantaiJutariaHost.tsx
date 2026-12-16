import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Bot, Maximize2, Minimize2, Pause, Play, Trophy, WifiOff } from 'lucide-react';
import type {
  JutariaDeedSummary,
  JutariaOfferDeed,
  JutariaStandingEntry,
  JutariaTurnPhase,
  Player,
  SantaiJutariaInput,
  SantaiJutariaPhoneState,
} from '@bilik-santai/shared';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

const playClick = () => sfx.pop();
const playCountdownBeep = () => sfx.countdownTick();
const playDash = () => sfx.dash();
const playFanfare = () => sfx.victory();
const playHit = () => sfx.bump();
const playPop = () => sfx.powerup();
import {
  CHANCE_CARDS,
  CHEST_CARDS,
  GO_SALARY,
  GROUP_TILE_IDS,
  JAIL_BAIL,
  JAIL_TILE_INDEX,
  JUTARIA_TILES,
  MAX_BOARD_PLAYERS,
  MAX_ROUNDS,
  STARTING_CASH,
  TURN_LIMIT_SECONDS,
  formatRM,
  type JutariaCard,
  type JutariaTile,
} from './boardData';

interface TycoonPlayer {
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  originalIsBot: boolean;
  disconnected: boolean;
  botControlled: boolean;
  cash: number;
  position: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  lapsCompleted: number;
  bankrupt: boolean;
  bankruptOrder: number;
  doublesStreak: number;
}

interface TileOwnership {
  ownerId: string | null;
  houses: number; // 0..4 houses, 5 = hotel
  mortgaged: boolean;
}

interface ActiveCardBanner {
  deck: 'chance' | 'chest';
  title: string;
  text: string;
  playerName: string;
}

interface FloatingToast {
  id: number;
  text: string;
  tone: 'good' | 'bad' | 'info';
  expiresAt: number;
}

interface HudSnapshot {
  phase: JutariaTurnPhase;
  activePlayerId: string;
  activePlayerName: string;
  activePlayerColor: string;
  roundNum: number;
  maxRounds: number;
  turnSecondsLeft: number;
  freeParkingPot: number;
  lastDice: [number, number] | null;
  wasDoubles: boolean;
  lastEvent: string;
  standings: JutariaStandingEntry[];
  spectatorCount: number;
  activeCard: ActiveCardBanner | null;
  toasts: FloatingToast[];
  paused: boolean;
  pauseReason: string | null;
  disconnectedPlayers: { id: string; name: string; color: string }[];
}

// ─── Board Geometry Helpers (Classic 40-Tile Square Perimeter) ─────────
const CORNER_SIZE = 2.2;
const TILE_W = 1.3;
const BOARD_SPAN = CORNER_SIZE * 2 + TILE_W * 9; // 16.1
const HALF_BOARD = BOARD_SPAN / 2; // 8.05
const INNER_SPAN = BOARD_SPAN - CORNER_SIZE * 2; // 11.7

interface TileTransform {
  x: number;
  z: number;
  rotY: number;
  width: number;
  depth: number;
  isCorner: boolean;
}

function getTileTransform(index: number): TileTransform {
  const edgeOffset = HALF_BOARD - CORNER_SIZE / 2;
  if (index === 0) {
    return { x: edgeOffset, z: edgeOffset, rotY: 0, width: CORNER_SIZE, depth: CORNER_SIZE, isCorner: true };
  }
  if (index < 10) {
    const x = HALF_BOARD - CORNER_SIZE - (index - 0.5) * TILE_W;
    return { x, z: edgeOffset, rotY: 0, width: TILE_W, depth: CORNER_SIZE, isCorner: false };
  }
  if (index === 10) {
    return { x: -edgeOffset, z: edgeOffset, rotY: 0, width: CORNER_SIZE, depth: CORNER_SIZE, isCorner: true };
  }
  if (index < 20) {
    const z = HALF_BOARD - CORNER_SIZE - (index - 10 - 0.5) * TILE_W;
    return { x: -edgeOffset, z, rotY: -Math.PI / 2, width: TILE_W, depth: CORNER_SIZE, isCorner: false };
  }
  if (index === 20) {
    return { x: -edgeOffset, z: -edgeOffset, rotY: 0, width: CORNER_SIZE, depth: CORNER_SIZE, isCorner: true };
  }
  if (index < 30) {
    const x = -HALF_BOARD + CORNER_SIZE + (index - 20 - 0.5) * TILE_W;
    return { x, z: -edgeOffset, rotY: Math.PI, width: TILE_W, depth: CORNER_SIZE, isCorner: false };
  }
  if (index === 30) {
    return { x: edgeOffset, z: -edgeOffset, rotY: 0, width: CORNER_SIZE, depth: CORNER_SIZE, isCorner: true };
  }
  const z = -HALF_BOARD + CORNER_SIZE + (index - 30 - 0.5) * TILE_W;
  return { x: edgeOffset, z, rotY: Math.PI / 2, width: TILE_W, depth: CORNER_SIZE, isCorner: false };
}

// ─── Procedural Canvas Textures ─────────────────────────────────────────
function createTileTexture(tile: JutariaTile, isCorner: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = isCorner ? 256 : 168;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Base cream tile card
  ctx.fillStyle = isCorner ? '#FEF9E7' : '#F8FBFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Crisp Neo-Brutalist outer ink border
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  if (isCorner) {
    // Corner accent banner
    ctx.fillStyle = tile.color;
    ctx.fillRect(10, 10, canvas.width - 20, 44);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(10, 52, canvas.width - 20, 4);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tile.shortName, canvas.width / 2, 32);

    ctx.font = '72px system-ui, sans-serif';
    ctx.fillText(tile.icon ?? '🏁', canvas.width / 2, 134);

    ctx.fillStyle = '#0F172A';
    ctx.font = '800 20px system-ui, sans-serif';
    const sub =
      tile.kind === 'go'
        ? '+RM 2,000'
        : tile.kind === 'jail'
          ? 'JUST VISITING'
          : tile.kind === 'free-parking'
            ? 'BONUS POT'
            : 'TO JAIL!';
    ctx.fillText(sub, canvas.width / 2, 212);
  } else {
    if (tile.kind === 'property') {
      // Top color band (faces board interior)
      ctx.fillStyle = tile.color;
      ctx.fillRect(8, 8, canvas.width - 16, 56);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(8, 62, canvas.width - 16, 5);
    } else {
      ctx.fillStyle = '#EEF6FF';
      ctx.fillRect(8, 8, canvas.width - 16, 240);
      ctx.font = '56px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tile.icon ?? '⭐', canvas.width / 2, 74);
    }

    // Tile name (word wrap up to 2 lines)
    ctx.fillStyle = '#0F172A';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const words = tile.shortName.split(' ');
    const baseY = tile.kind === 'property' ? 118 : 146;
    if (words.length >= 2 && tile.shortName.length > 9) {
      const mid = Math.ceil(words.length / 2);
      ctx.fillText(words.slice(0, mid).join(' '), canvas.width / 2, baseY - 12);
      ctx.fillText(words.slice(mid).join(' '), canvas.width / 2, baseY + 14);
    } else {
      ctx.fillText(tile.shortName, canvas.width / 2, baseY);
    }

    // Price or tax footer
    if (tile.price) {
      ctx.fillStyle = '#0F172A';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.fillText(`RM ${tile.price.toLocaleString('en-MY')}`, canvas.width / 2, 216);
    } else if (tile.taxAmount) {
      ctx.fillStyle = '#DC2626';
      ctx.font = '900 22px system-ui, sans-serif';
      ctx.fillText(`-RM ${tile.taxAmount.toLocaleString('en-MY')}`, canvas.width / 2, 216);
    } else {
      ctx.fillStyle = tile.color;
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.fillText(tile.kind === 'chance' ? 'DRAW CARD' : 'BONUS CARD', canvas.width / 2, 216);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createCenterFeltTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  // Rich emerald board center
  const grad = ctx.createRadialGradient(512, 512, 80, 512, 512, 680);
  grad.addColorStop(0, '#166534');
  grad.addColorStop(1, '#0D3B26');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle decorative inner gold frame
  ctx.strokeStyle = 'rgba(255, 200, 61, 0.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(36, 36, 952, 952);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(56, 56, 912, 912);

  // Diagonal banner emblem
  ctx.save();
  ctx.translate(512, 512);
  ctx.rotate(-Math.PI / 4);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(-310, -84, 620, 168);
  ctx.fillStyle = '#FF7A1A';
  ctx.fillRect(-300, -74, 600, 148);
  ctx.strokeStyle = '#FFC83D';
  ctx.lineWidth = 8;
  ctx.strokeRect(-292, -66, 584, 132);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SANTAI JUTARIA', 0, -10);

  ctx.fillStyle = '#0F172A';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.fillText('MALAYSIA EDITION · RM', 0, 44);
  ctx.restore();

  // Deck outlines in corners
  ctx.save();
  ctx.translate(230, 230);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = 'rgba(14, 165, 233, 0.7)';
  ctx.lineWidth = 6;
  ctx.strokeRect(-95, -62, 190, 124);
  ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
  ctx.fillRect(-95, -62, 190, 124);
  ctx.fillStyle = '#E0F2FE';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHEST', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.translate(794, 794);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = 'rgba(255, 122, 26, 0.75)';
  ctx.lineWidth = 6;
  ctx.strokeRect(-95, -62, 190, 124);
  ctx.fillStyle = 'rgba(255, 122, 26, 0.24)';
  ctx.fillRect(-95, -62, 190, 124);
  ctx.fillStyle = '#FFEDD5';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CHANCE', 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDieFaceMaterial(pips: number): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 120, 120);

  const positions: Record<number, [number, number][]> = {
    1: [[64, 64]],
    2: [[36, 36], [92, 92]],
    3: [[36, 36], [64, 64], [92, 92]],
    4: [[36, 36], [92, 36], [36, 92], [92, 92]],
    5: [[36, 36], [92, 36], [64, 64], [36, 92], [92, 92]],
    6: [[36, 32], [92, 32], [36, 64], [92, 64], [36, 96], [92, 96]],
  };

  ctx.fillStyle = pips === 1 ? '#EF4444' : '#0F172A';
  for (const [x, y] of positions[pips]) {
    ctx.beginPath();
    ctx.arc(x, y, pips === 1 ? 15 : 11, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.05 });
}

function getDieEulerForValue(val: number): [number, number, number] {
  // Material order: [+x=3, -x=4, +y=1, -y=6, +z=2, -z=5]
  switch (val) {
    case 1:
      return [0, 0, 0];
    case 6:
      return [Math.PI, 0, 0];
    case 2:
      return [-Math.PI / 2, 0, 0];
    case 5:
      return [Math.PI / 2, 0, 0];
    case 3:
      return [0, 0, Math.PI / 2];
    case 4:
    default:
      return [0, 0, -Math.PI / 2];
  }
}

function createPawnMesh(colorHex: string): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.28,
    metalness: 0.15,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.4,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#FFC83D',
    roughness: 0.25,
    metalness: 0.55,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.14, 18), trimMat);
  base.position.y = 0.07;
  base.castShadow = true;
  group.add(base);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 0.56, 18), bodyMat);
  body.position.y = 0.42;
  body.castShadow = true;
  group.add(body);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.04, 10, 18), goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.7;
  group.add(collar);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 16), bodyMat);
  head.position.y = 0.92;
  head.castShadow = true;
  group.add(head);

  return group;
}

function buildBuildingsForTile(group: THREE.Group, houses: number): void {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
  }
  if (houses <= 0) return;

  if (houses >= 5) {
    // Crimson Hotel Tower
    const hotelMat = new THREE.MeshStandardMaterial({
      color: '#EF4444',
      roughness: 0.3,
      metalness: 0.15,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#FFC83D',
      roughness: 0.3,
      metalness: 0.4,
    });
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.36), hotelMat);
    tower.position.set(0, 0.26, 0);
    tower.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.42), roofMat);
    cap.position.set(0, 0.55, 0);
    group.add(tower, cap);
    return;
  }

  const houseMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.35 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.5 });
  const spacing = 0.28;
  const startX = -((houses - 1) * spacing) / 2;

  for (let i = 0; i < houses; i++) {
    const h = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.22, 0.21), houseMat);
    walls.position.y = 0.11;
    walls.castShadow = true;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.14, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 0.28;
    h.add(walls, roof);
    h.position.set(startX + i * spacing, 0, 0);
    group.add(h);
  }
}

function shuffleCards(cards: JutariaCard[]): JutariaCard[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function SantaiJutariaHost({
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
  const [hud, setHud] = useState<HudSnapshot>({
    phase: 'await-roll',
    activePlayerId: '',
    activePlayerName: '',
    activePlayerColor: '#FFC83D',
    roundNum: 1,
    maxRounds: MAX_ROUNDS,
    turnSecondsLeft: TURN_LIMIT_SECONDS,
    freeParkingPot: 1000,
    lastDice: null,
    wasDoubles: false,
    lastEvent: 'Welcome to Santai Jutaria! First tycoon rolls!',
    standings: [],
    spectatorCount: Math.max(0, room.players.length - MAX_BOARD_PLAYERS),
    activeCard: null,
    toasts: [],
    paused: false,
    pauseReason: null,
    disconnectedPlayers: [],
  });

  // Trigger host early finish & tally net worth
  const finishNowRef = useRef<(() => void) | null>(null);
  const initialPlayersRef = useRef<Player[]>(room.players);
  const syncRoomPlayersRef = useRef<((players: Player[]) => void) | null>(null);
  const resumeGameRef = useRef<(() => void) | null>(null);
  const togglePauseRef = useRef<(() => void) | null>(null);

  // Sync live player connect/disconnect changes into the running game without resetting the 3D board!
  useEffect(() => {
    syncRoomPlayersRef.current?.(room.players);
  }, [room.players]);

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

    const startingPlayers = initialPlayersRef.current;
    const activeRoomPlayers = startingPlayers.slice(0, MAX_BOARD_PLAYERS);
    const spectatorRoomPlayers = startingPlayers.slice(MAX_BOARD_PLAYERS);

    // ─── Core Authoritative State ───────────────────────────────────
    const tycoons: TycoonPlayer[] = activeRoomPlayers.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      isBot: p.isBot,
      originalIsBot: p.isBot,
      disconnected: !p.isBot && !p.connected,
      botControlled: false,
      cash: STARTING_CASH,
      position: 0,
      inJail: false,
      jailTurns: 0,
      jailFreeCards: 0,
      lapsCompleted: 0,
      bankrupt: false,
      bankruptOrder: 0,
      doublesStreak: 0,
    }));

    const ownership: Record<number, TileOwnership> = {};
    for (const tile of JUTARIA_TILES) {
      if (tile.kind === 'property' || tile.kind === 'station' || tile.kind === 'utility') {
        ownership[tile.id] = { ownerId: null, houses: 0, mortgaged: false };
      }
    }

    let chanceDeck = shuffleCards(CHANCE_CARDS);
    let chestDeck = shuffleCards(CHEST_CARDS);
    let turnIndex = 0;
    let roundNum = 1;
    let phase: JutariaTurnPhase = 'await-roll';
    let freeParkingPot = 1000;
    let lastDice: [number, number] | null = null;
    let wasDoubles = false;
    let lastEvent = `${tycoons[0]?.name ?? 'Player 1'}'s turn — Roll the 3D dice!`;
    let turnTimer = TURN_LIMIT_SECONDS;
    let bankruptCounter = 0;
    let gameOver = false;
    let isPaused = false;
    let pausedForDisconnect = false;
    let pauseReason: string | null = null;
    let disposed = false;

    let pendingDebt: { amount: number; creditorId: string | null; toPot?: boolean } | null = null;
    let landedUpgradeTileId: number | null = null;
    let activeCardBanner: ActiveCardBanner | null = null;
    let activeCardTimer = 0;
    let toastSeq = 1;
    let toasts: FloatingToast[] = [];

    // Animation state
    let diceAnim = {
      active: false,
      elapsed: 0,
      duration: 0.95,
      d1: 1,
      d2: 1,
      onComplete: null as (() => void) | null,
    };

    let moveAnim = {
      active: false,
      playerIndex: 0,
      stepsRemaining: 0,
      direction: 1 as 1 | -1,
      stepElapsed: 0,
      stepDuration: 0.17,
      fromTile: 0,
      toTile: 0,
      passGoBonus: true,
      onComplete: null as (() => void) | null,
    };

    let botActionCooldown = 0.9;

    // ─── Rule Helpers ───────────────────────────────────────────────
    const addToast = (text: string, tone: 'good' | 'bad' | 'info' = 'info') => {
      const nowMs = performance.now();
      toasts = [
        ...toasts.filter((t) => t.expiresAt > nowMs).slice(-1),
        { id: toastSeq++, text, tone, expiresAt: nowMs + 4200 },
      ];
    };

    const hasMonopoly = (playerId: string, group: string): boolean => {
      const ids = GROUP_TILE_IDS[group];
      if (!ids || ids.length === 0) return false;
      return ids.every((tid) => ownership[tid]?.ownerId === playerId);
    };

    const countOwnedInGroup = (playerId: string, group: string): number => {
      const ids = GROUP_TILE_IDS[group] ?? [];
      return ids.filter((tid) => ownership[tid]?.ownerId === playerId).length;
    };

    const computeTileRent = (tile: JutariaTile, ownerId: string, diceSum: number): number => {
      const own = ownership[tile.id];
      if (!own || own.mortgaged) return 0;
      if (tile.kind === 'station') {
        const count = countOwnedInGroup(ownerId, 'station');
        return [250, 500, 1000, 2000][Math.max(0, Math.min(3, count - 1))];
      }
      if (tile.kind === 'utility') {
        const count = countOwnedInGroup(ownerId, 'utility');
        return diceSum * (count >= 2 ? 100 : 40);
      }
      if (tile.kind === 'property') {
        if (own.houses > 0 && tile.rentHouses) {
          return tile.rentHouses[Math.min(4, own.houses - 1)];
        }
        const base = tile.rentBase ?? 0;
        return hasMonopoly(ownerId, tile.group) ? base * 2 : base;
      }
      return 0;
    };

    const computeNetWorth = (p: TycoonPlayer): number => {
      if (p.bankrupt) return 0;
      let total = p.cash;
      for (const tile of JUTARIA_TILES) {
        const own = ownership[tile.id];
        if (own?.ownerId === p.id && tile.price) {
          total += own.mortgaged ? Math.round(tile.price * 0.5) : tile.price;
          total += own.houses * (tile.houseCost ?? 0);
        }
      }
      return total;
    };

    const canBuildOnTile = (player: TycoonPlayer, tile: JutariaTile): boolean => {
      if (tile.kind !== 'property' || !tile.houseCost) return false;
      const own = ownership[tile.id];
      if (!own || own.ownerId !== player.id || own.mortgaged || own.houses >= 5) return false;
      // Classic Jutaria rule: only upgrade a property you just landed on (1 upgrade per landing, no monopoly required)
      if (landedUpgradeTileId !== tile.id || player.position !== tile.id) return false;
      return player.cash >= tile.houseCost;
    };

    const canSellHouseOnTile = (player: TycoonPlayer, tile: JutariaTile): boolean => {
      if (tile.kind !== 'property') return false;
      const own = ownership[tile.id];
      if (!own || own.ownerId !== player.id || own.houses <= 0) return false;
      return true;
    };

    const canMortgageTile = (player: TycoonPlayer, tile: JutariaTile): boolean => {
      const own = ownership[tile.id];
      if (!own || own.ownerId !== player.id || own.mortgaged) return false;
      if (tile.kind === 'property' && own.houses > 0) return false;
      return true;
    };

    const canUnmortgageTile = (player: TycoonPlayer, tile: JutariaTile): boolean => {
      const own = ownership[tile.id];
      if (!own || own.ownerId !== player.id || !own.mortgaged || !tile.price) return false;
      return player.cash >= Math.round(tile.price * 0.55);
    };

    const buildStandings = (): JutariaStandingEntry[] => {
      return tycoons.map((t, idx) => {
        const deedCount = Object.values(ownership).filter((o) => o.ownerId === t.id).length;
        return {
          id: t.id,
          name: t.name,
          color: t.color,
          cash: t.cash,
          netWorth: computeNetWorth(t),
          deedCount,
          tileName: JUTARIA_TILES[t.position]?.shortName ?? 'GO',
          inJail: t.inJail,
          bankrupt: t.bankrupt,
          isActive: idx === turnIndex && !gameOver,
          disconnected: t.disconnected,
          botControlled: t.botControlled,
        };
      });
    };

    const buildDeedList = (player: TycoonPlayer, canActNow: boolean): JutariaDeedSummary[] => {
      const deeds: JutariaDeedSummary[] = [];
      for (const tile of JUTARIA_TILES) {
        const own = ownership[tile.id];
        if (!own || own.ownerId !== player.id || !tile.price) continue;
        if (tile.kind !== 'property' && tile.kind !== 'station' && tile.kind !== 'utility') continue;
        deeds.push({
          tileId: tile.id,
          name: tile.name,
          kind: tile.kind,
          group: tile.group,
          groupColor: tile.color,
          price: tile.price,
          houses: own.houses,
          mortgaged: own.mortgaged,
          houseCost: tile.houseCost ?? 0,
          currentRent: computeTileRent(tile, player.id, 7),
          canBuild: canActNow && phase !== 'debt-rescue' && canBuildOnTile(player, tile),
          canSellHouse: canActNow && canSellHouseOnTile(player, tile),
          canMortgage: canActNow && canMortgageTile(player, tile),
          canUnmortgage: canActNow && phase !== 'debt-rescue' && canUnmortgageTile(player, tile),
          hasMonopoly: tile.kind === 'property' && hasMonopoly(player.id, tile.group),
        });
      }
      return deeds;
    };

    const buildOfferDeed = (player: TycoonPlayer): JutariaOfferDeed | null => {
      if (phase !== 'buy-decision') return null;
      const tile = JUTARIA_TILES[player.position];
      if (!tile || !tile.price) return null;
      if (tile.kind !== 'property' && tile.kind !== 'station' && tile.kind !== 'utility') return null;
      const groupIds = GROUP_TILE_IDS[tile.group] ?? [tile.id];
      return {
        tileId: tile.id,
        name: tile.name,
        kind: tile.kind,
        group: tile.group,
        groupColor: tile.color,
        price: tile.price,
        rentBase: tile.rentBase ?? 0,
        rentMonopoly: tile.kind === 'property' ? (tile.rentBase ?? 0) * 2 : undefined,
        rentHouses: tile.rentHouses,
        houseCost: tile.houseCost ?? 0,
        ownedInGroup: countOwnedInGroup(player.id, tile.group),
        groupTotal: groupIds.length,
        canAfford: player.cash >= tile.price,
      };
    };

    // ─── Three.js 3D Scene Setup ────────────────────────────────────
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B132B');
    scene.fog = new THREE.Fog('#0B132B', 26, 48);

    const width = mount.clientWidth || 1280;
    const height = mount.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    const defaultCamPos = new THREE.Vector3(0, 16.4, 15.1);
    const defaultLookAt = new THREE.Vector3(0, 0, 0.9);
    camera.position.copy(defaultCamPos);
    camera.lookAt(defaultLookAt);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    // Lighting
    const hemi = new THREE.HemisphereLight('#E0F2FE', '#0F172A', 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFBEB', 1.45);
    keyLight.position.set(10, 22, 12);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 48;
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#00D4FF', 0.55);
    rimLight.position.set(-14, 10, -12);
    scene.add(rimLight);

    // Table surface beneath board
    const tableMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(16, 17, 0.6, 48),
      new THREE.MeshStandardMaterial({ color: '#13203D', roughness: 0.75 }),
    );
    tableMesh.position.y = -0.65;
    tableMesh.receiveShadow = true;
    scene.add(tableMesh);

    // Thick Board Plinth
    const boardPlinth = new THREE.Mesh(
      new THREE.BoxGeometry(BOARD_SPAN + 0.6, 0.46, BOARD_SPAN + 0.6),
      new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.45, metalness: 0.15 }),
    );
    boardPlinth.position.y = -0.22;
    boardPlinth.receiveShadow = true;
    boardPlinth.castShadow = true;
    scene.add(boardPlinth);

    // Center Felt Plane
    const centerFeltTex = createCenterFeltTexture();
    const centerFelt = new THREE.Mesh(
      new THREE.PlaneGeometry(INNER_SPAN, INNER_SPAN),
      new THREE.MeshStandardMaterial({ map: centerFeltTex, roughness: 0.6 }),
    );
    centerFelt.rotation.x = -Math.PI / 2;
    centerFelt.position.y = 0.02;
    centerFelt.receiveShadow = true;
    scene.add(centerFelt);

    // 3D Chance & Chest Card Decks on Center Felt
    const chestDeckMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.28, 1.25),
      new THREE.MeshStandardMaterial({ color: '#0EA5E9', roughness: 0.35 }),
    );
    chestDeckMesh.position.set(-3.2, 0.16, -3.2);
    chestDeckMesh.rotation.y = Math.PI / 4;
    chestDeckMesh.castShadow = true;
    scene.add(chestDeckMesh);

    const chanceDeckMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.28, 1.25),
      new THREE.MeshStandardMaterial({ color: '#FF7A1A', roughness: 0.35 }),
    );
    chanceDeckMesh.position.set(3.2, 0.16, 3.2);
    chanceDeckMesh.rotation.y = Math.PI / 4;
    chanceDeckMesh.castShadow = true;
    scene.add(chanceDeckMesh);

    // Center Free Parking Gold Coin Stack
    const potGroup = new THREE.Group();
    potGroup.position.set(-2.6, 0.02, 2.6);
    const potStackMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.58, 0.22, 20),
      new THREE.MeshStandardMaterial({ color: '#FFC83D', roughness: 0.22, metalness: 0.65 }),
    );
    potStackMesh.position.y = 0.11;
    potStackMesh.castShadow = true;
    potGroup.add(potStackMesh);
    scene.add(potGroup);

    // Build all 40 3D Tiles + Owner Bars + Building Anchors
    const tileTransforms: TileTransform[] = [];
    const ownerBars: Record<number, THREE.Mesh> = {};
    const buildingGroups: Record<number, THREE.Group> = {};
    const tileTextures: THREE.CanvasTexture[] = [];

    for (let i = 0; i < JUTARIA_TILES.length; i++) {
      const tile = JUTARIA_TILES[i];
      const tr = getTileTransform(i);
      tileTransforms.push(tr);

      const tileGroup = new THREE.Group();
      tileGroup.position.set(tr.x, 0.02, tr.z);
      tileGroup.rotation.y = tr.rotY;

      const tex = createTileTexture(tile, tr.isCorner);
      tileTextures.push(tex);
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(tr.width - 0.03, tr.depth - 0.03),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 }),
      );
      face.rotation.x = -Math.PI / 2;
      face.position.y = 0.01;
      face.receiveShadow = true;
      tileGroup.add(face);

      if (tile.kind === 'property' || tile.kind === 'station' || tile.kind === 'utility') {
        const barMat = new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          roughness: 0.3,
          metalness: 0.1,
        });
        const bar = new THREE.Mesh(new THREE.BoxGeometry(tr.width - 0.14, 0.09, 0.16), barMat);
        bar.position.set(0, 0.055, tr.depth / 2 - 0.14);
        bar.visible = false;
        bar.castShadow = true;
        tileGroup.add(bar);
        ownerBars[tile.id] = bar;
      }

      if (tile.kind === 'property') {
        const bGroup = new THREE.Group();
        bGroup.position.set(0, 0.02, -tr.depth / 2 + 0.28);
        tileGroup.add(bGroup);
        buildingGroups[tile.id] = bGroup;
      }

      scene.add(tileGroup);
    }

    // 3D Dice
    const dieMaterials = [
      createDieFaceMaterial(3),
      createDieFaceMaterial(4),
      createDieFaceMaterial(1),
      createDieFaceMaterial(6),
      createDieFaceMaterial(2),
      createDieFaceMaterial(5),
    ];
    const die1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), dieMaterials);
    const die2 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.76), dieMaterials);
    die1.position.set(-0.62, 0.42, 0.1);
    die2.position.set(0.62, 0.42, -0.1);
    die1.castShadow = true;
    die2.castShadow = true;
    scene.add(die1, die2);

    // 3D Player Pawns + Active Ring
    const pawnMeshes: THREE.Group[] = tycoons.map((t) => {
      const m = createPawnMesh(t.color);
      scene.add(m);
      return m;
    });

    const activeRing = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.54, 24),
      new THREE.MeshBasicMaterial({ color: '#FFC83D', side: THREE.DoubleSide }),
    );
    activeRing.rotation.x = -Math.PI / 2;
    activeRing.position.y = 0.05;
    scene.add(activeRing);

    const getPawnSlotPos = (tileIndex: number, playerIndex: number): THREE.Vector3 => {
      const tr = tileTransforms[tileIndex];
      const offsets: [number, number][] = [
        [-0.36, -0.32],
        [0.36, -0.32],
        [-0.36, 0.32],
        [0.36, 0.32],
        [0, -0.55],
        [0, 0.55],
      ];
      const [ox, oz] = offsets[playerIndex % offsets.length];
      const cos = Math.cos(tr.rotY);
      const sin = Math.sin(tr.rotY);
      const rx = ox * cos - oz * sin;
      const rz = ox * sin + oz * cos;
      return new THREE.Vector3(tr.x + rx, 0.03, tr.z + rz);
    };

    const syncBoardVisuals = () => {
      // Update ownership strips & 3D houses/hotels
      for (const tile of JUTARIA_TILES) {
        const own = ownership[tile.id];
        const bar = ownerBars[tile.id];
        if (own && bar) {
          if (own.ownerId) {
            const owner = tycoons.find((t) => t.id === own.ownerId);
            bar.visible = true;
            const mat = bar.material as THREE.MeshStandardMaterial;
            mat.color.set(owner?.color ?? '#FFFFFF');
            mat.opacity = own.mortgaged ? 0.35 : 1;
            mat.transparent = own.mortgaged;
          } else {
            bar.visible = false;
          }
        }
        const bGroup = buildingGroups[tile.id];
        if (own && bGroup) {
          buildBuildingsForTile(bGroup, own.houses);
        }
      }

      // Scale Free Parking gold pot
      const potScaleY = Math.max(0.5, Math.min(4.2, freeParkingPot / 1000));
      potStackMesh.scale.set(1, potScaleY, 1);
      potStackMesh.position.y = 0.11 * potScaleY;

      // Sync resting pawns
      for (let i = 0; i < tycoons.length; i++) {
        const t = tycoons[i];
        pawnMeshes[i].visible = !t.bankrupt;
        if (!t.bankrupt && !(moveAnim.active && moveAnim.playerIndex === i)) {
          pawnMeshes[i].position.copy(getPawnSlotPos(t.position, i));
        }
      }
    };

    // ─── Phone & HUD Broadcast ──────────────────────────────────────
    const syncAll = (vibrateTargetId?: string, vibrateMs?: number) => {
      syncBoardVisuals();
      const activePlayer = tycoons[turnIndex] ?? tycoons[0];
      const standings = buildStandings();

      const nowMs = performance.now();
      toasts = toasts.filter((t) => t.expiresAt > nowMs);

      const disconnectedPlayers = tycoons
        .filter((t) => !t.originalIsBot && t.disconnected)
        .map((t) => ({ id: t.id, name: t.name, color: t.color }));
      const disconnectedNames = disconnectedPlayers.map((d) => d.name);

      setHud({
        phase,
        activePlayerId: activePlayer?.id ?? '',
        activePlayerName: activePlayer?.name ?? '',
        activePlayerColor: activePlayer?.color ?? '#FFC83D',
        roundNum,
        maxRounds: MAX_ROUNDS,
        turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
        freeParkingPot,
        lastDice,
        wasDoubles,
        lastEvent,
        standings,
        spectatorCount: spectatorRoomPlayers.length,
        activeCard: activeCardBanner,
        toasts: [...toasts],
        paused: isPaused,
        pauseReason,
        disconnectedPlayers,
      });

      const creditorName = pendingDebt?.creditorId
        ? tycoons.find((t) => t.id === pendingDebt?.creditorId)?.name ?? 'Bank'
        : 'Bank';

      for (const t of tycoons) {
        if (t.originalIsBot) continue;
        const isMyTurn =
          t.id === activePlayer?.id && !gameOver && !t.bankrupt && !t.botControlled && !t.disconnected;
        const canManage = isMyTurn && !isPaused && (phase === 'await-roll' || phase === 'post-action' || phase === 'debt-rescue');
        const state: SantaiJutariaPhoneState = {
          gameId: 'santai-jutaria',
          role: 'player',
          phase,
          isMyTurn,
          activePlayerId: activePlayer?.id ?? '',
          activePlayerName: activePlayer?.name ?? '',
          activePlayerColor: activePlayer?.color ?? '#FFC83D',
          roundNum,
          maxRounds: MAX_ROUNDS,
          turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
          freeParkingPot,
          lastDice,
          wasDoubles,
          myCash: t.cash,
          myNetWorth: computeNetWorth(t),
          myTileIndex: t.position,
          myTileName: JUTARIA_TILES[t.position]?.name ?? 'GO',
          myInJail: t.inJail,
          myJailTurns: t.jailTurns,
          myJailFreeCards: t.jailFreeCards,
          myLapsCompleted: t.lapsCompleted,
          myBankrupt: t.bankrupt,
          debtAmount: isMyTurn && pendingDebt ? pendingDebt.amount : 0,
          debtCreditorName: isMyTurn && pendingDebt ? creditorName : undefined,
          offerDeed: isMyTurn ? buildOfferDeed(t) : null,
          landedUpgradeTileId:
            isMyTurn &&
            (phase === 'post-action' || phase === 'await-roll') &&
            landedUpgradeTileId !== null
              ? landedUpgradeTileId
              : null,
          myDeeds: buildDeedList(t, canManage),
          standings,
          lastEvent,
          paused: isPaused,
          pauseReason: pauseReason ?? undefined,
          disconnectedNames: disconnectedNames.length > 0 ? disconnectedNames : undefined,
          vibrate: vibrateTargetId === t.id ? vibrateMs : undefined,
        };
        sendPhoneRef.current(state, t.id);
      }

      for (const spec of spectatorRoomPlayers) {
        if (spec.isBot) continue;
        const specState: SantaiJutariaPhoneState = {
          gameId: 'santai-jutaria',
          role: 'spectator',
          phase,
          isMyTurn: false,
          activePlayerId: activePlayer?.id ?? '',
          activePlayerName: activePlayer?.name ?? '',
          activePlayerColor: activePlayer?.color ?? '#FFC83D',
          roundNum,
          maxRounds: MAX_ROUNDS,
          turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
          freeParkingPot,
          lastDice,
          wasDoubles,
          myCash: 0,
          myNetWorth: 0,
          myTileIndex: 0,
          myTileName: 'Spectating',
          myInJail: false,
          myJailTurns: 0,
          myJailFreeCards: 0,
          myLapsCompleted: 0,
          myBankrupt: false,
          debtAmount: 0,
          landedUpgradeTileId: null,
          myDeeds: [],
          standings,
          lastEvent,
          paused: isPaused,
          pauseReason: pauseReason ?? undefined,
          disconnectedNames: disconnectedNames.length > 0 ? disconnectedNames : undefined,
        };
        sendPhoneRef.current(specState, spec.id);
      }
    };

    // ─── Game Finish & Scoring ──────────────────────────────────────
    const concludeMatch = (headlineOverride?: string) => {
      if (gameOver) return;
      gameOver = true;
      phase = 'game-over';
      playFanfare();

      const ranked = [...tycoons].sort((a, b) => {
        if (a.bankrupt !== b.bankrupt) return a.bankrupt ? 1 : -1;
        if (a.bankrupt && b.bankrupt) return b.bankruptOrder - a.bankruptOrder;
        return computeNetWorth(b) - computeNetWorth(a);
      });

      const winner = ranked[0];
      const rankPoints = [500, 350, 250, 180, 130, 100];
      const scores: Record<string, { points: number; badge?: string }> = {};

      ranked.forEach((t, idx) => {
        const nw = computeNetWorth(t);
        const hotelCount = Object.values(ownership).filter(
          (o) => o.ownerId === t.id && o.houses >= 5,
        ).length;
        const badge = t.bankrupt
          ? '💸 Bankrupt'
          : idx === 0
            ? `🏆 Jutawan (${formatRM(nw)})`
            : hotelCount > 0
              ? `🏨 ${formatRM(nw)}`
              : formatRM(nw);
        scores[t.id] = {
          points: t.bankrupt ? 60 : (rankPoints[idx] ?? 100),
          badge,
        };
      });

      for (const spec of spectatorRoomPlayers) {
        scores[spec.id] = { points: 80, badge: '👀 VIP Spectator' };
      }

      const headline =
        headlineOverride ?? `${winner.name} is the Santai Jutawan (${formatRM(computeNetWorth(winner))})!`;
      lastEvent = headline;
      syncAll();

      setTimeout(() => {
        finishRef.current({
          gameId: 'santai-jutaria',
          headline,
          scores,
        });
      }, 1400);
    };

    finishNowRef.current = () => concludeMatch();

    const checkVictory = (): boolean => {
      const solvent = tycoons.filter((t) => !t.bankrupt);
      if (solvent.length <= 1) {
        const champ = solvent[0] ?? tycoons[0];
        concludeMatch(`${champ.name} bankrupted everyone — Ultimate Jutawan!`);
        return true;
      }
      return false;
    };

    // ─── Payment & Debt Flow ────────────────────────────────────────
    const chargePlayer = (
      player: TycoonPlayer,
      amount: number,
      creditorId: string | null,
      reason: string,
      toPot = false,
      afterPaid?: () => void,
    ) => {
      if (amount <= 0) {
        afterPaid?.();
        return;
      }
      if (player.cash >= amount) {
        player.cash -= amount;
        if (creditorId) {
          const cred = tycoons.find((t) => t.id === creditorId);
          if (cred && !cred.bankrupt) cred.cash += amount;
        } else if (toPot) {
          freeParkingPot += amount;
        }
        playHit();
        addToast(`${player.name} paid ${formatRM(amount)} (${reason})`, 'bad');
        lastEvent = `${player.name} paid ${formatRM(amount)} for ${reason}.`;
        afterPaid?.();
        return;
      }

      // Enter Debt Rescue phase
      pendingDebt = { amount, creditorId, toPot };
      phase = 'debt-rescue';
      turnTimer = TURN_LIMIT_SECONDS;
      playHit();
      lastEvent = `${player.name} needs ${formatRM(amount)} for ${reason}! Mortgage or sell houses!`;
      addToast(`⚠️ ${player.name} owes ${formatRM(amount)}!`, 'bad');
      syncAll(player.id, 45);
    };

    const bankruptPlayer = (player: TycoonPlayer) => {
      const creditorId = pendingDebt?.creditorId ?? null;
      const creditor = creditorId ? tycoons.find((t) => t.id === creditorId && !t.bankrupt) : null;

      if (creditor) {
        creditor.cash += Math.max(0, player.cash);
      } else if (pendingDebt?.toPot) {
        freeParkingPot += Math.max(0, player.cash);
      }
      player.cash = 0;
      player.bankrupt = true;
      player.bankruptOrder = ++bankruptCounter;
      player.inJail = false;

      // Transfer deeds to creditor or reset to bank
      for (const tile of JUTARIA_TILES) {
        const own = ownership[tile.id];
        if (own && own.ownerId === player.id) {
          if (creditor) {
            own.ownerId = creditor.id;
            own.houses = 0;
          } else {
            own.ownerId = null;
            own.houses = 0;
            own.mortgaged = false;
          }
        }
      }

      pendingDebt = null;
      wasDoubles = false;
      playHit();
      lastEvent = `💸 ${player.name} declared BANKRUPTCY!`;
      addToast(`💸 ${player.name} is BANKRUPT!`, 'bad');

      if (!checkVictory()) {
        advanceToNextTurn();
      }
    };

    // ─── Turn Progression ───────────────────────────────────────────
    const finishActionStep = () => {
      if (gameOver) return;
      const active = tycoons[turnIndex];
      if (!active || active.bankrupt) {
        advanceToNextTurn();
        return;
      }
      if (wasDoubles && !active.inJail) {
        phase = 'await-roll';
        turnTimer = TURN_LIMIT_SECONDS;
        botActionCooldown = 0.85;
        lastEvent = `🎲 DOUBLES! ${active.name} rolls again!`;
        syncAll(active.id, 24);
      } else {
        phase = 'post-action';
        turnTimer = TURN_LIMIT_SECONDS;
        botActionCooldown = 0.75;
        syncAll();
      }
    };

    const advanceToNextTurn = () => {
      if (gameOver) return;
      pendingDebt = null;
      landedUpgradeTileId = null;
      wasDoubles = false;
      const prevIndex = turnIndex;
      let next = (turnIndex + 1) % tycoons.length;
      let safety = 0;
      while (tycoons[next]?.bankrupt && safety < tycoons.length) {
        next = (next + 1) % tycoons.length;
        safety++;
      }
      if (next <= prevIndex) {
        roundNum += 1;
        if (roundNum > MAX_ROUNDS) {
          concludeMatch(`${MAX_ROUNDS} Rounds Complete! Richest Jutawan Wins!`);
          return;
        }
      }
      turnIndex = next;
      const active = tycoons[turnIndex];
      active.doublesStreak = 0;
      phase = 'await-roll';
      turnTimer = TURN_LIMIT_SECONDS;
      botActionCooldown = 0.85;
      lastEvent = `${active.name}'s turn — Roll the dice!`;
      syncAll(active.id, 20);
    };

    // ─── Movement & Tile Resolution ─────────────────────────────────
    const sendPlayerToJail = (player: TycoonPlayer, reason: string) => {
      player.position = JAIL_TILE_INDEX;
      player.inJail = true;
      player.jailTurns = 0;
      player.doublesStreak = 0;
      wasDoubles = false;
      playHit();
      lastEvent = `🚔 ${player.name} sent to Jail! (${reason})`;
      addToast(`🚔 ${player.name} → JAIL!`, 'bad');
      phase = 'post-action';
      turnTimer = TURN_LIMIT_SECONDS;
      botActionCooldown = 0.8;
      syncAll(player.id, 50);
    };

    const startPawnMove = (
      playerIndex: number,
      steps: number,
      passGoBonus: boolean,
      onArrived: () => void,
    ) => {
      const player = tycoons[playerIndex];
      if (steps === 0) {
        onArrived();
        return;
      }
      const dir: 1 | -1 = steps > 0 ? 1 : -1;
      phase = 'moving';
      moveAnim = {
        active: true,
        playerIndex,
        stepsRemaining: Math.abs(steps),
        direction: dir,
        stepElapsed: 0,
        stepDuration: 0.16,
        fromTile: player.position,
        toTile: (player.position + dir + 40) % 40,
        passGoBonus,
        onComplete: onArrived,
      };
      syncAll();
    };

    const drawCard = (player: TycoonPlayer, deckType: 'chance' | 'chest') => {
      const deck = deckType === 'chance' ? chanceDeck : chestDeck;
      const card = deck.shift()!;
      deck.push(card);
      if (deckType === 'chance') chanceDeck = deck;
      else chestDeck = deck;

      activeCardBanner = {
        deck: deckType,
        title: card.title,
        text: card.text,
        playerName: player.name,
      };
      activeCardTimer = 2.6;
      playPop();
      lastEvent = `${deckType === 'chance' ? '❓ Chance' : '📦 Chest'}: ${card.title}`;
      syncAll(player.id, 30);

      const eff = card.effect;
      if (eff.type === 'cash') {
        if (eff.amount >= 0) {
          player.cash += eff.amount;
          addToast(`${player.name} +${formatRM(eff.amount)}`, 'good');
          finishActionStep();
        } else {
          chargePlayer(player, Math.abs(eff.amount), null, card.title, Boolean(eff.toPot), () => {
            finishActionStep();
          });
        }
        return;
      }

      if (eff.type === 'jail-free') {
        player.jailFreeCards += 1;
        addToast(`🎫 ${player.name} got Jail Free Card!`, 'good');
        finishActionStep();
        return;
      }

      if (eff.type === 'jail') {
        sendPlayerToJail(player, card.title);
        return;
      }

      if (eff.type === 'collect-each') {
        let collected = 0;
        for (const other of tycoons) {
          if (other.id === player.id || other.bankrupt) continue;
          const paid = Math.min(other.cash, eff.amount);
          other.cash -= paid;
          collected += paid;
        }
        player.cash += collected;
        addToast(`${player.name} collected ${formatRM(collected)}!`, 'good');
        finishActionStep();
        return;
      }

      if (eff.type === 'pay-each') {
        const others = tycoons.filter((o) => o.id !== player.id && !o.bankrupt);
        const total = others.length * eff.amount;
        chargePlayer(player, total, null, card.title, false, () => {
          for (const other of others) other.cash += eff.amount;
          finishActionStep();
        });
        return;
      }

      if (eff.type === 'repairs') {
        let cost = 0;
        for (const own of Object.values(ownership)) {
          if (own.ownerId === player.id) {
            if (own.houses >= 5) cost += eff.perHotel;
            else cost += own.houses * eff.perHouse;
          }
        }
        if (cost > 0) {
          chargePlayer(player, cost, null, card.title, true, () => finishActionStep());
        } else {
          addToast(`${player.name} owns no buildings — RM 0 due!`, 'info');
          finishActionStep();
        }
        return;
      }

      if (eff.type === 'move-rel') {
        startPawnMove(turnIndex, eff.steps, false, () => resolveLanding(player));
        return;
      }

      if (eff.type === 'nearest-station') {
        const stations = [5, 15, 25, 35];
        const nextSt = stations.find((s) => s > player.position) ?? stations[0];
        const steps = (nextSt - player.position + 40) % 40;
        startPawnMove(turnIndex, steps, true, () => resolveLanding(player));
        return;
      }

      if (eff.type === 'move') {
        const steps = (eff.targetTile - player.position + 40) % 40;
        startPawnMove(turnIndex, steps === 0 ? 40 : steps, Boolean(eff.passGo), () =>
          resolveLanding(player),
        );
      }
    };

    const resolveLanding = (player: TycoonPlayer) => {
      const tile = JUTARIA_TILES[player.position];
      const diceSum = lastDice ? lastDice[0] + lastDice[1] : 7;

      if (tile.kind === 'go') {
        addToast(`🏁 ${player.name} landed on GO!`, 'good');
        finishActionStep();
        return;
      }

      if (tile.kind === 'jail') {
        lastEvent = `${player.name} is just visiting Jail.`;
        finishActionStep();
        return;
      }

      if (tile.kind === 'go-to-jail') {
        if (player.lapsCompleted < 1) {
          lastEvent = `🛡️ ${player.name} cruised past Go To Jail (Lap 1 Safe)!`;
          addToast(`🛡️ Lap 1 Safe — skipped Go To Jail!`, 'info');
          finishActionStep();
          return;
        }
        sendPlayerToJail(player, 'Landed on Go To Jail');
        return;
      }

      if (tile.kind === 'free-parking') {
        if (player.lapsCompleted < 1) {
          lastEvent = `🛡️ ${player.name} cruised through Free Parking (Lap 1 Safe)!`;
          addToast(`🛡️ Lap 1 Safe — Free Parking unlocks after GO!`, 'info');
          finishActionStep();
          return;
        }
        if (freeParkingPot > 0) {
          const bonus = freeParkingPot;
          player.cash += bonus;
          freeParkingPot = 500; // seed next pot
          playFanfare();
          lastEvent = `🎉 JACKPOT! ${player.name} scooped ${formatRM(bonus)} from Free Parking!`;
          addToast(`🎉 +${formatRM(bonus)} Free Parking!`, 'good');
        } else {
          lastEvent = `${player.name} takes a breather at Free Parking.`;
        }
        finishActionStep();
        return;
      }

      if (tile.kind === 'tax') {
        if (player.lapsCompleted < 1) {
          lastEvent = `🛡️ ${player.name} skipped ${tile.name} (Lap 1 Tax-Free)!`;
          addToast(`🛡️ Lap 1 Tax-Free — skipped ${tile.shortName}!`, 'info');
          finishActionStep();
          return;
        }
        const tax = tile.taxAmount ?? 1000;
        chargePlayer(player, tax, null, tile.name, true, () => finishActionStep());
        return;
      }

      if (tile.kind === 'chance' || tile.kind === 'chest') {
        if (player.lapsCompleted < 1) {
          lastEvent = `🛡️ ${player.name} cruised past ${tile.name} (Lap 1 Safe)!`;
          addToast(`🛡️ Lap 1 Safe — skipped ${tile.shortName}!`, 'info');
          finishActionStep();
          return;
        }
        drawCard(player, tile.kind);
        return;
      }

      // Ownable tile: property, station, utility
      const own = ownership[tile.id];
      if (!own) {
        finishActionStep();
        return;
      }

      if (!own.ownerId) {
        if (player.lapsCompleted < 1) {
          lastEvent = `🛡️ ${player.name} cruised past ${tile.name} — Pass GO once (Lap 1) to unlock buying!`;
          addToast(`🛡️ Pass GO once to buy ${tile.shortName}!`, 'info');
          finishActionStep();
          return;
        }
        phase = 'buy-decision';
        turnTimer = TURN_LIMIT_SECONDS;
        botActionCooldown = 0.85;
        lastEvent = `${player.name} landed on ${tile.name} (${formatRM(tile.price ?? 0)})!`;
        playPop();
        syncAll(player.id, 22);
        return;
      }

      if (own.ownerId === player.id) {
        if (tile.kind === 'property' && !own.mortgaged && own.houses < 5 && tile.houseCost) {
          landedUpgradeTileId = tile.id;
          const nextLabel = own.houses === 4 ? 'Hotel' : `House #${own.houses + 1}`;
          lastEvent = `🏠 ${player.name} landed on ${tile.name} — can upgrade to ${nextLabel} (${formatRM(tile.houseCost)})!`;
          addToast(`🏠 Upgrade ${tile.shortName} ready!`, 'good');
        } else {
          lastEvent = `${player.name} visits their own property: ${tile.name}.`;
        }
        finishActionStep();
        return;
      }

      if (own.mortgaged) {
        lastEvent = `${tile.name} is mortgaged — no rent due!`;
        finishActionStep();
        return;
      }

      const owner = tycoons.find((t) => t.id === own.ownerId);
      const rent = computeTileRent(tile, own.ownerId, diceSum);
      chargePlayer(
        player,
        rent,
        own.ownerId,
        `${tile.name} rent to ${owner?.name ?? 'Owner'}`,
        false,
        () => finishActionStep(),
      );
    };

    // ─── Player / Bot Action Handlers ───────────────────────────────
    const handleRoll = (player: TycoonPlayer) => {
      if (phase !== 'await-roll' || diceAnim.active || moveAnim.active) return;
      landedUpgradeTileId = null;

      const d1 = 1 + Math.floor(Math.random() * 6);
      const d2 = 1 + Math.floor(Math.random() * 6);
      const isDouble = d1 === d2;
      lastDice = [d1, d2];
      phase = 'rolling';
      playDash();
      lastEvent = `${player.name} rolls the dice...`;
      syncAll();

      diceAnim = {
        active: true,
        elapsed: 0,
        duration: 0.9,
        d1,
        d2,
        onComplete: () => {
          const sum = d1 + d2;
          if (player.inJail) {
            if (isDouble) {
              player.inJail = false;
              player.jailTurns = 0;
              wasDoubles = false;
              lastEvent = `🎲 Doubles (${d1}+${d2})! ${player.name} escapes Jail!`;
              addToast(`🔓 ${player.name} rolled doubles!`, 'good');
              startPawnMove(turnIndex, sum, true, () => resolveLanding(player));
            } else {
              player.jailTurns += 1;
              if (player.jailTurns >= 3) {
                player.inJail = false;
                player.jailTurns = 0;
                chargePlayer(player, JAIL_BAIL, null, 'Mandatory Jail Bail', true, () => {
                  lastEvent = `${player.name} paid ${formatRM(JAIL_BAIL)} bail and moves ${sum}!`;
                  startPawnMove(turnIndex, sum, true, () => resolveLanding(player));
                });
              } else {
                wasDoubles = false;
                lastEvent = `${player.name} rolled ${d1}+${d2} — still in Jail (${player.jailTurns}/3).`;
                phase = 'post-action';
                turnTimer = TURN_LIMIT_SECONDS;
                botActionCooldown = 0.7;
                syncAll();
              }
            }
            return;
          }

          if (isDouble) {
            player.doublesStreak += 1;
            if (player.doublesStreak >= 3) {
              if (player.lapsCompleted < 1) {
                player.doublesStreak = 0;
                wasDoubles = false;
                addToast(`🛡️ Lap 1 Safe — No Jail for 3 doubles!`, 'info');
              } else {
                sendPlayerToJail(player, '3 doubles in a row!');
                return;
              }
            } else {
              wasDoubles = true;
            }
          } else {
            player.doublesStreak = 0;
            wasDoubles = false;
          }

          lastEvent = `${player.name} rolled ${d1} + ${d2} = ${sum}${isDouble ? ' (DOUBLES!)' : ''}!`;
          startPawnMove(turnIndex, sum, true, () => resolveLanding(player));
        },
      };
    };

    const handleInput = (playerId: string, input: SantaiJutariaInput) => {
      if (gameOver || isPaused) return;
      const active = tycoons[turnIndex];
      if (!active || active.id !== playerId || active.bankrupt) return;

      if (input.action === 'roll') {
        handleRoll(active);
        return;
      }

      if (input.action === 'pay-bail') {
        if (phase !== 'await-roll' || !active.inJail || active.cash < JAIL_BAIL) return;
        active.cash -= JAIL_BAIL;
        freeParkingPot += JAIL_BAIL;
        active.inJail = false;
        active.jailTurns = 0;
        playClick();
        lastEvent = `${active.name} paid ${formatRM(JAIL_BAIL)} bail — now roll!`;
        addToast(`🔓 ${active.name} paid bail!`, 'info');
        syncAll();
        return;
      }

      if (input.action === 'use-jail-card') {
        if (phase !== 'await-roll' || !active.inJail || active.jailFreeCards <= 0) return;
        active.jailFreeCards -= 1;
        active.inJail = false;
        active.jailTurns = 0;
        playPop();
        lastEvent = `🎫 ${active.name} used a Get Out of Jail Free card!`;
        addToast(`🎫 ${active.name} is free!`, 'good');
        syncAll();
        return;
      }

      if (input.action === 'buy') {
        if (phase !== 'buy-decision') return;
        const tile = JUTARIA_TILES[active.position];
        const own = ownership[tile.id];
        if (!own || own.ownerId || !tile.price || active.cash < tile.price) return;
        active.cash -= tile.price;
        own.ownerId = active.id;
        playPop();
        lastEvent = `🏙️ ${active.name} bought ${tile.name} for ${formatRM(tile.price)}!`;
        addToast(`🏙️ ${active.name} bought ${tile.shortName}!`, 'good');
        finishActionStep();
        return;
      }

      if (input.action === 'pass') {
        if (phase !== 'buy-decision') return;
        const tile = JUTARIA_TILES[active.position];
        playClick();
        lastEvent = `${active.name} passed on ${tile.name}.`;
        finishActionStep();
        return;
      }

      if (input.action === 'build') {
        if (phase !== 'await-roll' && phase !== 'post-action') return;
        const tile = JUTARIA_TILES[input.tileId];
        if (!tile || !canBuildOnTile(active, tile) || !tile.houseCost) return;
        active.cash -= tile.houseCost;
        ownership[tile.id].houses += 1;
        // Strictly 1 upgrade per landing on your own property
        landedUpgradeTileId = null;
        const isHotel = ownership[tile.id].houses >= 5;
        playPop();
        lastEvent = `${isHotel ? '🏨' : '🏠'} ${active.name} built a ${isHotel ? 'Hotel' : 'House'} on ${tile.name}!`;
        addToast(`${isHotel ? '🏨 Hotel' : '🏠 House'} on ${tile.shortName}!`, 'good');
        syncAll();
        return;
      }

      if (input.action === 'sell-house') {
        if (phase !== 'await-roll' && phase !== 'post-action' && phase !== 'debt-rescue') return;
        const tile = JUTARIA_TILES[input.tileId];
        if (!tile || !canSellHouseOnTile(active, tile) || !tile.houseCost) return;
        ownership[tile.id].houses -= 1;
        const refund = Math.round(tile.houseCost * 0.5);
        active.cash += refund;
        playClick();
        lastEvent = `${active.name} sold a building on ${tile.name} (+${formatRM(refund)}).`;
        syncAll();
        return;
      }

      if (input.action === 'mortgage') {
        if (phase !== 'await-roll' && phase !== 'post-action' && phase !== 'debt-rescue') return;
        const tile = JUTARIA_TILES[input.tileId];
        if (!tile || !canMortgageTile(active, tile) || !tile.price) return;
        ownership[tile.id].mortgaged = true;
        const loan = Math.round(tile.price * 0.5);
        active.cash += loan;
        playClick();
        lastEvent = `🏦 ${active.name} mortgaged ${tile.name} (+${formatRM(loan)}).`;
        syncAll();
        return;
      }

      if (input.action === 'unmortgage') {
        if (phase !== 'await-roll' && phase !== 'post-action') return;
        const tile = JUTARIA_TILES[input.tileId];
        if (!tile || !canUnmortgageTile(active, tile) || !tile.price) return;
        const cost = Math.round(tile.price * 0.55);
        active.cash -= cost;
        ownership[tile.id].mortgaged = false;
        playPop();
        lastEvent = `♻️ ${active.name} unmortgaged ${tile.name} (-${formatRM(cost)}).`;
        syncAll();
        return;
      }

      if (input.action === 'pay-debt') {
        if (phase !== 'debt-rescue' || !pendingDebt) return;
        if (active.cash < pendingDebt.amount) return;
        const { amount, creditorId, toPot } = pendingDebt;
        pendingDebt = null;
        active.cash -= amount;
        if (creditorId) {
          const cred = tycoons.find((t) => t.id === creditorId);
          if (cred && !cred.bankrupt) cred.cash += amount;
        } else if (toPot) {
          freeParkingPot += amount;
        }
        playPop();
        lastEvent = `✅ ${active.name} cleared their ${formatRM(amount)} debt!`;
        finishActionStep();
        return;
      }

      if (input.action === 'declare-bankrupt') {
        if (phase !== 'debt-rescue') return;
        bankruptPlayer(active);
        return;
      }

      if (input.action === 'end-turn') {
        if (phase !== 'post-action') return;
        playClick();
        advanceToNextTurn();
      }
    };

    // ─── Bot AI Tick ────────────────────────────────────────────────
    const runBotTurnStep = (bot: TycoonPlayer) => {
      if (phase === 'await-roll') {
        // If bot rolled doubles and landed on its own upgradable property, upgrade before rolling again!
        if (landedUpgradeTileId !== null) {
          const upTile = JUTARIA_TILES[landedUpgradeTileId];
          if (upTile && canBuildOnTile(bot, upTile) && bot.cash - (upTile.houseCost ?? 0) >= 1800) {
            handleInput(bot.id, { gameId: 'santai-jutaria', action: 'build', tileId: upTile.id });
            return;
          }
        }
        if (bot.inJail) {
          if (bot.jailFreeCards > 0) {
            handleInput(bot.id, { gameId: 'santai-jutaria', action: 'use-jail-card' });
            return;
          }
          if (bot.cash >= 3500) {
            handleInput(bot.id, { gameId: 'santai-jutaria', action: 'pay-bail' });
            return;
          }
        }
        handleRoll(bot);
        return;
      }

      if (phase === 'buy-decision') {
        const tile = JUTARIA_TILES[bot.position];
        const price = tile.price ?? 0;
        const completesSet =
          tile.kind === 'property' &&
          countOwnedInGroup(bot.id, tile.group) === (GROUP_TILE_IDS[tile.group]?.length ?? 9) - 1;
        if (bot.cash >= price && (completesSet || bot.cash - price >= 1200)) {
          handleInput(bot.id, { gameId: 'santai-jutaria', action: 'buy' });
        } else {
          handleInput(bot.id, { gameId: 'santai-jutaria', action: 'pass' });
        }
        return;
      }

      if (phase === 'debt-rescue' && pendingDebt) {
        if (bot.cash >= pendingDebt.amount) {
          handleInput(bot.id, { gameId: 'santai-jutaria', action: 'pay-debt' });
          return;
        }
        // Try selling a house first
        const sellable = JUTARIA_TILES.find((t) => canSellHouseOnTile(bot, t));
        if (sellable) {
          handleInput(bot.id, { gameId: 'santai-jutaria', action: 'sell-house', tileId: sellable.id });
          return;
        }
        // Try mortgaging cheapest property
        const mortgageable = JUTARIA_TILES.find((t) => canMortgageTile(bot, t));
        if (mortgageable) {
          handleInput(bot.id, { gameId: 'santai-jutaria', action: 'mortgage', tileId: mortgageable.id });
          return;
        }
        bankruptPlayer(bot);
        return;
      }

      if (phase === 'post-action') {
        // Upgrade the landed property (1 upgrade per landing) if bot has healthy cash reserve
        if (landedUpgradeTileId !== null) {
          const buildable = JUTARIA_TILES[landedUpgradeTileId];
          if (
            buildable &&
            canBuildOnTile(bot, buildable) &&
            bot.cash - (buildable.houseCost ?? 0) >= 1800
          ) {
            handleInput(bot.id, { gameId: 'santai-jutaria', action: 'build', tileId: buildable.id });
            return;
          }
        }
        // Unmortgage if very rich
        if (bot.cash >= 6000) {
          const unmort = JUTARIA_TILES.find((t) => canUnmortgageTile(bot, t));
          if (unmort) {
            handleInput(bot.id, { gameId: 'santai-jutaria', action: 'unmortgage', tileId: unmort.id });
            return;
          }
        }
        handleInput(bot.id, { gameId: 'santai-jutaria', action: 'end-turn' });
      }
    };

    // ─── Live Disconnect Pause, Host Resume & Reconnect Takeover ────
    resumeGameRef.current = () => {
      if (gameOver || !isPaused) return;
      isPaused = false;
      pausedForDisconnect = false;
      pauseReason = null;

      const handedToBot: TycoonPlayer[] = [];
      for (const t of tycoons) {
        if (!t.originalIsBot && t.disconnected && !t.botControlled) {
          t.botControlled = true;
          t.isBot = true;
          handedToBot.push(t);
        }
      }

      if (handedToBot.length > 0) {
        botActionCooldown = 0.85;
        const names = handedToBot.map((h) => h.name).join(', ');
        addToast(`🤖 Bot AI taking over for ${names} until they rejoin!`, 'info');
        lastEvent = `▶️ Resumed — 🤖 Smart Bot AI controlling ${names} until rejoin!`;
      } else {
        lastEvent = '▶️ Game Resumed by Host!';
      }
      playPop();
      syncAll();
    };

    togglePauseRef.current = () => {
      if (gameOver) return;
      if (isPaused) {
        resumeGameRef.current?.();
      } else {
        isPaused = true;
        pausedForDisconnect = false;
        pauseReason = 'Paused by Host';
        lastEvent = '⏸️ Game Paused by Host.';
        playClick();
        syncAll();
      }
    };

    syncRoomPlayersRef.current = (nextPlayers: Player[]) => {
      if (disposed) return;
      let changed = false;
      let reconnectedId: string | undefined;

      for (const t of tycoons) {
        if (t.originalIsBot) continue;
        const roomP = nextPlayers.find((p) => p.id === t.id);
        const nowConnected = Boolean(roomP && roomP.connected);

        if (!t.disconnected && !nowConnected) {
          // Player just lost connection -> Auto-Pause immediately!
          t.disconnected = true;
          changed = true;
          if (!gameOver) {
            isPaused = true;
            pausedForDisconnect = true;
            pauseReason = `${t.name} lost connection!`;
            lastEvent = `⏸️ ${t.name} lost connection — Game Paused!`;
            addToast(`📡 ${t.name} disconnected — Paused!`, 'bad');
            playHit();
          }
        } else if (t.disconnected && nowConnected) {
          // Player reconnected -> Instant Takeover!
          const wasBotControlled = t.botControlled;
          t.disconnected = false;
          t.botControlled = false;
          t.isBot = false;
          changed = true;
          reconnectedId = t.id;

          addToast(
            wasBotControlled
              ? `🟢 ${t.name} rejoined & took back control from Bot!`
              : `🟢 ${t.name} reconnected!`,
            'good',
          );
          playPop();

          // Give fresh turn timer if it is currently their turn waiting for action
          if (tycoons[turnIndex]?.id === t.id && !diceAnim.active && !moveAnim.active && !gameOver) {
            turnTimer = TURN_LIMIT_SECONDS;
          }

          // Auto-resume if paused for disconnect and no other un-resumed offline human remains
          const stillWaitingForHuman = tycoons.some(
            (p) => !p.originalIsBot && p.disconnected && !p.botControlled,
          );
          if (isPaused && pausedForDisconnect && !stillWaitingForHuman) {
            isPaused = false;
            pausedForDisconnect = false;
            pauseReason = null;
            lastEvent = `▶️ ${t.name} is back! Game resumed automatically!`;
          } else {
            lastEvent = `🟢 ${t.name} is back in full control!`;
          }
        }
      }

      if (changed) {
        syncAll(reconnectedId, reconnectedId ? 30 : undefined);
        if (reconnectedId) {
          // Follow-up state push in case the rejoining phone just mounted its controller view
          window.setTimeout(() => {
            if (!disposed) syncAll();
          }, 350);
        }
      } else {
        // Also resync spectators if one reconnected
        const anySpecReconnected = spectatorRoomPlayers.some((s) =>
          nextPlayers.some((np) => np.id === s.id && np.connected),
        );
        if (anySpecReconnected) {
          syncAll();
        }
      }
    };

    const unsubscribe = subscribeInputs((playerId, payload) => {
      if (payload.gameId !== 'santai-jutaria') return;
      handleInput(playerId, payload);
    });

    // Initial sync
    syncAll(tycoons[0]?.id, 20);

    // ─── 60fps Animation Loop ───────────────────────────────────────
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
    let timerSyncAcc = 0;
    const targetCamPos = defaultCamPos.clone();
    const targetLookAt = defaultLookAt.clone();
    const currentLookAt = defaultLookAt.clone();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;

      if (!isPaused) {
        // Clear card banner after display duration
        if (activeCardTimer > 0) {
          activeCardTimer -= dt;
          if (activeCardTimer <= 0) {
            activeCardBanner = null;
            setHud((prev) => ({ ...prev, activeCard: null }));
          }
        }

        // 3D Dice roll animation
        if (diceAnim.active) {
          diceAnim.elapsed += dt;
          const t = Math.min(1, diceAnim.elapsed / diceAnim.duration);
          const bounce = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) * 2.4;
          die1.position.y = 0.42 + bounce;
          die2.position.y = 0.42 + bounce * 0.85;

          if (t < 0.82) {
            die1.rotation.x += dt * 15;
            die1.rotation.y += dt * 12;
            die2.rotation.x -= dt * 13;
            die2.rotation.z += dt * 14;
          } else {
            const [e1x, e1y, e1z] = getDieEulerForValue(diceAnim.d1);
            const [e2x, e2y, e2z] = getDieEulerForValue(diceAnim.d2);
            die1.rotation.set(e1x, e1y, e1z);
            die2.rotation.set(e2x, e2y, e2z);
          }

          if (t >= 1) {
            diceAnim.active = false;
            const [e1x, e1y, e1z] = getDieEulerForValue(diceAnim.d1);
            const [e2x, e2y, e2z] = getDieEulerForValue(diceAnim.d2);
            die1.rotation.set(e1x, e1y, e1z);
            die2.rotation.set(e2x, e2y, e2z);
            die1.position.y = 0.42;
            die2.position.y = 0.42;
            const cb = diceAnim.onComplete;
            diceAnim.onComplete = null;
            cb?.();
          }
        }

        // 3D Pawn Hop-by-Hop Animation
        if (moveAnim.active) {
          moveAnim.stepElapsed += dt;
          const p = Math.min(1, moveAnim.stepElapsed / moveAnim.stepDuration);
          const startPos = getPawnSlotPos(moveAnim.fromTile, moveAnim.playerIndex);
          const endPos = getPawnSlotPos(moveAnim.toTile, moveAnim.playerIndex);
          const mesh = pawnMeshes[moveAnim.playerIndex];
          mesh.position.lerpVectors(startPos, endPos, p);
          mesh.position.y = 0.03 + Math.sin(p * Math.PI) * 0.72;

          if (p >= 1) {
            const mover = tycoons[moveAnim.playerIndex];
            mover.position = moveAnim.toTile;
            playCountdownBeep();

            if (moveAnim.direction === 1 && moveAnim.toTile === 0 && moveAnim.passGoBonus) {
              mover.cash += GO_SALARY;
              mover.lapsCompleted += 1;
              playPop();
              if (mover.lapsCompleted === 1) {
                addToast(
                  `🎉 ${mover.name} passed GO (+${formatRM(GO_SALARY)}) — Buying & all tile events UNLOCKED!`,
                  'good',
                );
              } else {
                addToast(`🏁 ${mover.name} passed GO (+${formatRM(GO_SALARY)})!`, 'good');
              }
            }

            moveAnim.stepsRemaining -= 1;
            if (moveAnim.stepsRemaining > 0) {
              moveAnim.fromTile = moveAnim.toTile;
              moveAnim.toTile = (moveAnim.toTile + moveAnim.direction + 40) % 40;
              moveAnim.stepElapsed = 0;
            } else {
              moveAnim.active = false;
              mesh.position.copy(getPawnSlotPos(mover.position, moveAnim.playerIndex));
              const cb = moveAnim.onComplete;
              moveAnim.onComplete = null;
              cb?.();
            }
          }
        }
      }

      // Active turn ring & gentle camera focus
      const activePlayer = tycoons[turnIndex];
      if (activePlayer && !activePlayer.bankrupt) {
        const activeMesh = pawnMeshes[turnIndex];
        activeRing.visible = true;
        activeRing.position.set(activeMesh.position.x, 0.05, activeMesh.position.z);
        const pulse = 1 + Math.sin(now * 0.006) * 0.14;
        activeRing.scale.set(pulse, pulse, 1);

        if (moveAnim.active) {
          targetCamPos.set(
            activeMesh.position.x * 0.35,
            13.2,
            11.8 + activeMesh.position.z * 0.25,
          );
          targetLookAt.set(activeMesh.position.x * 0.4, 0.2, activeMesh.position.z * 0.4);
        } else {
          targetCamPos.copy(defaultCamPos);
          targetLookAt.copy(defaultLookAt);
        }
      } else {
        activeRing.visible = false;
      }

      camera.position.lerp(targetCamPos, Math.min(1, dt * 4));
      currentLookAt.lerp(targetLookAt, Math.min(1, dt * 4));
      camera.lookAt(currentLookAt);

      // Bot AI & Turn Timer (frozen while paused)
      if (!isPaused && !gameOver && !diceAnim.active && !moveAnim.active && activePlayer && !activePlayer.bankrupt) {
        if (activePlayer.isBot) {
          botActionCooldown -= dt;
          if (botActionCooldown <= 0) {
            botActionCooldown = 0.85;
            runBotTurnStep(activePlayer);
          }
        } else {
          turnTimer -= dt;
          timerSyncAcc += dt;
          if (timerSyncAcc >= 1) {
            timerSyncAcc = 0;
            setHud((prev) => ({
              ...prev,
              turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
            }));
          }
          if (turnTimer <= 0) {
            // Auto-act so room never stalls
            if (phase === 'await-roll') handleRoll(activePlayer);
            else if (phase === 'buy-decision') {
              handleInput(activePlayer.id, { gameId: 'santai-jutaria', action: 'pass' });
            } else if (phase === 'post-action') {
              handleInput(activePlayer.id, { gameId: 'santai-jutaria', action: 'end-turn' });
            } else if (phase === 'debt-rescue') {
              runBotTurnStep(activePlayer);
            }
          }
        }
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      syncRoomPlayersRef.current = null;
      resumeGameRef.current = null;
      togglePauseRef.current = null;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      unsubscribe();
      centerFeltTex.dispose();
      for (const tex of tileTextures) tex.dispose();
      for (const mat of dieMaterials) {
        mat.map?.dispose();
        mat.dispose();
      }
      renderer.dispose();
    };
  }, [subscribeInputs]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[100dvh] bg-[#0B132B] overflow-hidden select-none flex flex-col"
    >
      {/* Top Neo-Brutalist Scoreboard HUD */}
      <div className="relative z-20 px-3 py-2 bg-[#0F172A]/95 border-b-[3px] border-[#00D4FF]/40 flex flex-col gap-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold shrink-0">
              🏙️ Santai Jutaria · R{hud.roundNum}/{hud.maxRounds}
            </span>
            <span className="neo-pill bg-[#10B981] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold shrink-0">
              🅿️ {formatRM(hud.freeParkingPot)}
            </span>
            {hud.lastDice && (
              <span className="neo-pill bg-white text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold shrink-0">
                🎲 {hud.lastDice[0]}+{hud.lastDice[1]}={hud.lastDice[0] + hud.lastDice[1]}
                {hud.wasDoubles ? ' (2×)' : ''}
              </span>
            )}
            {hud.spectatorCount > 0 && (
              <span className="neo-pill bg-slate-800 text-white border-slate-500 px-2 py-0.5 text-xs font-bold shrink-0">
                👀 {hud.spectatorCount}
              </span>
            )}
          </div>

          {/* Host Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => togglePauseRef.current?.()}
              className={`neo-pill px-2.5 py-0.5 text-xs font-extrabold cursor-pointer ${
                hud.paused
                  ? 'bg-[#22C55E] text-[#0F172A]'
                  : 'bg-[#00D4FF] text-[#0F172A]'
              }`}
              title={hud.paused ? 'Resume Game' : 'Pause Game'}
            >
              {hud.paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              {hud.paused ? 'Resume' : 'Pause'}
            </button>
            <button
              type="button"
              onClick={() => finishNowRef.current?.()}
              className="neo-pill bg-[#FF7A1A] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold cursor-pointer"
              title="Finish now and rank players by Total Net Worth"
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

        {/* Live Tycoon Cash Strip (Visible across all desktop/TV widths) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {hud.standings.map((p) => (
            <div
              key={p.id}
              className={`px-2.5 py-0.5 rounded-lg border-2 flex items-center gap-1.5 text-[11px] font-extrabold shrink-0 transition ${
                p.bankrupt
                  ? 'bg-slate-800/60 border-slate-700 text-slate-400 line-through'
                  : p.isActive
                    ? 'bg-[#FFC83D] border-white text-[#0F172A] shadow-[0_0_10px_rgba(255,200,61,0.5)]'
                    : 'bg-slate-900 border-slate-600 text-white'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-white shrink-0"
                style={{ backgroundColor: p.color }}
              />
              <span className="truncate max-w-[78px]">{p.name}</span>
              <span className={p.isActive ? 'text-[#0F172A]' : 'text-[#00D4FF]'}>
                {formatRM(p.cash)}
              </span>
              <span className="opacity-70 text-[10px]">({p.deedCount})</span>
              {p.inJail && <span>⛓️</span>}
              {p.botControlled && (
                <span
                  className="px-1 py-0.2 rounded bg-sky-400 text-[#0F172A] text-[9px] font-black"
                  title="Bot AI playing until player rejoins"
                >
                  🤖 BOT
                </span>
              )}
              {p.disconnected && !p.botControlled && (
                <span
                  className="px-1 py-0.2 rounded bg-red-500 text-white text-[9px] font-black"
                  title="Player disconnected"
                >
                  📡 OFF
                </span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 3D Three.js Canvas Mount */}
      <div className="relative flex-1 min-h-0">
        <div ref={canvasWrapRef} className="w-full h-full" />

        {/* Compact Live Action Ticker Bottom-Center */}
        <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 max-w-[92%]">
          {hud.toasts.length > 0 && (
            <div className="flex flex-wrap justify-center gap-1.5">
              {hud.toasts.map((t) => (
                <span
                  key={t.id}
                  className={`neo-pill px-2.5 py-0.5 text-[11px] font-extrabold ${
                    t.tone === 'good'
                      ? 'bg-[#22C55E] text-[#0F172A]'
                      : t.tone === 'bad'
                        ? 'bg-[#EF4444] text-white'
                        : 'bg-white text-[#0F172A]'
                  }`}
                >
                  {t.text}
                </span>
              ))}
            </div>
          )}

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

        {/* Dramatic Chance / Community Chest Card Reveal Overlay */}
        {hud.activeCard && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-6">
            <div
              className={`neo-card max-w-md w-full p-6 text-center animate-pop ${
                hud.activeCard.deck === 'chance'
                  ? 'bg-[#FF7A1A] text-[#0F172A]'
                  : 'bg-[#00D4FF] text-[#0F172A]'
              }`}
            >
              <div className="neo-pill bg-[#0F172A] text-white px-3 py-1 text-xs font-extrabold inline-flex mb-2">
                {hud.activeCard.deck === 'chance' ? '❓ CHANCE CARD' : '📦 COMMUNITY CHEST'} ·{' '}
                {hud.activeCard.playerName}
              </div>
              <h2 className="font-display text-2xl font-extrabold leading-tight">
                {hud.activeCard.title}
              </h2>
              <p className="text-sm font-bold mt-2 bg-white/90 rounded-xl p-3 border-2 border-[#0F172A]">
                {hud.activeCard.text}
              </p>
            </div>
          </div>
        )}

        {/* Disconnect / Host Pause Overlay */}
        {hud.paused && (
          <div className="absolute inset-0 z-30 bg-[#0B132B]/80 backdrop-blur-sm flex items-center justify-center p-6">
            <div className="neo-card bg-white text-[#0F172A] max-w-lg w-full p-6 text-center space-y-4 animate-pop">
              <div className="inline-flex items-center gap-2 neo-pill bg-[#FFC83D] text-[#0F172A] px-4 py-1 text-xs font-black uppercase tracking-wider">
                {hud.disconnectedPlayers.length > 0 ? (
                  <>
                    <WifiOff className="w-4 h-4 text-red-600" />
                    Player Disconnected · Game Paused
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4" />
                    Game Paused
                  </>
                )}
              </div>

              <h2 className="font-display text-3xl font-extrabold leading-tight">
                {hud.pauseReason ?? 'Game Paused'}
              </h2>

              {hud.disconnectedPlayers.length > 0 && (
                <div className="flex flex-wrap justify-center gap-2">
                  {hud.disconnectedPlayers.map((dp) => (
                    <span
                      key={dp.id}
                      className="neo-pill bg-red-100 text-red-900 border-red-600 px-3 py-1 text-xs font-extrabold inline-flex items-center gap-1.5"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-[#0F172A]"
                        style={{ backgroundColor: dp.color }}
                      />
                      📡 {dp.name} Offline
                    </span>
                  ))}
                </div>
              )}

              {/* Prominent 6-Digit Room Code for Fast Rejoin */}
              <div className="rounded-2xl border-[3px] border-[#0F172A] bg-[#EEF6FF] px-4 py-3">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                  Re-enter Room Code to Reclaim Your Seat
                </div>
                <div className="font-display text-4xl font-black tracking-[0.22em] text-[#0284C7] mt-1">
                  {room.code}
                </div>
              </div>

              <button
                type="button"
                onClick={() => resumeGameRef.current?.()}
                className="neo-btn bg-[#22C55E] text-[#0F172A] w-full py-3.5 text-lg font-extrabold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                Resume Game
              </button>

              {hud.disconnectedPlayers.length > 0 && (
                <div className="rounded-xl border-2 border-[#0F172A] bg-sky-50 px-3.5 py-2.5 text-xs font-bold text-slate-700 flex items-start gap-2 text-left">
                  <Bot className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                  <span>
                    If you resume now, <strong>Smart Bot AI</strong> will play for offline players.
                    Whenever they re-enter code <strong>{room.code}</strong>, they instantly take
                    back full control of their turn!
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Floating Spectator / Player Emoji Cheers Bottom-Right */}
        {reactions.length > 0 && (
          <div className="pointer-events-none absolute bottom-4 right-4 z-20 flex flex-col items-end gap-2">
            {reactions.slice(-4).map((r) => (
              <div
                key={r.id}
                className="neo-pill bg-white text-[#0F172A] px-3 py-1.5 text-sm font-extrabold animate-pop"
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
