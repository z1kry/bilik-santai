import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import * as THREE from 'three';
import type {
  SantaiSoccerInput,
  SoccerEntitySnapshot,
} from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface SimEntity {
  id: string;
  team: 0 | 1 | 2; // 0 = ball, 1 = p1 (left), 2 = p2 (right)
  label: string;
  radius: number;
  mass: number;
  x: number;
  z: number;
  vx: number;
  vz: number;
  mesh: THREE.Object3D;
  ringMesh?: THREE.Mesh;
}

const HALF_W = 6.8;
const HALF_H = 4.0;
const GOAL_HALF_Z = 1.42;
const GOAL_DEPTH = 1.05;
const PUCK_R = 0.44;
const BALL_R = 0.28;
const TARGET_GOALS = 5;
const TURN_SEC = 16;
const MAX_FLICK_SPEED = 24.5;

const P1_FORMATION: [number, number][] = [
  [-5.75, 0], // #1 GK
  [-3.8, -1.65], // #2 Def
  [-3.8, 1.65], // #3 Def
  [-1.75, -1.05], // #4 Fwd
  [-1.75, 1.05], // #5 Fwd
];

function createPitchTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 600;
  const ctx = c.getContext('2d');
  if (ctx) {
    // Alternating mowed grass stripes
    const stripes = 10;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#16A34A' : '#15803D';
      ctx.fillRect((c.width / stripes) * i, 0, c.width / stripes + 1, c.height);
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.lineWidth = 7;

    // Outer pitch boundary
    ctx.strokeRect(24, 24, c.width - 48, c.height - 48);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(c.width / 2, 24);
    ctx.lineTo(c.width / 2, c.height - 24);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(c.width / 2, c.height / 2, 92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(c.width / 2, c.height / 2, 10, 0, Math.PI * 2);
    ctx.fill();

    // Left & Right Penalty Boxes
    ctx.strokeRect(24, c.height / 2 - 150, 145, 300);
    ctx.strokeRect(c.width - 24 - 145, c.height / 2 - 150, 145, 300);
    // Goal Areas
    ctx.strokeRect(24, c.height / 2 - 84, 58, 168);
    ctx.strokeRect(c.width - 24 - 58, c.height / 2 - 84, 58, 168);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPuckTopTexture(color: string, num: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 128, 128);

    // White ring border
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.stroke();

    // Inner Neo-Brutalist dark ring
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 64, 44, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 6;
    ctx.font = '700 54px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(num, 64, 66);
    ctx.fillText(num, 64, 66);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoccerBallTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#141413';
    const spots = [
      [32, 32],
      [96, 32],
      [160, 32],
      [224, 32],
      [64, 64],
      [128, 64],
      [192, 64],
      [32, 96],
      [96, 96],
      [160, 96],
      [224, 96],
    ];
    for (const [x, y] of spots) {
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const px = x + Math.cos(a) * 14;
        const py = y + Math.sin(a) * 14;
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

function buildGoal3D(side: -1 | 1, teamColor: string): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.25 });
  const netMat = new THREE.MeshBasicMaterial({
    color: '#FFFFFF',
    wireframe: true,
    transparent: true,
    opacity: 0.38,
  });
  const trimMat = new THREE.MeshBasicMaterial({ color: teamColor });

  const postH = 1.15;
  const xFront = side * HALF_W;
  const xBack = side * (HALF_W + GOAL_DEPTH);

  // Two vertical goalposts
  [-GOAL_HALF_Z, GOAL_HALF_Z].forEach((z) => {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, postH, 12),
      postMat,
    );
    post.position.set(xFront, postH / 2, z);
    post.castShadow = true;
    g.add(post);

    const backPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, postH * 0.85, 10),
      postMat,
    );
    backPost.position.set(xBack, (postH * 0.85) / 2, z);
    g.add(backPost);
  });

  // Crossbar
  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, GOAL_HALF_Z * 2 + 0.14, 12),
    postMat,
  );
  crossbar.rotation.x = Math.PI / 2;
  crossbar.position.set(xFront, postH, 0);
  g.add(crossbar);

  // Wireframe 3D Net Box
  const net = new THREE.Mesh(
    new THREE.BoxGeometry(GOAL_DEPTH, postH * 0.92, GOAL_HALF_Z * 2),
    netMat,
  );
  net.position.set(side * (HALF_W + GOAL_DEPTH / 2), (postH * 0.92) / 2, 0);
  g.add(net);

  // Team-colored goal floor strip
  const strip = new THREE.Mesh(
    new THREE.PlaneGeometry(GOAL_DEPTH, GOAL_HALF_Z * 2),
    trimMat,
  );
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(side * (HALF_W + GOAL_DEPTH / 2), 0.01, 0);
  g.add(strip);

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(room.paused);
  pausedRef.current = room.paused;

  const p1 = room.players[0];
  const p2 = room.players[1];
  const spectators = room.players.slice(2);

  const [hud, setHud] = useState({
    turnIdx: 0 as 0 | 1,
    phase: 'aiming' as 'aiming' | 'rolling' | 'goal',
    p1Goals: 0,
    p2Goals: 0,
    secondsLeft: TURN_SEC,
    callout: null as { id: number; text: string; bg: string } | null,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !p1 || !p2) return;

    const width = container.clientWidth || 1040;
    const height = container.clientHeight || 600;

    // 1. Setup 3D Stadium Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0B1320');
    scene.fog = new THREE.FogExp2('#0B1320', 0.01);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 14.5, 9.6);
    camera.lookAt(0, 0, 0.2);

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

    const hemi = new THREE.HemisphereLight('#FFFDF5', '#0F172A', 1.1);
    scene.add(hemi);

    const flood1 = new THREE.DirectionalLight('#FFFFFF', 1.35);
    flood1.position.set(-5, 16, 6);
    flood1.castShadow = true;
    flood1.shadow.mapSize.width = 1024;
    flood1.shadow.mapSize.height = 1024;
    const dCam = 10;
    flood1.shadow.camera.left = -dCam;
    flood1.shadow.camera.right = dCam;
    flood1.shadow.camera.top = dCam;
    flood1.shadow.camera.bottom = -dCam;
    scene.add(flood1);

    const flood2 = new THREE.PointLight('#E0F2FE', 3.5, 28);
    flood2.position.set(5, 9, -4);
    scene.add(flood2);

    // Striped 3D Soccer Pitch
    const pitchTex = createPitchTexture();
    const pitchMesh = new THREE.Mesh(
      new THREE.BoxGeometry(HALF_W * 2 + 0.5, 0.4, HALF_H * 2 + 0.5),
      new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.78 }),
    );
    pitchMesh.position.y = -0.2;
    pitchMesh.receiveShadow = true;
    scene.add(pitchMesh);

    // Stadium Perimeter Boards (leaving goal mouths open!)
    const boardMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.5 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35 });
    const addBoard = (w: number, d: number, x: number, z: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.52, d), boardMat);
      b.position.set(x, 0.22, z);
      b.castShadow = true;
      b.receiveShadow = true;
      scene.add(b);
      const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.08, d + 0.02), trimMat);
      top.position.set(x, 0.5, z);
      scene.add(top);
    };

    // Top & Bottom sidelines
    addBoard(HALF_W * 2 + 0.9, 0.36, 0, -HALF_H - 0.18);
    addBoard(HALF_W * 2 + 0.9, 0.36, 0, HALF_H + 0.18);
    // Left & Right end boards above/below goal mouth
    const sideSpan = HALF_H - GOAL_HALF_Z;
    addBoard(0.36, sideSpan, -HALF_W - 0.18, -(GOAL_HALF_Z + sideSpan / 2));
    addBoard(0.36, sideSpan, -HALF_W - 0.18, GOAL_HALF_Z + sideSpan / 2);
    addBoard(0.36, sideSpan, HALF_W + 0.18, -(GOAL_HALF_Z + sideSpan / 2));
    addBoard(0.36, sideSpan, HALF_W + 0.18, GOAL_HALF_Z + sideSpan / 2);

    // 3D Goals
    scene.add(buildGoal3D(-1, p1.color));
    scene.add(buildGoal3D(1, p2.color));

    // 2. Create 10 Team Pucks + 1 Rolling Soccer Ball
    const entities: SimEntity[] = [];
    const puckGeo = new THREE.CylinderGeometry(PUCK_R, PUCK_R * 1.04, 0.24, 24);
    const ringGeo = new THREE.RingGeometry(PUCK_R + 0.08, PUCK_R + 0.18, 24);
    const ballGeo = new THREE.SphereGeometry(BALL_R, 22, 16);
    const ballTex = createSoccerBallTexture();

    // Soccer Ball
    const ballMesh = new THREE.Mesh(
      ballGeo,
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.22 }),
    );
    ballMesh.castShadow = true;
    ballMesh.receiveShadow = true;
    scene.add(ballMesh);
    const ballEntity: SimEntity = {
      id: 'ball',
      team: 0,
      label: '',
      radius: BALL_R,
      mass: 0.85,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      mesh: ballMesh,
    };
    entities.push(ballEntity);

    // Team Pucks (5 each)
    const createTeamPucks = (team: 1 | 2, color: string) => {
      const sideMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3 });
      P1_FORMATION.forEach(([fx, fz], idx) => {
        const numStr = String(idx + 1);
        const topTex = createPuckTopTexture(color, numStr);
        const topMat = new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.25 });
        const puckMesh = new THREE.Mesh(puckGeo, [sideMat, topMat, sideMat]);
        puckMesh.castShadow = true;
        puckMesh.receiveShadow = true;
        scene.add(puckMesh);

        const ring = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({
            color: '#B8F83B',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.025;
        scene.add(ring);

        entities.push({
          id: `p${team}_${idx}`,
          team,
          label: numStr,
          radius: PUCK_R,
          mass: 2.1,
          x: team === 1 ? fx : -fx,
          z: fz,
          vx: 0,
          vz: 0,
          mesh: puckMesh,
          ringMesh: ring,
        });
      });
    };

    createTeamPucks(1, p1.color);
    createTeamPucks(2, p2.color);

    const resetFormation = () => {
      ballEntity.x = 0;
      ballEntity.z = 0;
      ballEntity.vx = 0;
      ballEntity.vz = 0;
      ballEntity.mesh.position.set(0, BALL_R, 0);

      for (const e of entities) {
        if (e.team === 0) continue;
        const idx = Number(e.id.split('_')[1]);
        const [fx, fz] = P1_FORMATION[idx];
        e.x = e.team === 1 ? fx : -fx;
        e.z = fz;
        e.vx = 0;
        e.vz = 0;
        e.mesh.position.set(e.x, 0.12, e.z);
        e.ringMesh?.position.set(e.x, 0.025, e.z);
      }
    };
    resetFormation();

    // 3. Live 3D Aim Arrow Group
    const aimArrowGroup = new THREE.Group();
    const arrowShaft = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.08, 0.22),
      new THREE.MeshBasicMaterial({ color: '#FFD84D' }),
    );
    arrowShaft.position.x = 0.5;
    const arrowHead = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.5, 4),
      new THREE.MeshBasicMaterial({ color: '#FF5D5D' }),
    );
    arrowHead.rotation.z = -Math.PI / 2;
    arrowHead.position.x = 1.15;
    aimArrowGroup.add(arrowShaft, arrowHead);
    aimArrowGroup.visible = false;
    scene.add(aimArrowGroup);

    // 4. Game State
    let turnIdx: 0 | 1 = 0;
    let phase: 'aiming' | 'rolling' | 'goal' = 'aiming';
    let p1Goals = 0;
    let p2Goals = 0;
    let deadline = Date.now() + TURN_SEC * 1000;
    let goalResetAt = 0;
    let nextKickoffTurn: 0 | 1 = 0;
    let shake = 0;
    let finished = false;
    let liveAim: { puckId: string; dx: number; dz: number; power: number } | null = null;
    let statusMsg = '';
    let calloutId = 1;
    let calloutBanner: { id: number; text: string; bg: string } | null = null;
    let calloutTimer: ReturnType<typeof setTimeout> | null = null;

    // Bot AI state
    let botStep: 'idle' | 'aiming' = 'idle';
    let botTimer = 0.85;
    let botPlan: { puckId: string; dx: number; dz: number; power: number } | null = null;

    const showCallout = (text: string, bg = '#FFD84D', ms = 2200) => {
      calloutBanner = { id: calloutId++, text, bg };
      if (calloutTimer) clearTimeout(calloutTimer);
      calloutTimer = setTimeout(() => {
        calloutBanner = null;
      }, ms);
    };

    const makeSnapshots = (): SoccerEntitySnapshot[] =>
      entities.map((e) => ({
        id: e.id,
        team: e.team,
        nx: Number(Math.max(-1.05, Math.min(1.05, e.x / HALF_W)).toFixed(3)),
        nz: Number(Math.max(-1, Math.min(1, e.z / HALF_H)).toFixed(3)),
        label: e.label || undefined,
      }));

    const syncPhones = (vibrateActive = false) => {
      const activePlayer = turnIdx === 0 ? p1 : p2;
      const snaps = makeSnapshots();
      const remSec = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

      for (const pl of room.players) {
        if (pl.isBot) continue;
        const role: 'p1' | 'p2' | 'spectator' =
          pl.id === p1.id ? 'p1' : pl.id === p2.id ? 'p2' : 'spectator';
        const isMyTurn =
          (role === 'p1' && turnIdx === 0) || (role === 'p2' && turnIdx === 1);

        onSendPhoneState(
          {
            gameId: 'santai-soccer',
            role,
            isMyTurn,
            phase,
            activePlayerName: activePlayer.name,
            p1Name: p1.name,
            p2Name: p2.name,
            p1Color: p1.color,
            p2Color: p2.color,
            p1Goals,
            p2Goals,
            targetGoals: TARGET_GOALS,
            turnSecondsLeft: remSec,
            entities: snaps,
            message: statusMsg,
            vibrate: vibrateActive && isMyTurn ? 34 : undefined,
          },
          pl.id,
        );
      }
    };

    const computeBotShot = (team: 1 | 2) => {
      const targetGoalX = team === 1 ? HALF_W + 0.35 : -HALF_W - 0.35;
      const targetGoalZ = (Math.random() - 0.5) * 1.1;

      const toGoalX = targetGoalX - ballEntity.x;
      const toGoalZ = targetGoalZ - ballEntity.z;
      const distGoal = Math.hypot(toGoalX, toGoalZ) || 1;
      const gx = toGoalX / distGoal;
      const gz = toGoalZ / distGoal;

      // Ideal ghost impact point behind the ball facing opponent's goal
      const ghostX = ballEntity.x - gx * (PUCK_R + BALL_R);
      const ghostZ = ballEntity.z - gz * (PUCK_R + BALL_R);

      const myPucks = entities.filter((e) => e.team === team);
      let bestScore = -Infinity;
      let best = {
        puckId: myPucks[0].id,
        dx: gx,
        dz: gz,
        power: 0.78,
      };

      for (const puck of myPucks) {
        const dx = ghostX - puck.x;
        const dz = ghostZ - puck.z;
        const dist = Math.hypot(dx, dz) || 1;
        const ux = dx / dist;
        const uz = dz / dist;
        const align = ux * gx + uz * gz;

        // Strong preference for aligned pucks behind the ball
        const score = align * 10 - dist * 0.65;
        if (score > bestScore) {
          bestScore = score;
          const jitter = (Math.random() - 0.5) * 0.08;
          const ang = Math.atan2(uz, ux) + jitter;
          best = {
            puckId: puck.id,
            dx: Math.cos(ang),
            dz: Math.sin(ang),
            power: Math.min(0.96, Math.max(0.5, 0.48 + dist * 0.075)),
          };
        }
      }

      // If every puck is ahead of the ball (negative alignment), just smash the ball forward/clear
      if (bestScore < -2) {
        const nearest = myPucks.sort(
          (a, b) =>
            Math.hypot(a.x - ballEntity.x, a.z - ballEntity.z) -
            Math.hypot(b.x - ballEntity.x, b.z - ballEntity.z),
        )[0];
        const ang = Math.atan2(ballEntity.z - nearest.z, ballEntity.x - nearest.x);
        best = {
          puckId: nearest.id,
          dx: Math.cos(ang),
          dz: Math.sin(ang),
          power: 0.75,
        };
      }

      return best;
    };

    const executeFlick = (
      puckId: string,
      dx: number,
      dz: number,
      power: number,
    ) => {
      if (finished || phase !== 'aiming') return;
      const expectedTeam = turnIdx === 0 ? 1 : 2;
      const puck = entities.find(
        (e) => e.id === puckId && e.team === expectedTeam,
      );
      if (!puck) return;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) return;

      const clampedPower = Math.max(0.14, Math.min(1, power));
      const speed = clampedPower * MAX_FLICK_SPEED;
      puck.vx = (dx / len) * speed;
      puck.vz = (dz / len) * speed;

      liveAim = null;
      botStep = 'idle';
      botPlan = null;
      phase = 'rolling';
      sfx.dash();
      syncPhones();
    };

    const finishMatch = (winnerIdx: 0 | 1) => {
      if (finished) return;
      finished = true;
      sfx.victory();
      const winner = winnerIdx === 0 ? p1 : p2;
      const loser = winnerIdx === 0 ? p2 : p1;
      const wGoals = winnerIdx === 0 ? p1Goals : p2Goals;
      const lGoals = winnerIdx === 0 ? p2Goals : p1Goals;

      showCallout(`🏆 ${winner.name} WINS ${wGoals}–${lGoals}!`, '#B8F83B', 4000);

      const scores: Record<string, { points: number; badge?: string }> = {
        [winner.id]: { points: 240, badge: `⚽ ${wGoals}–${lGoals} Champion` },
        [loser.id]: { points: 70 + lGoals * 20, badge: `${lGoals} Goals` },
      };
      for (const spec of spectators) {
        scores[spec.id] = { points: 35, badge: '📣 Stadium Fan' };
      }

      setTimeout(() => {
        onFinishRound({
          gameId: 'santai-soccer',
          headline: `${winner.name} won Santai Soccer ${wGoals}–${lGoals}!`,
          scores,
        });
      }, 1900);
    };

    const handleGoalScored = (scorerIdx: 0 | 1) => {
      if (phase === 'goal' || finished) return;
      phase = 'goal';
      shake = 0.65;
      if (scorerIdx === 0) p1Goals += 1;
      else p2Goals += 1;

      const scorer = scorerIdx === 0 ? p1 : p2;
      statusMsg = `⚽ GOAL!! ${scorer.name} scores! (${p1Goals}–${p2Goals})`;
      sfx.victory();
      showCallout(statusMsg, '#B8F83B', 2400);

      if (p1Goals >= TARGET_GOALS || p2Goals >= TARGET_GOALS) {
        syncPhones();
        finishMatch(p1Goals >= TARGET_GOALS ? 0 : 1);
        return;
      }

      nextKickoffTurn = scorerIdx === 0 ? 1 : 0;
      goalResetAt = Date.now() + 2100;
      syncPhones();
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'santai-soccer' || finished) return;
      const si = input as SantaiSoccerInput;
      const expectedId = turnIdx === 0 ? p1.id : p2.id;
      if (playerId !== expectedId || phase !== 'aiming') return;

      if (si.action === 'aim') {
        liveAim =
          si.power > 0.06
            ? { puckId: si.puckId, dx: si.dx, dz: si.dz, power: si.power }
            : null;
      } else if (si.action === 'flick') {
        executeFlick(si.puckId, si.dx, si.dz, si.power);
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

    const rollAxis = new THREE.Vector3();
    const rollQuat = new THREE.Quaternion();

    let rafId = 0;
    let lastNow = performance.now();
    let lastHud = 0;
    let lastPhoneSync = 0;
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current && !finished) {
        elapsed += dt;
        const nowMs = Date.now();

        // Update active team glowing rings
        const activeTeam = turnIdx === 0 ? 1 : 2;
        for (const e of entities) {
          if (!e.ringMesh) continue;
          const show = phase === 'aiming' && e.team === activeTeam;
          (e.ringMesh.material as THREE.MeshBasicMaterial).opacity = show
            ? 0.55 + Math.sin(elapsed * 8) * 0.25
            : 0;
          e.ringMesh.position.set(e.x, 0.025, e.z);
        }

        // Phase: Goal Reset Pause
        if (phase === 'goal') {
          if (nowMs >= goalResetAt) {
            resetFormation();
            turnIdx = nextKickoffTurn;
            phase = 'aiming';
            deadline = nowMs + TURN_SEC * 1000;
            botStep = 'idle';
            botTimer = 0.8;
            statusMsg = '';
            syncPhones(true);
          }
        } else if (phase === 'aiming') {
          const activePlayer = turnIdx === 0 ? p1 : p2;
          if (activePlayer.isBot) {
            if (botStep === 'idle') {
              botTimer -= dt;
              if (botTimer <= 0) {
                botPlan = computeBotShot(activeTeam);
                botStep = 'aiming';
                botTimer = 0.72;
                liveAim = { ...botPlan, power: 0.2 };
              }
            } else if (botStep === 'aiming' && botPlan) {
              botTimer -= dt;
              const prog = Math.min(1, 1 - botTimer / 0.72);
              liveAim = {
                ...botPlan,
                power: Math.max(0.2, botPlan.power * prog),
              };
              if (botTimer <= 0) {
                executeFlick(
                  botPlan.puckId,
                  botPlan.dx,
                  botPlan.dz,
                  botPlan.power,
                );
              }
            }
          } else if (nowMs >= deadline) {
            // AFK auto-flick so turns never stall
            const fallback = computeBotShot(activeTeam);
            executeFlick(
              fallback.puckId,
              fallback.dx,
              fallback.dz,
              fallback.power * 0.7,
            );
          }
        } else if (phase === 'rolling') {
          // 4-substep elastic physics
          const SUBSTEPS = 4;
          const subDt = dt / SUBSTEPS;
          let hitSoundPlayed = false;

          for (let step = 0; step < SUBSTEPS; step += 1) {
            for (const e of entities) {
              e.x += e.vx * subDt;
              e.z += e.vz * subDt;

              const speed = Math.hypot(e.vx, e.vz);
              if (speed > 0.001) {
                const drag = (e.team === 0 ? 1.55 : 2.35) + speed * 0.45;
                const nextSp = Math.max(0, speed - drag * subDt);
                const r = nextSp / speed;
                e.vx *= r;
                e.vz *= r;

                if (e.team === 0) {
                  rollAxis.set(e.vz, 0, -e.vx).normalize();
                  rollQuat.setFromAxisAngle(rollAxis, (speed * subDt) / BALL_R);
                  e.mesh.quaternion.premultiply(rollQuat);
                }
              } else {
                e.vx = 0;
                e.vz = 0;
              }

              // Check Goal for Soccer Ball!
              if (e.team === 0 && Math.abs(e.z) < GOAL_HALF_Z - BALL_R * 0.2) {
                if (e.x > HALF_W + BALL_R * 0.55) {
                  handleGoalScored(0);
                  break;
                }
                if (e.x < -HALF_W - BALL_R * 0.55) {
                  handleGoalScored(1);
                  break;
                }
              }

              // Top & Bottom Sidelines
              if (e.z < -HALF_H + e.radius) {
                e.z = -HALF_H + e.radius;
                e.vz = Math.abs(e.vz) * 0.82;
              } else if (e.z > HALF_H - e.radius) {
                e.z = HALF_H - e.radius;
                e.vz = -Math.abs(e.vz) * 0.82;
              }

              // Left & Right End Walls (open inside goal mouth for ball only!)
              const inGoalMouth =
                e.team === 0 && Math.abs(e.z) < GOAL_HALF_Z - e.radius * 0.35;
              if (!inGoalMouth) {
                if (e.x < -HALF_W + e.radius) {
                  e.x = -HALF_W + e.radius;
                  e.vx = Math.abs(e.vx) * 0.82;
                } else if (e.x > HALF_W - e.radius) {
                  e.x = HALF_W - e.radius;
                  e.vx = -Math.abs(e.vx) * 0.82;
                }
              }
            }

            if (phase !== 'rolling') break;

            // Entity-to-Entity Mass-Weighted Elastic Collisions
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
                  const ov = minDist - dist;
                  const totalMass = a.mass + b.mass;
                  a.x -= nx * ov * (b.mass / totalMass);
                  a.z -= nz * ov * (b.mass / totalMass);
                  b.x += nx * ov * (a.mass / totalMass);
                  b.z += nz * ov * (a.mass / totalMass);

                  const rvx = a.vx - b.vx;
                  const rvz = a.vz - b.vz;
                  const vn = rvx * nx + rvz * nz;
                  if (vn > 0) {
                    const eRest = 0.92;
                    const jImp = ((1 + eRest) * vn) / (1 / a.mass + 1 / b.mass);
                    a.vx -= (jImp / a.mass) * nx;
                    a.vz -= (jImp / a.mass) * nz;
                    b.vx += (jImp / b.mass) * nx;
                    b.vz += (jImp / b.mass) * nz;
                    if (!hitSoundPlayed && vn > 1.4) {
                      hitSoundPlayed = true;
                      if (a.team === 0 || b.team === 0) sfx.bump();
                      else sfx.pop();
                    }
                  }
                }
              }
            }
          }

          // Update 3D positions & check if stopped
          let anyMoving = false;
          for (const e of entities) {
            e.mesh.position.set(e.x, e.team === 0 ? BALL_R : 0.12, e.z);
            if (Math.hypot(e.vx, e.vz) > 0.08) anyMoving = true;
          }

          if (phase === 'rolling' && !anyMoving) {
            for (const e of entities) {
              e.vx = 0;
              e.vz = 0;
            }
            turnIdx = turnIdx === 0 ? 1 : 0;
            phase = 'aiming';
            deadline = nowMs + TURN_SEC * 1000;
            botStep = 'idle';
            botTimer = 0.75;
            syncPhones(true);
          }
        }

        // Update Live 3D Aim Arrow
        if (phase === 'aiming' && liveAim && liveAim.power > 0.06) {
          const puck = entities.find((e) => e.id === liveAim!.puckId);
          if (puck) {
            aimArrowGroup.visible = true;
            aimArrowGroup.position.set(puck.x, 0.28, puck.z);
            aimArrowGroup.rotation.y = -Math.atan2(liveAim.dz, liveAim.dx);
            const len = 0.9 + liveAim.power * 2.4;
            arrowShaft.scale.x = len;
            arrowShaft.position.x = len / 2 + 0.3;
            arrowHead.position.x = len + 0.45;
          }
        } else {
          aimArrowGroup.visible = false;
        }

        // Camera shake on Goal + subtle idle sway
        shake = Math.max(0, shake - dt * 1.8);
        const sx = (Math.random() - 0.5) * shake;
        const sz = (Math.random() - 0.5) * shake;
        camera.position.set(Math.sin(elapsed * 0.15) * 0.5 + sx, 14.5, 9.6 + sz);
        camera.lookAt(0, 0, 0.2);

        if (now - lastHud > 130) {
          lastHud = now;
          setHud({
            turnIdx,
            phase,
            p1Goals,
            p2Goals,
            secondsLeft: Math.max(0, Math.ceil((deadline - nowMs) / 1000)),
            callout: calloutBanner,
          });
        }

        // Keep live mirror pitch smooth on phones during rolling & countdowns
        if (now - lastPhoneSync > (phase === 'rolling' ? 140 : 950)) {
          lastPhoneSync = now;
          syncPhones(false);
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (calloutTimer) clearTimeout(calloutTimer);
      ro.disconnect();
      unsub();
      pitchTex.dispose();
      ballTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => {
              (m as THREE.MeshStandardMaterial).map?.dispose();
              m.dispose();
            });
          } else {
            (obj.material as THREE.MeshStandardMaterial).map?.dispose();
            obj.material?.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [room.players, p1, p2, onFinishRound, onSendPhoneState, subscribeInputs]);

  if (!p1 || !p2) return null;

  return (
    <div className="min-h-screen bg-[#0B1320] flex flex-col p-3 sm:p-4 select-none relative overflow-hidden">
      {/* Floating Spectator Crowd Cheers */}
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

      {/* Top Match Scoreboard */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="neo-pill px-3.5 py-1 bg-[#22C55E] text-[#141413] text-sm">
            ⚽ Santai Soccer · First to {TARGET_GOALS}
          </span>

          <div
            className={`neo-pill px-3 py-1 text-xs flex items-center gap-2 ${
              hud.turnIdx === 0 && hud.phase === 'aiming'
                ? 'bg-[#B8F83B] text-[#141413] ring-2 ring-white'
                : 'bg-white text-[#141413]'
            }`}
          >
            <Avatar color={p1.color} accessory={p1.accessory} size={22} isBot={p1.isBot} />
            <span>{p1.name}</span>
            <span className="font-display text-lg">{hud.p1Goals}</span>
          </div>

          <span className="font-display text-sm text-white/60">—</span>

          <div
            className={`neo-pill px-3 py-1 text-xs flex items-center gap-2 ${
              hud.turnIdx === 1 && hud.phase === 'aiming'
                ? 'bg-[#B8F83B] text-[#141413] ring-2 ring-white'
                : 'bg-white text-[#141413]'
            }`}
          >
            <span className="font-display text-lg">{hud.p2Goals}</span>
            <span>{p2.name}</span>
            <Avatar color={p2.color} accessory={p2.accessory} size={22} isBot={p2.isBot} />
          </div>

          {hud.phase === 'aiming' && (
            <span className="neo-pill px-3 py-1 bg-[#FFD84D] text-[#141413] text-xs font-display">
              ⏱ {hud.secondsLeft}s
            </span>
          )}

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

      {/* 3D Stadium Stage */}
      <div className="flex-1 flex items-center justify-center max-w-6xl w-full mx-auto">
        <div className="w-full aspect-[16/9] max-h-[82vh] rounded-3xl overflow-hidden border-4 border-white/85 shadow-2xl relative bg-[#0B1320]">
          <div ref={containerRef} className="w-full h-full" />

          {hud.callout && (
            <div
              key={hud.callout.id}
              style={{ backgroundColor: hud.callout.bg }}
              className="absolute top-5 left-1/2 -translate-x-1/2 neo-pill px-6 py-2 text-[#141413] font-display text-2xl sm:text-3xl shadow-[4px_4px_0_#141413] animate-pop pointer-events-none text-center"
            >
              {hud.callout.text}
            </div>
          )}

          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 neo-pill px-4 py-1 bg-white/95 text-[#141413] text-xs pointer-events-none">
            {hud.phase === 'aiming'
              ? `${hud.turnIdx === 0 ? p1.name : p2.name}’s turn · Touch a puck on your phone, pull back & flick!`
              : hud.phase === 'goal'
                ? 'Resetting for kickoff...'
                : 'Watch the shot!'}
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
