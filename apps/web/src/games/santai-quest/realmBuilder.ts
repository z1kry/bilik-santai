import * as THREE from 'three';
import type { QuestHeroClass } from '@bilik-santai/shared';
import { CHAPTERS, HERO_CLASSES, WORLD_HALF_X, WORLD_HALF_Z, type MobArchetype } from './questData';

export interface RealmBuildResult {
  group: THREE.Group;
  groundTex: THREE.CanvasTexture;
  animatedProps: {
    mesh: THREE.Object3D;
    kind: 'bob' | 'sway' | 'flicker' | 'spin';
    baseY: number;
    phase: number;
  }[];
  dispose: () => void;
}

function createGroundTexture(chapterIndex: number): THREE.CanvasTexture {
  const ch = CHAPTERS[chapterIndex];
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = ch.groundColor;
  ctx.fillRect(0, 0, 1024, 768);

  // Subtle organic ground patches
  for (let i = 0; i < 140; i++) {
    const x = (i * 197) % 1024;
    const y = (i * 313) % 768;
    const r = 18 + (i % 44);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (chapterIndex === 0) {
    // Kampung Santai warm dirt crossroads + courtyard circle
    ctx.fillStyle = ch.pathColor;
    ctx.fillRect(0, 336, 1024, 96);
    ctx.fillRect(464, 0, 96, 768);
    ctx.beginPath();
    ctx.arc(512, 384, 128, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 6;
    ctx.stroke();
  } else if (chapterIndex === 1) {
    // Taman Negara winding emerald stream + muddy forest trail
    ctx.strokeStyle = '#0EA5E9';
    ctx.lineWidth = 68;
    ctx.beginPath();
    ctx.moveTo(0, 170);
    ctx.bezierCurveTo(320, 260, 680, 120, 1024, 210);
    ctx.stroke();

    ctx.strokeStyle = ch.pathColor;
    ctx.lineWidth = 76;
    ctx.beginPath();
    ctx.moveTo(80, 720);
    ctx.quadraticCurveTo(512, 420, 940, 690);
    ctx.stroke();
    ctx.fillStyle = '#4B3A29';
    ctx.beginPath();
    ctx.arc(512, 390, 115, 0, Math.PI * 2);
    ctx.fill();
  } else if (chapterIndex === 2) {
    // Kota Melaka terracotta fort flagstones
    ctx.strokeStyle = 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 3;
    for (let x = 0; x < 1024; x += 64) {
      for (let y = 0; y < 768; y += 64) {
        ctx.strokeRect(x, y, 64, 64);
      }
    }
    ctx.fillStyle = ch.pathColor;
    ctx.beginPath();
    ctx.arc(512, 384, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFC83D';
    ctx.lineWidth = 6;
    ctx.stroke();
  } else {
    // Tasik Chini moonlit water ripples + wooden boardwalk cross
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.22)';
    ctx.lineWidth = 4;
    for (let i = 1; i <= 7; i++) {
      ctx.beginPath();
      ctx.ellipse(512, 384, i * 74, i * 52, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Wooden boardwalk planks
    ctx.fillStyle = '#7C5333';
    ctx.fillRect(110, 318, 804, 132);
    ctx.fillRect(446, 70, 132, 628);
    ctx.beginPath();
    ctx.arc(512, 384, 155, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3B2314';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  // Border frame
  ctx.strokeStyle = ch.accentColor;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 1004, 748);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildKampungHouse(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#7C4A27', roughness: 0.7 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#C68B59', roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#B91C1C', roughness: 0.55 });
  const winMat = new THREE.MeshBasicMaterial({ color: '#FDE047' });

  // Stilts
  for (const sx of [-1.2, 1.2]) {
    for (const sz of [-0.9, 0.9]) {
      const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.2, 8), woodMat);
      stilt.position.set(sx, 0.6, sz);
      stilt.castShadow = true;
      g.add(stilt);
    }
  }
  // Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.7, 2.3), wallMat);
  body.position.y = 2.05;
  body.castShadow = true;
  g.add(body);
  // Warm glowing kampung windows
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 2.34), winMat);
  win.position.set(0, 2.1, 0);
  g.add(win);
  // Pitched Minangkabau/Kampung roof
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.5, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 3.6;
  roof.castShadow = true;
  g.add(roof);
  return g;
}

function buildPalmTree(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#6B4423', roughness: 0.8 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.55 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 3.8, 8), trunkMat);
  trunk.position.y = 1.9;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  g.add(trunk);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.09, 0.46), leafMat);
    frond.position.set(Math.cos(a) * 0.85, 3.7, Math.sin(a) * 0.85);
    frond.rotation.y = -a;
    frond.rotation.z = -0.35;
    frond.castShadow = true;
    g.add(frond);
  }
  return g;
}

function buildRafflesia(): THREE.Group {
  const g = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.5 });
  const centerMat = new THREE.MeshStandardMaterial({ color: '#7F1D1D', roughness: 0.6 });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.35, 14), centerMat);
  core.position.y = 0.18;
  g.add(core);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.58, 10, 8), petalMat);
    petal.scale.set(1.25, 0.28, 0.95);
    petal.position.set(Math.cos(a) * 0.72, 0.22, Math.sin(a) * 0.72);
    petal.rotation.y = -a;
    g.add(petal);
  }
  return g;
}

function buildAFamosaArch(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#9A3412', roughness: 0.75 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.6 });
  const left = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.4, 1.4), stoneMat);
  left.position.set(-2.0, 2.2, 0);
  left.castShadow = true;
  const right = new THREE.Mesh(new THREE.BoxGeometry(1.4, 4.4, 1.4), stoneMat);
  right.position.set(2.0, 2.2, 0);
  right.castShadow = true;
  const top = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.3, 1.6), stoneMat);
  top.position.set(0, 4.4, 0);
  top.castShadow = true;
  const crest = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 1.7), trimMat);
  crest.position.set(0, 5.2, 0);
  g.add(left, right, top, crest);
  return g;
}

export function buildRealmEnvironment(chapterIndex: number): RealmBuildResult {
  const group = new THREE.Group();
  const animatedProps: RealmBuildResult['animatedProps'] = [];
  const groundTex = createGroundTexture(chapterIndex);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_HALF_X * 2 + 2, WORLD_HALF_Z * 2 + 2),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.78 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle decorative perimeter posts
  const ch = CHAPTERS[chapterIndex];
  const postMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.6 });
  const lanternMat = new THREE.MeshBasicMaterial({ color: ch.accentColor });
  for (let x = -16; x <= 16; x += 8) {
    for (const z of [-WORLD_HALF_Z - 0.5, WORLD_HALF_Z + 0.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.3, 8), postMat);
      post.position.set(x, 0.65, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), lanternMat);
      bulb.position.set(x, 1.38, z);
      group.add(post, bulb);
      animatedProps.push({ mesh: bulb, kind: 'flicker', baseY: 1.38, phase: x * 0.4 + z });
    }
  }

  if (chapterIndex === 0) {
    // Kampung Santai: Stilted houses + palms along top & outer corners
    const housePositions: [number, number, number][] = [
      [-14.5, -14.8, 0.25],
      [-5.5, -15.4, 0],
      [6.5, -15.2, -0.15],
      [15.0, -14.6, -0.35],
    ];
    for (const [hx, hz, ry] of housePositions) {
      const h = buildKampungHouse();
      h.position.set(hx, 0, hz);
      h.rotation.y = ry;
      group.add(h);
    }
    const palmCoords: [number, number][] = [
      [-19.8, -8], [-19.8, 5], [19.8, -7], [19.8, 6], [-11, -15.2], [11.5, -15.2],
    ];
    palmCoords.forEach(([px, pz], idx) => {
      const palm = buildPalmTree();
      palm.position.set(px, 0, pz);
      group.add(palm);
      animatedProps.push({ mesh: palm, kind: 'sway', baseY: 0, phase: idx * 1.1 });
    });
  } else if (chapterIndex === 1) {
    // Taman Negara: Rainforest giants + Rafflesia + fireflies
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4A311D', roughness: 0.85 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.65 });
    const trees: [number, number][] = [
      [-19.5, -10], [-14, -15], [-6, -15.5], [4, -15.2], [13.5, -15], [19.5, -9], [-19.5, 4], [19.5, 5],
    ];
    for (const [tx, tz] of trees) {
      const t = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 5.2, 8), trunkMat);
      trunk.position.y = 2.6;
      const top = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 1), canopyMat);
      top.position.y = 5.4;
      t.add(trunk, top);
      t.position.set(tx, 0, tz);
      group.add(t);
    }
    const raffCoords: [number, number][] = [[-13, -8.5], [13, -7.5], [-12.5, 8.5], [14, 7.5]];
    for (const [rx, rz] of raffCoords) {
      const rf = buildRafflesia();
      rf.position.set(rx, 0, rz);
      group.add(rf);
    }
    const flyMat = new THREE.MeshBasicMaterial({ color: '#A3E635' });
    for (let i = 0; i < 16; i++) {
      const fly = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), flyMat);
      const bx = -16 + ((i * 5.7) % 32);
      const bz = -10 + ((i * 3.9) % 20);
      const by = 1.4 + (i % 3) * 0.6;
      fly.position.set(bx, by, bz);
      group.add(fly);
      animatedProps.push({ mesh: fly, kind: 'bob', baseY: by, phase: i * 0.8 });
    }
  } else if (chapterIndex === 2) {
    // Kota Melaka: A Famosa Archway + battlements + brass cannons
    const arch = buildAFamosaArch();
    arch.position.set(0, 0, -14.8);
    group.add(arch);

    const wallMat = new THREE.MeshStandardMaterial({ color: '#7C2D12', roughness: 0.75 });
    for (const wx of [-12, 12]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(11, 3.0, 1.4), wallMat);
      wall.position.set(wx, 1.5, -14.8);
      wall.castShadow = true;
      group.add(wall);
    }
    const cannonMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.35, metalness: 0.7 });
    for (const cx of [-9, -5.5, 5.5, 9]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.9, 10), cannonMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(cx, 1.0, -13.4);
      group.add(barrel);
    }
  } else {
    // Tasik Chini: Floating lotus pads + stone pillars + Gunung Kinabalu silhouette!
    const peakMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.85 });
    const peaks: [number, number, number, number][] = [
      [-14, -22, 11, 9],
      [-4, -24, 15, 13],
      [6, -23, 13, 11],
      [15, -22, 10, 8],
    ];
    for (const [px, pz, h, r] of peaks) {
      const mtn = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), peakMat);
      mtn.position.set(px, h / 2 - 0.5, pz);
      group.add(mtn);
    }

    const padMat = new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.5 });
    const flowerMat = new THREE.MeshBasicMaterial({ color: '#F472B6' });
    const lotusSpots: [number, number][] = [
      [-13, -8], [-12, 7.5], [13.5, -7.5], [12.5, 8], [-7.5, -9], [8, 9],
    ];
    lotusSpots.forEach(([lx, lz], i) => {
      const g = new THREE.Group();
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.08, 16), padMat);
      const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.52, 6), flowerMat);
      bloom.position.y = 0.28;
      g.add(pad, bloom);
      g.position.set(lx, 0.06, lz);
      group.add(g);
      animatedProps.push({ mesh: g, kind: 'bob', baseY: 0.06, phase: i * 1.3 });
    });
  }

  return {
    group,
    groundTex,
    animatedProps,
    dispose: () => {
      groundTex.dispose();
    },
  };
}

// ─── 3D Hero Mesh Builder ───────────────────────────────────────────────
export interface HeroRig {
  root: THREE.Group;
  body: THREE.Group;
  slashMesh: THREE.Mesh;
  shieldDome: THREE.Mesh;
  reviveRing: THREE.Mesh;
}

export function buildHeroMesh(heroClass: QuestHeroClass, playerColor: string): HeroRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const spec = HERO_CLASSES[heroClass];
  const primaryMat = new THREE.MeshStandardMaterial({ color: playerColor, roughness: 0.35 });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, roughness: 0.3, metalness: 0.2 });
  const skinMat = new THREE.MeshStandardMaterial({ color: '#F1C27D', roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.5 });

  // Torso (Baju Melayu tunic)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.92, 12), primaryMat);
  torso.position.y = 0.62;
  torso.castShadow = true;
  body.add(torso);

  // Sampin batik waist sash
  const sampin = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.47, 0.32, 12), accentMat);
  sampin.position.y = 0.38;
  body.add(sampin);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 12), skinMat);
  head.position.y = 1.28;
  head.castShadow = true;
  body.add(head);

  // Eyes
  for (const ex of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), darkMat);
    eye.position.set(ex, 1.32, 0.28);
    body.add(eye);
  }

  // Class-specific headwear & weapon
  if (heroClass === 'keris') {
    // Traditional Tanjak headgear + wavy golden Keris
    const tanjak = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.42, 4), accentMat);
    tanjak.position.set(0, 1.66, -0.02);
    tanjak.rotation.y = Math.PI / 4;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.14, 1.05),
      new THREE.MeshStandardMaterial({ color: '#FFC83D', metalness: 0.7, roughness: 0.2 }),
    );
    blade.position.set(0.46, 0.78, 0.45);
    body.add(tanjak, blade);
  } else if (heroClass === 'sumpit') {
    // Borneo feathered headband + long bamboo Sumpit blowpipe
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.06, 8, 16), accentMat);
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.42;
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 1.55, 8),
      new THREE.MeshStandardMaterial({ color: '#A16207', roughness: 0.6 }),
    );
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(0.36, 0.92, 0.65);
    body.add(band, pipe);
  } else if (heroClass === 'perisai') {
    // Melaka Panglima helm + round Perisai shield
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), darkMat);
    helm.position.y = 1.35;
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16), accentMat);
    shield.rotation.x = Math.PI / 2;
    shield.position.set(0.45, 0.78, 0.42);
    body.add(helm, shield);
  } else {
    // Pawang Wau mystic halo + floating crescent Wau Bulan
    const wau = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 16, Math.PI * 1.35), accentMat);
    wau.position.set(0.52, 1.15, 0.15);
    wau.rotation.z = -0.6;
    body.add(wau);
  }

  // Attack slash arc
  const slashMesh = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 2.2, 18, 1, -Math.PI * 0.45, Math.PI * 0.9),
    new THREE.MeshBasicMaterial({
      color: spec.accent,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  slashMesh.rotation.x = -Math.PI / 2;
  slashMesh.position.y = 0.65;
  slashMesh.visible = false;
  root.add(slashMesh);

  // Shield Aura Dome
  const shieldDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 16, 14),
    new THREE.MeshBasicMaterial({
      color: '#00D4FF',
      transparent: true,
      opacity: 0.25,
      wireframe: true,
    }),
  );
  shieldDome.position.y = 0.85;
  shieldDome.visible = false;
  root.add(shieldDome);

  // Downed Golden Revive Ring
  const reviveRing = new THREE.Mesh(
    new THREE.RingGeometry(1.35, 1.75, 28),
    new THREE.MeshBasicMaterial({
      color: '#FFC83D',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    }),
  );
  reviveRing.rotation.x = -Math.PI / 2;
  reviveRing.position.y = 0.08;
  reviveRing.visible = false;
  root.add(reviveRing);

  return { root, body, slashMesh, shieldDome, reviveRing };
}

// ─── 3D Folklore Mob Builder ────────────────────────────────────────────
export function buildMobMesh(kind: MobArchetype): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'toyol') {
    const mat = new THREE.MeshStandardMaterial({ color: '#4ADE80', roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), mat);
    body.position.y = 0.45;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), mat);
    head.position.y = 0.95;
    g.add(body, head);
  } else if (kind === 'boar') {
    const mat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.7 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 1.15), mat);
    body.position.y = 0.48;
    const tuskMat = new THREE.MeshStandardMaterial({ color: '#FEFCE8' });
    for (const tx of [-0.24, 0.24]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 6), tuskMat);
      tusk.rotation.x = Math.PI / 3;
      tusk.position.set(tx, 0.42, 0.68);
      g.add(tusk);
    }
    g.add(body);
  } else if (kind === 'monkey') {
    const mat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.75, 10), mat);
    body.position.y = 0.5;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), mat);
    head.position.y = 1.0;
    g.add(body, head);
  } else if (kind === 'python') {
    const mat = new THREE.MeshStandardMaterial({ color: '#84CC16', roughness: 0.4 });
    for (let i = 0; i < 3; i++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.36 - i * 0.05, 10, 10), mat);
      seg.position.set(0, 0.38, -i * 0.48);
      g.add(seg);
    }
  } else if (kind === 'pirate') {
    const mat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.5 });
    const band = new THREE.MeshStandardMaterial({ color: '#EF4444' });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.95, 10), mat);
    body.position.y = 0.55;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), band);
    head.position.y = 1.2;
    g.add(body, head);
  } else if (kind === 'wisp' || kind === 'spirit') {
    const col = kind === 'wisp' ? '#F8FAFC' : '#38BDF8';
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 12, 12),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.82 }),
    );
    orb.position.y = 1.05;
    g.add(orb);
  } else {
    // Shadow warrior
    const mat = new THREE.MeshStandardMaterial({ color: '#312E81', roughness: 0.35, emissive: '#1E1B4B' });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.35, 8), mat);
    body.position.y = 0.7;
    g.add(body);
  }
  return g;
}

// ─── 3D Chapter Boss Builders (Including Multi-Segment Naga Tasik Chini!) ─
export interface BossRig {
  root: THREE.Group;
  segments: THREE.Object3D[];
}

export function buildBossMesh(chapterIndex: number): BossRig {
  const root = new THREE.Group();
  const segments: THREE.Object3D[] = [];

  if (chapterIndex === 0) {
    // Raja Toyol riding Giant Babi Hutan
    const boarMat = new THREE.MeshStandardMaterial({ color: '#5C2D16', roughness: 0.65 });
    const boar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 2.7), boarMat);
    boar.position.y = 1.0;
    boar.castShadow = true;
    const rider = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 14, 12),
      new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.35 }),
    );
    rider.position.set(0, 2.2, 0.1);
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.52, 0.45, 6),
      new THREE.MeshStandardMaterial({ color: '#FFC83D', metalness: 0.7, roughness: 0.2 }),
    );
    crown.position.set(0, 2.95, 0.1);
    root.add(boar, rider, crown);
    segments.push(boar, rider);
  } else if (chapterIndex === 1) {
    // Harimau Jadian (Were-Tiger Guardian)
    const tigerMat = new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.4 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.5 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.9, 1.5), tigerMat);
    torso.position.y = 1.3;
    torso.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.38, 1.56), stripeMat);
    stripe.position.y = 1.4;
    const head = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 1.25), tigerMat);
    head.position.set(0, 2.55, 0.3);
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#FACC15' });
    for (const ex of [-0.3, 0.3]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), eyeMat);
      eye.position.set(ex, 2.65, 0.94);
      root.add(eye);
    }
    root.add(torso, stripe, head);
    segments.push(torso, head);
  } else if (chapterIndex === 2) {
    // Laksamana Lanun & Orbiting Pontianak Wisps
    const coatMat = new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 2.3, 12), coatMat);
    body.position.y = 1.25;
    body.castShadow = true;
    const hat = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.55, 0.9),
      new THREE.MeshStandardMaterial({ color: '#0F172A' }),
    );
    hat.position.set(0, 2.85, 0);
    root.add(body, hat);
    for (let i = 0; i < 2; i++) {
      const wisp = new THREE.Mesh(
        new THREE.SphereGeometry(0.5, 12, 12),
        new THREE.MeshBasicMaterial({ color: '#F472B6' }),
      );
      wisp.position.set(i === 0 ? -1.9 : 1.9, 1.9, 0);
      root.add(wisp);
      segments.push(wisp);
    }
  } else {
    // Naga Tasik Chini — Multi-segment serpentine 3D Dragon!
    const scaleMat = new THREE.MeshStandardMaterial({
      color: '#06B6D4',
      roughness: 0.25,
      metalness: 0.35,
      emissive: '#0E7490',
      emissiveIntensity: 0.4,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: '#FFC83D', metalness: 0.7, roughness: 0.2 });

    // Dragon Head
    const head = new THREE.Group();
    const snout = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 2.1), scaleMat);
    snout.position.y = 1.6;
    snout.castShadow = true;
    for (const hx of [-0.55, 0.55]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.15, 6), goldMat);
      horn.position.set(hx, 2.5, -0.45);
      horn.rotation.x = -0.35;
      head.add(horn);
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#EF4444' }),
      );
      eye.position.set(hx * 0.9, 1.8, 0.95);
      head.add(eye);
    }
    head.add(snout);
    root.add(head);
    segments.push(head);

    // 5 Undulating Body / Tail Segments
    for (let i = 1; i <= 5; i++) {
      const r = Math.max(0.45, 1.05 - i * 0.11);
      const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), scaleMat);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 4), goldMat);
      fin.position.y = r + 0.22;
      seg.add(fin);
      seg.position.set(0, 1.15, -i * 1.45);
      seg.castShadow = true;
      root.add(seg);
      segments.push(seg);
    }
  }

  return { root, segments };
}

export function buildRelicMesh(chapterIndex: number): THREE.Group {
  const g = new THREE.Group();
  const ch = CHAPTERS[chapterIndex];
  const mat = new THREE.MeshStandardMaterial({
    color: ch.accentColor,
    emissive: ch.accentColor,
    emissiveIntensity: 0.45,
    metalness: 0.4,
    roughness: 0.25,
  });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat);
  gem.position.y = 1.05;
  gem.castShadow = true;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.95, 20),
    new THREE.MeshBasicMaterial({ color: '#FFC83D', side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  g.add(gem, ring);
  return g;
}

export function buildShrineMesh(): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.7 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#00D4FF' });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.45, 8), stoneMat);
  base.position.y = 0.22;
  const obelisk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.4, 0.45), stoneMat);
  obelisk.position.y = 1.5;
  obelisk.castShadow = true;
  const rune = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), glowMat);
  rune.position.y = 1.55;
  const zone = new THREE.Mesh(
    new THREE.RingGeometry(3.5, 3.85, 32),
    new THREE.MeshBasicMaterial({ color: '#00D4FF', side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
  );
  zone.rotation.x = -Math.PI / 2;
  zone.position.y = 0.07;
  g.add(base, obelisk, rune, zone);
  return g;
}

export function buildCampfireMesh(): THREE.Group {
  const g = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({ color: '#5C3A21' });
  const flameMat = new THREE.MeshBasicMaterial({ color: '#FF7A1A' });
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.4, 8), logMat);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i / 3) * Math.PI;
    log.position.y = 0.18;
    g.add(log);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.15, 7), flameMat);
  flame.position.y = 0.72;
  const aura = new THREE.Mesh(
    new THREE.RingGeometry(2.7, 3.1, 28),
    new THREE.MeshBasicMaterial({ color: '#22C55E', side: THREE.DoubleSide, transparent: true, opacity: 0.7 }),
  );
  aura.rotation.x = -Math.PI / 2;
  aura.position.y = 0.07;
  g.add(flame, aura);
  return g;
}
