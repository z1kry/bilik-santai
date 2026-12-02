import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import * as THREE from 'three';
import type {
  SantaiSoccerInput,
  SoccerPuckOption,
  SoccerTeamFlag,
} from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface SimEntity {
  id: string;
  team: 0 | 1 | 2; // 0 = ball, 1 = p1 (+Z bottom), 2 = p2 (-Z top)
  num: number;
  roleTag: string;
  radius: number;
  mass: number;
  drag: number;
  flickMult: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  mesh: THREE.Object3D;
  topPivot?: THREE.Object3D;
  ringMesh?: THREE.Mesh;
}

const HALF_W = 4.35;
const HALF_L = 7.35;
const GOAL_HALF_X = 1.48;
const GOAL_DEPTH = 1.15;
const PUCK_R = 0.45;
const GK_R = 0.56;
const PUCK_MASS = 2.35;
const GK_MASS = 4.2;
const PUCK_DRAG = 0.982;
const GK_DRAG = 0.974;
const GK_FLICK_MULT = 0.72;
const BALL_R = 0.28;
const BALL_DRAG = 0.989;
const TARGET_GOALS = 5;
const TURN_SEC = 18;
const MAX_FLICK_SPEED = 25.5;

const CAM_Y = 28.4;
const CAM_TILT = 5.0;

// Plato 1-3-2 formation for Team 1 (+Z bottom half, shooting UP toward -Z)
const P1_FORMATION: { x: number; z: number; num: number; roleTag: string }[] = [
  { x: 0, z: 6.72, num: 1, roleTag: 'GK' },
  { x: -2.55, z: 4.35, num: 2, roleTag: 'LB' },
  { x: 0, z: 4.72, num: 3, roleTag: 'CB' },
  { x: 2.55, z: 4.35, num: 4, roleTag: 'RB' },
  { x: -1.05, z: 1.72, num: 5, roleTag: 'LF' },
  { x: 1.05, z: 1.72, num: 6, roleTag: 'RF' },
];

const NATIONAL_FLAGS: SoccerTeamFlag[] = [
  { code: 'MY', name: 'Malaysia', emoji: '🇲🇾', accent: '#CC0001' },
  { code: 'AR', name: 'Argentina', emoji: '🇦🇷', accent: '#38BDF8' },
  { code: 'BR', name: 'Brazil', emoji: '🇧🇷', accent: '#16A34A' },
  { code: 'JP', name: 'Japan', emoji: '🇯🇵', accent: '#E11D48' },
  { code: 'EN', name: 'England', emoji: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', accent: '#DC2626' },
  { code: 'ES', name: 'Spain', emoji: '🇪🇸', accent: '#F59E0B' },
  { code: 'FR', name: 'France', emoji: '🇫🇷', accent: '#2563EB' },
  { code: 'DE', name: 'Germany', emoji: '🇩🇪', accent: '#FACC15' },
  { code: 'KR', name: 'Korea', emoji: '🇰🇷', accent: '#3B82F6' },
  { code: 'ID', name: 'Indonesia', emoji: '🇮🇩', accent: '#EF4444' },
];

function pickMatchFlags(): [SoccerTeamFlag, SoccerTeamFlag] {
  const pool = [...NATIONAL_FLAGS];
  // 65% chance Malaysia is featured as Team 1 for home crowd flair
  let first: SoccerTeamFlag;
  if (Math.random() < 0.65) {
    first = pool.splice(0, 1)[0];
  } else {
    const idx = Math.floor(Math.random() * pool.length);
    first = pool.splice(idx, 1)[0];
  }
  // Pick a second flag with a distinct accent color where possible
  const distinct = pool.filter((f) => f.accent !== first.accent);
  const secondPool = distinct.length > 0 ? distinct : pool;
  const second = secondPool[Math.floor(Math.random() * secondPool.length)];
  return [first, second];
}

function drawFlagGraphic(ctx: CanvasRenderingContext2D, code: string, size: number) {
  const w = size;
  const h = size;
  ctx.save();

  switch (code) {
    case 'MY': {
      // 14 alternating red/white stripes
      const stripes = 14;
      const sh = h / stripes;
      for (let i = 0; i < stripes; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? '#CC0001' : '#FFFFFF';
        ctx.fillRect(0, i * sh, w, sh + 1);
      }
      // Navy canton
      ctx.fillStyle = '#010066';
      ctx.fillRect(0, 0, w * 0.56, h * 0.54);
      // Yellow crescent
      ctx.fillStyle = '#FFCC00';
      ctx.beginPath();
      ctx.arc(w * 0.23, h * 0.27, w * 0.135, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#010066';
      ctx.beginPath();
      ctx.arc(w * 0.275, h * 0.27, w * 0.115, 0, Math.PI * 2);
      ctx.fill();
      // Yellow star
      ctx.fillStyle = '#FFCC00';
      ctx.beginPath();
      const sx = w * 0.39;
      const sy = h * 0.27;
      for (let i = 0; i < 20; i += 1) {
        const ang = (i * Math.PI) / 10;
        const rad = i % 2 === 0 ? w * 0.095 : w * 0.045;
        const px = sx + Math.cos(ang) * rad;
        const py = sy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'AR': {
      ctx.fillStyle = '#74ACDF';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#74ACDF';
      ctx.fillRect(0, (h * 2) / 3, w, h / 3);
      // Golden Sun of May
      ctx.fillStyle = '#F6B40E';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.11, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'BR': {
      ctx.fillStyle = '#009C3B';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#FFDF00';
      ctx.beginPath();
      ctx.moveTo(w / 2, h * 0.14);
      ctx.lineTo(w * 0.88, h / 2);
      ctx.lineTo(w / 2, h * 0.86);
      ctx.lineTo(w * 0.12, h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.19, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = w * 0.035;
      ctx.beginPath();
      ctx.arc(w * 0.45, h * 0.68, w * 0.25, -Math.PI * 0.72, -Math.PI * 0.22);
      ctx.stroke();
      break;
    }
    case 'JP': {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#BC002D';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'EN': {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#CE1124';
      ctx.fillRect(w * 0.41, 0, w * 0.18, h);
      ctx.fillRect(0, h * 0.41, w, h * 0.18);
      break;
    }
    case 'ES': {
      ctx.fillStyle = '#AA151B';
      ctx.fillRect(0, 0, w, h * 0.26);
      ctx.fillStyle = '#F1BF00';
      ctx.fillRect(0, h * 0.26, w, h * 0.48);
      ctx.fillStyle = '#AA151B';
      ctx.fillRect(0, h * 0.74, w, h * 0.26);
      ctx.fillStyle = '#8B1E24';
      ctx.fillRect(w * 0.25, h * 0.37, w * 0.16, h * 0.26);
      break;
    }
    case 'FR': {
      ctx.fillStyle = '#002395';
      ctx.fillRect(0, 0, w / 3, h);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(w / 3, 0, w / 3, h);
      ctx.fillStyle = '#ED2939';
      ctx.fillRect((w * 2) / 3, 0, w / 3, h);
      break;
    }
    case 'DE': {
      ctx.fillStyle = '#111111';
      ctx.fillRect(0, 0, w, h / 3);
      ctx.fillStyle = '#DD0000';
      ctx.fillRect(0, h / 3, w, h / 3);
      ctx.fillStyle = '#FFCE00';
      ctx.fillRect(0, (h * 2) / 3, w, h / 3);
      break;
    }
    case 'KR': {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      // Red/Blue Taegeuk circle
      ctx.fillStyle = '#CD2E3A';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.2, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#0047A0';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w * 0.2, 0, Math.PI);
      ctx.fill();
      ctx.fillStyle = '#CD2E3A';
      ctx.beginPath();
      ctx.arc(w * 0.4, h / 2, w * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0047A0';
      ctx.beginPath();
      ctx.arc(w * 0.6, h / 2, w * 0.1, 0, Math.PI * 2);
      ctx.fill();
      // Corner trigram bars
      ctx.fillStyle = '#111111';
      const bars: [number, number, number][] = [
        [w * 0.22, h * 0.24, -Math.PI / 4],
        [w * 0.78, h * 0.24, Math.PI / 4],
        [w * 0.22, h * 0.76, Math.PI / 4],
        [w * 0.78, h * 0.76, -Math.PI / 4],
      ];
      for (const [bx, by, rot] of bars) {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(rot);
        ctx.fillRect(-w * 0.08, -h * 0.05, w * 0.16, h * 0.025);
        ctx.fillRect(-w * 0.08, -h * 0.012, w * 0.16, h * 0.025);
        ctx.fillRect(-w * 0.08, h * 0.026, w * 0.16, h * 0.025);
        ctx.restore();
      }
      break;
    }
    default: {
      // ID Indonesia
      ctx.fillStyle = '#CE1126';
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, h / 2, w, h / 2);
      break;
    }
  }
  ctx.restore();
}

function createPuckFlagTexture(flag: SoccerTeamFlag, num: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Clip to inner circle for crisp metallic border
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2);
    ctx.clip();
    drawFlagGraphic(ctx, flag.code, size);
    // Subtle glossy glass dome highlight
    const sheen = ctx.createRadialGradient(
      size * 0.36,
      size * 0.3,
      size * 0.05,
      size * 0.5,
      size * 0.5,
      size * 0.48,
    );
    sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
    sheen.addColorStop(0.55, 'rgba(255,255,255,0.02)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, size, size);
    ctx.restore();

    // Metallic chrome rim + Neo-Brutalist dark outline
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.45, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.42, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp bottom-right circular #1-#6 badge so players match phone buttons at a glance
    const bx = size * 0.72;
    const by = size * 0.72;
    const br = size * 0.19;
    ctx.fillStyle = '#141413';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 56px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(num), bx, by + 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createApronTurfTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#386622';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i += 1) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createVerticalPitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 1280;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Horizontal Plato mowed grass stripes (top-to-bottom)
    const stripes = 12;
    const sh = c.height / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#509C31' : '#3F8727';
      ctx.fillRect(0, i * sh, c.width, sh + 2);
    }
    // Subtle grass grain
    for (let i = 0; i < 4500; i += 1) {
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 3, 3);
    }

    const pad = 26;
    const pw = c.width - pad * 2;
    const ph = c.height - pad * 2;

    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 8;

    // Outer pitch lines
    ctx.strokeRect(pad, pad, pw, ph);

    // Halfway line
    ctx.beginPath();
    ctx.moveTo(pad, c.height / 2);
    ctx.lineTo(c.width - pad, c.height / 2);
    ctx.stroke();

    // Center circle & spot
    ctx.beginPath();
    ctx.arc(c.width / 2, c.height / 2, 118, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(c.width / 2, c.height / 2, 12, 0, Math.PI * 2);
    ctx.fill();

    // Top & Bottom Penalty Areas
    const boxW = 360;
    const boxH = 152;
    const goalBoxW = 200;
    const goalBoxH = 66;
    ctx.strokeRect((c.width - boxW) / 2, pad, boxW, boxH);
    ctx.strokeRect((c.width - boxW) / 2, c.height - pad - boxH, boxW, boxH);

    // Top & Bottom 6-yard boxes
    ctx.strokeRect((c.width - goalBoxW) / 2, pad, goalBoxW, goalBoxH);
    ctx.strokeRect(
      (c.width - goalBoxW) / 2,
      c.height - pad - goalBoxH,
      goalBoxW,
      goalBoxH,
    );

    // Penalty D-arcs
    ctx.beginPath();
    ctx.arc(c.width / 2, pad + 114, 78, 0.22 * Math.PI, 0.78 * Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(
      c.width / 2,
      c.height - pad - 114,
      78,
      1.22 * Math.PI,
      1.78 * Math.PI,
    );
    ctx.stroke();

    // Corner arcs
    const cr = 26;
    ctx.beginPath();
    ctx.arc(pad, pad, cr, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.width - pad, pad, cr, Math.PI / 2, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pad, c.height - pad, cr, -Math.PI / 2, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.width - pad, c.height - pad, cr, Math.PI, Math.PI * 1.5);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBleacherCrowdTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 128);

    const shirtColors = [
      '#EF4444',
      '#3B82F6',
      '#FACC15',
      '#22C55E',
      '#F97316',
      '#A855F7',
      '#FFFFFF',
      '#EC4899',
      '#06B6D4',
    ];
    const rows = 4;
    const rowH = 128 / rows;
    for (let r = 0; r < rows; r += 1) {
      // Concrete tier shadow
      ctx.fillStyle = r % 2 === 0 ? '#475569' : '#3B485C';
      ctx.fillRect(0, r * rowH, 512, rowH);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, r * rowH + rowH - 3, 512, 3);

      // Tiny cheering spectators along the bench
      for (let x = 8; x < 504; x += 14) {
        if (Math.random() < 0.08) continue;
        const shirt = shirtColors[Math.floor(Math.random() * shirtColors.length)];
        const jitterY = (Math.random() - 0.5) * 3;
        // Shoulders/jersey
        ctx.fillStyle = shirt;
        ctx.beginPath();
        ctx.arc(x, r * rowH + rowH * 0.68 + jitterY, 5.2, Math.PI, 0);
        ctx.fill();
        // Head
        ctx.fillStyle = Math.random() < 0.5 ? '#FDE68A' : '#D97706';
        ctx.beginPath();
        ctx.arc(x, r * rowH + rowH * 0.42 + jitterY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGoalNetTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(255,255,255,0.82)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 128; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(128, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoccerBallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FAFAFA';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#18181B';
    const spots: [number, number, number][] = [
      [32, 34, 15],
      [96, 30, 15],
      [160, 36, 15],
      [224, 30, 15],
      [64, 72, 16],
      [128, 72, 16],
      [192, 72, 16],
      [256, 72, 16],
      [0, 72, 16],
      [32, 108, 14],
      [112, 110, 14],
      [184, 108, 14],
    ];
    for (const [x, y, r] of spots) {
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCornerFlagMesh(color: string): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.3 }),
  );
  pole.position.y = 0.45;
  g.add(pole);

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(0.42, -0.11);
  shape.lineTo(0, -0.24);
  shape.closePath();

  const cloth = new THREE.Mesh(
    new THREE.ShapeGeometry(shape),
    new THREE.MeshStandardMaterial({
      color,
      side: THREE.DoubleSide,
      roughness: 0.5,
    }),
  );
  cloth.position.set(0.02, 0.88, 0);
  cloth.name = 'pennant';
  g.add(cloth);
  return g;
}

export function SantaiSoccerHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(room.paused);
  pausedRef.current = room.paused;

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // ignore unsupported fullscreen
    }
  };

  const p1 = room.players[0];
  const p2 = room.players[1] ?? room.players[0];
  const spectators = room.players.slice(2);
  const bothHumans = Boolean(p1 && p2 && !p1.isBot && !p2.isBot);

  // Pick 2 distinct national flags once per match
  const matchFlagsRef = useRef<[SoccerTeamFlag, SoccerTeamFlag] | null>(null);
  if (!matchFlagsRef.current) {
    matchFlagsRef.current = pickMatchFlags();
  }
  const [p1Flag, p2Flag] = matchFlagsRef.current;

  const [hud, setHud] = useState({
    p1Goals: 0,
    p2Goals: 0,
    activeTurn: 1 as 1 | 2,
    phase: 'aiming' as 'aiming' | 'rolling' | 'goal',
    turnSecondsLeft: TURN_SEC,
    banner: `${p1?.name ?? 'Player 1'}'s kickoff · Select a puck & flick!`,
    goalFlash: '' as string,
    nicePassFlash: '' as string,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !p1 || !p2) return;

    const p1Options: SoccerPuckOption[] = P1_FORMATION.map((f) => ({
      id: `p1-${f.num}`,
      num: f.num,
      roleTag: f.roleTag,
    }));
    const p2Options: SoccerPuckOption[] = P1_FORMATION.map((f) => ({
      id: `p2-${f.num}`,
      num: f.num,
      roleTag: f.roleTag,
    }));

    // ─── Three.js Scene ───────────────────────────────────────────
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#2E591C');

    const camera = new THREE.PerspectiveCamera(
      40,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      120,
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Bright daylight stadium lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const sun = new THREE.DirectionalLight(0xfffbeb, 1.05);
    sun.position.set(8, 22, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.35);
    rimLight.position.set(-10, 14, -10);
    scene.add(rimLight);

    // Surrounding stadium grass apron
    const apronTex = createApronTurfTexture();
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(54, 42),
      new THREE.MeshStandardMaterial({ map: apronTex, roughness: 0.95 }),
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.05;
    apron.receiveShadow = true;
    scene.add(apron);

    // Vertical mowed grass pitch
    const pitchTex = createVerticalPitchTexture();
    const pitchMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF_W * 2, HALF_L * 2),
      new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.85 }),
    );
    pitchMesh.rotation.x = -Math.PI / 2;
    pitchMesh.receiveShadow = true;
    scene.add(pitchMesh);

    // Metallic white-silver perimeter stadium boards
    const boardMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.38,
      metalness: 0.25,
    });
    const boardTopMat = new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      roughness: 0.3,
    });
    const boardH = 0.42;
    const boardT = 0.28;

    const addBoard = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, boardH, d),
        [boardMat, boardMat, boardTopMat, boardMat, boardMat, boardMat],
      );
      m.position.set(x, boardH / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    };

    // Left & Right sidelines
    addBoard(boardT, HALF_L * 2 + boardT * 2, -HALF_W - boardT / 2, 0);
    addBoard(boardT, HALF_L * 2 + boardT * 2, HALF_W + boardT / 2, 0);

    // Top & Bottom endlines (left & right of goal mouths)
    const endSegW = HALF_W - GOAL_HALF_X;
    for (const signZ of [-1, 1]) {
      const zPos = signZ * (HALF_L + boardT / 2);
      addBoard(endSegW, boardT, -(GOAL_HALF_X + endSegW / 2), zPos);
      addBoard(endSegW, boardT, GOAL_HALF_X + endSegW / 2, zPos);
    }

    // 3D Plato Sideline Bleachers / Crowd Grandstands
    const crowdTex = createBleacherCrowdTexture();
    const standLen = HALF_L * 1.92;
    const standDepth = 1.65;
    const standH = 1.05;
    const standBodyMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.7,
    });
    const crowdMat = new THREE.MeshStandardMaterial({
      map: crowdTex,
      roughness: 0.85,
    });

    for (const side of [-1, 1]) {
      const standGroup = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(standDepth, standH * 0.45, standLen),
        standBodyMat,
      );
      base.position.set(0, standH * 0.22, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      standGroup.add(base);

      // Sloped seating deck facing inward toward the pitch
      const slope = new THREE.Mesh(
        new THREE.PlaneGeometry(standLen, standDepth * 1.12),
        crowdMat,
      );
      slope.rotation.order = 'YXZ';
      slope.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      slope.rotation.x = -Math.PI / 2 + 0.42;
      slope.position.set(0, standH * 0.56, 0);
      standGroup.add(slope);

      // White front advertising rail
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.26, standLen),
        boardTopMat,
      );
      rail.position.set(-side * (standDepth * 0.52), 0.18, 0);
      standGroup.add(rail);

      standGroup.position.set(side * (HALF_W + 1.48), 0, 0);
      scene.add(standGroup);
    }

    // 4 Corner Flags (P1 accent at +Z bottom, P2 accent at -Z top)
    const cornerFlags: THREE.Group[] = [];
    const cornerCoords: [number, number, string][] = [
      [-HALF_W - 0.14, HALF_L + 0.14, p1Flag.accent],
      [HALF_W + 0.14, HALF_L + 0.14, p1Flag.accent],
      [-HALF_W - 0.14, -HALF_L - 0.14, p2Flag.accent],
      [HALF_W + 0.14, -HALF_L - 0.14, p2Flag.accent],
    ];
    for (const [cx, cz, col] of cornerCoords) {
      const cf = createCornerFlagMesh(col);
      cf.position.set(cx, 0, cz);
      cf.rotation.y = cx < 0 ? 0.35 : Math.PI - 0.35;
      scene.add(cf);
      cornerFlags.push(cf);
    }

    // Top (-Z) & Bottom (+Z) 3D Goals with realistic white nets
    const netTex = createGoalNetTexture();
    const netMat = new THREE.MeshStandardMaterial({
      map: netTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      roughness: 0.6,
    });
    const postMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      roughness: 0.22,
      metalness: 0.35,
    });

    const buildGoal = (signZ: -1 | 1, accent: string) => {
      const g = new THREE.Group();
      const goalH = 0.98;
      const zMouth = signZ * HALF_L;
      const zBack = signZ * (HALF_L + GOAL_DEPTH);
      const zMid = (zMouth + zBack) / 2;

      // Subtle team turf tint inside goal floor
      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(GOAL_HALF_X * 2, GOAL_DEPTH),
        new THREE.MeshStandardMaterial({
          color: accent,
          transparent: true,
          opacity: 0.22,
        }),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, 0.015, zMid);
      g.add(floor);

      // Left & Right front goal posts
      for (const sx of [-1, 1]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.085, goalH, 14),
          postMat,
        );
        post.position.set(sx * GOAL_HALF_X, goalH / 2, zMouth);
        post.castShadow = true;
        g.add(post);

        const backPost = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.06, goalH * 0.85, 10),
          postMat,
        );
        backPost.position.set(sx * GOAL_HALF_X, (goalH * 0.85) / 2, zBack);
        g.add(backPost);

        // Top side rail
        const topRail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.055, GOAL_DEPTH, 10),
          postMat,
        );
        topRail.rotation.x = Math.PI / 2;
        topRail.position.set(sx * GOAL_HALF_X, goalH * 0.92, zMid);
        g.add(topRail);

        // Side net
        const sideNet = new THREE.Mesh(
          new THREE.PlaneGeometry(GOAL_DEPTH, goalH * 0.9),
          netMat,
        );
        sideNet.rotation.y = Math.PI / 2;
        sideNet.position.set(sx * GOAL_HALF_X, (goalH * 0.9) / 2, zMid);
        g.add(sideNet);
      }

      // Crossbar & back bar
      const crossbar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, GOAL_HALF_X * 2 + 0.16, 14),
        postMat,
      );
      crossbar.rotation.z = Math.PI / 2;
      crossbar.position.set(0, goalH, zMouth);
      crossbar.castShadow = true;
      g.add(crossbar);

      const backBar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, GOAL_HALF_X * 2, 10),
        postMat,
      );
      backBar.rotation.z = Math.PI / 2;
      backBar.position.set(0, goalH * 0.85, zBack);
      g.add(backBar);

      // Roof & Back nets
      const roofNet = new THREE.Mesh(
        new THREE.PlaneGeometry(GOAL_HALF_X * 2, GOAL_DEPTH),
        netMat,
      );
      roofNet.rotation.x = -Math.PI / 2;
      roofNet.position.set(0, goalH * 0.92, zMid);
      g.add(roofNet);

      const backNet = new THREE.Mesh(
        new THREE.PlaneGeometry(GOAL_HALF_X * 2, goalH * 0.85),
        netMat,
      );
      backNet.position.set(0, (goalH * 0.85) / 2, zBack);
      g.add(backNet);

      scene.add(g);
    };

    buildGoal(1, p1Flag.accent);
    buildGoal(-1, p2Flag.accent);

    // ─── Entities (Ball + 12 National Flag Pucks) ─────────────────
    const entities: SimEntity[] = [];

    const ballTex = createSoccerBallTexture();
    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R, 28, 22),
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.35 }),
    );
    ballMesh.castShadow = true;
    ballMesh.position.set(0, BALL_R, 0);
    scene.add(ballMesh);

    const ballEntity: SimEntity = {
      id: 'ball',
      team: 0,
      num: 0,
      roleTag: 'BALL',
      radius: BALL_R,
      mass: 1.0,
      drag: BALL_DRAG,
      flickMult: 1.0,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      mesh: ballMesh,
    };
    entities.push(ballEntity);

    const puckBodyGeo = new THREE.CylinderGeometry(PUCK_R, PUCK_R * 1.04, 0.24, 32);
    const puckTopGeo = new THREE.CircleGeometry(PUCK_R * 0.96, 32);
    const ringGeo = new THREE.RingGeometry(PUCK_R * 1.12, PUCK_R * 1.34, 32);

    // Larger, slightly taller geometries for the heavy #1 Goalkeeper
    const gkBodyGeo = new THREE.CylinderGeometry(GK_R, GK_R * 1.05, 0.29, 36);
    const gkTopGeo = new THREE.CircleGeometry(GK_R * 0.96, 36);
    const gkRingGeo = new THREE.RingGeometry(GK_R * 1.1, GK_R * 1.32, 36);

    const chromeRimMat = new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      roughness: 0.28,
      metalness: 0.55,
    });
    const gkRimMat = new THREE.MeshStandardMaterial({
      color: '#FDE68A',
      roughness: 0.24,
      metalness: 0.62,
    });

    const createPuck = (
      team: 1 | 2,
      flag: SoccerTeamFlag,
      num: number,
      roleTag: string,
    ): SimEntity => {
      const isGk = num === 1;
      const radius = isGk ? GK_R : PUCK_R;
      const bodyH = isGk ? 0.29 : 0.24;
      const group = new THREE.Group();

      const body = new THREE.Mesh(
        isGk ? gkBodyGeo : puckBodyGeo,
        isGk ? gkRimMat : chromeRimMat,
      );
      body.position.y = bodyH / 2;
      body.castShadow = true;
      body.receiveShadow = true;
      group.add(body);

      // Upright rotating top pivot so flag & #1-#6 badge stay right-side-up after 180° flip!
      const topPivot = new THREE.Group();
      topPivot.position.y = bodyH + 0.006;
      const topTex = createPuckFlagTexture(flag, num);
      const topDisc = new THREE.Mesh(
        isGk ? gkTopGeo : puckTopGeo,
        new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.3 }),
      );
      topDisc.rotation.x = -Math.PI / 2;
      topPivot.add(topDisc);
      group.add(topPivot);

      // Pulsing selection halo around active/selected puck
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#B8F83B',
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(isGk ? gkRingGeo : ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.025;
      group.add(ringMesh);

      scene.add(group);
      return {
        id: `p${team}-${num}`,
        team,
        num,
        roleTag,
        radius,
        mass: isGk ? GK_MASS : PUCK_MASS,
        drag: isGk ? GK_DRAG : PUCK_DRAG,
        flickMult: isGk ? GK_FLICK_MULT : 1.0,
        x: 0,
        z: 0,
        vx: 0,
        vz: 0,
        mesh: group,
        topPivot,
        ringMesh,
      };
    };

    for (const f of P1_FORMATION) {
      entities.push(createPuck(1, p1Flag, f.num, f.roleTag));
    }
    for (const f of P1_FORMATION) {
      entities.push(createPuck(2, p2Flag, f.num, f.roleTag));
    }

    // ─── Plato-Style Translucent Power Circle + Bold White Aim Arrow ───
    const aimGroup = new THREE.Group();
    aimGroup.visible = false;

    const powerCircleMat = new THREE.MeshBasicMaterial({
      color: '#0A160B',
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const powerCircle = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      powerCircleMat,
    );
    powerCircle.rotation.x = -Math.PI / 2;
    powerCircle.position.y = 0.032;
    aimGroup.add(powerCircle);

    const powerRimMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    const powerRim = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1.0, 48),
      powerRimMat,
    );
    powerRim.rotation.x = -Math.PI / 2;
    powerRim.position.y = 0.036;
    aimGroup.add(powerRim);

    // Bold white forward arrow (pivot rotates around Y to aim along (dx, dz))
    const arrowPivot = new THREE.Group();
    arrowPivot.position.y = 0.05;
    const arrowMat = new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const arrowShaft = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 1), arrowMat);
    arrowShaft.rotation.x = -Math.PI / 2;
    arrowShaft.position.z = -0.5;
    arrowPivot.add(arrowShaft);

    const arrowTipShape = new THREE.Shape();
    arrowTipShape.moveTo(0, 0.42);
    arrowTipShape.lineTo(-0.26, 0);
    arrowTipShape.lineTo(0.26, 0);
    arrowTipShape.closePath();
    const arrowTip = new THREE.Mesh(
      new THREE.ShapeGeometry(arrowTipShape),
      arrowMat,
    );
    arrowTip.rotation.x = -Math.PI / 2;
    arrowTip.position.z = -1.0;
    arrowPivot.add(arrowTip);

    aimGroup.add(arrowPivot);
    scene.add(aimGroup);

    // ─── Match State ──────────────────────────────────────────────
    let p1Goals = 0;
    let p2Goals = 0;
    let activeTurn: 1 | 2 = 1;
    let phase: 'aiming' | 'rolling' | 'goal' = 'aiming';
    let selectedPuckId: string | null = 'p1-5';
    let flickedPuckId: string | null = null;
    let lastBallTouchPuckId: string | null = null;
    let lastBallTouchTeam: 0 | 1 | 2 = 0;
    let passStreak = 0;
    let bonusTurnBanner = '';
    let nicePassFlashText = '';
    let nicePassTimer = 0;
    let turnTimer = TURN_SEC;
    let goalTimer = 0;
    let botThinkTimer = 0;
    let shakeAmt = 0;
    let finished = false;
    let liveAim: { puckId: string; dx: number; dz: number; power: number } | null =
      null;

    // Camera yaw target: 0 = P1 at bottom shooting UP (-Z), Math.PI = P2 at bottom shooting UP (+Z)
    const getTargetYaw = (turn: 1 | 2): number => {
      if (bothHumans) return turn === 1 ? 0 : Math.PI;
      if (!p1.isBot) return 0;
      if (!p2.isBot) return Math.PI;
      return 0;
    };

    let currentCamYaw = getTargetYaw(1);
    let targetCamYaw = currentCamYaw;

    const autoSelectClosestPuck = (team: 1 | 2) => {
      const teamPucks = entities.filter((e) => e.team === team);
      let best = teamPucks[0];
      let bestDist = Infinity;
      for (const pk of teamPucks) {
        const d = Math.hypot(ballEntity.x - pk.x, ballEntity.z - pk.z);
        if (d < bestDist) {
          bestDist = d;
          best = pk;
        }
      }
      selectedPuckId = best ? best.id : `p${team}-5`;
    };

    const resetFormation = (kickoffTeam: 1 | 2) => {
      ballEntity.x = 0;
      ballEntity.z = 0;
      ballEntity.vx = 0;
      ballEntity.vz = 0;

      for (const f of P1_FORMATION) {
        const e1 = entities.find((e) => e.id === `p1-${f.num}`);
        if (e1) {
          e1.x = f.x;
          e1.z = f.z;
          e1.vx = 0;
          e1.vz = 0;
        }
        const e2 = entities.find((e) => e.id === `p2-${f.num}`);
        if (e2) {
          // Exact 180° rotational symmetry so #2 is LB & #4 is RB from P2's flipped view
          e2.x = -f.x;
          e2.z = -f.z;
          e2.vx = 0;
          e2.vz = 0;
        }
      }

      activeTurn = kickoffTeam;
      targetCamYaw = getTargetYaw(activeTurn);
      phase = 'aiming';
      turnTimer = TURN_SEC;
      liveAim = null;
      flickedPuckId = null;
      lastBallTouchPuckId = null;
      lastBallTouchTeam = 0;
      passStreak = 0;
      bonusTurnBanner = '';
      nicePassFlashText = '';
      nicePassTimer = 0;
      botThinkTimer = 0.85;
      autoSelectClosestPuck(activeTurn);
    };

    resetFormation(1);

    const syncHudAndPhones = (
      banner: string,
      goalFlash = '',
      vibrate?: number,
    ) => {
      setHud({
        p1Goals,
        p2Goals,
        activeTurn,
        phase,
        turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
        banner,
        goalFlash,
        nicePassFlash: nicePassFlashText,
      });

      const activeName = activeTurn === 1 ? p1.name : p2.name;

      for (const player of room.players) {
        if (player.isBot) continue;
        const role: 'p1' | 'p2' | 'spectator' =
          player.id === p1.id ? 'p1' : player.id === p2.id ? 'p2' : 'spectator';
        const isMyTurn =
          phase === 'aiming' &&
          ((role === 'p1' && activeTurn === 1) ||
            (role === 'p2' && activeTurn === 2));

        onSendPhoneState(
          {
            gameId: 'santai-soccer',
            role,
            isMyTurn,
            phase,
            activePlayerName: activeName,
            p1Name: p1.name,
            p2Name: p2.name,
            p1Flag,
            p2Flag,
            p1Goals,
            p2Goals,
            targetGoals: TARGET_GOALS,
            turnSecondsLeft: Math.max(0, Math.ceil(turnTimer)),
            selectedPuckId: isMyTurn ? selectedPuckId : null,
            myPucks:
              role === 'p1' ? p1Options : role === 'p2' ? p2Options : [],
            spectatorCount: spectators.length,
            bonusTurnBanner: isMyTurn && bonusTurnBanner ? bonusTurnBanner : undefined,
            message: banner,
            vibrate,
          },
          player.id,
        );
      }
    };

    syncHudAndPhones(
      `${p1.name}'s kickoff · Pick a puck & pull back on your phone!`,
    );

    const screenDirToWorld = (ux: number, uy: number, yaw: number) => {
      const dx = ux * Math.cos(yaw) - uy * Math.sin(yaw);
      const dz = -ux * Math.sin(yaw) - uy * Math.cos(yaw);
      return { dx, dz };
    };

    const executeFlick = (
      puckId: string,
      dx: number,
      dz: number,
      power: number,
    ) => {
      const puck = entities.find(
        (e) => e.id === puckId && e.team === activeTurn,
      );
      if (!puck || phase !== 'aiming') return;

      const len = Math.hypot(dx, dz);
      if (len < 0.001) return;
      const clampedPower = Math.max(0.14, Math.min(1, power));
      const speed = clampedPower * MAX_FLICK_SPEED * puck.flickMult;

      puck.vx = (dx / len) * speed;
      puck.vz = (dz / len) * speed;
      selectedPuckId = puck.id;
      flickedPuckId = puck.id;
      lastBallTouchPuckId = null;
      lastBallTouchTeam = 0;
      bonusTurnBanner = '';
      nicePassFlashText = '';
      nicePassTimer = 0;
      liveAim = null;
      phase = 'rolling';
      sfx.dash();
      syncHudAndPhones(
        `${activeTurn === 1 ? p1.name : p2.name} flicked #${puck.num}${puck.num === 1 ? ' (GK)' : ''}!`,
      );
    };

    const runBotTurn = () => {
      const myPucks = entities.filter((e) => e.team === activeTurn);
      // Team 1 shoots toward -HALF_L; Team 2 shoots toward +HALF_L
      const targetGoalZ = activeTurn === 1 ? -HALF_L - 0.35 : HALF_L + 0.35;
      // Aim slightly toward left or right corner away from the bigger GK
      const cornerSide = Math.random() < 0.5 ? -1 : 1;
      const targetGoalX = cornerSide * (0.42 + Math.random() * 0.52);

      const gx = targetGoalX - ballEntity.x;
      const gz = targetGoalZ - ballEntity.z;
      const glen = Math.max(0.01, Math.hypot(gx, gz));
      const ugx = gx / glen;
      const ugz = gz / glen;

      let bestPuck = myPucks[0];
      let bestScore = -Infinity;
      let bestDx = 0;
      let bestDz = activeTurn === 1 ? -1 : 1;
      let bestPower = 0.72;

      for (const pk of myPucks) {
        const hitDist = pk.radius + BALL_R;
        const aimX = ballEntity.x - ugx * hitDist;
        const aimZ = ballEntity.z - ugz * hitDist;
        const dx = aimX - pk.x;
        const dz = aimZ - pk.z;
        const dist = Math.max(0.01, Math.hypot(dx, dz));
        const udx = dx / dist;
        const udz = dz / dist;
        const alignment = udx * ugx + udz * ugz;
        // Prefer well-aligned pucks close to the ball; avoid leaving GK out of goal
        const gkPenalty = pk.num === 1 ? -0.45 : 0;
        const score = alignment * 2.5 - dist * 0.24 + gkPenalty;
        if (score > bestScore) {
          bestScore = score;
          bestPuck = pk;
          bestDx = udx;
          bestDz = udz;
          bestPower = Math.min(
            0.98,
            Math.max(0.45, (dist * 0.14 + 0.44) / pk.flickMult),
          );
        }
      }

      if (bestScore < -0.45 && bestPuck) {
        bestDx = ballEntity.x - bestPuck.x;
        bestDz = ballEntity.z - bestPuck.z;
        bestPower = 0.68;
      }

      const jitter = (Math.random() - 0.5) * 0.08;
      const cosJ = Math.cos(jitter);
      const sinJ = Math.sin(jitter);
      const fdx = bestDx * cosJ - bestDz * sinJ;
      const fdz = bestDx * sinJ + bestDz * cosJ;

      if (bestPuck) {
        executeFlick(bestPuck.id, fdx, fdz, bestPower);
      }
    };

    // ─── Input Subscription ───────────────────────────────────────
    const unsubInputs = subscribeInputs((playerId, rawInput) => {
      if (pausedRef.current || finished || phase !== 'aiming') return;
      const activePlayer = activeTurn === 1 ? p1 : p2;
      if (activePlayer.isBot || playerId !== activePlayer.id) return;
      if (rawInput.gameId !== 'santai-soccer') return;

      const inp = rawInput as SantaiSoccerInput;
      if (inp.action === 'select') {
        const exists = entities.some(
          (e) => e.id === inp.puckId && e.team === activeTurn,
        );
        if (exists) {
          selectedPuckId = inp.puckId;
          liveAim = null;
          sfx.pop();
          syncHudAndPhones(
            `${activePlayer.name} selected #${inp.puckId.split('-')[1]} · Pull back & flick!`,
          );
        }
      } else if (inp.action === 'aim') {
        if (inp.power <= 0.05) {
          liveAim = null;
        } else {
          selectedPuckId = inp.puckId;
          const { dx, dz } = screenDirToWorld(inp.ux, inp.uy, targetCamYaw);
          liveAim = {
            puckId: inp.puckId,
            dx,
            dz,
            power: Math.min(1, inp.power),
          };
        }
      } else if (inp.action === 'flick') {
        const { dx, dz } = screenDirToWorld(inp.ux, inp.uy, targetCamYaw);
        executeFlick(inp.puckId, dx, dz, inp.power);
      }
    });

    // ─── Vertical Pitch Physics Step (4 Substeps) ─────────────────
    const stepPhysics = (dt: number): 0 | 1 | 2 => {
      const substeps = 4;
      const sdt = dt / substeps;

      for (let s = 0; s < substeps; s += 1) {
        for (const e of entities) {
          e.x += e.vx * sdt;
          e.z += e.vz * sdt;

          const factor = Math.pow(e.drag, sdt * 60);
          e.vx *= factor;
          e.vz *= factor;

          if (Math.hypot(e.vx, e.vz) < 0.06) {
            e.vx = 0;
            e.vz = 0;
          }

          // Left & right sidelines
          if (e.x - e.radius < -HALF_W) {
            e.x = -HALF_W + e.radius;
            e.vx = Math.abs(e.vx) * 0.84;
          } else if (e.x + e.radius > HALF_W) {
            e.x = HALF_W - e.radius;
            e.vx = -Math.abs(e.vx) * 0.84;
          }

          // Top (-HALF_L) & Bottom (+HALF_L) endlines + goal mouths
          const inGoalMouthX = Math.abs(e.x) < GOAL_HALF_X - e.radius * 0.25;
          if (e.team === 0 && inGoalMouthX) {
            // Soccer ball can cross the goal line!
            if (e.z < -HALF_L - BALL_R * 0.45) {
              return 1; // Team 1 scored in top goal (-Z)!
            }
            if (e.z > HALF_L + BALL_R * 0.45) {
              return 2; // Team 2 scored in bottom goal (+Z)!
            }
          } else {
            // Endline bounce for pucks and non-goal-mouth ball
            if (e.z - e.radius < -HALF_L) {
              e.z = -HALF_L + e.radius;
              e.vz = Math.abs(e.vz) * 0.84;
            } else if (e.z + e.radius > HALF_L) {
              e.z = HALF_L - e.radius;
              e.vz = -Math.abs(e.vz) * 0.84;
            }
          }

          // 4 Goal-post circular bumpers for crisp ricochets
          const posts: [number, number][] = [
            [-GOAL_HALF_X, -HALF_L],
            [GOAL_HALF_X, -HALF_L],
            [-GOAL_HALF_X, HALF_L],
            [GOAL_HALF_X, HALF_L],
          ];
          const postR = 0.095;
          for (const [px, pz] of posts) {
            const dx = e.x - px;
            const dz = e.z - pz;
            const d = Math.hypot(dx, dz);
            const minD = e.radius + postR;
            if (d > 0.0001 && d < minD) {
              const nx = dx / d;
              const nz = dz / d;
              e.x = px + nx * minD;
              e.z = pz + nz * minD;
              const vn = e.vx * nx + e.vz * nz;
              if (vn < 0) {
                e.vx -= 1.85 * vn * nx;
                e.vz -= 1.85 * vn * nz;
              }
            }
          }
        }

        // Pairwise mass-weighted elastic circle collisions
        for (let i = 0; i < entities.length; i += 1) {
          for (let j = i + 1; j < entities.length; j += 1) {
            const a = entities[i];
            const b = entities[j];
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const dist = Math.hypot(dx, dz);
            const minDist = a.radius + b.radius;
            if (dist > 0.0001 && dist < minDist) {
              const nx = dx / dist;
              const nz = dz / dist;
              const overlap = minDist - dist;
              const invMa = 1 / a.mass;
              const invMb = 1 / b.mass;
              const invSum = invMa + invMb;

              a.x -= nx * overlap * (invMa / invSum);
              a.z -= nz * overlap * (invMa / invSum);
              b.x += nx * overlap * (invMb / invSum);
              b.z += nz * overlap * (invMb / invSum);

              const rvx = b.vx - a.vx;
              const rvz = b.vz - a.vz;
              const velAlongNormal = rvx * nx + rvz * nz;

              // Track last puck to touch the soccer ball for Plato NICE PASS! rule
              if (a.team === 0 && b.team !== 0) {
                lastBallTouchPuckId = b.id;
                lastBallTouchTeam = b.team;
              } else if (b.team === 0 && a.team !== 0) {
                lastBallTouchPuckId = a.id;
                lastBallTouchTeam = a.team;
              }

              if (velAlongNormal < 0) {
                const restitution = a.team === 0 || b.team === 0 ? 0.91 : 0.84;
                const jImp =
                  (-(1 + restitution) * velAlongNormal) / invSum;
                a.vx -= jImp * invMa * nx;
                a.vz -= jImp * invMa * nz;
                b.vx += jImp * invMb * nx;
                b.vz += jImp * invMb * nz;
                if (Math.abs(velAlongNormal) > 3.2) {
                  sfx.bump();
                }
              }
            }
          }
        }
      }

      return 0;
    };

    const finishMatch = (winner: 1 | 2) => {
      if (finished) return;
      finished = true;
      sfx.victory();
      const winnerPlayer = winner === 1 ? p1 : p2;
      const winnerFlag = winner === 1 ? p1Flag : p2Flag;
      const scores: Record<string, { points: number; badge?: string }> = {};
      scores[p1.id] = {
        points: winner === 1 ? 1000 + p1Goals * 100 : 350 + p1Goals * 80,
        badge:
          winner === 1
            ? `🏆 ${p1Flag.emoji} ${p1Goals}–${p2Goals}`
            : `${p1Flag.emoji} ${p1Goals} Goals`,
      };
      if (p2.id !== p1.id) {
        scores[p2.id] = {
          points: winner === 2 ? 1000 + p2Goals * 100 : 350 + p2Goals * 80,
          badge:
            winner === 2
              ? `🏆 ${p2Flag.emoji} ${p2Goals}–${p1Goals}`
              : `${p2Flag.emoji} ${p2Goals} Goals`,
        };
      }
      for (const spec of spectators) {
        scores[spec.id] = { points: 250, badge: '🎉 Super Fan' };
      }

      onFinishRound({
        gameId: 'santai-soccer',
        headline: `${winnerFlag.emoji} ${winnerPlayer.name} wins ${p1Goals}–${p2Goals}!`,
        scores,
      });
    };

    // ─── Animation Loop ───────────────────────────────────────────
    let rafId = 0;
    let lastNow = performance.now();
    let lastSecondInt = TURN_SEC;
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      if (!pausedRef.current && !finished) {
        if (phase === 'aiming') {
          const activePlayer = activeTurn === 1 ? p1 : p2;
          if (activePlayer.isBot) {
            botThinkTimer -= dt;
            if (botThinkTimer <= 0) {
              runBotTurn();
            }
          } else {
            turnTimer -= dt;
            const secInt = Math.max(0, Math.ceil(turnTimer));
            if (secInt !== lastSecondInt) {
              lastSecondInt = secInt;
              if (secInt <= 5 && secInt > 0) sfx.countdownTick();
              syncHudAndPhones(
                `${activePlayer.name}'s turn · Pull back & flick on your phone!`,
              );
            }
            if (turnTimer <= 0) {
              activeTurn = activeTurn === 1 ? 2 : 1;
              targetCamYaw = getTargetYaw(activeTurn);
              turnTimer = TURN_SEC;
              lastSecondInt = TURN_SEC;
              passStreak = 0;
              bonusTurnBanner = '';
              nicePassFlashText = '';
              nicePassTimer = 0;
              liveAim = null;
              botThinkTimer = 0.85;
              autoSelectClosestPuck(activeTurn);
              syncHudAndPhones(
                `Time's up! ${activeTurn === 1 ? p1.name : p2.name}'s turn`,
                '',
                35,
              );
            }
          }
        } else if (phase === 'rolling') {
          const scoredTeam = stepPhysics(dt);

          if (scoredTeam !== 0) {
            if (scoredTeam === 1) p1Goals += 1;
            else p2Goals += 1;
            sfx.powerup();
            shakeAmt = 0.32;
            phase = 'goal';
            goalTimer = 2.0;
            passStreak = 0;
            bonusTurnBanner = '';
            nicePassFlashText = '';
            nicePassTimer = 0;
            const scorer = scoredTeam === 1 ? p1 : p2;
            const scorerFlag = scoredTeam === 1 ? p1Flag : p2Flag;
            syncHudAndPhones(
              `${scorerFlag.emoji} GOAL! ${scorer.name} scores! (${p1Goals}–${p2Goals})`,
              `${scorerFlag.emoji} GOAL!`,
              80,
            );
            if (p1Goals >= TARGET_GOALS || p2Goals >= TARGET_GOALS) {
              goalTimer = 1.65;
            }
          } else {
            const anyMoving = entities.some(
              (e) => Math.hypot(e.vx, e.vz) > 0.08,
            );
            if (!anyMoving) {
              // Authentic Plato NICE PASS!: final ball touch belongs to a DIFFERENT teammate puck
              const isNicePass =
                lastBallTouchTeam === activeTurn &&
                lastBallTouchPuckId !== null &&
                lastBallTouchPuckId !== flickedPuckId;

              if (isNicePass && lastBallTouchPuckId) {
                passStreak += 1;
                phase = 'aiming';
                turnTimer = TURN_SEC;
                lastSecondInt = TURN_SEC;
                botThinkTimer = 0.72;
                selectedPuckId = lastBallTouchPuckId;
                nicePassFlashText =
                  passStreak > 1
                    ? `⚡ NICE PASS! ×${passStreak}`
                    : '⚡ NICE PASS!';
                nicePassTimer = 1.75;
                bonusTurnBanner = `${nicePassFlashText} · Bonus Turn!`;
                sfx.correct();
                const currentPlayer = activeTurn === 1 ? p1 : p2;
                const receiverNum = lastBallTouchPuckId.split('-')[1] ?? '';
                syncHudAndPhones(
                  `${nicePassFlashText} ${currentPlayer.name} goes again (#${receiverNum})!`,
                  '',
                  55,
                );
              } else {
                passStreak = 0;
                bonusTurnBanner = '';
                nicePassFlashText = '';
                nicePassTimer = 0;
                activeTurn = activeTurn === 1 ? 2 : 1;
                targetCamYaw = getTargetYaw(activeTurn);
                phase = 'aiming';
                turnTimer = TURN_SEC;
                lastSecondInt = TURN_SEC;
                botThinkTimer = 0.8;
                autoSelectClosestPuck(activeTurn);
                const nextPlayer = activeTurn === 1 ? p1 : p2;
                syncHudAndPhones(
                  bothHumans
                    ? `Rotating stadium · ${nextPlayer.name}'s turn!`
                    : `${nextPlayer.name}'s turn · Aim & flick!`,
                  '',
                  25,
                );
              }
            }
          }
        } else if (phase === 'goal') {
          goalTimer -= dt;
          stepPhysics(dt * 0.22);
          if (goalTimer <= 0) {
            if (p1Goals >= TARGET_GOALS) {
              finishMatch(1);
            } else if (p2Goals >= TARGET_GOALS) {
              finishMatch(2);
            } else {
              const kickoffTeam: 1 | 2 = activeTurn === 1 ? 2 : 1;
              resetFormation(kickoffTeam);
              const nextPlayer = kickoffTeam === 1 ? p1 : p2;
              syncHudAndPhones(
                `Kickoff! ${nextPlayer.name}'s turn (First to ${TARGET_GOALS})`,
              );
            }
          }
        }
      }

      if (nicePassTimer > 0) {
        nicePassTimer = Math.max(0, nicePassTimer - dt);
        if (nicePassTimer === 0 && nicePassFlashText) {
          nicePassFlashText = '';
          setHud((prev) =>
            prev.nicePassFlash ? { ...prev, nicePassFlash: '' } : prev,
          );
        }
      }

      // Smooth 180° camera orbit around the vertical stadium
      let yawDiff = targetCamYaw - currentCamYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      // Consistent clockwise rotation when flipping a full 180°
      if (Math.abs(Math.abs(yawDiff) - Math.PI) < 0.02) {
        yawDiff = Math.PI;
      }
      currentCamYaw += yawDiff * Math.min(1, dt * 6.5);

      const aspect =
        container.clientWidth / Math.max(1, container.clientHeight);
      const distScale = aspect < 1.15 ? Math.max(1, 1.18 / aspect) : 1;

      const shakeX = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
      const shakeZ = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
      if (shakeAmt > 0) shakeAmt = Math.max(0, shakeAmt - dt * 1.15);

      camera.position.set(
        Math.sin(currentCamYaw) * CAM_TILT * distScale + shakeX,
        CAM_Y * distScale,
        Math.cos(currentCamYaw) * CAM_TILT * distScale + shakeZ,
      );
      camera.up.set(0, 1, 0);
      camera.lookAt(0, 0, 0);

      // Gentle corner flag flutter
      for (let i = 0; i < cornerFlags.length; i += 1) {
        const pennant = cornerFlags[i].getObjectByName('pennant');
        if (pennant) {
          pennant.rotation.y = Math.sin(elapsed * 5.2 + i * 1.4) * 0.22;
        }
      }

      // Sync 3D meshes, rolling soccer ball, upright flag caps & selection rings
      const pulse = 0.62 + 0.38 * Math.sin(elapsed * 7.5);
      for (const e of entities) {
        e.mesh.position.x = e.x;
        e.mesh.position.z = e.z;

        if (e.team === 0) {
          e.mesh.position.y = BALL_R;
          e.mesh.rotation.z -= (e.vx * dt) / BALL_R;
          e.mesh.rotation.x += (e.vz * dt) / BALL_R;
        } else {
          // Keep flag + #1-#6 badge right-side-up relative to current camera angle!
          if (e.topPivot) {
            e.topPivot.rotation.y = currentCamYaw;
          }
          if (e.ringMesh) {
            const mat = e.ringMesh.material as THREE.MeshBasicMaterial;
            if (phase === 'aiming' && e.id === selectedPuckId) {
              mat.color.set('#B8F83B');
              mat.opacity = 0.92;
              const s = 1.04 + pulse * 0.14;
              e.ringMesh.scale.set(s, s, 1);
            } else if (phase === 'aiming' && e.team === activeTurn) {
              mat.color.set('#FFFFFF');
              mat.opacity = 0.35;
              e.ringMesh.scale.set(1, 1, 1);
            } else {
              mat.opacity = 0;
            }
          }
        }
      }

      // Plato translucent dark power circle + bold white forward aim arrow
      if (phase === 'aiming' && liveAim && liveAim.power > 0.05) {
        const pk = entities.find((e) => e.id === liveAim?.puckId);
        if (pk) {
          aimGroup.visible = true;
          aimGroup.position.set(pk.x, 0, pk.z);

          const circleRadius = 1.2 + liveAim.power * 1.7;
          powerCircle.scale.set(circleRadius, circleRadius, 1);
          powerRim.scale.set(circleRadius, circleRadius, 1);

          const arrowLen = Math.max(0.7, circleRadius - 0.32);
          arrowShaft.scale.set(1, arrowLen, 1);
          arrowShaft.position.z = -arrowLen / 2;
          arrowTip.position.z = -arrowLen;

          // Aim pivot local -Z points along (dx, dz)
          arrowPivot.rotation.y = Math.atan2(-liveAim.dx, -liveAim.dz);
          arrowMat.color.set(liveAim.power > 0.85 ? '#FFD84D' : '#FFFFFF');
        } else {
          aimGroup.visible = false;
        }
      } else {
        aimGroup.visible = false;
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      unsubInputs();
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [
    room.code,
    p1?.id,
    p2?.id,
    bothHumans,
    p1Flag,
    p2Flag,
    subscribeInputs,
    onSendPhoneState,
    onFinishRound,
  ]);

  const activeReactions = reactions.slice(-6);

  return (
    <div className="h-screen w-screen bg-[#152811] text-white flex flex-col overflow-hidden select-none">
      {/* Top Scoreboard HUD */}
      <div className="px-4 py-2.5 flex items-center justify-between gap-3 z-20 flex-wrap bg-[#0F1F0C]/90 border-b-[3px] border-[#141413]">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="neo-pill bg-[#22C55E] text-[#141413] font-display font-bold text-sm">
            ⚽ Santai Soccer · First to {TARGET_GOALS}
          </div>

          {/* Team 1 vs Team 2 Flag Scoreboard */}
          <div className="flex items-center gap-2">
            <div
              className={`neo-pill text-sm font-bold flex items-center gap-2 transition-all ${
                hud.activeTurn === 1
                  ? 'bg-[#B8F83B] text-[#141413] ring-2 ring-white scale-105'
                  : 'bg-white text-[#141413] opacity-90'
              }`}
            >
              <span
                className="px-1.5 py-0.5 rounded-md text-[11px] font-extrabold text-white border border-[#141413]"
                style={{ backgroundColor: p1Flag.accent }}
              >
                {p1Flag.code}
              </span>
              <Avatar
                color={p1?.color ?? '#EF4444'}
                accessory={p1?.accessory ?? 'none'}
                size={22}
                isBot={p1?.isBot}
              />
              <span className="max-w-[92px] truncate">{p1?.name}</span>
              <span className="font-display text-lg font-extrabold px-1.5 rounded bg-black/10">
                {hud.p1Goals}
              </span>
            </div>

            <span className="font-display font-bold text-lg text-white/70">
              –
            </span>

            <div
              className={`neo-pill text-sm font-bold flex items-center gap-2 transition-all ${
                hud.activeTurn === 2
                  ? 'bg-[#B8F83B] text-[#141413] ring-2 ring-white scale-105'
                  : 'bg-white text-[#141413] opacity-90'
              }`}
            >
              <span className="font-display text-lg font-extrabold px-1.5 rounded bg-black/10">
                {hud.p2Goals}
              </span>
              <span className="max-w-[92px] truncate">{p2?.name}</span>
              <Avatar
                color={p2?.color ?? '#3B82F6'}
                accessory={p2?.accessory ?? 'none'}
                size={22}
                isBot={p2?.isBot}
              />
              <span
                className="px-1.5 py-0.5 rounded-md text-[11px] font-extrabold text-white border border-[#141413]"
                style={{ backgroundColor: p2Flag.accent }}
              >
                {p2Flag.code}
              </span>
            </div>
          </div>

          {hud.phase === 'aiming' && (
            <div
              className={`neo-pill text-sm font-bold ${
                hud.turnSecondsLeft <= 5
                  ? 'bg-[#FF5D5D] text-white animate-pulse'
                  : 'bg-[#FFD84D] text-[#141413]'
              }`}
            >
              ⏱ {hud.turnSecondsLeft}s
            </div>
          )}

          {spectators.length > 0 && (
            <div className="neo-pill bg-white/15 text-white border-white/30 text-xs font-bold">
              👀 {spectators.length} cheering
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleFullscreen}
            className="neo-btn bg-white/15 text-white border-white/30 px-3 py-1.5 text-xs flex items-center gap-1.5"
          >
            <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
          </button>
          <button
            onClick={onExitToLobby}
            className="neo-btn bg-white text-[#141413] px-3 py-1.5 text-xs flex items-center gap-1.5"
          >
            <Home className="w-3.5 h-3.5" /> End Early
          </button>
        </div>
      </div>

      {/* Full-Bleed 3D Vertical Stadium Viewport */}
      <div className="flex-1 relative overflow-hidden">
        <div ref={mountRef} className="w-full h-full" />

        {/* Compact Top-Left Turn Banner (keeps both goals 100% unobstructed) */}
        <div className="absolute top-3 left-3 z-10 pointer-events-none">
          <div className="neo-card bg-white/95 text-[#141413] px-3.5 py-1.5 text-xs font-bold max-w-[260px]">
            {hud.banner}
          </div>
        </div>

        {/* NICE PASS! Bonus Turn Callout */}
        {hud.nicePassFlash && !hud.goalFlash && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 pointer-events-none z-20 animate-pop">
            <div className="neo-card bg-[#B8F83B] text-[#0F172A] px-6 py-2.5 text-center shadow-xl">
              <div className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide">
                {hud.nicePassFlash}
              </div>
              <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">
                Bonus Turn · Go Again!
              </div>
            </div>
          </div>
        )}

        {/* Goal Celebration Flash */}
        {hud.goalFlash && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <div className="neo-card bg-[#FFD84D] text-[#141413] px-8 py-4 text-center animate-bounce">
              <div className="font-display text-5xl font-extrabold">
                {hud.goalFlash}
              </div>
              <div className="font-display text-xl font-bold mt-1">
                {p1Flag.emoji} {hud.p1Goals} – {hud.p2Goals} {p2Flag.emoji}
              </div>
            </div>
          </div>
        )}

        {/* Floating Spectator Cheer Reactions */}
        <div className="absolute bottom-4 right-4 flex flex-col items-end gap-1.5 pointer-events-none z-20">
          {activeReactions.map((r) => (
            <div
              key={r.id}
              className="neo-pill bg-white text-[#141413] text-sm font-bold shadow-md animate-bounce"
            >
              <span className="text-lg mr-1">{r.emoji}</span>
              <span>{r.playerName}</span>
            </div>
          ))}
        </div>

        {/* Pause Overlay */}
        {room.paused && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center z-30">
            <div className="neo-card bg-white text-[#141413] p-6 text-center max-w-sm">
              <Pause className="w-10 h-10 mx-auto mb-2" />
              <div className="font-display text-2xl font-bold">Match Paused</div>
              <p className="text-sm font-semibold text-neutral-600 mt-1">
                Waiting for host or disconnected player...
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
