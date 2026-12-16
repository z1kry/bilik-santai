import * as THREE from 'three';
import type { LumbaTrackId, LumbaVehicleId } from '@bilik-santai/shared';
import { VEHICLES_BY_ID } from './vehicleData';
import { getBuiltTrackCurve, type BuiltTrackCurve } from './trackData';

export interface VehicleRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  shieldMesh: THREE.Mesh;
  nitroFlames: THREE.Mesh[];
  sparkPoints: THREE.Mesh[];
  beaconRing: THREE.Mesh;
  highBeamCone: THREE.Mesh;
}

function makePlateTexture(plate: string, bg = '#0F172A', fg = '#FFFFFF'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 40;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 128, 40);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 124, 36);
  ctx.fillStyle = fg;
  ctx.font = '900 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plate, 64, 21);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSignTexture(
  title: string,
  bg: string,
  fg = '#FFFFFF',
  border = '#FACC15',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 118);
  ctx.fillStyle = fg;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRoadTexture(surface: BuiltTrackCurve['spec']['surface'], roadHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = roadHex;
  ctx.fillRect(0, 0, 256, 256);

  if (surface === 'mud') {
    // Muddy tire ruts & dirt grain
    ctx.fillStyle = 'rgba(54, 28, 12, 0.35)';
    ctx.fillRect(46, 0, 26, 256);
    ctx.fillRect(184, 0, 26, 256);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,210,140,0.08)' : 'rgba(30,15,5,0.16)';
      ctx.fillRect((i * 53) % 256, (i * 89) % 256, 8, 8);
    }
  } else if (surface === 'brick') {
    ctx.strokeStyle = 'rgba(255, 220, 180, 0.16)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const off = (y / 24) % 2 === 0 ? 0 : 18;
      for (let x = off; x < 256; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 24);
        ctx.stroke();
      }
    }
  } else {
    // Crisp Malaysian highway lane markings + edge lines
    if (surface === 'wet') {
      const sheen = ctx.createLinearGradient(0, 0, 256, 0);
      sheen.addColorStop(0, 'rgba(0,212,255,0.06)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.11)');
      sheen.addColorStop(1, 'rgba(236,72,153,0.06)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, 256, 256);
    }
    // Outer white lines
    ctx.fillStyle = 'rgba(248,250,252,0.75)';
    ctx.fillRect(10, 0, 6, 256);
    ctx.fillRect(240, 0, 6, 256);
    // Dashed center divider
    ctx.fillStyle = 'rgba(250,204,21,0.85)';
    ctx.fillRect(124, 20, 8, 84);
    ctx.fillRect(124, 152, 8, 84);
    // Subtle neon green racing ribbon center hint
    ctx.fillStyle = 'rgba(34, 197, 94, 0.14)';
    ctx.fillRect(106, 0, 44, 256);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 56);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeChevronTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 256);
  for (let i = 0; i < 3; i++) {
    const y = 36 + i * 76;
    ctx.beginPath();
    ctx.moveTo(16, y + 40);
    ctx.lineTo(64, y);
    ctx.lineTo(112, y + 40);
    ctx.lineTo(112, y + 60);
    ctx.lineTo(64, y + 20);
    ctx.lineTo(16, y + 60);
    ctx.closePath();
    ctx.fillStyle = i === 0 ? '#4ADE80' : i === 1 ? '#22C55E' : '#10B981';
    ctx.fill();
    ctx.strokeStyle = '#DCFCE7';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build a stylized 3D vehicle matching each of the 8 Malaysian Street Racer turnaround sheets */
export function createVehicleRig(vehicleId: LumbaVehicleId, playerBeaconHex: string): VehicleRig {
  const spec = VEHICLES_BY_ID[vehicleId] ?? VEHICLES_BY_ID.V01;
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const primaryMat = new THREE.MeshStandardMaterial({
    color: spec.primaryColor,
    roughness: 0.3,
    metalness: 0.25,
  });
  const secondaryMat = new THREE.MeshStandardMaterial({
    color: spec.secondaryColor,
    roughness: 0.4,
    metalness: 0.2,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.3,
    metalness: 0.3,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#0F172A',
    roughness: 0.15,
    metalness: 0.7,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.25, metalness: 0.65 });
  const headMat = new THREE.MeshBasicMaterial({ color: '#FEF08A' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#EF4444' });

  const addWheel = (x: number, y: number, z: number, r = 0.42, w = 0.32) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), wheelMat);
    tire.rotation.z = Math.PI / 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.56, r * 0.56, w + 0.02, 10), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(tire, rim);
    wg.position.set(x, y, z);
    bodyGroup.add(wg);
  };

  if (spec.isMoped) {
    // Moped (Sporty Kapcai V04 / Delivery Scooter V05)
    addWheel(0, 0.38, 1.05, 0.38, 0.2);
    addWheel(0, 0.38, -1.05, 0.38, 0.22);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 2.2), primaryMat);
    frame.position.set(0, 0.75, 0);
    bodyGroup.add(frame);

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.4), primaryMat);
    shield.position.set(0, 1.02, 0.85);
    shield.rotation.x = -0.25;
    bodyGroup.add(shield);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.2, 1.8), secondaryMat);
    stripe.position.set(0, 0.78, -0.05);
    bodyGroup.add(stripe);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), glassMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.44, 0.72);
    bodyGroup.add(bar);

    // Rider torso & helmet
    const riderMat = new THREE.MeshStandardMaterial({ color: playerBeaconHex, roughness: 0.45 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.72, 0.48), riderMat);
    torso.position.set(0, 1.48, -0.1);
    torso.rotation.x = 0.24;
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), accentMat);
    helmet.position.set(0, 2.0, 0.02);
    bodyGroup.add(torso, helmet);

    if (vehicleId === 'V05') {
      // Iconic pink MAKAN GO! rear delivery box
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.85, 0.92), primaryMat);
      box.position.set(0, 1.45, -1.02);
      const boxTrim = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.96), secondaryMat);
      boxTrim.position.set(0, 1.82, -1.02);
      bodyGroup.add(box, boxTrim);
    }

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.12), headMat);
    head.position.set(0, 1.24, 1.08);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.1), tailMat);
    tail.position.set(0, 0.96, -1.14);
    bodyGroup.add(head, tail);
  } else {
    // 4-Wheel Malaysian Cars
    const isKancil = vehicleId === 'V08';
    const isPickup = vehicleId === 'V06';
    const isTuner = vehicleId === 'V07';
    const isTaxi = vehicleId === 'V03';
    const isKing = vehicleId === 'V01';

    const w = isKancil ? 1.65 : isPickup ? 1.98 : isTuner ? 2.02 : 1.92;
    const len = isKancil ? 3.25 : isPickup ? 4.35 : 4.05;
    const h = isPickup ? 0.88 : isTuner ? 0.62 : 0.74;

    addWheel(-w * 0.48, 0.4, len * 0.31, isPickup ? 0.48 : 0.4);
    addWheel(w * 0.48, 0.4, len * 0.31, isPickup ? 0.48 : 0.4);
    addWheel(-w * 0.48, 0.4, -len * 0.31, isPickup ? 0.48 : 0.4);
    addWheel(w * 0.48, 0.4, -len * 0.31, isPickup ? 0.48 : 0.4);

    // Lower chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(w, h, len), primaryMat);
    chassis.position.set(0, 0.45 + h * 0.5, 0);
    chassis.castShadow = true;
    bodyGroup.add(chassis);

    // Accent side skirts / stripes
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.14, len * 0.96), accentMat);
    skirt.position.set(0, 0.48, 0);
    bodyGroup.add(skirt);

    if (isPickup) {
      // Kampung Pickup cab + wooden durian cargo crate!
      const cab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.95, len * 0.38), primaryMat);
      cab.position.set(0, 1.38, len * 0.22);
      const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.56, len * 0.32), glassMat);
      cabGlass.position.set(0, 1.46, len * 0.24);
      const doorPatch = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.62, 1.05), secondaryMat);
      doorPatch.position.set(0, 0.92, len * 0.2);

      const woodMat = new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.8 });
      const crate = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, 0.85, len * 0.48), woodMat);
      crate.position.set(0, 1.38, -len * 0.22);

      // Pile of spiky green-gold Durians in cargo bed!
      const durMat = new THREE.MeshStandardMaterial({ color: '#84CC16', roughness: 0.7 });
      for (let i = 0; i < 6; i++) {
        const d = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), durMat);
        d.position.set(
          ((i % 2) - 0.5) * 0.75,
          1.84 + (i % 3 === 0 ? 0.14 : 0),
          -len * 0.12 - Math.floor(i / 2) * 0.58,
        );
        bodyGroup.add(d);
      }
      bodyGroup.add(cab, cabGlass, doorPatch, crate);
    } else {
      // Standard sedan / hatchback / tuner cabin
      const cabLen = isKing || isKancil ? len * 0.58 : len * 0.48;
      const cabZ = isKing || isKancil ? -len * 0.06 : -len * 0.04;
      const cabH = isTuner ? 0.58 : isKancil ? 0.76 : 0.68;
      const roofMat = isTaxi ? secondaryMat : primaryMat;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, cabH, cabLen), roofMat);
      cabin.position.set(0, 0.45 + h + cabH * 0.45, cabZ);
      cabin.castShadow = true;
      const windows = new THREE.Mesh(new THREE.BoxGeometry(w * 0.89, cabH * 0.62, cabLen * 0.84), glassMat);
      windows.position.set(0, 0.45 + h + cabH * 0.46, cabZ);
      bodyGroup.add(cabin, windows);

      if (isTaxi) {
        // Glowing yellow TEKSI roof lamp
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(0.68, 0.28, 0.34),
          new THREE.MeshBasicMaterial({ color: '#FACC15' }),
        );
        sign.position.set(0, 0.45 + h + cabH + 0.12, cabZ + 0.1);
        bodyGroup.add(sign);
      }

      if (isTuner) {
        // Carbon black hood + giant GT rear wing!
        const hood = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.08, len * 0.32), secondaryMat);
        hood.position.set(0, 0.45 + h + 0.03, len * 0.28);
        const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(w * 1.08, 0.1, 0.44), secondaryMat);
        wingBlade.position.set(0, 0.45 + h + 0.68, -len * 0.44);
        const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.64, 0.18), secondaryMat);
        strutL.position.set(-w * 0.36, 0.45 + h + 0.34, -len * 0.44);
        const strutR = strutL.clone();
        strutR.position.x = w * 0.36;
        bodyGroup.add(hood, wingBlade, strutL, strutR);
      }

      if (isKing) {
        // Sporty hatchback rear roof spoiler
        const spoiler = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, 0.12, 0.34), secondaryMat);
        spoiler.position.set(0, 0.45 + h + cabH + 0.04, -len * 0.36);
        bodyGroup.add(spoiler);
      }

      if (isKancil) {
        // Twin white racing stripes + chrome roof rack
        const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, len * 0.96), secondaryMat);
        stripeL.position.set(-0.2, 0.45 + h + 0.02, 0);
        const stripeR = stripeL.clone();
        stripeR.position.x = 0.2;
        const rack = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.12, cabLen * 0.7), rimMat);
        rack.position.set(0, 0.45 + h + cabH + 0.08, cabZ);
        bodyGroup.add(stripeL, stripeR, rack);
      }
    }

    // Headlights & Taillights
    for (const sx of [-1, 1]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.08), headMat);
      hl.position.set(sx * w * 0.32, 0.82, len * 0.5 + 0.02);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), tailMat);
      tl.position.set(sx * w * 0.32, 0.84, -len * 0.5 - 0.02);
      bodyGroup.add(hl, tl);
    }

    // Rear License Plate
    const plateTex = makePlateTexture(
      spec.plate,
      isTaxi || vehicleId === 'V02' ? '#FACC15' : '#0F172A',
      isTaxi || vehicleId === 'V02' ? '#0F172A' : '#FFFFFF',
    );
    const plateMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.24),
      new THREE.MeshBasicMaterial({ map: plateTex }),
    );
    plateMesh.rotation.y = Math.PI;
    plateMesh.position.set(0, 0.72, -len * 0.5 - 0.04);
    bodyGroup.add(plateMesh);
  }

  // Player color ground beacon ring (easy to spot your car on 8-player TV view!)
  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(1.45, 1.85, 24),
    new THREE.MeshBasicMaterial({
      color: playerBeaconHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.88,
    }),
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.y = 0.08;
  group.add(beaconRing);

  // Touch 'n Go cyan translucent Shield Dome
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 18, 14),
    new THREE.MeshBasicMaterial({
      color: '#00D4FF',
      transparent: true,
      opacity: 0.28,
      wireframe: false,
    }),
  );
  shieldMesh.position.y = 1.0;
  shieldMesh.visible = false;
  group.add(shieldMesh);

  // High-Beam Flash Cone
  const highBeamCone = new THREE.Mesh(
    new THREE.ConeGeometry(3.2, 16, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
    }),
  );
  highBeamCone.rotation.x = -Math.PI / 2;
  highBeamCone.position.set(0, 0.9, 9.8);
  highBeamCone.visible = false;
  bodyGroup.add(highBeamCone);

  // Twin Nitro Exhaust Flames
  const nitroFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: '#FF7A1A', transparent: true, opacity: 0.9 });
  for (const sx of spec.isMoped ? [0] : [-0.46, 0.46]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.35, 8), flameMat);
    cone.rotation.x = -Math.PI / 2;
    cone.position.set(sx, 0.55, spec.isMoped ? -1.65 : -2.55);
    cone.visible = false;
    bodyGroup.add(cone);
    nitroFlames.push(cone);
  }

  // Drift Tire Sparks
  const sparkPoints: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: '#EC4899' }),
    );
    sp.position.set(i % 2 === 0 ? -0.95 : 0.95, 0.28, -1.65 - Math.floor(i / 2) * 0.55);
    sp.visible = false;
    bodyGroup.add(sp);
    sparkPoints.push(sp);
  }

  return {
    group,
    bodyGroup,
    shieldMesh,
    nitroFlames,
    sparkPoints,
    beaconRing,
    highBeamCone,
  };
}

export interface BuiltTrackScene {
  root: THREE.Group;
  monorailMesh?: THREE.Group;
  cableCars: THREE.Group[];
  chevronMat: THREE.MeshBasicMaterial;
  fireworkGroups: THREE.Group[];
  dispose: () => void;
}

/** Build the complete 3D Malaysian circuit road ribbon, kerbs, boost chevrons, finish archway & landmarks */
export function buildTrack3DScene(trackId: LumbaTrackId, isMobileLite = false): BuiltTrackScene {
  const built = getBuiltTrackCurve(trackId);
  const spec = built.spec;
  const root = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const cableCars: THREE.Group[] = [];
  let monorailMesh: THREE.Group | undefined;

  // Ground plane
  const groundMat = new THREE.MeshStandardMaterial({
    color: spec.groundColor,
    roughness: spec.surface === 'wet' ? 0.35 : 0.92,
    metalness: spec.groundColor.startsWith('#0') ? 0.2 : 0.05,
  });
  const groundGeo = new THREE.PlaneGeometry(900, 900);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.35;
  ground.receiveShadow = true;
  root.add(ground);
  disposables.push(groundGeo, groundMat);

  // Build Road Ribbon & Kerb Strips along spline samples
  const samples = built.samples;
  const N = samples.length;
  const halfW = spec.roadWidth * 0.5;
  const kerbW = 1.35;

  const roadPositions: number[] = [];
  const roadUvs: number[] = [];
  const roadIndices: number[] = [];

  const kerbLPos: number[] = [];
  const kerbRPos: number[] = [];
  const kerbLCol: number[] = [];
  const kerbRCol: number[] = [];
  const kerbIndices: number[] = [];

  const colA = new THREE.Color(spec.kerbA);
  const colB = new THREE.Color(spec.kerbB);

  for (let i = 0; i <= N; i++) {
    const s = samples[i % N];
    const pL = s.pos.clone().addScaledVector(s.right, -halfW);
    const pR = s.pos.clone().addScaledVector(s.right, halfW);
    roadPositions.push(pL.x, pL.y + 0.04, pL.z, pR.x, pR.y + 0.04, pR.z);
    const v = i / N;
    roadUvs.push(0, v, 1, v);

    const kLOut = s.pos.clone().addScaledVector(s.right, -(halfW + kerbW));
    const kROut = s.pos.clone().addScaledVector(s.right, halfW + kerbW);
    kerbLPos.push(kLOut.x, kLOut.y + 0.12, kLOut.z, pL.x, pL.y + 0.12, pL.z);
    kerbRPos.push(pR.x, pR.y + 0.12, pR.z, kROut.x, kROut.y + 0.12, kROut.z);

    const c = Math.floor(i / 2) % 2 === 0 ? colA : colB;
    kerbLCol.push(c.r, c.g, c.b, c.r, c.g, c.b);
    kerbRCol.push(c.r, c.g, c.b, c.r, c.g, c.b);

    if (i < N) {
      const a = i * 2;
      const b = a + 1;
      const d = a + 2;
      const e = a + 3;
      roadIndices.push(a, b, d, b, e, d);
      kerbIndices.push(a, b, d, b, e, d);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);
  roadGeo.computeVertexNormals();
  const roadTex = makeRoadTexture(spec.surface, spec.roadColor);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: spec.surface === 'wet' ? 0.28 : 0.85,
    metalness: spec.surface === 'wet' ? 0.2 : 0.05,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);
  disposables.push(roadGeo, roadTex, roadMat);

  const kerbMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const posArr of [kerbLPos, kerbRPos]) {
    const kg = new THREE.BufferGeometry();
    kg.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    kg.setAttribute('color', new THREE.Float32BufferAttribute(posArr === kerbLPos ? kerbLCol : kerbRCol, 3));
    kg.setIndex(kerbIndices);
    root.add(new THREE.Mesh(kg, kerbMat));
    disposables.push(kg);
  }
  disposables.push(kerbMat);

  // Glowing Neon Green Boost / Drift Chevrons along corners
  const chevronTex = makeChevronTexture();
  const chevronMat = new THREE.MeshBasicMaterial({
    map: chevronTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const chevGeo = new THREE.PlaneGeometry(5.5, 11);
  disposables.push(chevronTex, chevronMat, chevGeo);

  for (let i = 14; i < N; i += 24) {
    const s = samples[i];
    const m = new THREE.Mesh(chevGeo, chevronMat);
    m.position.set(s.pos.x, s.pos.y + 0.14, s.pos.z);
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    m.rotation.order = 'YXZ';
    m.rotation.y = yaw;
    m.rotation.x = -Math.PI / 2;
    root.add(m);
  }

  // Start / Finish Neon Victory Archway at t = 0
  {
    const s0 = samples[0];
    const archGroup = new THREE.Group();
    archGroup.position.copy(s0.pos);
    archGroup.rotation.y = Math.atan2(s0.tangent.x, s0.tangent.z);

    const pillarMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.35 });
    const neonMat = new THREE.MeshBasicMaterial({ color: '#00D4FF' });
    const pinkMat = new THREE.MeshBasicMaterial({ color: '#EC4899' });

    const pL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 11, 1.5), pillarMat);
    pL.position.set(-(halfW + 1.5), 5.5, 0);
    const pR = pL.clone();
    pR.position.x = halfW + 1.5;

    const signTex = makeSignTexture('LUMBA SANTAI · FINISH', '#0F172A', '#FFC83D', '#00D4FF');
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(spec.roadWidth + 4, 2.8, 1.2),
      new THREE.MeshBasicMaterial({ map: signTex }),
    );
    banner.position.set(0, 10.2, 0);

    const stripTop = new THREE.Mesh(new THREE.BoxGeometry(spec.roadWidth + 4.4, 0.25, 1.4), neonMat);
    stripTop.position.set(0, 11.7, 0);
    const stripBot = new THREE.Mesh(new THREE.BoxGeometry(spec.roadWidth + 4.4, 0.25, 1.4), pinkMat);
    stripBot.position.set(0, 8.7, 0);

    // Checkered start line
    const lineGeo = new THREE.PlaneGeometry(spec.roadWidth, 3.2);
    const lineCanvas = document.createElement('canvas');
    lineCanvas.width = 256;
    lineCanvas.height = 64;
    const lctx = lineCanvas.getContext('2d')!;
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 4; y++) {
        lctx.fillStyle = (x + y) % 2 === 0 ? '#FFFFFF' : '#0F172A';
        lctx.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    const lineTex = new THREE.CanvasTexture(lineCanvas);
    const lineMesh = new THREE.Mesh(
      lineGeo,
      new THREE.MeshBasicMaterial({ map: lineTex }),
    );
    lineMesh.rotation.x = -Math.PI / 2;
    lineMesh.position.y = 0.1;

    archGroup.add(pL, pR, banner, stripTop, stripBot, lineMesh);
    root.add(archGroup);
    disposables.push(pillarMat, neonMat, pinkMat, signTex, lineGeo, lineTex);
  }

  // KL Expressway Color-Coded Malaysian Toll Plaza Gantry (SMARTTAG / TOUCH 'N GO / RFID / TUNAI)
  if (spec.hasTollPlaza) {
    const tollIdx = Math.floor(N * 0.48);
    const st = samples[tollIdx];
    const tollGroup = new THREE.Group();
    tollGroup.position.copy(st.pos);
    tollGroup.rotation.y = Math.atan2(st.tangent.x, st.tangent.z);

    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(spec.roadWidth + 6, 1.8, 5),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.4 }),
    );
    roof.position.set(0, 8.6, 0);
    tollGroup.add(roof);

    const lanes: { label: string; color: string; x: number }[] = [
      { label: 'SMARTTAG', color: '#FACC15', x: -7.2 },
      { label: "TOUCH 'N GO", color: '#0284C7', x: -2.4 },
      { label: 'RFID', color: '#F97316', x: 2.4 },
      { label: 'TUNAI', color: '#16A34A', x: 7.2 },
    ];
    for (const lane of lanes) {
      const tex = makeSignTexture(lane.label, lane.color, '#FFFFFF', '#0F172A');
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 1.3),
        new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
      );
      sign.position.set(lane.x, 8.4, 2.58);
      const signBack = sign.clone();
      signBack.position.z = -2.58;
      tollGroup.add(sign, signBack);
      disposables.push(tex);
    }
    // Toll divider islands
    const boothMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.6 });
    for (const bx of [-10, -4.8, 0, 4.8, 10]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.2, 2.2), boothMat);
      col.position.set(bx, 4.1, 0);
      tollGroup.add(col);
    }
    root.add(tollGroup);
    disposables.push(boothMat);
  }

  // ─── Signature Malaysian Landmarks per Circuit ─────────────────────
  const addTowerPair = (cx: number, cz: number, scale = 1) => {
    const towerMat = new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      metalness: 0.65,
      roughness: 0.25,
      emissive: '#38BDF8',
      emissiveIntensity: 0.28,
    });
    const tg = new THREE.Group();
    for (const dx of [-11, 11]) {
      const main = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 5.2, 68, 12), towerMat);
      main.position.set(dx, 34, 0);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 22, 10), towerMat);
      spire.position.set(dx, 78, 0);
      tg.add(main, spire);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(22, 2.4, 3), towerMat);
    bridge.position.set(0, 38, 0);
    tg.add(bridge);
    tg.position.set(cx, 0, cz);
    tg.scale.setScalar(scale);
    root.add(tg);
    disposables.push(towerMat);
  };

  const addPalmTree = (x: number, y: number, z: number) => {
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.8 });
    const pg = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.55, 8.5, 6), trunkMat);
    trunk.position.y = 4.25;
    const crown = new THREE.Mesh(new THREE.ConeGeometry(3.8, 3.2, 7), leafMat);
    crown.position.y = 8.6;
    pg.add(trunk, crown);
    pg.position.set(x, y, z);
    root.add(pg);
  };

  // Roadside streetlights & themed props around perimeter
  const propStep = isMobileLite ? 18 : 11;
  const lampPoleMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.6 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: '#FDE68A' });
  const stallColors = ['#EF4444', '#F59E0B', '#3B82F6', '#10B981', '#EC4899'];

  for (let i = 4; i < N; i += propStep) {
    const s = samples[i];
    const side = i % 2 === 0 ? 1 : -1;
    const offset = halfW + 5.5 + ((i * 7) % 5);
    const px = s.pos.x + s.right.x * side * offset;
    const pz = s.pos.z + s.right.z * side * offset;

    if (spec.landmark === 'kampung-sawit' || spec.landmark === 'langkawi-eagle' || spec.landmark === 'kk-coastal') {
      addPalmTree(px, s.pos.y, pz);
      if (spec.landmark === 'kampung-sawit' && i % 3 === 0) {
        // Wooden Kampung stilt house
        const hut = new THREE.Mesh(
          new THREE.BoxGeometry(6.5, 4.2, 5.5),
          new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.85 }),
        );
        hut.position.set(px + s.right.x * side * 7, s.pos.y + 3.2, pz + s.right.z * side * 7);
        const roof = new THREE.Mesh(
          new THREE.ConeGeometry(5.4, 3.2, 4),
          new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.85 }),
        );
        roof.rotation.y = Math.PI / 4;
        roof.position.set(hut.position.x, s.pos.y + 6.8, hut.position.z);
        root.add(hut, roof);
      }
    } else if (spec.landmark === 'cameron-tea') {
      // Emerald terraced tea hills + occasional Tudor cottage
      const bush = new THREE.Mesh(
        new THREE.BoxGeometry(10, 3.2, 7),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? '#15803D' : '#16A34A', roughness: 0.9 }),
      );
      bush.position.set(px + s.right.x * side * 4, s.pos.y + 1.4, pz + s.right.z * side * 4);
      root.add(bush);
    } else if (spec.landmark === 'kl-pasar' || spec.landmark === 'jonker-street' || spec.landmark === 'penang-heritage' || spec.landmark === 'ipoh-oldtown') {
      // Glowing Pasar Malam / Shophouse stalls + red lanterns
      const cHex = spec.landmark === 'jonker-street' ? '#B91C1C' : stallColors[i % stallColors.length];
      const stall = new THREE.Mesh(
        new THREE.BoxGeometry(5.2, 3.4, 4.2),
        new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.7 }),
      );
      stall.position.set(px, s.pos.y + 1.7, pz);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(4.2, 1.8, 4),
        new THREE.MeshBasicMaterial({ color: cHex }),
      );
      canopy.rotation.y = Math.PI / 4;
      canopy.position.set(px, s.pos.y + 4.2, pz);
      root.add(stall, canopy);
    } else {
      // Streetlights + highway gantries / city towers
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 8.5, 6), lampPoleMat);
      pole.position.set(px, s.pos.y + 4.25, pz);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), lampGlowMat);
      bulb.position.set(px, s.pos.y + 8.6, pz);
      root.add(pole, bulb);
    }
  }

  // Centerpiece Hero Landmark per Track
  if (spec.landmark === 'kl-pasar' || spec.landmark === 'kl-toll' || spec.landmark === 'bukit-bintang' || spec.landmark === 'dataran-merdeka') {
    addTowerPair(0, -165, 1.15);
    // KL Tower silhouette
    const klShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 2.4, 62, 10),
      new THREE.MeshStandardMaterial({ color: '#94A3B8', emissive: '#F59E0B', emissiveIntensity: 0.25 }),
    );
    klShaft.position.set(62, 31, -150);
    const klPod = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#FDE68A' }),
    );
    klPod.position.set(62, 54, -150);
    root.add(klShaft, klPod);

    // Overhead KL Monorail beam + moving train!
    if (spec.landmark === 'kl-pasar' || spec.landmark === 'bukit-bintang') {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(240, 1.4, 2.2),
        new THREE.MeshStandardMaterial({ color: '#475569' }),
      );
      beam.position.set(0, 15, 22);
      root.add(beam);
      monorailMesh = new THREE.Group();
      const trainBody = new THREE.Mesh(
        new THREE.BoxGeometry(26, 3.4, 3.2),
        new THREE.MeshStandardMaterial({ color: '#F8FAFC', emissive: '#38BDF8', emissiveIntensity: 0.4 }),
      );
      monorailMesh.add(trainBody);
      monorailMesh.position.set(-80, 17.5, 22);
      root.add(monorailMesh);
    }
  } else if (spec.landmark === 'penang-bridge' || spec.landmark === 'putrajaya-bridge') {
    const isNeon = spec.landmark === 'putrajaya-bridge';
    const pylonMat = new THREE.MeshStandardMaterial({
      color: isNeon ? '#00D4FF' : '#F8FAFC',
      emissive: isNeon ? '#EC4899' : '#F59E0B',
      emissiveIntensity: isNeon ? 0.55 : 0.25,
    });
    for (const px of [-36, 36]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(4.2, 58, 4.2), pylonMat);
      pylon.position.set(px, 29, 0);
      root.add(pylon);
    }
  } else if (spec.landmark === 'genting-touge') {
    // Glowing Genting Resort Skyline + Awana SkyWay Cable Cars!
    const resortMat = new THREE.MeshStandardMaterial({
      color: '#1E293B',
      emissive: '#EC4899',
      emissiveIntensity: 0.45,
    });
    for (let i = 0; i < 4; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(16, 26 + i * 7, 14), resortMat);
      b.position.set(-45 + i * 24, 22 + i * 3, -145);
      root.add(b);
    }
    const colors = ['#EF4444', '#00D4FF', '#FACC15'];
    for (let i = 0; i < 3; i++) {
      const cc = new THREE.Group();
      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(4, 3.2, 3),
        new THREE.MeshBasicMaterial({ color: colors[i] }),
      );
      cc.add(pod);
      cc.position.set(-60 + i * 55, 28, -20 + i * 18);
      root.add(cc);
      cableCars.push(cc);
    }
  } else if (spec.landmark === 'sepang-f1') {
    // Iconic curved Sepang Hibiscus Grandstand Roof + Floodlight Towers!
    const roofMat = new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      emissive: '#FDE68A',
      emissiveIntensity: 0.35,
    });
    for (let i = 0; i < 6; i++) {
      const petal = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 2, 12, 1, false, 0, Math.PI), roofMat);
      petal.rotation.z = Math.PI / 2;
      petal.position.set(-55 + i * 22, 16, 128);
      root.add(petal);
    }
  } else if (spec.landmark === 'langkawi-eagle') {
    // Giant Dataran Lang Golden Eagle Statue!
    const eagleGroup = new THREE.Group();
    const eagleMat = new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.5, metalness: 0.3 });
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(8, 10, 5, 8), new THREE.MeshStandardMaterial({ color: '#94A3B8' }));
    ped.position.y = 2.5;
    const body = new THREE.Mesh(new THREE.ConeGeometry(5.5, 16, 8), eagleMat);
    body.position.y = 13;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(22, 1.5, 6), eagleMat);
    wingL.position.set(-10, 18, 0);
    wingL.rotation.z = 0.42;
    const wingR = wingL.clone();
    wingR.position.x = 10;
    wingR.rotation.z = -0.42;
    eagleGroup.add(ped, body, wingL, wingR);
    eagleGroup.position.set(-135, 0, 10);
    root.add(eagleGroup);
  } else if (spec.landmark === 'jonker-street') {
    // Melaka Red Christ Church + Clock Tower centerpiece!
    const redMat = new THREE.MeshStandardMaterial({ color: '#991B1B', roughness: 0.7 });
    const church = new THREE.Mesh(new THREE.BoxGeometry(26, 18, 18), redMat);
    church.position.set(0, 9, 0);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(9, 28, 9), redMat);
    tower.position.set(22, 14, 6);
    root.add(church, tower);
  } else if (spec.landmark === 'kuching-river') {
    // Golden DUN Sarawak roof
    const dun = new THREE.Mesh(
      new THREE.ConeGeometry(22, 16, 9),
      new THREE.MeshStandardMaterial({ color: '#FACC15', metalness: 0.6, roughness: 0.25 }),
    );
    dun.position.set(0, 14, -145);
    root.add(dun);
  } else if (spec.landmark === 'kk-coastal') {
    // Mount Kinabalu majestic silhouette
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry(85, 78, 6),
      new THREE.MeshStandardMaterial({ color: '#312E81', roughness: 0.95 }),
    );
    peak.position.set(0, 36, -210);
    root.add(peak);
  }

  // Victory Fireworks burst nodes (hidden until final lap / finish!)
  const fireworkGroups: THREE.Group[] = [];
  const fwColors = ['#FFC83D', '#00D4FF', '#EC4899', '#22C55E', '#FF7A1A'];
  for (let i = 0; i < 5; i++) {
    const fg = new THREE.Group();
    const col = fwColors[i % fwColors.length];
    const fm = new THREE.MeshBasicMaterial({ color: col });
    for (let j = 0; j < 10; j++) {
      const a = (j / 10) * Math.PI * 2;
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.65, 6, 6), fm);
      dot.position.set(Math.cos(a) * 6, Math.sin(a) * 6, ((j % 3) - 1) * 3);
      fg.add(dot);
    }
    fg.position.set(-45 + i * 22, 26 + (i % 2) * 8, 95);
    fg.visible = false;
    root.add(fg);
    fireworkGroups.push(fg);
  }

  return {
    root,
    monorailMesh,
    cableCars,
    chevronMat,
    fireworkGroups,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
