import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import * as THREE from 'three';
import type { PoolGroup, SantaiPoolInput } from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import { createPoolBallTexture } from './ballTextures';

interface PoolBall {
  num: number; // 0 = cue, 1-7 = solids, 8 = eight, 9-15 = stripes
  x: number;
  z: number;
  vx: number;
  vz: number;
  pocketed: boolean;
  dropping: boolean;
  dropY: number;
  mesh: THREE.Mesh;
}

const HALF_W = 6.5; // Table interior length = 13.0
const HALF_H = 3.25; // Table interior width = 6.5
const BALL_R = 0.245;
const POCKET_R = 0.49;
const MAX_SHOT_SPEED = 24.5;

const POCKETS: { x: number; z: number }[] = [
  { x: -HALF_W + 0.06, z: -HALF_H + 0.06 },
  { x: 0, z: -HALF_H - 0.06 },
  { x: HALF_W - 0.06, z: -HALF_H + 0.06 },
  { x: -HALF_W + 0.06, z: HALF_H - 0.06 },
  { x: 0, z: HALF_H + 0.06 },
  { x: HALF_W - 0.06, z: HALF_H - 0.06 },
];

// Authentic 15-ball triangle rack order (8-ball centered in row 3, solid & stripe on back corners)
const RACK_NUMBERS = [
  1,
  9, 2,
  3, 8, 10,
  11, 4, 12, 5,
  6, 13, 14, 7, 15,
];

function groupOfBall(num: number): PoolGroup {
  if (num >= 1 && num <= 7) return 'solids';
  if (num >= 9 && num <= 15) return 'stripes';
  return null;
}

export function SantaiPoolHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(room.paused);
  pausedRef.current = room.paused;

  const p1 = room.players[0];
  const p2 = room.players[1];
  const spectators = room.players.slice(2);

  const [hud, setHud] = useState({
    turnIdx: 0 as 0 | 1,
    phase: 'aiming' as 'aiming' | 'placing' | 'rolling',
    p1Group: null as PoolGroup,
    p2Group: null as PoolGroup,
    solidsLeft: 7,
    stripesLeft: 7,
    callout: null as { id: number; text: string; bg: string } | null,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !p1 || !p2) return;

    const width = container.clientWidth || 1040;
    const height = container.clientHeight || 600;

    // 1. Setup Three.js Classic Emerald Green Pool Hall
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1320');
    scene.fog = new THREE.FogExp2('#0B1320', 0.011);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 13.6, 8.8);
    camera.lookAt(0, 0, 0.25);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Pool Hall Lighting
    const hemi = new THREE.HemisphereLight('#FFFDF5', '#0F172A', 1.0);
    scene.add(hemi);

    const lamp1 = new THREE.DirectionalLight('#FFFFFF', 1.25);
    lamp1.position.set(-4, 15, 4);
    lamp1.castShadow = true;
    lamp1.shadow.mapSize.width = 1024;
    lamp1.shadow.mapSize.height = 1024;
    const dCam = 9;
    lamp1.shadow.camera.left = -dCam;
    lamp1.shadow.camera.right = dCam;
    lamp1.shadow.camera.top = dCam;
    lamp1.shadow.camera.bottom = -dCam;
    scene.add(lamp1);

    const lamp2 = new THREE.PointLight('#FEF3C7', 4.5, 24);
    lamp2.position.set(4, 7.5, 0);
    scene.add(lamp2);

    // Classic Emerald Green Felt Deck
    const feltMesh = new THREE.Mesh(
      new THREE.BoxGeometry(HALF_W * 2 + 0.6, 0.4, HALF_H * 2 + 0.6),
      new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.82 }),
    );
    feltMesh.position.y = -0.2;
    feltMesh.receiveShadow = true;
    scene.add(feltMesh);

    // Baulk line & Foot spot markings
    const baulkLine = new THREE.Mesh(
      new THREE.PlaneGeometry(0.05, HALF_H * 2 - 0.1),
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.25,
      }),
    );
    baulkLine.rotation.x = -Math.PI / 2;
    baulkLine.position.set(-3.4, 0.005, 0);
    scene.add(baulkLine);

    const footSpot = new THREE.Mesh(
      new THREE.CircleGeometry(0.08, 16),
      new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.45 }),
    );
    footSpot.rotation.x = -Math.PI / 2;
    footSpot.position.set(3.2, 0.006, 0);
    scene.add(footSpot);

    // Cushion Rails (inner emerald rubber + outer mahogany wood)
    const woodMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.42 });
    const railFeltMat = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      roughness: 0.3,
      metalness: 0.65,
    });

    const addRail = (w: number, d: number, x: number, z: number, mat: THREE.Material, y = 0.2) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.44, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      scene.add(m);
    };

    // Outer Mahogany Frame
    addRail(HALF_W * 2 + 1.5, 0.62, 0, -HALF_H - 0.46, woodMat, 0.18);
    addRail(HALF_W * 2 + 1.5, 0.62, 0, HALF_H + 0.46, woodMat, 0.18);
    addRail(0.62, HALF_H * 2 + 1.5, -HALF_W - 0.46, 0, woodMat, 0.18);
    addRail(0.62, HALF_H * 2 + 1.5, HALF_W + 0.46, 0, woodMat, 0.18);

    // Inner Rubber Cushion Segments (leaving clean gaps around pockets)
    addRail(HALF_W - 0.92, 0.24, -HALF_W / 2 - 0.05, -HALF_H - 0.12, railFeltMat, 0.17);
    addRail(HALF_W - 0.92, 0.24, HALF_W / 2 + 0.05, -HALF_H - 0.12, railFeltMat, 0.17);
    addRail(HALF_W - 0.92, 0.24, -HALF_W / 2 - 0.05, HALF_H + 0.12, railFeltMat, 0.17);
    addRail(HALF_W - 0.92, 0.24, HALF_W / 2 + 0.05, HALF_H + 0.12, railFeltMat, 0.17);
    addRail(0.24, HALF_H * 2 - 1.05, -HALF_W - 0.12, 0, railFeltMat, 0.17);
    addRail(0.24, HALF_H * 2 - 1.05, HALF_W + 0.12, 0, railFeltMat, 0.17);

    // Brass Corner Caps
    [
      [-HALF_W - 0.46, -HALF_H - 0.46],
      [HALF_W + 0.46, -HALF_H - 0.46],
      [-HALF_W - 0.46, HALF_H + 0.46],
      [HALF_W + 0.46, HALF_H + 0.46],
    ].forEach(([cx, cz]) => {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.48, 0.72), brassMat);
      cap.position.set(cx, 0.19, cz);
      scene.add(cap);
    });

    // 6 Sunken Dark Pockets
    const pocketMat = new THREE.MeshBasicMaterial({ color: '#05070B' });
    const pocketRimMat = new THREE.MeshStandardMaterial({ color: '#141413', roughness: 0.6 });
    POCKETS.forEach((p) => {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.45, 22), pocketMat);
      hole.position.set(p.x, -0.17, p.z);
      scene.add(hole);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.05, 8, 22), pocketRimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(p.x, 0.04, p.z);
      scene.add(rim);
    });

    // 2. Spawn 16 Glossy Numbered 3D Billiard Balls
    const ballGeo = new THREE.SphereGeometry(BALL_R, 24, 18);
    const balls: PoolBall[] = [];

    const spawnBall = (num: number, x: number, z: number) => {
      const tex = createPoolBallTexture(num);
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.14,
        metalness: 0.06,
      });
      const mesh = new THREE.Mesh(ballGeo, mat);
      mesh.position.set(x, BALL_R, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      balls.push({
        num,
        x,
        z,
        vx: 0,
        vz: 0,
        pocketed: false,
        dropping: false,
        dropY: BALL_R,
        mesh,
      });
    };

    // Cue Ball (num 0)
    spawnBall(0, -3.4, 0);

    // 15-Ball Rack in 5-Row Triangle
    let rackIdx = 0;
    const rowStepX = BALL_R * 2 * 0.875;
    const colStepZ = BALL_R * 2.02;
    for (let row = 0; row < 5; row += 1) {
      for (let col = 0; col <= row; col += 1) {
        const bx = 3.2 + row * rowStepX;
        const bz = (col - row / 2) * colStepZ;
        spawnBall(RACK_NUMBERS[rackIdx++], bx, bz);
      }
    }

    // 3. 3D Wooden Cue Stick + Ghost-Ball Aiming Line + Deflection Guide
    const cuePivot = new THREE.Group();
    const cueMeshGroup = new THREE.Group();
    const cueButt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.078, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.35 }),
    );
    cueButt.rotation.z = Math.PI / 2;
    cueButt.position.x = -3.7;
    const cueShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.055, 2.2, 12),
      new THREE.MeshStandardMaterial({ color: '#FDE68A', roughness: 0.3 }),
    );
    cueShaft.rotation.z = Math.PI / 2;
    cueShaft.position.x = -1.5;
    const cueTip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.7 }),
    );
    cueTip.rotation.z = Math.PI / 2;
    cueTip.position.x = -0.38;
    cueMeshGroup.add(cueButt, cueShaft, cueTip);
    cueMeshGroup.rotation.z = 0.06; // subtle realistic downward cue elevation
    cuePivot.add(cueMeshGroup);
    scene.add(cuePivot);

    // Main dotted aim line
    const aimLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(1, 0, 0),
    ]);
    const aimLine = new THREE.Line(
      aimLineGeo,
      new THREE.LineDashedMaterial({
        color: '#FFFFFF',
        dashSize: 0.25,
        gapSize: 0.16,
        transparent: true,
        opacity: 0.85,
      }),
    );
    scene.add(aimLine);

    // Ghost-ball ring at contact point
    const ghostRing = new THREE.Mesh(
      new THREE.RingGeometry(BALL_R * 0.85, BALL_R * 1.05, 24),
      new THREE.MeshBasicMaterial({
        color: '#B8F83B',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    ghostRing.rotation.x = -Math.PI / 2;
    ghostRing.position.y = 0.025;
    scene.add(ghostRing);

    // Target deflection guide line
    const deflectLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(1, 0, 0),
    ]);
    const deflectLine = new THREE.Line(
      deflectLineGeo,
      new THREE.LineBasicMaterial({ color: '#FFD84D', transparent: true, opacity: 0.9 }),
    );
    scene.add(deflectLine);

    // 4. Match State
    let turnIdx: 0 | 1 = 0;
    let phase: 'aiming' | 'placing' | 'rolling' = 'aiming';
    let p1Group: PoolGroup = null;
    let p2Group: PoolGroup = null;
    let aimAngle = 0;
    let cuePull = 0;
    let strikeAnim = 0;
    let pottedThisTurn: number[] = [];
    let isBreakShot = true;
    let finished = false;
    let lastMsg = 'Break shot! Swipe to aim, pull down to smash!';
    let calloutId = 1;
    let calloutBanner: { id: number; text: string; bg: string } | null = null;
    let calloutTimer: ReturnType<typeof setTimeout> | null = null;

    // Bot AI state
    let botPhase: 'idle' | 'aiming' | 'pulling' = 'idle';
    let botTimer = 0.9;
    let botTargetAngle = 0;
    let botTargetPower = 0.7;

    const showCallout = (text: string, bg = '#FFD84D', ms = 2500) => {
      calloutBanner = { id: calloutId++, text, bg };
      if (calloutTimer) clearTimeout(calloutTimer);
      calloutTimer = setTimeout(() => {
        calloutBanner = null;
      }, ms);
    };

    const countRemaining = () => {
      let solidsLeft = 0;
      let stripesLeft = 0;
      for (const b of balls) {
        if (b.pocketed) continue;
        if (b.num >= 1 && b.num <= 7) solidsLeft += 1;
        else if (b.num >= 9 && b.num <= 15) stripesLeft += 1;
      }
      return { solidsLeft, stripesLeft };
    };

    const syncPhones = (vibrateActive = false) => {
      const { solidsLeft, stripesLeft } = countRemaining();
      const activePlayer = turnIdx === 0 ? p1 : p2;

      for (const pl of room.players) {
        if (pl.isBot) continue;
        const role: 'p1' | 'p2' | 'spectator' =
          pl.id === p1.id ? 'p1' : pl.id === p2.id ? 'p2' : 'spectator';
        const isMyTurn =
          (role === 'p1' && turnIdx === 0) || (role === 'p2' && turnIdx === 1);
        const myGroup = role === 'p1' ? p1Group : role === 'p2' ? p2Group : null;

        onSendPhoneState(
          {
            gameId: 'santai-pool',
            role,
            isMyTurn,
            phase,
            activePlayerName: activePlayer.name,
            myGroup,
            p1Name: p1.name,
            p2Name: p2.name,
            p1Group,
            p2Group,
            solidsLeft,
            stripesLeft,
            aimAngle,
            message: lastMsg,
            vibrate: vibrateActive && isMyTurn ? 36 : undefined,
          },
          pl.id,
        );
      }
    };

    const findBestBotShot = (): { angle: number; power: number } => {
      const cue = balls[0];
      if (isBreakShot) {
        return { angle: (Math.random() - 0.5) * 0.04, power: 0.96 };
      }

      const myGroup = turnIdx === 0 ? p1Group : p2Group;
      const { solidsLeft, stripesLeft } = countRemaining();
      const onEight =
        (myGroup === 'solids' && solidsLeft === 0) ||
        (myGroup === 'stripes' && stripesLeft === 0);

      const targets = balls.filter((b) => {
        if (b.pocketed || b.num === 0) return false;
        if (onEight) return b.num === 8;
        if (!myGroup) return b.num !== 8;
        return groupOfBall(b.num) === myGroup;
      });

      let bestScore = -Infinity;
      let bestShot = { angle: Math.random() * Math.PI * 2, power: 0.65 };

      const isPathClear = (
        x1: number,
        z1: number,
        x2: number,
        z2: number,
        ignoreNums: number[],
      ) => {
        const dx = x2 - x1;
        const dz = z2 - z1;
        const len = Math.hypot(dx, dz);
        if (len < 0.01) return true;
        const ux = dx / len;
        const uz = dz / len;
        for (const other of balls) {
          if (other.pocketed || ignoreNums.includes(other.num)) continue;
          const proj = (other.x - x1) * ux + (other.z - z1) * uz;
          if (proj <= 0 || proj >= len) continue;
          const perp = Math.abs((other.x - x1) * -uz + (other.z - z1) * ux);
          if (perp < BALL_R * 2.05) return false;
        }
        return true;
      };

      for (const target of targets) {
        for (const pocket of POCKETS) {
          const toPktX = pocket.x - target.x;
          const toPktZ = pocket.z - target.z;
          const distPkt = Math.hypot(toPktX, toPktZ);
          if (distPkt < 0.1) continue;
          const px = toPktX / distPkt;
          const pz = toPktZ / distPkt;

          // Ghost ball contact position behind target
          const ghostX = target.x - px * (BALL_R * 2);
          const ghostZ = target.z - pz * (BALL_R * 2);

          const toGhostX = ghostX - cue.x;
          const toGhostZ = ghostZ - cue.z;
          const distCue = Math.hypot(toGhostX, toGhostZ);
          if (distCue < 0.1) continue;
          const gx = toGhostX / distCue;
          const gz = toGhostZ / distCue;

          // Cut alignment (1 = straight in, 0 = impossible 90 deg)
          const align = gx * px + gz * pz;
          if (align < 0.34) continue;

          const clearCue = isPathClear(cue.x, cue.z, ghostX, ghostZ, [0, target.num]);
          const clearTarget = isPathClear(target.x, target.z, pocket.x, pocket.z, [0, target.num]);
          if (!clearCue || !clearTarget) continue;

          const score = align * 12 - distCue * 0.45 - distPkt * 0.55;
          if (score > bestScore) {
            bestScore = score;
            const aimJitter = (Math.random() - 0.5) * 0.032;
            const power = Math.min(0.92, Math.max(0.36, 0.35 + (distCue + distPkt) * 0.055));
            bestShot = { angle: Math.atan2(gz, gx) + aimJitter, power };
          }
        }
      }

      // Fallback: aim directly at nearest legal target ball
      if (bestScore === -Infinity && targets.length > 0) {
        const nearest = targets.sort(
          (a, b) =>
            Math.hypot(a.x - cue.x, a.z - cue.z) -
            Math.hypot(b.x - cue.x, b.z - cue.z),
        )[0];
        bestShot = {
          angle: Math.atan2(nearest.z - cue.z, nearest.x - cue.x),
          power: 0.62,
        };
      }

      return bestShot;
    };

    const shootCue = (angle: number, power: number) => {
      if (finished || phase !== 'aiming') return;
      const cue = balls[0];
      const clampedPower = Math.max(0.12, Math.min(1, power));
      const speed = clampedPower * MAX_SHOT_SPEED;

      aimAngle = angle;
      cue.vx = Math.cos(angle) * speed;
      cue.vz = Math.sin(angle) * speed;
      pottedThisTurn = [];
      phase = 'rolling';
      cuePull = 0;
      strikeAnim = 0.16;
      botPhase = 'idle';
      sfx.bump();
      syncPhones();
    };

    const placeCueBall = (nx: number, nz: number) => {
      if (finished || phase !== 'placing') return;
      const cue = balls[0];
      let tx = Math.max(-HALF_W + BALL_R * 1.4, Math.min(HALF_W - BALL_R * 1.4, nx * (HALF_W - 0.4)));
      let tz = Math.max(-HALF_H + BALL_R * 1.4, Math.min(HALF_H - BALL_R * 1.4, nz * (HALF_H - 0.4)));

      // Nudge clear if overlapping another ball
      for (let attempt = 0; attempt < 20; attempt += 1) {
        const hit = balls.find(
          (b) =>
            b.num !== 0 &&
            !b.pocketed &&
            Math.hypot(b.x - tx, b.z - tz) < BALL_R * 2.15,
        );
        if (!hit) break;
        tx -= 0.45;
        if (tx < -HALF_W + 0.6) {
          tx = -3.4;
          tz = (Math.random() - 0.5) * 2.5;
        }
      }

      cue.pocketed = false;
      cue.dropping = false;
      cue.dropY = BALL_R;
      cue.x = tx;
      cue.z = tz;
      cue.vx = 0;
      cue.vz = 0;
      cue.mesh.visible = true;
      cue.mesh.position.set(tx, BALL_R, tz);

      phase = 'aiming';
      lastMsg = 'Cue ball placed! Line up your shot!';
      sfx.pop();
      syncPhones();
    };

    const finishRack = (winnerIdx: 0 | 1, reason: string, badge: string) => {
      if (finished) return;
      finished = true;
      sfx.victory();
      const winner = winnerIdx === 0 ? p1 : p2;
      const loser = winnerIdx === 0 ? p2 : p1;
      showCallout(`🎱 ${winner.name} WINS! (${reason})`, '#B8F83B', 4000);

      const scores: Record<string, { points: number; badge?: string }> = {
        [winner.id]: { points: 230, badge },
        [loser.id]: { points: 70, badge: 'Good Rack' },
      };
      for (const spec of spectators) {
        scores[spec.id] = { points: 35, badge: '👏 Poolside Fan' };
      }

      setTimeout(() => {
        onFinishRound({
          gameId: 'santai-pool',
          headline: `${winner.name} wins Santai Pool (${reason})!`,
          scores,
        });
      }, 1800);
    };

    const evaluateTurnEnd = () => {
      const shooter = turnIdx === 0 ? p1 : p2;
      const otherIdx: 0 | 1 = turnIdx === 0 ? 1 : 0;
      const myGroup = turnIdx === 0 ? p1Group : p2Group;

      const scratched = pottedThisTurn.includes(0);
      const pottedEight = pottedThisTurn.includes(8);
      const pottedSolids = pottedThisTurn.filter((n) => n >= 1 && n <= 7);
      const pottedStripes = pottedThisTurn.filter((n) => n >= 9 && n <= 15);

      const { solidsLeft, stripesLeft } = countRemaining();
      const myGroupClearedBeforeEight =
        (myGroup === 'solids' && solidsLeft === 0) ||
        (myGroup === 'stripes' && stripesLeft === 0);

      // Check 8-Ball win or foul!
      if (pottedEight) {
        if (myGroup && myGroupClearedBeforeEight && !scratched && !isBreakShot) {
          finishRack(turnIdx, '8-Ball Potted!', '🎱 8-Ball Champion');
        } else {
          finishRack(
            otherIdx,
            scratched ? 'Scratch on 8-Ball!' : 'Early 8-Ball Foul!',
            '🎱 Opponent Fouled 8-Ball',
          );
        }
        return;
      }

      // Assign Solids vs Stripes on first legal non-break pot
      if (!p1Group && !scratched && !isBreakShot) {
        if (pottedSolids.length > 0 && pottedStripes.length === 0) {
          if (turnIdx === 0) {
            p1Group = 'solids';
            p2Group = 'stripes';
          } else {
            p2Group = 'solids';
            p1Group = 'stripes';
          }
          showCallout(`${shooter.name} takes SOLIDS (1–7)!`, '#FFD84D');
        } else if (pottedStripes.length > 0 && pottedSolids.length === 0) {
          if (turnIdx === 0) {
            p1Group = 'stripes';
            p2Group = 'solids';
          } else {
            p2Group = 'stripes';
            p1Group = 'solids';
          }
          showCallout(`${shooter.name} takes STRIPES (9–15)!`, '#38BDF8');
        }
      }

      isBreakShot = false;

      if (scratched) {
        sfx.foul();
        turnIdx = otherIdx;
        phase = 'placing';
        lastMsg = `${shooter.name} scratched! Ball-in-Hand!`;
        showCallout(`⚠️ SCRATCH! ${otherIdx === 0 ? p1.name : p2.name} gets Ball-in-Hand!`, '#FF5D5D');
        botTimer = 0.9;
        syncPhones(true);
        return;
      }

      const activeGroup = turnIdx === 0 ? p1Group : p2Group;
      const legallyPottedOwn =
        !activeGroup
          ? pottedSolids.length + pottedStripes.length > 0
          : activeGroup === 'solids'
            ? pottedSolids.length > 0
            : pottedStripes.length > 0;

      if (legallyPottedOwn) {
        phase = 'aiming';
        lastMsg = `Nice pot! ${shooter.name} shoots again!`;
        showCallout(`🔥 Nice shot! ${shooter.name} keeps shooting!`, '#B8F83B', 1800);
      } else {
        turnIdx = otherIdx;
        phase = 'aiming';
        lastMsg = `${otherIdx === 0 ? p1.name : p2.name}’s turn!`;
      }

      botPhase = 'idle';
      botTimer = 0.85;
      syncPhones(true);
    };

    const updateAimGuideVisuals = () => {
      const showGuide = phase === 'aiming' && !finished;
      cuePivot.visible = showGuide;
      aimLine.visible = showGuide;
      ghostRing.visible = false;
      deflectLine.visible = false;
      if (!showGuide) return;

      const cue = balls[0];
      cuePivot.position.set(cue.x, BALL_R + 0.04, cue.z);
      cuePivot.rotation.y = -aimAngle;
      cueMeshGroup.position.x = -(0.12 + cuePull * 1.45);

      // Raycast from cue ball along (dx, dz) to find first ball or cushion hit
      const dx = Math.cos(aimAngle);
      const dz = Math.sin(aimAngle);

      let minT = 20;
      let hitBall: PoolBall | null = null;

      // Wall bounds
      if (dx > 0.0001) minT = Math.min(minT, (HALF_W - BALL_R - cue.x) / dx);
      if (dx < -0.0001) minT = Math.min(minT, (-HALF_W + BALL_R - cue.x) / dx);
      if (dz > 0.0001) minT = Math.min(minT, (HALF_H - BALL_R - cue.z) / dz);
      if (dz < -0.0001) minT = Math.min(minT, (-HALF_H + BALL_R - cue.z) / dz);

      const hitRadius = BALL_R * 2;
      for (const b of balls) {
        if (b.num === 0 || b.pocketed) continue;
        const ocX = b.x - cue.x;
        const ocZ = b.z - cue.z;
        const proj = ocX * dx + ocZ * dz;
        if (proj <= 0) continue;
        const d2 = ocX * ocX + ocZ * ocZ - proj * proj;
        if (d2 >= hitRadius * hitRadius) continue;
        const thc = Math.sqrt(hitRadius * hitRadius - d2);
        const t = proj - thc;
        if (t > 0 && t < minT) {
          minT = t;
          hitBall = b;
        }
      }

      const endX = cue.x + dx * minT;
      const endZ = cue.z + dz * minT;
      aimLineGeo.setFromPoints([
        new THREE.Vector3(cue.x, 0.04, cue.z),
        new THREE.Vector3(endX, 0.04, endZ),
      ]);
      aimLine.computeLineDistances();

      if (hitBall) {
        ghostRing.visible = true;
        ghostRing.position.set(endX, 0.03, endZ);

        // Deflection direction of target ball
        const tx = hitBall.x - endX;
        const tz = hitBall.z - endZ;
        const tLen = Math.hypot(tx, tz) || 1;
        deflectLine.visible = true;
        deflectLineGeo.setFromPoints([
          new THREE.Vector3(hitBall.x, 0.04, hitBall.z),
          new THREE.Vector3(
            hitBall.x + (tx / tLen) * 1.9,
            0.04,
            hitBall.z + (tz / tLen) * 1.9,
          ),
        ]);
      }
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'santai-pool' || finished) return;
      const pi = input as SantaiPoolInput;
      const expectedId = turnIdx === 0 ? p1.id : p2.id;
      if (playerId !== expectedId) return;

      if (pi.action === 'aim' && phase === 'aiming') {
        aimAngle = pi.angle;
        cuePull = Math.max(0, Math.min(1, pi.pull));
      } else if (pi.action === 'shoot' && phase === 'aiming') {
        shootCue(pi.angle, pi.power);
      } else if (pi.action === 'place-cue' && phase === 'placing') {
        placeCueBall(pi.nx, pi.nz);
      }
    });

    syncPhones(true);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1040;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    const UP = new THREE.Vector3(0, 1, 0);
    const rollAxis = new THREE.Vector3();
    const rollQuat = new THREE.Quaternion();

    let rafId = 0;
    let lastNow = performance.now();
    let lastHud = 0;
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current && !finished) {
        elapsed += dt;

        // Bot AI execution
        const activePlayer = turnIdx === 0 ? p1 : p2;
        if (activePlayer.isBot) {
          if (phase === 'placing') {
            botTimer -= dt;
            if (botTimer <= 0) {
              placeCueBall(-0.48, (Math.random() - 0.5) * 0.45);
            }
          } else if (phase === 'aiming') {
            if (botPhase === 'idle') {
              botTimer -= dt;
              if (botTimer <= 0) {
                const shot = findBestBotShot();
                botTargetAngle = shot.angle;
                botTargetPower = shot.power;
                botPhase = 'aiming';
                botTimer = 0.85;
              }
            } else if (botPhase === 'aiming') {
              const diff = Math.atan2(
                Math.sin(botTargetAngle - aimAngle),
                Math.cos(botTargetAngle - aimAngle),
              );
              aimAngle += diff * Math.min(1, dt * 8);
              botTimer -= dt;
              if (botTimer <= 0) {
                botPhase = 'pulling';
                botTimer = 0.48;
              }
            } else if (botPhase === 'pulling') {
              cuePull = Math.min(botTargetPower, cuePull + dt * 2.0);
              botTimer -= dt;
              if (botTimer <= 0) {
                shootCue(botTargetAngle, botTargetPower);
              }
            }
          }
        }

        // Sub-stepped 2D Elastic Billiards Physics
        if (phase === 'rolling') {
          const SUBSTEPS = 4;
          const subDt = dt / SUBSTEPS;
          let clackPlayedThisFrame = false;

          for (let step = 0; step < SUBSTEPS; step += 1) {
            // Move & rail bounce
            for (const b of balls) {
              if (b.pocketed) continue;
              b.x += b.vx * subDt;
              b.z += b.vz * subDt;

              // Friction roll decay
              const speed = Math.hypot(b.vx, b.vz);
              if (speed > 0.001) {
                const decel = (1.65 + speed * 0.42) * subDt;
                const nextSpeed = Math.max(0, speed - decel);
                const ratio = nextSpeed / speed;
                b.vx *= ratio;
                b.vz *= ratio;

                // True 3D quaternion rolling rotation!
                rollAxis.set(b.vz, 0, -b.vx).normalize();
                rollQuat.setFromAxisAngle(rollAxis, (speed * subDt) / BALL_R);
                b.mesh.quaternion.premultiply(rollQuat);
              } else {
                b.vx = 0;
                b.vz = 0;
              }

              // Check Pocket Capture first
              let fellIn = false;
              for (const pkt of POCKETS) {
                if (Math.hypot(b.x - pkt.x, b.z - pkt.z) < POCKET_R) {
                  b.pocketed = true;
                  b.dropping = true;
                  b.vx = (pkt.x - b.x) * 4;
                  b.vz = (pkt.z - b.z) * 4;
                  pottedThisTurn.push(b.num);
                  if (b.num === 0) sfx.foul();
                  else if (b.num === 8) sfx.powerup();
                  else sfx.correct();
                  fellIn = true;
                  break;
                }
              }
              if (fellIn) continue;

              // Cushion Wall Bounces
              if (b.x < -HALF_W + BALL_R) {
                b.x = -HALF_W + BALL_R;
                b.vx = Math.abs(b.vx) * 0.82;
              } else if (b.x > HALF_W - BALL_R) {
                b.x = HALF_W - BALL_R;
                b.vx = -Math.abs(b.vx) * 0.82;
              }
              if (b.z < -HALF_H + BALL_R) {
                b.z = -HALF_H + BALL_R;
                b.vz = Math.abs(b.vz) * 0.82;
              } else if (b.z > HALF_H - BALL_R) {
                b.z = HALF_H - BALL_R;
                b.vz = -Math.abs(b.vz) * 0.82;
              }
            }

            // Ball-to-Ball Elastic Collisions
            for (let i = 0; i < balls.length; i += 1) {
              for (let j = i + 1; j < balls.length; j += 1) {
                const a = balls[i];
                const b = balls[j];
                if (a.pocketed || b.pocketed) continue;
                const dx = b.x - a.x;
                const dz = b.z - a.z;
                const dist = Math.hypot(dx, dz);
                const minDist = BALL_R * 2;
                if (dist > 0.0001 && dist < minDist) {
                  const nx = dx / dist;
                  const nz = dz / dist;
                  const overlap = minDist - dist;
                  a.x -= nx * (overlap / 2);
                  a.z -= nz * (overlap / 2);
                  b.x += nx * (overlap / 2);
                  b.z += nz * (overlap / 2);

                  const relVx = a.vx - b.vx;
                  const relVz = a.vz - b.vz;
                  const velAlongNormal = relVx * nx + relVz * nz;
                  if (velAlongNormal > 0) {
                    const impulse = velAlongNormal * 0.95;
                    a.vx -= impulse * nx;
                    a.vz -= impulse * nz;
                    b.vx += impulse * nx;
                    b.vz += impulse * nz;
                    if (!clackPlayedThisFrame && velAlongNormal > 1.2) {
                      clackPlayedThisFrame = true;
                      sfx.pop();
                    }
                  }
                }
              }
            }
          }

          // Update 3D ball meshes & check if everything has stopped
          let anyMoving = false;
          for (const b of balls) {
            if (b.dropping) {
              b.dropY -= dt * 3.8;
              b.x += b.vx * dt * 0.4;
              b.z += b.vz * dt * 0.4;
              b.mesh.position.set(b.x, b.dropY, b.z);
              if (b.dropY < -0.55) {
                b.dropping = false;
                b.mesh.visible = false;
              } else {
                anyMoving = true;
              }
            } else if (!b.pocketed) {
              b.mesh.position.set(b.x, BALL_R, b.z);
              if (Math.hypot(b.vx, b.vz) > 0.06) {
                anyMoving = true;
              }
            }
          }

          if (!anyMoving) {
            for (const b of balls) {
              b.vx = 0;
              b.vz = 0;
            }
            evaluateTurnEnd();
          }
        }

        // Brief strike forward snap on cue
        if (strikeAnim > 0) {
          strikeAnim = Math.max(0, strikeAnim - dt);
        }

        updateAimGuideVisuals();

        // Subtle overhead pool-hall camera sway
        camera.position.x = Math.sin(elapsed * 0.16) * 0.6;
        camera.lookAt(0, 0, 0.25);

        if (now - lastHud > 140) {
          lastHud = now;
          const { solidsLeft, stripesLeft } = countRemaining();
          setHud({
            turnIdx,
            phase,
            p1Group,
            p2Group,
            solidsLeft,
            stripesLeft,
            callout: calloutBanner,
          });
        }
      }

      void UP;
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (calloutTimer) clearTimeout(calloutTimer);
      ro.disconnect();
      unsub();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            const mat = obj.material as THREE.MeshStandardMaterial;
            mat?.map?.dispose();
            mat?.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [room.players, p1, p2, onFinishRound, onSendPhoneState, subscribeInputs]);

  if (!p1 || !p2) return null;

  const formatGroup = (g: PoolGroup) => {
    if (g === 'solids') return hud.solidsLeft > 0 ? `Solids (${hud.solidsLeft})` : 'On 8-Ball 🎱';
    if (g === 'stripes') return hud.stripesLeft > 0 ? `Stripes (${hud.stripesLeft})` : 'On 8-Ball 🎱';
    return 'Open';
  };

  return (
    <div className="min-h-screen bg-[#0B1320] flex flex-col p-3 sm:p-4 select-none relative overflow-hidden">
      {/* Floating Spectator Reactions */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {reactions.map((r, idx) => (
          <div
            key={r.id}
            className="animate-reaction absolute bottom-16 flex items-center gap-1.5 neo-pill px-3 py-1 bg-white shadow-[3px_3px_0_#141413]"
            style={{
              left: `${12 + ((idx * 19 + r.playerName.length * 11) % 76)}%`,
            }}
          >
            <span className="text-2xl">{r.emoji}</span>
            <span className="text-xs font-extrabold text-[#141413]">
              {r.playerName}
            </span>
          </div>
        ))}
      </div>

      {/* Top Match HUD */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="neo-pill px-3.5 py-1 bg-[#22C55E] text-[#141413] text-sm">
            🎱 Santai Pool · 8-Ball
          </span>

          <div
            className={`neo-pill px-3 py-1 text-xs flex items-center gap-1.5 ${
              hud.turnIdx === 0
                ? 'bg-[#B8F83B] text-[#141413] ring-2 ring-white'
                : 'bg-white text-[#141413]'
            }`}
          >
            <Avatar color={p1.color} accessory={p1.accessory} size={22} isBot={p1.isBot} />
            <span>{p1.name}</span>
            <span className="opacity-75">· {formatGroup(hud.p1Group)}</span>
          </div>

          <span className="font-display text-sm text-white/60">VS</span>

          <div
            className={`neo-pill px-3 py-1 text-xs flex items-center gap-1.5 ${
              hud.turnIdx === 1
                ? 'bg-[#B8F83B] text-[#141413] ring-2 ring-white'
                : 'bg-white/90 text-[#141413]'
            }`}
          >
            <Avatar color={p2.color} accessory={p2.accessory} size={22} isBot={p2.isBot} />
            <span>{p2.name}</span>
            <span className="opacity-75">· {formatGroup(hud.p2Group)}</span>
          </div>

          {spectators.length > 0 && (
            <span className="neo-pill px-2.5 py-1 bg-white/15 text-white border-white/25 text-xs">
              👀 {spectators.length} cheering
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              document.documentElement.requestFullscreen?.().catch(() => {})
            }
            className="neo-pill px-3 py-1 bg-white/15 text-white border-white/30 text-xs cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fullscreen
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            className="neo-pill px-3 py-1 bg-white text-[#141413] text-xs cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            End Early
          </button>
        </div>
      </div>

      {/* 3D Pool Table Stage */}
      <div className="flex-1 flex items-center justify-center max-w-6xl w-full mx-auto">
        <div className="w-full aspect-[16/9] max-h-[82vh] rounded-3xl overflow-hidden border-4 border-white/85 shadow-2xl relative bg-[#0B1320]">
          <div ref={containerRef} className="w-full h-full" />

          {hud.callout && (
            <div
              key={hud.callout.id}
              style={{ backgroundColor: hud.callout.bg }}
              className="absolute top-5 left-1/2 -translate-x-1/2 neo-pill px-6 py-2 text-[#141413] font-display text-xl sm:text-2xl shadow-[4px_4px_0_#141413] animate-pop pointer-events-none text-center"
            >
              {hud.callout.text}
            </div>
          )}

          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 neo-pill px-4 py-1 bg-white/95 text-[#141413] text-xs pointer-events-none">
            {hud.phase === 'placing'
              ? `${hud.turnIdx === 0 ? p1.name : p2.name}: Tap phone table to place Cue Ball`
              : hud.phase === 'rolling'
                ? 'Balls in motion...'
                : `${hud.turnIdx === 0 ? p1.name : p2.name} is aiming · Swipe phone to aim, pull down to strike!`}
          </div>

          {room.paused && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <div className="neo-card p-6 bg-[#FFD84D] text-center">
                <Pause className="w-10 h-10 mx-auto mb-2" />
                <div className="font-display text-3xl font-bold">Paused</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
