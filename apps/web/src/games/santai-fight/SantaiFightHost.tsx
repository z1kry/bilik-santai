import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import * as THREE from 'three';
import type { SantaiFightInput } from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

type FighterState =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'punch'
  | 'kick'
  | 'block'
  | 'super'
  | 'hitstun'
  | 'ko';

interface FighterSim {
  slot: 1 | 2;
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  hp: number;
  superMeter: number;
  damageDealt: number;
  state: FighterState;
  stateTimer: number;
  hitRegistered: boolean;
  flashTimer: number;
  comboStep: number;
  // Live inputs
  moveX: number;
  block: boolean;
  jumpQueued: boolean;
  punchQueued: boolean;
  kickQueued: boolean;
  superQueued: boolean;
  // Bot AI timers
  aiTimer: number;
  aiMoveX: number;
  aiBlock: boolean;
  // 3D Rig references
  root: THREE.Group;
  visualRoot: THREE.Group;
  torsoPivot: THREE.Group;
  headPivot: THREE.Group;
  ribbonA: THREE.Group;
  ribbonB: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  shieldDome: THREE.Mesh;
  superAura: THREE.Mesh;
  strikeArc: THREE.Mesh;
  strikeMat: THREE.MeshBasicMaterial;
  bodyMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
}

interface SparkSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface FightHudState {
  p1Hp: number;
  p2Hp: number;
  p1Super: number;
  p2Super: number;
  p1Wins: number;
  p2Wins: number;
  roundNum: number;
  timer: number;
  phase: 'intro' | 'fighting' | 'round_over' | 'match_over';
  banner: string;
}

const GRAVITY = 29.0;
const WALK_SPEED = 6.4;
const JUMP_VEL = 12.2;
const STAGE_HALF_X = 6.5;
const ROUND_TIME_SEC = 60;
const WINS_NEEDED = 2;

function createDojoFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#152142';
    ctx.fillRect(0, 0, c.width, c.height);

    // Subtle tile grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= c.width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, c.height);
      ctx.stroke();
    }
    for (let y = 0; y <= c.height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(c.width, y);
      ctx.stroke();
    }

    // Center fighting lane stripe
    ctx.fillStyle = 'rgba(255, 122, 26, 0.12)';
    ctx.fillRect(40, c.height / 2 - 46, c.width - 80, 92);

    // Outer neon border
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.55)';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, c.width - 40, c.height - 40);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSkylineWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0B1126';
    ctx.fillRect(0, 0, 128, 256);
    const palette = ['#38BDF8', '#FFC83D', '#FF7A1A', '#C084FC'];
    for (let y = 14; y < 240; y += 22) {
      for (let x = 14; x < 114; x += 22) {
        if (Math.random() < 0.42) {
          ctx.fillStyle = palette[Math.floor(Math.random() * palette.length)];
          ctx.globalAlpha = 0.35 + Math.random() * 0.5;
          ctx.fillRect(x, y, 12, 10);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

function createArticulatedFighter(
  scene: THREE.Scene,
  slot: 1 | 2,
  id: string,
  name: string,
  color: string,
  isBot: boolean,
): FighterSim {
  const root = new THREE.Group();
  const visualRoot = new THREE.Group();
  root.add(visualRoot);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#1E293B',
    roughness: 0.45,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#FDE68A',
    roughness: 0.55,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.4,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.32,
    roughness: 0.35,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.45,
    roughness: 0.25,
  });

  // Torso pivot at hip height
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.92, 0);
  visualRoot.add(torsoPivot);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.44), bodyMat);
  torso.position.set(0, 0.36, 0);
  torso.castShadow = true;
  torsoPivot.add(torso);

  const vest = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.48), accentMat);
  vest.position.set(0, 0.48, 0);
  torsoPivot.add(vest);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.63, 0.12, 0.49), darkMat);
  belt.position.set(0, 0.06, 0);
  torsoPivot.add(belt);

  // Head + Visor + Headband + Fluttering Ribbons
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.84, 0);
  torsoPivot.add(headPivot);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 16), skinMat);
  head.position.set(0, 0.16, 0);
  head.castShadow = true;
  headPivot.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.36), darkMat);
  visor.position.set(0.2, 0.19, 0);
  headPivot.add(visor);

  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.275, 0.275, 0.095, 20),
    accentMat,
  );
  band.position.set(0, 0.28, 0);
  headPivot.add(band);

  const ribbonA = new THREE.Group();
  ribbonA.position.set(-0.26, 0.27, 0.06);
  const ribAMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.06, 0.04),
    accentMat,
  );
  ribAMesh.position.set(-0.22, 0, 0);
  ribbonA.add(ribAMesh);
  headPivot.add(ribbonA);

  const ribbonB = new THREE.Group();
  ribbonB.position.set(-0.26, 0.25, -0.06);
  const ribBMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.055, 0.04),
    accentMat,
  );
  ribBMesh.position.set(-0.18, 0, 0);
  ribbonB.add(ribBMesh);
  headPivot.add(ribbonB);

  const buildArm = (zOff: number) => {
    const sh = new THREE.Group();
    sh.position.set(0, 0.62, zOff);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.22), bodyMat);
    upper.position.set(0, -0.22, 0);
    upper.castShadow = true;
    sh.add(upper);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), gloveMat);
    glove.position.set(0.05, -0.54, 0);
    glove.castShadow = true;
    sh.add(glove);
    torsoPivot.add(sh);
    return sh;
  };

  const leftShoulder = buildArm(-0.32);
  const rightShoulder = buildArm(0.32);

  const buildLeg = (zOff: number) => {
    const hip = new THREE.Group();
    hip.position.set(0, 0.9, zOff);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.24), bodyMat);
    leg.position.set(0, -0.34, 0);
    leg.castShadow = true;
    hip.add(leg);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.26), darkMat);
    boot.position.set(0.06, -0.76, 0);
    boot.castShadow = true;
    hip.add(boot);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.08, 0.27), accentMat);
    trim.position.set(0.06, -0.66, 0);
    hip.add(trim);
    visualRoot.add(hip);
    return hip;
  };

  const leftHip = buildLeg(-0.17);
  const rightHip = buildLeg(0.17);

  // Cyan Block Shield Dome
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 20, 16),
    new THREE.MeshBasicMaterial({
      color: '#00D4FF',
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  shieldDome.position.set(0.42, 1.05, 0);
  shieldDome.scale.set(0.45, 1.0, 0.85);
  shieldDome.visible = false;
  visualRoot.add(shieldDome);

  // Golden 100% Super Aura
  const superAura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.85, 2.05, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#FFC83D',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  superAura.position.set(0, 1.02, 0);
  superAura.visible = false;
  visualRoot.add(superAura);

  // Glowing Strike Arc Flash
  const strikeMat = new THREE.MeshBasicMaterial({
    color: '#FFC83D',
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  });
  const strikeArc = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), strikeMat);
  strikeArc.position.set(1.15, 1.25, 0);
  strikeArc.visible = false;
  visualRoot.add(strikeArc);

  scene.add(root);

  return {
    slot,
    id,
    name,
    color,
    isBot,
    x: slot === 1 ? -3.1 : 3.1,
    y: 0,
    vx: 0,
    vy: 0,
    facing: slot === 1 ? 1 : -1,
    onGround: true,
    hp: 100,
    superMeter: 0,
    damageDealt: 0,
    state: 'idle',
    stateTimer: 0,
    hitRegistered: false,
    flashTimer: 0,
    comboStep: 0,
    moveX: 0,
    block: false,
    jumpQueued: false,
    punchQueued: false,
    kickQueued: false,
    superQueued: false,
    aiTimer: 0.25,
    aiMoveX: 0,
    aiBlock: false,
    root,
    visualRoot,
    torsoPivot,
    headPivot,
    ribbonA,
    ribbonB,
    leftShoulder,
    rightShoulder,
    leftHip,
    rightHip,
    shieldDome,
    superAura,
    strikeArc,
    strikeMat,
    bodyMat,
    skinMat,
  };
}

export function SantaiFightHost({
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

  const p1 = room.players[0];
  const p2 = room.players[1] ?? room.players[0];
  const spectators = room.players.slice(2);

  const [fight, setFight] = useState<FightHudState>({
    p1Hp: 100,
    p2Hp: 100,
    p1Super: 0,
    p2Super: 0,
    p1Wins: 0,
    p2Wins: 0,
    roundNum: 1,
    timer: ROUND_TIME_SEC,
    phase: 'intro',
    banner: 'ROUND 1 · READY!',
  });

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

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !p1 || !p2) return;

    // ─── Three.js Scene Setup ────────────────────────────────────
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1028');
    scene.fog = new THREE.Fog('#131130', 18, 42);

    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      80,
    );
    camera.position.set(0, 3.1, 10.6);
    camera.lookAt(0, 1.35, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Dramatic rooftop twilight lighting
    scene.add(new THREE.AmbientLight('#CBD5E1', 0.85));

    const sun = new THREE.DirectionalLight('#FFF7ED', 1.35);
    sun.position.set(6, 14, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -10;
    sun.shadow.camera.right = 10;
    sun.shadow.camera.top = 10;
    sun.shadow.camera.bottom = -10;
    scene.add(sun);

    const rim = new THREE.DirectionalLight('#38BDF8', 0.85);
    rim.position.set(-9, 6, -8);
    scene.add(rim);

    // ─── Cyber-Dojo Rooftop Stage ────────────────────────────────
    const floorTex = createDojoFloorTexture();
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(16.4, 0.65, 7.6),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        roughness: 0.45,
        metalness: 0.15,
      }),
    );
    deck.position.set(0, -0.325, 0);
    deck.receiveShadow = true;
    scene.add(deck);

    const cyanNeonMat = new THREE.MeshBasicMaterial({ color: '#00D4FF' });
    const orangeNeonMat = new THREE.MeshBasicMaterial({ color: '#FF7A1A' });

    // Glowing front & back neon strips
    for (const sideZ of [-2.6, 2.6]) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(15.2, 0.05, 0.14),
        sideZ < 0 ? cyanNeonMat : orangeNeonMat,
      );
      strip.position.set(0, 0.03, sideZ);
      scene.add(strip);
    }

    // Center dojo ring emblem
    const centerRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.0, 0.085, 10, 40),
      orangeNeonMat,
    );
    centerRing.rotation.x = Math.PI / 2;
    centerRing.position.set(0, 0.03, 0);
    scene.add(centerRing);

    // 4 Corner Dojo Pillars + Glowing Lantern Orbs
    const pillarMat = new THREE.MeshStandardMaterial({
      color: '#0F172A',
      roughness: 0.4,
      metalness: 0.25,
    });
    for (const px of [-7.5, 7.5]) {
      for (const pz of [-3.1, 3.1]) {
        const pillar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.26, 0.32, 4.1, 14),
          pillarMat,
        );
        pillar.position.set(px, 2.05, pz);
        pillar.castShadow = true;
        scene.add(pillar);

        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 16, 14),
          px < 0 ? orangeNeonMat : cyanNeonMat,
        );
        lantern.position.set(px, 4.25, pz);
        scene.add(lantern);
      }
    }

    // Distant Neon City Skyline
    const winTex = createSkylineWindowTexture();
    const bldgMat = new THREE.MeshStandardMaterial({
      map: winTex,
      roughness: 0.85,
    });
    const bldgHeights = [7.5, 12.0, 6.5, 14.5, 9.4, 13.0, 8.2, 11.2, 7.0, 10.5];
    bldgHeights.forEach((h, i) => {
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(2.8, h, 2.4), bldgMat);
      bldg.position.set(-15.5 + i * 3.4, h * 0.5 - 3.6, -13.5 - (i % 2) * 3.0);
      scene.add(bldg);
    });

    // ─── Pooled 3D Hit-Spark Particles (Zero GC!) ────────────────
    const sparkGeo = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    const sparkPool: SparkSlot[] = [];
    for (let i = 0; i < 28; i += 1) {
      const mat = new THREE.MeshBasicMaterial({ color: '#FFC83D' });
      const mesh = new THREE.Mesh(sparkGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      sparkPool.push({ mesh, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35 });
    }
    let sparkCursor = 0;

    const spawnSparks = (
      x: number,
      y: number,
      heavy: boolean,
      blocked: boolean,
    ) => {
      const count = heavy ? 12 : 7;
      const col = blocked ? '#00D4FF' : heavy ? '#FFC83D' : '#FF7A1A';
      for (let i = 0; i < count; i += 1) {
        const sp = sparkPool[sparkCursor % sparkPool.length];
        sparkCursor += 1;
        sp.mat.color.set(col);
        sp.mesh.position.set(x, y, 0);
        sp.mesh.scale.setScalar(heavy ? 1.25 : 0.85);
        sp.mesh.visible = true;
        sp.vx = (Math.random() - 0.5) * (heavy ? 12.5 : 8.5);
        sp.vy = 2.0 + Math.random() * (heavy ? 7.5 : 5.0);
        sp.vz = (Math.random() - 0.5) * 4.0;
        sp.maxLife = 0.32 + Math.random() * 0.14;
        sp.life = sp.maxLife;
      }
    };

    // ─── Fighters & Match State ──────────────────────────────────
    const f1 = createArticulatedFighter(
      scene,
      1,
      p1.id,
      p1.name,
      p1.color,
      p1.isBot,
    );
    const f2 = createArticulatedFighter(
      scene,
      2,
      p2.id,
      p2.name,
      p2.color,
      p2.isBot,
    );

    let p1Wins = 0;
    let p2Wins = 0;
    let roundNum = 1;
    let roundTimer = ROUND_TIME_SEC;
    let phase: FightHudState['phase'] = 'intro';
    let phaseTimer = 1.35;
    let banner = 'ROUND 1 · READY!';
    let hitstopTimer = 0;
    let shakeAmt = 0;
    let finished = false;
    let elapsed = 0;

    const resetFighterForRound = (
      f: FighterSim,
      spawnX: number,
      facing: 1 | -1,
    ) => {
      f.x = spawnX;
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.facing = facing;
      f.onGround = true;
      f.hp = 100;
      f.state = 'idle';
      f.stateTimer = 0;
      f.hitRegistered = false;
      f.flashTimer = 0;
      f.moveX = 0;
      f.block = false;
      f.jumpQueued = false;
      f.punchQueued = false;
      f.kickQueued = false;
      f.superQueued = false;
      f.root.position.set(spawnX, 0, 0);
      f.visualRoot.rotation.set(0, facing === 1 ? 0 : Math.PI, 0);
    };

    const syncHudAndPhones = (hapticSlot?: 1 | 2, hapticMs?: number) => {
      const snap: FightHudState = {
        p1Hp: Math.round(f1.hp),
        p2Hp: Math.round(f2.hp),
        p1Super: Math.round(f1.superMeter),
        p2Super: Math.round(f2.superMeter),
        p1Wins,
        p2Wins,
        roundNum,
        timer: Math.max(0, Math.ceil(roundTimer)),
        phase,
        banner,
      };
      setFight(snap);

      for (const player of room.players) {
        if (player.isBot) continue;
        const role: 'p1' | 'p2' | 'spectator' =
          player.id === p1.id ? 'p1' : player.id === p2.id ? 'p2' : 'spectator';
        const vibrate =
          hapticMs &&
          ((hapticSlot === 1 && role === 'p1') ||
            (hapticSlot === 2 && role === 'p2'))
            ? hapticMs
            : undefined;
        onSendPhoneState(
          {
            gameId: 'santai-fight',
            role,
            p1Name: p1.name,
            p2Name: p2.name,
            p1Color: p1.color,
            p2Color: p2.color,
            p1Hp: snap.p1Hp,
            p2Hp: snap.p2Hp,
            p1Super: snap.p1Super,
            p2Super: snap.p2Super,
            p1Wins: snap.p1Wins,
            p2Wins: snap.p2Wins,
            roundNum: snap.roundNum,
            timer: snap.timer,
            phase: snap.phase,
            banner: snap.banner,
            vibrate,
          },
          player.id,
        );
      }
    };

    const startRound = (num: number) => {
      roundNum = num;
      roundTimer = ROUND_TIME_SEC;
      phase = 'intro';
      phaseTimer = 1.3;
      banner = `ROUND ${num} · READY!`;
      resetFighterForRound(f1, -3.1, 1);
      resetFighterForRound(f2, 3.1, -1);
      sfx.goSignal();
      syncHudAndPhones();
    };

    startRound(1);

    // ─── Bot AI ──────────────────────────────────────────────────
    const stepBot = (me: FighterSim, enemy: FighterSim, dt: number) => {
      me.aiTimer -= dt;
      const dist = Math.abs(enemy.x - me.x);
      const dir = enemy.x > me.x ? 1 : -1;

      if (
        (enemy.state === 'punch' ||
          enemy.state === 'kick' ||
          enemy.state === 'super') &&
        dist < 2.5
      ) {
        if (me.aiTimer <= 0) {
          me.aiBlock = Math.random() < 0.48;
          me.aiMoveX = 0;
          me.aiTimer = 0.24;
        }
        me.block = me.aiBlock;
        me.moveX = 0;
        return;
      }

      if (me.aiTimer <= 0) {
        me.aiBlock = false;
        me.aiTimer = 0.17 + Math.random() * 0.16;

        if (me.superMeter >= 100 && dist < 2.65) {
          me.superQueued = true;
          me.aiMoveX = 0;
        } else if (dist > 2.3) {
          me.aiMoveX = dir * (0.78 + Math.random() * 0.22);
          if (Math.random() < 0.14 && me.onGround) me.jumpQueued = true;
        } else if (dist > 1.65) {
          const r = Math.random();
          if (r < 0.44) {
            me.kickQueued = true;
            me.aiMoveX = 0;
          } else if (r < 0.74) {
            me.aiMoveX = dir * 0.85;
          } else {
            me.aiMoveX = -dir * 0.65;
          }
        } else {
          const r = Math.random();
          if (r < 0.5) {
            me.punchQueued = true;
            me.aiMoveX = 0;
          } else if (r < 0.76) {
            me.kickQueued = true;
            me.aiMoveX = 0;
          } else if (r < 0.9) {
            me.aiBlock = true;
            me.aiMoveX = 0;
          } else {
            me.aiMoveX = -dir * 0.85;
          }
        }
      }

      me.moveX = me.aiMoveX;
      me.block = me.aiBlock;
    };

    // ─── Fighter Combat & Procedural 3D Pose Update ──────────────
    const applyHit = (
      attacker: FighterSim,
      target: FighterSim,
      baseDmg: number,
      kbX: number,
      kbY: number,
      superGain: number,
      heavy: boolean,
      isSuper: boolean,
    ) => {
      const blocked = target.state === 'block' && target.facing !== attacker.facing;
      const dmg = baseDmg * (blocked ? 0.22 : 1.0);
      target.hp = Math.max(0, target.hp - dmg);
      attacker.damageDealt += dmg;

      attacker.superMeter = Math.min(100, attacker.superMeter + superGain);
      target.superMeter = Math.min(
        100,
        target.superMeter + (blocked ? 11 : 13),
      );

      if (blocked) {
        target.vx = attacker.facing * kbX * 0.5;
      } else {
        target.vx = attacker.facing * kbX;
        target.vy = kbY;
        target.onGround = target.vy <= 0 && target.y <= 0.01;
        target.flashTimer = 0.13;
        if (target.hp <= 0) {
          target.state = 'ko';
          target.stateTimer = 2.5;
          target.vx = attacker.facing * 11.5;
          target.vy = 7.4;
          target.onGround = false;
        } else {
          target.state = 'hitstun';
          target.stateTimer = heavy ? 0.34 : 0.22;
          target.hitRegistered = false;
        }
      }

      const midX = (attacker.x + target.x) * 0.5;
      const midY = (attacker.y + target.y) * 0.5 + 1.25;
      spawnSparks(midX, midY, heavy || isSuper, blocked);
      hitstopTimer = isSuper ? 0.11 : heavy && !blocked ? 0.065 : 0.032;
      shakeAmt = isSuper ? 0.38 : heavy && !blocked ? 0.2 : 0.09;
      sfx.bump();
      syncHudAndPhones(target.slot, heavy && !blocked ? 48 : 22);
    };

    const stepFighter = (
      f: FighterSim,
      opp: FighterSim,
      dt: number,
      canAct: boolean,
    ) => {
      if (f.flashTimer > 0) {
        f.flashTimer = Math.max(0, f.flashTimer - dt);
        const flashOn = f.flashTimer > 0;
        f.bodyMat.emissive.set(flashOn ? '#FFFFFF' : '#000000');
        f.bodyMat.emissiveIntensity = flashOn ? 1.0 : 0;
        f.skinMat.emissive.set(flashOn ? '#FFFFFF' : '#000000');
        f.skinMat.emissiveIntensity = flashOn ? 0.9 : 0;
      }

      if (!f.onGround) {
        f.vy -= GRAVITY * dt;
      }

      if (f.state === 'ko') {
        f.vx += (0 - f.vx) * Math.min(1, dt * 6);
        f.x = Math.max(-STAGE_HALF_X, Math.min(STAGE_HALF_X, f.x + f.vx * dt));
        f.y += f.vy * dt;
        if (f.y <= 0) {
          f.y = 0;
          f.vy = 0;
          f.onGround = true;
        }
        return;
      }

      // Face opponent when neutral
      if (
        f.state === 'idle' ||
        f.state === 'walk' ||
        f.state === 'block' ||
        f.state === 'jump'
      ) {
        if (opp.x > f.x + 0.15) f.facing = 1;
        else if (opp.x < f.x - 0.15) f.facing = -1;
      }

      if (f.stateTimer > 0) {
        f.stateTimer = Math.max(0, f.stateTimer - dt);
        if (f.stateTimer === 0) {
          if (
            f.state === 'punch' ||
            f.state === 'kick' ||
            f.state === 'super' ||
            f.state === 'hitstun'
          ) {
            f.state = f.onGround ? 'idle' : 'jump';
            f.hitRegistered = false;
          }
        }
      }

      const neutral =
        f.state === 'idle' ||
        f.state === 'walk' ||
        f.state === 'jump' ||
        f.state === 'block';

      if (canAct && neutral) {
        if (f.superQueued && f.superMeter >= 100) {
          f.superQueued = false;
          f.superMeter = 0;
          f.state = 'super';
          f.stateTimer = 0.62;
          f.hitRegistered = false;
          f.vx = f.facing * 14.5;
          f.vy = 4.6;
          f.onGround = false;
          sfx.powerup();
        } else if (f.punchQueued) {
          f.punchQueued = false;
          f.comboStep = (f.comboStep + 1) % 2;
          f.state = 'punch';
          f.stateTimer = 0.27;
          f.hitRegistered = false;
          f.vx = f.facing * 2.5;
          sfx.dash();
        } else if (f.kickQueued) {
          f.kickQueued = false;
          f.state = 'kick';
          f.stateTimer = 0.43;
          f.hitRegistered = false;
          f.vx = f.facing * 3.9;
          sfx.dash();
        } else if (f.jumpQueued && f.onGround) {
          f.jumpQueued = false;
          f.vy = JUMP_VEL;
          f.onGround = false;
          f.state = 'jump';
          sfx.pop();
        } else if (f.block && f.onGround) {
          f.state = 'block';
          f.vx += (0 - f.vx) * Math.min(1, dt * 14);
        } else {
          f.vx = f.moveX * WALK_SPEED;
          f.state = f.onGround
            ? Math.abs(f.moveX) > 0.15
              ? 'walk'
              : 'idle'
            : 'jump';
        }
      } else {
        const damp = f.state === 'super' ? 7 : 10;
        f.vx += (0 - f.vx) * Math.min(1, dt * damp);
      }

      f.jumpQueued = false;
      f.punchQueued = false;
      f.kickQueued = false;
      f.superQueued = false;

      f.x = Math.max(-STAGE_HALF_X, Math.min(STAGE_HALF_X, f.x + f.vx * dt));
      f.y += f.vy * dt;
      if (f.y <= 0) {
        f.y = 0;
        f.vy = 0;
        f.onGround = true;
      }

      // Active Hitboxes
      if (canAct && opp.state !== 'ko' && !f.hitRegistered) {
        const dx = (opp.x - f.x) * f.facing;
        const dy = Math.abs(opp.y - f.y);
        if (f.state === 'punch' && f.stateTimer < 0.21 && f.stateTimer > 0.06) {
          if (dx > -0.15 && dx < 1.98 && dy < 1.35) {
            f.hitRegistered = true;
            applyHit(f, opp, 10, 5.8, 1.5, 14, false, false);
          }
        } else if (
          f.state === 'kick' &&
          f.stateTimer < 0.33 &&
          f.stateTimer > 0.11
        ) {
          if (dx > -0.1 && dx < 2.38 && dy < 1.5) {
            f.hitRegistered = true;
            applyHit(f, opp, 17, 10.2, 4.2, 20, true, false);
          }
        } else if (
          f.state === 'super' &&
          f.stateTimer < 0.54 &&
          f.stateTimer > 0.12
        ) {
          if (dx > -0.25 && dx < 2.7 && dy < 1.95) {
            f.hitRegistered = true;
            applyHit(f, opp, 30, 14.8, 7.0, 0, true, true);
          }
        }
      }
    };

    const updateFighterPose = (f: FighterSim, dt: number) => {
      f.root.position.set(f.x, f.y, 0);
      const targetYaw = f.facing === 1 ? 0 : Math.PI;
      f.visualRoot.rotation.y = lerpAngle(
        f.visualRoot.rotation.y,
        targetYaw,
        Math.min(1, dt * 18),
      );

      // Headband ribbon flutter
      f.ribbonA.rotation.z = 0.25 + Math.sin(elapsed * 9.5 + f.slot) * 0.28;
      f.ribbonB.rotation.z = -0.1 + Math.cos(elapsed * 11.0 + f.slot) * 0.32;

      f.shieldDome.visible = f.state === 'block';
      f.superAura.visible =
        (f.superMeter >= 100 || f.state === 'super') && f.state !== 'ko';
      if (f.superAura.visible) {
        const pulse = 1.0 + Math.sin(elapsed * 12) * 0.09;
        f.superAura.scale.set(pulse, 1, pulse);
      }

      f.strikeArc.visible = false;

      const bob = Math.sin(elapsed * 6.2 + f.slot) * 0.045;
      let tRotZ = 0;
      let tRotY = 0;
      let lsZ = 0.58;
      let rsZ = 0.74;
      let lhZ = 0;
      let rhZ = 0;
      let vRotZ = 0;
      let vPosY = 0;

      switch (f.state) {
        case 'idle':
          vPosY = bob;
          lsZ = 0.65 + Math.sin(elapsed * 6.2) * 0.1;
          rsZ = 0.85 - Math.sin(elapsed * 6.2) * 0.1;
          break;
        case 'walk': {
          const stride = Math.sin(elapsed * 15.5);
          tRotZ = -0.14;
          lhZ = stride * 0.68;
          rhZ = -stride * 0.68;
          lsZ = 0.5 - stride * 0.5;
          rsZ = 0.5 + stride * 0.5;
          vPosY = Math.abs(stride) * 0.07;
          break;
        }
        case 'jump':
          tRotZ = -0.12;
          lhZ = 0.55;
          rhZ = -0.35;
          lsZ = 1.25;
          rsZ = 1.1;
          break;
        case 'block':
          tRotZ = 0.12;
          lsZ = 1.45;
          rsZ = 1.45;
          lhZ = 0.22;
          rhZ = -0.22;
          break;
        case 'punch':
          tRotY = f.comboStep === 0 ? -0.45 : 0.45;
          tRotZ = -0.22;
          if (f.comboStep === 0) {
            rsZ = 1.65;
            lsZ = -0.35;
          } else {
            lsZ = 1.65;
            rsZ = -0.35;
          }
          if (f.stateTimer < 0.21 && f.stateTimer > 0.05) {
            f.strikeArc.visible = true;
            f.strikeArc.position.set(1.15, 1.32, 0);
            f.strikeArc.scale.set(1.3, 0.42, 0.45);
            f.strikeMat.color.set('#FF7A1A');
          }
          break;
        case 'kick':
          tRotZ = 0.36;
          tRotY = 0.35;
          rhZ = 1.62;
          lhZ = -0.28;
          lsZ = -0.45;
          rsZ = 0.35;
          if (f.stateTimer < 0.33 && f.stateTimer > 0.1) {
            f.strikeArc.visible = true;
            f.strikeArc.position.set(1.35, 1.05, 0);
            f.strikeArc.scale.set(1.65, 0.55, 0.55);
            f.strikeMat.color.set('#00D4FF');
          }
          break;
        case 'super':
          tRotZ = -0.38;
          tRotY = Math.sin(elapsed * 28) * 0.45;
          rsZ = 1.95;
          lsZ = 1.65;
          rhZ = -0.55;
          lhZ = 0.55;
          if (f.stateTimer < 0.55 && f.stateTimer > 0.08) {
            f.strikeArc.visible = true;
            f.strikeArc.position.set(1.45, 1.38, 0);
            f.strikeArc.scale.set(2.2, 1.15, 1.05);
            f.strikeMat.color.set('#FFC83D');
          }
          break;
        case 'hitstun':
          tRotZ = 0.48;
          lsZ = -0.6;
          rsZ = -0.4;
          break;
        case 'ko':
          vRotZ = 1.52;
          vPosY = 0.28;
          lsZ = -0.8;
          rsZ = 0.6;
          break;
      }

      const k = Math.min(1, dt * 20);
      f.visualRoot.rotation.z +=
        (vRotZ - f.visualRoot.rotation.z) * Math.min(1, dt * 8);
      f.visualRoot.position.y += (vPosY - f.visualRoot.position.y) * k;
      f.torsoPivot.rotation.z += (tRotZ - f.torsoPivot.rotation.z) * k;
      f.torsoPivot.rotation.y += (tRotY - f.torsoPivot.rotation.y) * k;
      f.leftShoulder.rotation.z += (lsZ - f.leftShoulder.rotation.z) * k;
      f.rightShoulder.rotation.z += (rsZ - f.rightShoulder.rotation.z) * k;
      f.leftHip.rotation.z += (lhZ - f.leftHip.rotation.z) * k;
      f.rightHip.rotation.z += (rhZ - f.rightHip.rotation.z) * k;
    };

    // ─── Direct Zero-Latency Phone Input Subscription ────────────
    const unsubInputs = subscribeInputs((playerId, rawInput) => {
      if (pausedRef.current || finished || rawInput.gameId !== 'santai-fight') {
        return;
      }
      const target =
        playerId === p1.id && !f1.isBot
          ? f1
          : playerId === p2.id && !f2.isBot
            ? f2
            : null;
      if (!target) return;

      const inp = rawInput as SantaiFightInput;
      target.moveX = Math.max(-1, Math.min(1, inp.moveX));
      target.block = Boolean(inp.block);
      if (inp.jump) target.jumpQueued = true;
      if (inp.punch) target.punchQueued = true;
      if (inp.kick) target.kickQueued = true;
      if (inp.special) target.superQueued = true;
    });

    // ─── Main 60fps Animation Loop ───────────────────────────────
    let rafId = 0;
    let lastNow = performance.now();
    let syncAccum = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      // Update pooled hit sparks
      for (const sp of sparkPool) {
        if (sp.life <= 0) continue;
        sp.life -= dt;
        if (sp.life <= 0) {
          sp.mesh.visible = false;
        } else {
          sp.vy -= 18 * dt;
          sp.mesh.position.x += sp.vx * dt;
          sp.mesh.position.y += sp.vy * dt;
          sp.mesh.position.z += sp.vz * dt;
          const sc = Math.max(0.05, sp.life / sp.maxLife);
          sp.mesh.scale.setScalar(sc);
        }
      }

      if (!pausedRef.current && !finished) {
        if (hitstopTimer > 0) {
          hitstopTimer = Math.max(0, hitstopTimer - dt);
        } else {
          const canAct = phase === 'fighting';
          if (canAct) {
            if (f1.isBot) stepBot(f1, f2, dt);
            if (f2.isBot) stepBot(f2, f1, dt);
          }

          stepFighter(f1, f2, dt, canAct);
          stepFighter(f2, f1, dt, canAct);

          // Prevent horizontal fighter overlap
          const sep = f2.x - f1.x;
          const minSep = 0.98;
          if (Math.abs(sep) < minSep && Math.abs(f1.y - f2.y) < 1.35) {
            const pushDir = sep >= 0 ? 1 : -1;
            const pushAmt = (minSep - Math.abs(sep)) * 0.5;
            f1.x = Math.max(
              -STAGE_HALF_X,
              Math.min(STAGE_HALF_X, f1.x - pushDir * pushAmt),
            );
            f2.x = Math.max(
              -STAGE_HALF_X,
              Math.min(STAGE_HALF_X, f2.x + pushDir * pushAmt),
            );
          }

          if (phase === 'intro') {
            phaseTimer -= dt;
            if (phaseTimer <= 0.45) banner = 'FIGHT!!';
            if (phaseTimer <= 0) {
              phase = 'fighting';
              banner = '';
              syncHudAndPhones();
            }
          } else if (phase === 'fighting') {
            roundTimer = Math.max(0, roundTimer - dt);
            if (f1.hp <= 0 || f2.hp <= 0 || roundTimer <= 0) {
              const winner: 1 | 2 =
                f2.hp > f1.hp
                  ? 2
                  : f1.hp > f2.hp
                    ? 1
                    : f1.damageDealt >= f2.damageDealt
                      ? 1
                      : 2;
              if (winner === 1) {
                p1Wins += 1;
                banner = `K.O.! ${p1.name} takes Round ${roundNum}!`;
              } else {
                p2Wins += 1;
                banner = `K.O.! ${p2.name} takes Round ${roundNum}!`;
              }
              shakeAmt = 0.45;
              hitstopTimer = 0.16;
              phase = 'round_over';
              phaseTimer = 2.0;
              sfx.powerup();
              syncHudAndPhones(1, 70);
              syncHudAndPhones(2, 70);
            }
          } else if (phase === 'round_over') {
            phaseTimer -= dt;
            if (phaseTimer <= 0) {
              if (p1Wins >= WINS_NEEDED || p2Wins >= WINS_NEEDED) {
                phase = 'match_over';
                finished = true;
                sfx.victory();
                const winnerSlot: 1 | 2 = p1Wins >= WINS_NEEDED ? 1 : 2;
                const winnerPlayer = winnerSlot === 1 ? p1 : p2;
                banner = `${winnerPlayer.name} WINS THE MATCH!`;
                syncHudAndPhones();

                const dmg1 = Math.round(f1.damageDealt);
                const dmg2 = Math.round(f2.damageDealt);
                const scores: Record<string, { points: number; badge?: string }> =
                  {};
                scores[p1.id] = {
                  points:
                    winnerSlot === 1
                      ? 1000 + p1Wins * 150 + dmg1
                      : 350 + p1Wins * 120 + dmg1,
                  badge:
                    winnerSlot === 1
                      ? `🥊 K.O. Champ (${p1Wins}–${p2Wins})`
                      : `${dmg1} DMG`,
                };
                if (p2.id !== p1.id) {
                  scores[p2.id] = {
                    points:
                      winnerSlot === 2
                        ? 1000 + p2Wins * 150 + dmg2
                        : 350 + p2Wins * 120 + dmg2,
                    badge:
                      winnerSlot === 2
                        ? `🥊 K.O. Champ (${p2Wins}–${p1Wins})`
                        : `${dmg2} DMG`,
                  };
                }
                for (const spec of spectators) {
                  scores[spec.id] = { points: 250, badge: '🎉 Ringside Fan' };
                }

                onFinishRound({
                  gameId: 'santai-fight',
                  headline: `🥊 ${winnerPlayer.name} wins ${p1Wins}–${p2Wins} in Santai Fight!`,
                  scores,
                });
              } else {
                startRound(roundNum + 1);
              }
            }
          }
        }
      }

      updateFighterPose(f1, dt);
      updateFighterPose(f2, dt);

      // Smooth Dynamic Broadcast Tracking Camera
      const midX = (f1.x + f2.x) * 0.5;
      const midY = Math.max(1.3, Math.min(2.7, (f1.y + f2.y) * 0.5 + 1.35));
      const dist = Math.abs(f1.x - f2.x);
      const targetZ = Math.max(8.0, Math.min(13.2, 7.5 + dist * 0.62));

      const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
      const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
      if (shakeAmt > 0) shakeAmt = Math.max(0, shakeAmt - dt * 1.65);

      const camTargetX = Math.max(-3.2, Math.min(3.2, midX * 0.72)) + sx;
      const camTargetY = midY + 1.55 + sy;
      camera.position.x += (camTargetX - camera.position.x) * Math.min(1, dt * 8);
      camera.position.y += (camTargetY - camera.position.y) * Math.min(1, dt * 8);
      camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 8);
      camera.lookAt(Math.max(-3.5, Math.min(3.5, midX * 0.78)), midY, 0);

      renderer.render(scene, camera);

      syncAccum += dt;
      if (syncAccum >= 0.085) {
        syncAccum = 0;
        syncHudAndPhones();
      }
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
  }, [room.code, p1?.id, p2?.id, subscribeInputs, onSendPhoneState, onFinishRound]);

  const activeReactions = reactions.slice(-6);

  return (
    <div className="h-screen w-screen bg-[#0B1028] text-white flex flex-col overflow-hidden select-none">
      {/* Arcade Fighter Top HUD */}
      <div className="px-4 py-2.5 bg-[#0F172A]/95 border-b-[3px] border-[#00D4FF]/35 z-20 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="neo-pill bg-[#FF7A1A] text-[#0F172A] px-3 py-0.5 text-xs font-display font-bold">
              🥊 Santai Fight · 3D Dojo · Best of 3
            </span>
            {spectators.length > 0 && (
              <span className="neo-pill bg-white/15 text-white border-white/25 px-2.5 py-0.5 text-xs">
                👀 {spectators.length} cheering
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleFullscreen}
              className="neo-btn bg-white/15 text-white border-white/25 px-3 py-1 text-xs"
            >
              <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
            </button>
            <button
              type="button"
              onClick={onExitToLobby}
              className="neo-btn bg-white text-[#0F172A] px-3 py-1 text-xs"
            >
              <Home className="w-3.5 h-3.5" /> End Early
            </button>
          </div>
        </div>

        {/* Classic Fighting Game HP + Super Bars + Central Timer */}
        <div className="grid grid-cols-11 items-center gap-2 sm:gap-3">
          {/* Fighter 1 Bars */}
          <div className="col-span-5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar
                  color={p1?.color ?? '#FF7A1A'}
                  accessory={p1?.accessory ?? 'none'}
                  size={26}
                  isBot={p1?.isBot}
                />
                <span className="font-display font-bold text-sm sm:text-base truncate">
                  {p1?.name}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {[0, 1].map((idx) => (
                  <span
                    key={idx}
                    className={`w-3.5 h-3.5 rounded-full border-2 border-white ${
                      fight.p1Wins > idx ? 'bg-[#FFC83D]' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="h-5 rounded-full border-2 border-white bg-slate-900 overflow-hidden flex justify-end">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${fight.p1Hp}%`,
                  backgroundColor:
                    fight.p1Hp > 30 ? (p1?.color ?? '#FF7A1A') : '#EF4444',
                }}
              />
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden flex justify-end">
              <div
                className={`h-full transition-all duration-100 ${
                  fight.p1Super >= 100
                    ? 'bg-[#FFC83D] animate-pulse'
                    : 'bg-[#00D4FF]'
                }`}
                style={{ width: `${fight.p1Super}%` }}
              />
            </div>
          </div>

          {/* Center Round Clock */}
          <div className="col-span-1 flex flex-col items-center justify-center">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#00D4FF]">
              R{fight.roundNum}
            </div>
            <div className="neo-card-sm bg-[#FFC83D] text-[#0F172A] px-2.5 py-0.5 font-display text-2xl font-extrabold leading-none">
              {fight.timer}
            </div>
          </div>

          {/* Fighter 2 Bars */}
          <div className="col-span-5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {[0, 1].map((idx) => (
                  <span
                    key={idx}
                    className={`w-3.5 h-3.5 rounded-full border-2 border-white ${
                      fight.p2Wins > idx ? 'bg-[#FFC83D]' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display font-bold text-sm sm:text-base truncate">
                  {p2?.name}
                </span>
                <Avatar
                  color={p2?.color ?? '#00D4FF'}
                  accessory={p2?.accessory ?? 'none'}
                  size={26}
                  isBot={p2?.isBot}
                />
              </div>
            </div>
            <div className="h-5 rounded-full border-2 border-white bg-slate-900 overflow-hidden">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${fight.p2Hp}%`,
                  backgroundColor:
                    fight.p2Hp > 30 ? (p2?.color ?? '#00D4FF') : '#EF4444',
                }}
              />
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  fight.p2Super >= 100
                    ? 'bg-[#FFC83D] animate-pulse'
                    : 'bg-[#00D4FF]'
                }`}
                style={{ width: `${fight.p2Super}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Native Three.js 3D Rooftop Cyber-Dojo Viewport */}
      <div className="flex-1 relative overflow-hidden">
        <div ref={mountRef} className="w-full h-full" />

        {/* Center Arcade Callout (ROUND 1 · FIGHT! / K.O.!) */}
        {fight.banner && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <div className="neo-card bg-[#FFC83D] text-[#0F172A] px-8 py-4 text-center animate-pop">
              <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide">
                {fight.banner}
              </div>
            </div>
          </div>
        )}

        {/* Floating Spectator Cheer Reactions */}
        <div className="absolute bottom-4 right-4 flex flex-col items-end gap-1.5 pointer-events-none z-20">
          {activeReactions.map((r) => (
            <div
              key={r.id}
              className="neo-pill bg-white text-[#0F172A] px-3 py-1 text-sm font-bold animate-bounce"
            >
              <span className="text-lg mr-1">{r.emoji}</span>
              <span>{r.playerName}</span>
            </div>
          ))}
        </div>

        {/* Pause Overlay */}
        {room.paused && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center z-30">
            <div className="neo-card bg-white text-[#0F172A] p-6 text-center max-w-sm">
              <Pause className="w-10 h-10 mx-auto mb-2" />
              <div className="font-display text-2xl font-bold">Fight Paused</div>
              <p className="text-sm font-semibold text-slate-600 mt-1">
                Waiting for host or disconnected fighter...
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
