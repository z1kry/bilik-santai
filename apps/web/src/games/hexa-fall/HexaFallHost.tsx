import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import * as THREE from 'three';
import type { AccessoryId, JoystickDashInput } from '@bilik-santai/shared';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface HexTile {
  id: number;
  floor: number;
  x: number;
  y: number;
  z: number;
  state: 'solid' | 'cracking' | 'falling' | 'gone';
  timer: number;
  vy: number;
  mesh: THREE.Mesh;
  baseColor: THREE.Color;
}

interface HexActor {
  id: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: number;
  grounded: boolean;
  coyoteTimer: number;
  alive: boolean;
  eliminatedAt: number | null;
  tilesBroken: number;
  inputDx: number;
  inputDy: number;
  charging: boolean;
  chargeTime: number;
  jumpCooldown: number;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  shadowMesh: THREE.Mesh;
  botDecisionTimer: number;
  botTargetX: number;
  botTargetZ: number;
}

const FLOOR_YS = [0, -5.8, -11.6];
const FLOOR_COLORS = ['#38BDF8', '#B8F83B', '#FF5D5D'];
const HEX_RADIUS = 1.02;
const HEX_HEIGHT = 0.42;
const HEX_SPACING = 1.84;
const GRID_RINGS = 4; // 61 hex tiles per floor x 3 floors = 183 tiles
const PLAYER_R = 0.52;
const GRAVITY = 27;
const ROUND_SEC = 75;
const VOID_Y = -17.5;

function createNameplateSprite(name: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#141413';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(12, 12, 232, 48, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#141413';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name.slice(0, 12), 128, 37);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.2, 0.62, 1);
  sprite.position.set(0, 1.95, 0);
  return sprite;
}

function buildAvatarMesh(
  color: string,
  accessory: AccessoryId,
  name: string,
): { group: THREE.Group; bodyMesh: THREE.Mesh; shadowMesh: THREE.Mesh } {
  const group = new THREE.Group();

  // Chunky bean body
  const bodyGeo = new THREE.CapsuleGeometry(0.42, 0.44, 6, 14);
  const bodyMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.35,
    metalness: 0.05,
  });
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.y = 0.65;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Cute eyes on +Z front face
  const eyeGeo = new THREE.SphereGeometry(0.085, 8, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#141413' });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.15, 0.78, 0.37);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.15, 0.78, 0.37);
  group.add(leftEye, rightEye);

  // 3D Accessory
  if (accessory === 'crown') {
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.24, 0.26, 6),
      new THREE.MeshStandardMaterial({ color: '#FFD84D', roughness: 0.25, metalness: 0.3 }),
    );
    crown.position.y = 1.24;
    group.add(crown);
  } else if (accessory === 'cap') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.43, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.4 }),
    );
    dome.position.y = 0.92;
    const brim = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.08, 0.45),
      new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.4 }),
    );
    brim.position.set(0, 0.94, 0.32);
    group.add(dome, brim);
  } else if (accessory === 'glasses') {
    const shades = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.17, 0.12),
      new THREE.MeshStandardMaterial({ color: '#141413', roughness: 0.2 }),
    );
    shades.position.set(0, 0.78, 0.4);
    group.add(shades);
  } else if (accessory === 'headband') {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.42, 0.065, 8, 18),
      new THREE.MeshStandardMaterial({ color: '#FF5D5D', roughness: 0.4 }),
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.96;
    group.add(band);
  } else if (accessory === 'peci') {
    const peci = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.36, 0.34, 14),
      new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.6 }),
    );
    peci.position.y = 1.2;
    group.add(peci);
  } else if (accessory === 'helmet') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: '#84CC16', roughness: 0.35 }),
    );
    helmet.position.y = 0.9;
    group.add(helmet);
  }

  // Nameplate
  const label = createNameplateSprite(name);
  group.add(label);

  // Ground drop shadow marker
  const shadowGeo = new THREE.CircleGeometry(0.46, 14);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: '#000000',
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;

  return { group, bodyMesh, shadowMesh };
}

export function HexaFallHost({
  room,
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(room.paused);
  pausedRef.current = room.paused;

  const [hud, setHud] = useState({
    timeLeft: ROUND_SEC,
    aliveCount: room.players.length,
    totalCount: room.players.length,
    activeFloor: 1,
    koFeed: [] as { id: number; text: string }[],
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 1040;
    const height = container.clientHeight || 600;

    // Three.js Scene Setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0F172A');
    scene.fog = new THREE.FogExp2('#0F172A', 0.017);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 160);
    camera.position.set(0, 14.5, 18.5);
    camera.lookAt(0, -1, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const hemi = new THREE.HemisphereLight('#E0F2FE', '#1E1B4B', 1.15);
    scene.add(hemi);

    const dir = new THREE.DirectionalLight('#FFFFFF', 1.35);
    dir.position.set(11, 22, 13);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 1024;
    dir.shadow.mapSize.height = 1024;
    dir.shadow.camera.near = 2;
    dir.shadow.camera.far = 60;
    const dCam = 15;
    dir.shadow.camera.left = -dCam;
    dir.shadow.camera.right = dCam;
    dir.shadow.camera.top = dCam;
    dir.shadow.camera.bottom = -dCam;
    scene.add(dir);

    // Decorative glowing background rings around the tower
    const ringGeo = new THREE.TorusGeometry(13.5, 0.09, 8, 48);
    FLOOR_YS.forEach((fy, idx) => {
      const ring = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: FLOOR_COLORS[idx],
          transparent: true,
          opacity: 0.25,
        }),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = fy - 0.3;
      scene.add(ring);
    });

    // Build 3 stacked hexagonal floors (axial hex coordinates)
    const hexGeo = new THREE.CylinderGeometry(HEX_RADIUS, HEX_RADIUS * 0.94, HEX_HEIGHT, 6);
    const edgeGeo = new THREE.EdgesGeometry(hexGeo);
    const edgeMat = new THREE.LineBasicMaterial({ color: '#141413' });

    const tiles: HexTile[] = [];
    let tileId = 1;

    FLOOR_YS.forEach((fy, floorIdx) => {
      const baseColor = new THREE.Color(FLOOR_COLORS[floorIdx]);
      for (let q = -GRID_RINGS; q <= GRID_RINGS; q += 1) {
        const r1 = Math.max(-GRID_RINGS, -q - GRID_RINGS);
        const r2 = Math.min(GRID_RINGS, -q + GRID_RINGS);
        for (let r = r1; r <= r2; r += 1) {
          const x = HEX_SPACING * (Math.sqrt(3) * 0.58 * (q + r / 2));
          const z = HEX_SPACING * (0.87 * r);

          const mat = new THREE.MeshStandardMaterial({
            color: baseColor.clone(),
            roughness: 0.32,
            metalness: 0.08,
            transparent: true,
            opacity: 1,
          });
          const mesh = new THREE.Mesh(hexGeo, mat);
          mesh.position.set(x, fy, z);
          mesh.receiveShadow = true;
          mesh.castShadow = true;

          // Bold Neo-Brutalist dark outline on every hex tile
          const outline = new THREE.LineSegments(edgeGeo, edgeMat);
          mesh.add(outline);

          scene.add(mesh);
          tiles.push({
            id: tileId++,
            floor: floorIdx,
            x,
            y: fy,
            z,
            state: 'solid',
            timer: 0,
            vy: 0,
            mesh,
            baseColor,
          });
        }
      }
    });

    // Spawn 3D player avatars in a ring on Floor 1
    const total = room.players.length;
    const actors: HexActor[] = room.players.map((p, idx) => {
      const ang = (idx / Math.max(1, total)) * Math.PI * 2;
      const dist = 4.2;
      const sx = Math.cos(ang) * dist;
      const sz = Math.sin(ang) * dist;
      const { group, bodyMesh, shadowMesh } = buildAvatarMesh(
        p.color,
        p.accessory,
        p.name,
      );
      group.position.set(sx, 1.4, sz);
      scene.add(group);
      scene.add(shadowMesh);

      return {
        id: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        x: sx,
        y: 1.4,
        z: sz,
        vx: 0,
        vy: 0,
        vz: 0,
        facing: ang + Math.PI,
        grounded: false,
        coyoteTimer: 0,
        alive: true,
        eliminatedAt: null,
        tilesBroken: 0,
        inputDx: 0,
        inputDy: 0,
        charging: false,
        chargeTime: 0,
        jumpCooldown: 0,
        group,
        bodyMesh,
        shadowMesh,
        botDecisionTimer: 0,
        botTargetX: sx,
        botTargetZ: sz,
      };
    });

    let elapsed = 0;
    let finished = false;
    let camTargetY = 0;
    let koId = 1;
    let koFeedLocal: { id: number; text: string }[] = [];

    onSendPhoneState({
      gameId: 'hexa-fall',
      alive: true,
      aliveCount: total,
      totalCount: total,
      scoreLabel: '🔷 Floor 1 / 3',
      hint: 'Steer with stick · TAP JUMP to leap gaps!',
    });

    const triggerJump = (actor: HexActor) => {
      if (!actor.alive || actor.jumpCooldown > 0) return;
      if (!actor.grounded && actor.coyoteTimer <= 0) return;

      const power = Math.min(1, actor.chargeTime / 0.75);
      actor.vy = 9.8 + power * 2.5;
      actor.grounded = false;
      actor.coyoteTimer = 0;
      actor.jumpCooldown = 0.28;
      actor.charging = false;
      actor.chargeTime = 0;

      // Forward hop boost in movement direction
      const moveLen = Math.hypot(actor.inputDx, actor.inputDy);
      if (moveLen > 0.15) {
        actor.vx += (actor.inputDx / moveLen) * (2.2 + power * 2.0);
        actor.vz += (actor.inputDy / moveLen) * (2.2 + power * 2.0);
      }

      actor.bodyMesh.scale.set(0.84, 1.24, 0.84);
      sfx.dash();
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'hexa-fall') return;
      const ji = input as JoystickDashInput;
      const actor = actors.find((a) => a.id === playerId);
      if (!actor || !actor.alive) return;

      actor.inputDx = Math.max(-1, Math.min(1, ji.dx));
      actor.inputDy = Math.max(-1, Math.min(1, ji.dy));
      if (Math.hypot(actor.inputDx, actor.inputDy) > 0.12) {
        actor.facing = Math.atan2(actor.inputDx, actor.inputDy);
      }

      if (ji.dashReleased) {
        triggerJump(actor);
      } else {
        actor.charging = Boolean(ji.charging);
        if (!actor.charging) actor.chargeTime = 0;
      }
    });

    const getTileUnder = (
      x: number,
      z: number,
      footY: number,
      prevFootY: number,
    ): HexTile | null => {
      let best: HexTile | null = null;
      let bestDist = HEX_RADIUS * 1.15;
      for (const t of tiles) {
        if (t.state === 'falling' || t.state === 'gone') continue;
        const topY = t.y + HEX_HEIGHT / 2;
        if (prevFootY >= topY - 0.45 && footY <= topY + 0.22) {
          const dist = Math.hypot(t.x - x, t.z - z);
          if (dist < bestDist) {
            bestDist = dist;
            best = t;
          }
        }
      }
      return best;
    };

    const getShadowY = (x: number, z: number, footY: number): number | null => {
      let highest = -Infinity;
      for (const t of tiles) {
        if (t.state === 'falling' || t.state === 'gone') continue;
        const topY = t.y + HEX_HEIGHT / 2;
        if (topY <= footY + 0.15 && topY > highest) {
          if (Math.hypot(t.x - x, t.z - z) < HEX_RADIUS * 1.05) {
            highest = topY;
          }
        }
      }
      return highest > -Infinity ? highest + 0.03 : null;
    };

    const finishGame = () => {
      if (finished) return;
      finished = true;
      sfx.victory();

      const aliveList = actors.filter((a) => a.alive);
      const ranked = [...actors].sort((a, b) => {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (a.alive && b.alive) return b.y - a.y;
        return (b.eliminatedAt ?? Infinity) - (a.eliminatedAt ?? Infinity);
      });

      const scores: Record<string, { points: number; badge?: string }> = {};
      ranked.forEach((a, idx) => {
        const placementPts = Math.max(30, 150 - idx * 24);
        const floorBonus = a.alive ? Math.max(0, Math.round((a.y + 12) * 3)) : 0;
        scores[a.id] = {
          points: placementPts + floorBonus,
          badge:
            idx === 0 && a.alive
              ? '👑 Hex Survivor'
              : `${a.tilesBroken} Tiles Cracked`,
        };
      });

      const headline =
        aliveList.length === 1
          ? `${aliveList[0].name} conquered Hexa Fall 3D!`
          : `Time's up! ${ranked[0]?.name ?? 'Winner'} stays on top!`;

      setTimeout(() => {
        onFinishRound({
          gameId: 'hexa-fall',
          headline,
          scores,
        });
      }, 1050);
    };

    const updateBots = (dt: number) => {
      for (const bot of actors) {
        if (!bot.isBot || !bot.alive) continue;
        bot.botDecisionTimer -= dt;

        // Determine bot's nearest floor
        let floorIdx = 0;
        if (bot.y < -3.0) floorIdx = 1;
        if (bot.y < -8.8) floorIdx = 2;

        if (bot.botDecisionTimer <= 0) {
          bot.botDecisionTimer = 0.24 + Math.random() * 0.16;
          // Pick closest SOLID tile on same floor (preferring tiles with solid neighbors)
          let bestTile: HexTile | null = null;
          let bestScore = -Infinity;
          for (const t of tiles) {
            if (t.floor !== floorIdx || t.state !== 'solid') continue;
            const d = Math.hypot(t.x - bot.x, t.z - bot.z);
            if (d < 0.7 || d > 7.5) continue;
            // Prefer closer tiles slightly toward center
            const centerBias = 1 - Math.hypot(t.x, t.z) * 0.05;
            const sc = 10 / (d + 0.8) + centerBias + Math.random() * 0.4;
            if (sc > bestScore) {
              bestScore = sc;
              bestTile = t;
            }
          }
          if (bestTile) {
            bot.botTargetX = bestTile.x;
            bot.botTargetZ = bestTile.z;
          }
        }

        const dx = bot.botTargetX - bot.x;
        const dz = bot.botTargetZ - bot.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.2) {
          bot.inputDx = dx / dist;
          bot.inputDy = dz / dist;
          bot.facing = Math.atan2(bot.inputDx, bot.inputDy);
        } else {
          bot.inputDx = 0;
          bot.inputDy = 0;
        }

        // Jump over gap if target is across empty space
        if (bot.grounded && dist > 1.8 && dist < 4.4 && Math.random() < dt * 4.5) {
          triggerJump(bot);
        }
      }
    };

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

    let rafId = 0;
    let lastNow = performance.now();
    let lastHud = 0;
    let lastPhoneSync = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current && !finished) {
        elapsed += dt;
        const timeLeft = Math.max(0, ROUND_SEC - elapsed);

        updateBots(dt);

        // Update Players
        let aliveCount = 0;
        let avgAliveY = 0;

        for (const a of actors) {
          if (!a.alive) continue;
          if (a.jumpCooldown > 0) a.jumpCooldown = Math.max(0, a.jumpCooldown - dt);
          if (a.charging) a.chargeTime = Math.min(0.75, a.chargeTime + dt);

          const prevY = a.y;
          const speed = a.grounded ? 6.8 : 5.4;
          a.vx += (a.inputDx * speed - a.vx) * Math.min(1, dt * (a.grounded ? 11 : 4.5));
          a.vz += (a.inputDy * speed - a.vz) * Math.min(1, dt * (a.grounded ? 11 : 4.5));

          a.vy -= GRAVITY * dt;
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          a.z += a.vz * dt;

          // Check landing / ground tile
          const tile = a.vy <= 0.5 ? getTileUnder(a.x, a.z, a.y, prevY) : null;
          if (tile) {
            const topY = tile.y + HEX_HEIGHT / 2;
            if (!a.grounded && a.vy < -3) {
              a.bodyMesh.scale.set(1.22, 0.78, 1.22);
            }
            a.y = topY;
            a.vy = 0;
            a.grounded = true;
            a.coyoteTimer = 0.14;

            if (tile.state === 'solid') {
              tile.state = 'cracking';
              tile.timer = 0.68;
              a.tilesBroken += 1;
              sfx.pop();
            }
          } else {
            a.grounded = false;
            a.coyoteTimer = Math.max(0, a.coyoteTimer - dt);
          }

          // Recover squash & stretch smoothly
          a.bodyMesh.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 10));

          // Check void elimination
          if (a.y < VOID_Y) {
            a.alive = false;
            a.eliminatedAt = elapsed;
            a.group.visible = false;
            a.shadowMesh.visible = false;
            sfx.eliminated();
            koFeedLocal = [
              { id: koId++, text: `${a.name} fell into the void!` },
              ...koFeedLocal,
            ].slice(0, 3);

            const rem = actors.filter((x) => x.alive).length;
            if (!a.isBot) {
              onSendPhoneState(
                {
                  gameId: 'hexa-fall',
                  alive: false,
                  eliminatedReason: 'Fell past Floor 3 into the void!',
                  aliveCount: rem,
                  totalCount: total,
                  vibrate: 100,
                },
                a.id,
              );
            }
            continue;
          }

          aliveCount += 1;
          avgAliveY += a.y;

          a.group.position.set(a.x, a.y, a.z);
          a.group.rotation.y = a.facing;

          const shY = getShadowY(a.x, a.z, a.y);
          if (shY !== null) {
            a.shadowMesh.visible = true;
            a.shadowMesh.position.set(a.x, shY, a.z);
            const hDiff = Math.max(0, a.y - shY);
            const s = Math.max(0.35, 1 - hDiff * 0.12);
            a.shadowMesh.scale.set(s, s, 1);
          } else {
            a.shadowMesh.visible = false;
          }
        }

        // Light player-to-player bump separation
        for (let i = 0; i < actors.length; i += 1) {
          for (let j = i + 1; j < actors.length; j += 1) {
            const a = actors[i];
            const b = actors[j];
            if (!a.alive || !b.alive) continue;
            if (Math.abs(a.y - b.y) > 1.1) continue;
            const dx = b.x - a.x;
            const dz = b.z - a.z;
            const d = Math.hypot(dx, dz);
            const minD = PLAYER_R * 2;
            if (d > 0.01 && d < minD) {
              const nx = dx / d;
              const nz = dz / d;
              const ov = minD - d;
              a.x -= nx * (ov / 2);
              a.z -= nz * (ov / 2);
              b.x += nx * (ov / 2);
              b.z += nz * (ov / 2);
              a.vx -= nx * 2.5;
              a.vz -= nz * 2.5;
              b.vx += nx * 2.5;
              b.vz += nz * 2.5;
            }
          }
        }

        // Update collapsing hex tiles
        for (const t of tiles) {
          if (t.state === 'cracking') {
            t.timer -= dt;
            const mat = t.mesh.material as THREE.MeshStandardMaterial;
            const flash = Math.sin(t.timer * 34) > 0;
            mat.color.set(flash ? '#FFFFFF' : '#FFD84D');
            t.mesh.position.x = t.x + (Math.random() - 0.5) * 0.08;
            t.mesh.position.z = t.z + (Math.random() - 0.5) * 0.08;
            if (t.timer <= 0) {
              t.state = 'falling';
              t.vy = -1.5;
              t.mesh.position.x = t.x;
              t.mesh.position.z = t.z;
            }
          } else if (t.state === 'falling') {
            t.vy -= 18 * dt;
            t.mesh.position.y += t.vy * dt;
            t.mesh.rotation.x += dt * 1.9;
            t.mesh.rotation.z += dt * 1.2;
            const mat = t.mesh.material as THREE.MeshStandardMaterial;
            mat.opacity = Math.max(0, mat.opacity - dt * 1.4);
            if (mat.opacity <= 0.02) {
              t.state = 'gone';
              t.mesh.visible = false;
            }
          }
        }

        // Smooth camera vertical tracking + subtle orbit sway
        if (aliveCount > 0) {
          const desiredY = avgAliveY / aliveCount;
          camTargetY += (desiredY - camTargetY) * Math.min(1, dt * 3.0);
        }
        const swayX = Math.sin(elapsed * 0.25) * 2.4;
        camera.position.set(swayX, camTargetY + 13.8, 17.5);
        camera.lookAt(0, camTargetY - 1.2, 0);

        if (aliveCount <= 1 || timeLeft <= 0) {
          finishGame();
        }

        if (now - lastHud > 140) {
          lastHud = now;
          const activeFloor = camTargetY > -3 ? 1 : camTargetY > -8.8 ? 2 : 3;
          setHud({
            timeLeft: Math.ceil(timeLeft),
            aliveCount,
            totalCount: total,
            activeFloor,
            koFeed: koFeedLocal,
          });
        }

        if (now - lastPhoneSync > 700) {
          lastPhoneSync = now;
          for (const a of actors) {
            if (!a.isBot && a.alive) {
              const fl = a.y > -3 ? 1 : a.y > -8.8 ? 2 : 3;
              onSendPhoneState(
                {
                  gameId: 'hexa-fall',
                  alive: true,
                  scoreLabel: `🔷 Floor ${fl} / 3`,
                  hint: 'TAP JUMP to leap gaps!',
                  aliveCount,
                  totalCount: total,
                },
                a.id,
              );
            }
          }
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      unsub();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [room.players, onFinishRound, onSendPhoneState, subscribeInputs]);

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col p-3 sm:p-4 select-none">
      {/* Top HUD */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="neo-pill px-3.5 py-1 bg-[#38BDF8] text-[#141413] text-sm">
            🔷 Hexa Fall 3D
          </span>
          <span className="neo-pill px-3.5 py-1 bg-white text-[#141413] text-sm">
            {hud.aliveCount} / {hud.totalCount} Standing
          </span>
          <span className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-[#141413] text-sm font-display">
            ⏱ {hud.timeLeft}s
          </span>
          <span className="neo-pill px-3 py-1 bg-white/15 text-white border-white/25 text-xs">
            Floor {hud.activeFloor} / 3
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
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

      {/* 3D WebGL Viewport */}
      <div className="flex-1 flex items-center justify-center max-w-6xl w-full mx-auto">
        <div className="w-full aspect-[16/9] max-h-[82vh] rounded-3xl overflow-hidden border-4 border-white/85 shadow-2xl relative bg-[#0F172A]">
          <div ref={containerRef} className="w-full h-full" />

          {/* KO Feed */}
          {hud.koFeed.length > 0 && (
            <div className="absolute bottom-4 left-4 space-y-1.5 pointer-events-none">
              {hud.koFeed.map((item) => (
                <div
                  key={item.id}
                  className="neo-pill px-3 py-1 bg-white/95 text-[#141413] text-xs shadow-[2px_2px_0_#141413]"
                >
                  🌀 {item.text}
                </div>
              ))}
            </div>
          )}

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
