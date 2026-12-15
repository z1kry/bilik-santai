import * as THREE from 'three';
import type { LagendaArenaId } from '@bilik-santai/shared';
import type { TeamSide } from './lagendaEngine';

export interface UnitVisualRig {
  root: THREE.Group;
  body: THREE.Group;
  weapon?: THREE.Object3D;
  parryRing?: THREE.Mesh;
  kebalDome?: THREE.Mesh;
  frogMesh: THREE.Group;
  airShadow?: THREE.Mesh;
  materials: THREE.MeshStandardMaterial[];
}

function mat(
  color: number,
  opts: {
    roughness?: number;
    metalness?: number;
    emissive?: number;
    emissiveIntensity?: number;
    transparent?: boolean;
    opacity?: number;
  } = {},
  collect?: THREE.MeshStandardMaterial[],
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    metalness: opts.metalness ?? 0.12,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
  if (collect) collect.push(m);
  return m;
}

function shadow(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createFrogMesh(): THREE.Group {
  const g = new THREE.Group();
  const green = mat(0x22c55e, { roughness: 0.35 });
  const belly = mat(0xbef264, { roughness: 0.4 });
  const eyeWhite = mat(0xffffff, { roughness: 0.2 });
  const pupil = mat(0x0f172a, { roughness: 0.1 });

  const body = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), green));
  body.scale.set(1.15, 0.78, 1.0);
  body.position.y = 0.25;
  g.add(body);

  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), belly);
  tummy.position.set(0.08, 0.18, 0);
  g.add(tummy);

  for (const sz of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), eyeWhite);
    eye.position.set(0.16, 0.48, sz);
    g.add(eye);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), pupil);
    p.position.set(0.24, 0.5, sz);
    g.add(p);
  }
  g.visible = false;
  return g;
}

export function createUnitRig(cardId: string, team: TeamSide): UnitVisualRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  const materials: THREE.MeshStandardMaterial[] = [];

  const teamHex = team === 'p1' ? 0x38bdf8 : 0xef4444;
  const teamDark = team === 'p1' ? 0x1d4ed8 : 0x991b1b;
  const skin = mat(0xf2c29b, { roughness: 0.6 }, materials);
  const teamMat = mat(teamHex, { roughness: 0.45 }, materials);
  const teamDarkMat = mat(teamDark, { roughness: 0.5 }, materials);
  const goldMat = mat(0xfbbf24, { roughness: 0.3, metalness: 0.65 }, materials);
  const darkMat = mat(0x1e293b, { roughness: 0.5 }, materials);

  // Team base selection ring on ground
  const ringGeo = new THREE.RingGeometry(0.34, 0.46, 20);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: teamHex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const baseRing = new THREE.Mesh(ringGeo, ringMat);
  baseRing.position.y = 0.03;
  root.add(baseRing);

  let weapon: THREE.Object3D | undefined;
  let parryRing: THREE.Mesh | undefined;
  let kebalDome: THREE.Mesh | undefined;
  let airShadow: THREE.Mesh | undefined;

  if (cardId === 'C01') {
    // HANG TUAH — Chibi Malay Warrior with Tanjak & Glowing Keris
    baseRing.scale.setScalar(1.35);
    const torso = shadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.35, 0.72, 10), teamDarkMat),
    );
    torso.position.y = 0.46;
    body.add(torso);

    const sash = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.37, 0.24, 10),
      goldMat,
    );
    sash.position.y = 0.28;
    body.add(sash);

    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), skin));
    head.position.y = 1.02;
    body.add(head);

    // Traditional Tanjak headgear
    const tanjak = shadow(
      new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.42, 6), goldMat),
    );
    tanjak.position.set(-0.02, 1.32, 0);
    tanjak.rotation.z = 0.22;
    body.add(tanjak);

    // Glowing Keris Taming Sari
    const kerisGroup = new THREE.Group();
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.09, 0.08),
      mat(0xfde047, {
        metalness: 0.8,
        roughness: 0.2,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.55,
      }, materials),
    );
    blade.position.x = 0.34;
    kerisGroup.add(blade);
    kerisGroup.position.set(0.25, 0.58, 0.28);
    body.add(kerisGroup);
    weapon = kerisGroup;

    // Kebal golden immunity shield dome
    kebalDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.28,
        wireframe: false,
      }),
    );
    kebalDome.position.y = 0.72;
    kebalDome.visible = false;
    root.add(kebalDome);
  } else if (cardId === 'C02') {
    // MAT REMPIT — Kapcai Motorbike + Helmeted Rider
    baseRing.scale.setScalar(1.3);
    const wheelMat = darkMat;
    const w1 = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.08, 8, 14), wheelMat));
    w1.position.set(0.42, 0.24, 0);
    body.add(w1);
    const w2 = shadow(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.08, 8, 14), wheelMat));
    w2.position.set(-0.42, 0.24, 0);
    body.add(w2);

    const chassis = shadow(
      new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.24, 0.26), teamMat),
    );
    chassis.position.set(0, 0.36, 0);
    body.add(chassis);

    const headlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      mat(0xfef08a, { emissive: 0xfef08a, emissiveIntensity: 0.9 }, materials),
    );
    headlight.position.set(0.48, 0.48, 0);
    body.add(headlight);

    const riderBody = shadow(
      new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.46, 0.32), darkMat),
    );
    riderBody.position.set(-0.05, 0.72, 0);
    riderBody.rotation.z = -0.35;
    body.add(riderBody);

    const helmet = shadow(
      new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), teamMat),
    );
    helmet.position.set(0.08, 1.06, 0);
    body.add(helmet);
  } else if (cardId === 'C03') {
    // HANTU RAYA — Massive Horned Spirit Siege Tank
    baseRing.scale.setScalar(1.85);
    const spiritMat = mat(0x3b0764, {
      roughness: 0.5,
      emissive: 0x581c87,
      emissiveIntensity: 0.35,
    }, materials);
    const eyeGlow = mat(0xf43f5e, {
      emissive: 0xf43f5e,
      emissiveIntensity: 1.2,
    }, materials);

    const torso = shadow(
      new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), spiritMat),
    );
    torso.scale.set(1.0, 1.25, 1.1);
    torso.position.y = 0.85;
    body.add(torso);

    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), spiritMat));
    head.position.set(0.14, 1.56, 0);
    body.add(head);

    for (const sz of [-0.22, 0.22]) {
      const horn = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.48, 6), darkMat));
      horn.position.set(0.12, 1.94, sz);
      horn.rotation.x = sz > 0 ? 0.35 : -0.35;
      body.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), eyeGlow);
      eye.position.set(0.45, 1.6, sz * 0.65);
      body.add(eye);
    }

    const fist = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), teamMat));
    fist.position.set(0.55, 0.78, 0.55);
    body.add(fist);
    weapon = fist;
  } else if (cardId === 'C04') {
    // GAJAH PERANG — Armored Royal War Elephant
    baseRing.scale.setScalar(1.8);
    const elephantMat = mat(0x64748b, { roughness: 0.7 }, materials);
    const ivoryMat = mat(0xfefce8, { roughness: 0.3 }, materials);

    const belly = shadow(
      new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), elephantMat),
    );
    belly.scale.set(1.28, 0.96, 0.94);
    belly.position.set(-0.08, 0.7, 0);
    body.add(belly);

    // Royal Howdah Saddle
    const howdah = shadow(
      new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.74), teamMat),
    );
    howdah.position.set(-0.08, 1.32, 0);
    body.add(howdah);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.1, 0.8), goldMat);
    rim.position.set(-0.08, 1.54, 0);
    body.add(rim);

    const head = shadow(
      new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), elephantMat),
    );
    head.position.set(0.66, 0.92, 0);
    body.add(head);

    const trunk = shadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.65, 8), elephantMat),
    );
    trunk.position.set(0.98, 0.66, 0);
    trunk.rotation.z = 0.35;
    body.add(trunk);
    weapon = trunk;

    for (const sz of [-0.2, 0.2]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.42, 6), ivoryMat);
      tusk.position.set(0.98, 0.74, sz);
      tusk.rotation.z = -1.2;
      body.add(tusk);
    }
  } else if (cardId === 'C05') {
    // PENDEKAR SILAT — Martial Artist + Tangkis Parry Ring
    const torso = shadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.6, 10), darkMat),
    );
    torso.position.y = 0.4;
    body.add(torso);
    const sash = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27, 0.29, 0.18, 10),
      teamMat,
    );
    sash.position.y = 0.24;
    body.add(sash);
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skin));
    head.position.y = 0.86;
    body.add(head);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.23, 0.055, 6, 14),
      teamMat,
    );
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.95;
    body.add(band);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.12), skin);
    arm.position.set(0.25, 0.54, 0.22);
    body.add(arm);
    weapon = arm;

    parryRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.05, 8, 22),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.75,
      }),
    );
    parryRing.position.y = 0.62;
    parryRing.rotation.y = Math.PI / 2;
    root.add(parryRing);
  } else if (cardId === 'C06') {
    // MAKCIK BAWANG — Squad Auntie with Megaphone
    baseRing.scale.setScalar(0.8);
    const dress = shadow(
      new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.56, 8), mat(0xec4899, {}, materials)),
    );
    dress.position.y = 0.34;
    body.add(dress);
    const tudung = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), teamMat));
    tudung.position.y = 0.72;
    body.add(tudung);
    const face = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), skin);
    face.position.set(0.11, 0.72, 0);
    body.add(face);
    const mega = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.26, 8), goldMat);
    mega.rotation.z = Math.PI / 2;
    mega.position.set(0.3, 0.56, 0.14);
    body.add(mega);
    weapon = mega;
  } else if (cardId === 'C07') {
    // ORANG MINYAK — Glossy Pitch-Black Stealth Assassin
    const oilMat = mat(0x09090b, {
      roughness: 0.12,
      metalness: 0.65,
      transparent: true,
      opacity: 0.9,
    }, materials);
    const eyeGlow = mat(0xc084fc, {
      emissive: 0xc084fc,
      emissiveIntensity: 1.4,
    }, materials);
    const torso = shadow(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.42, 6, 10), oilMat),
    );
    torso.position.y = 0.46;
    torso.rotation.z = -0.25;
    body.add(torso);
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), oilMat));
    head.position.set(0.1, 0.88, 0);
    body.add(head);
    for (const sz of [-0.08, 0.08]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeGlow);
      eye.position.set(0.29, 0.9, sz);
      body.add(eye);
    }
    const dagger = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.06), teamMat);
    dagger.position.set(0.34, 0.5, 0.2);
    body.add(dagger);
    weapon = dagger;
  } else if (cardId === 'C08') {
    // TOYOL — Tiny Fast Lime-Green Imp
    baseRing.scale.setScalar(0.7);
    const impMat = mat(0x4ade80, { roughness: 0.45 }, materials);
    const torso = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), impMat));
    torso.position.y = 0.26;
    body.add(torso);
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), impMat));
    head.position.y = 0.56;
    body.add(head);
    const cloth = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.12, 8), teamMat);
    cloth.position.y = 0.18;
    body.add(cloth);
    for (const sz of [-0.08, 0.08]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 6, 6),
        mat(0xfef08a, { emissive: 0xfef08a, emissiveIntensity: 1 }, materials),
      );
      eye.position.set(0.18, 0.58, sz);
      body.add(eye);
    }
  } else if (cardId === 'C09') {
    // PEMANAH SUMPIT — Jungle Blowpipe Scout
    baseRing.scale.setScalar(0.9);
    const leafMat = mat(0x15803d, { roughness: 0.6 }, materials);
    const torso = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.52, 8), leafMat));
    torso.position.y = 0.36;
    body.add(torso);
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), skin));
    head.position.y = 0.78;
    body.add(head);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.26, 5), teamMat);
    plume.position.y = 1.04;
    body.add(plume);
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, 0.95, 6),
      mat(0xa16207, {}, materials),
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0.45, 0.7, 0.14);
    body.add(pipe);
    weapon = pipe;
  } else if (cardId === 'C10') {
    // PONTIANAK — Floating White Kebaya Air Spirit (+shadow below)
    baseRing.scale.setScalar(1.1);
    const gownMat = mat(0xf8fafc, {
      roughness: 0.35,
      emissive: 0x94a3b8,
      emissiveIntensity: 0.35,
    }, materials);
    const hairMat = darkMat;

    const dress = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.96, 10), gownMat));
    dress.position.y = 0.52;
    body.add(dress);
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), gownMat));
    head.position.y = 1.12;
    body.add(head);
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.72, 0.44), hairMat);
    hair.position.set(-0.14, 0.92, 0);
    body.add(hair);
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.05, 6, 12), teamMat);
    ribbon.rotation.x = Math.PI / 2;
    ribbon.position.y = 0.76;
    body.add(ribbon);

    body.position.y = 1.55; // Elevated AIR LAYER!

    const shGeo = new THREE.CircleGeometry(0.44, 16);
    shGeo.rotateX(-Math.PI / 2);
    airShadow = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.38,
      }),
    );
    airShadow.position.y = 0.04;
    root.add(airShadow);
  } else if (cardId === 'C11') {
    // BOMBA — Malaysian Firefighter with Yellow Helmet & Water Nozzle
    baseRing.scale.setScalar(1.15);
    const suitMat = mat(0xb91c1c, { roughness: 0.45 }, materials);
    const torso = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.64, 10), suitMat));
    torso.position.y = 0.42;
    body.add(torso);
    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.32, 0.14, 10),
      mat(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 0.25 }, materials),
    );
    stripe.position.y = 0.32;
    body.add(stripe);
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skin));
    head.position.y = 0.88;
    body.add(head);
    const helmet = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), goldMat));
    helmet.scale.set(1.1, 0.7, 1.05);
    helmet.position.y = 1.04;
    body.add(helmet);
    const hose = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.66, 8),
      mat(0x38bdf8, { metalness: 0.5, roughness: 0.25 }, materials),
    );
    hose.rotation.z = Math.PI / 2;
    hose.position.set(0.42, 0.52, 0.22);
    body.add(hose);
    weapon = hose;
  } else if (cardId === 'C12') {
    // BOMOH — Mystic with Purple Robe & Glowing Orb Staff
    baseRing.scale.setScalar(1.05);
    const robeMat = mat(0x6b21a8, { roughness: 0.5 }, materials);
    const torso = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.78, 10), robeMat));
    torso.position.y = 0.42;
    body.add(torso);
    const head = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.23, 10, 8), skin));
    head.position.y = 0.94;
    body.add(head);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.34, 6), teamMat);
    hat.position.y = 1.2;
    body.add(hat);

    const staffGroup = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.15, 6),
      mat(0x78350f, {}, materials),
    );
    pole.position.y = 0.58;
    staffGroup.add(pole);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 10, 8),
      mat(0xc084fc, { emissive: 0xa855f7, emissiveIntensity: 1.0 }, materials),
    );
    orb.position.y = 1.22;
    staffGroup.add(orb);
    staffGroup.position.set(0.28, 0, 0.28);
    body.add(staffGroup);
    weapon = staffGroup;
  } else {
    // C16 MERIAM MELAKA — Brass Defensive Fortress Cannon
    baseRing.scale.setScalar(1.65);
    const woodMat = mat(0x78350f, { roughness: 0.7 }, materials);
    const brassMat = mat(0xd97706, { metalness: 0.75, roughness: 0.25 }, materials);

    const base = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.32, 0.76), woodMat));
    base.position.y = 0.26;
    body.add(base);
    for (const sz of [-0.42, 0.42]) {
      const wheel = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 12), darkMat));
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(0, 0.26, sz);
      body.add(wheel);
    }
    const barrel = shadow(
      new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.15, 12), brassMat),
    );
    barrel.rotation.z = Math.PI / 2 - 0.15;
    barrel.position.set(0.22, 0.64, 0);
    body.add(barrel);
    const banner = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.36, 0.36), teamMat);
    banner.position.set(-0.4, 0.68, 0);
    body.add(banner);
    weapon = barrel;
  }

  root.add(body);

  const frogMesh = createFrogMesh();
  root.add(frogMesh);

  return {
    root,
    body,
    weapon,
    parryRing,
    kebalDome,
    frogMesh,
    airShadow,
    materials,
  };
}

export function createTowerMesh(
  arenaId: LagendaArenaId,
  team: TeamSide,
  isIstana: boolean,
): { group: THREE.Group; crownCrystal: THREE.Mesh; turret: THREE.Object3D } {
  const group = new THREE.Group();
  const teamHex = team === 'p1' ? 0x2563eb : 0xdc2626;
  const trimHex = team === 'p1' ? 0x60a5fa : 0xf87171;

  const baseColor =
    arenaId === 'kota-a-famosa'
      ? 0x9a4c39
      : arenaId === 'pasar-malam'
        ? 0x334155
        : 0x92623a;

  const wallMat = new THREE.MeshStandardMaterial({
    color: baseColor,
    roughness: 0.7,
    metalness: 0.1,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: teamHex,
    roughness: 0.42,
    metalness: 0.2,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.3,
    metalness: 0.7,
    emissive: 0x92400e,
    emissiveIntensity: 0.2,
  });

  const s = isIstana ? 1.32 : 0.96;

  // Stone/Timber plinth
  const plinth = shadow(
    new THREE.Mesh(new THREE.BoxGeometry(1.6 * s, 0.45, 1.6 * s), wallMat),
  );
  plinth.position.y = 0.22;
  group.add(plinth);

  // Main Tower Keep
  const keep = shadow(
    new THREE.Mesh(new THREE.BoxGeometry(1.28 * s, 1.45 * s, 1.28 * s), wallMat),
  );
  keep.position.y = 0.45 + 0.72 * s;
  group.add(keep);

  // Glowing Malaysian arch windows
  const winMat = new THREE.MeshBasicMaterial({
    color: arenaId === 'pasar-malam' ? 0xfef08a : 0xffedd5,
  });
  const win = new THREE.Mesh(
    new THREE.BoxGeometry(1.34 * s, 0.35 * s, 0.42 * s),
    winMat,
  );
  win.position.y = 0.45 + 0.8 * s;
  group.add(win);

  // Team banner belt
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(1.36 * s, 0.24 * s, 1.36 * s),
    new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.4 }),
  );
  belt.position.y = 0.45 + 1.32 * s;
  group.add(belt);

  // Architectural roof style per arena
  const roofY = 0.45 + 1.45 * s;
  if (arenaId === 'kota-a-famosa') {
    // Fortress battlements
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        if (i === 0 && j === 0) continue;
        const merlon = shadow(
          new THREE.Mesh(new THREE.BoxGeometry(0.28 * s, 0.36 * s, 0.28 * s), wallMat),
        );
        merlon.position.set(i * 0.54 * s, roofY + 0.16 * s, j * 0.54 * s);
        group.add(merlon);
      }
    }
    const dome = shadow(
      new THREE.Mesh(new THREE.ConeGeometry(0.75 * s, 0.75 * s, 4), roofMat),
    );
    dome.rotation.y = Math.PI / 4;
    dome.position.y = roofY + 0.5 * s;
    group.add(dome);
  } else {
    // Tiered Malay Istana / Pagoda Bumbung Limas roof
    const roof1 = shadow(
      new THREE.Mesh(new THREE.ConeGeometry(1.18 * s, 0.75 * s, 4), roofMat),
    );
    roof1.rotation.y = Math.PI / 4;
    roof1.position.y = roofY + 0.36 * s;
    group.add(roof1);

    if (isIstana) {
      const roof2 = shadow(
        new THREE.Mesh(new THREE.ConeGeometry(0.76 * s, 0.68 * s, 4), goldMat),
      );
      roof2.rotation.y = Math.PI / 4;
      roof2.position.y = roofY + 0.92 * s;
      group.add(roof2);
    }
  }

  // Crown crystal / finial at peak
  const crownCrystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(isIstana ? 0.34 : 0.22, 0),
    goldMat,
  );
  crownCrystal.position.y = roofY + (isIstana ? 1.55 * s : 0.98 * s);
  group.add(crownCrystal);

  return { group, crownCrystal, turret: keep };
}
