import * as THREE from 'three';
import type { LagendaArenaId } from '@bilik-santai/shared';
import { ARENA_THEMES, LAGENDA_CARDS_BY_ID } from './lagendaData';
import {
  ARENA_H,
  ARENA_W,
  BOT_LANE_Y,
  RIVER_X,
  TOP_LANE_Y,
  type LagendaMatchState,
  type TeamSide,
} from './lagendaEngine';
import {
  createTowerMesh,
  createUnitRig,
  type UnitVisualRig,
} from './LagendaUnitMeshes';

const SCALE = 1 / 60; // 1920 -> 32 world X, 1080 -> 18 world Z

function wx(x: number): number {
  return (x - ARENA_W / 2) * SCALE;
}
function wz(y: number): number {
  return (y - ARENA_H / 2) * SCALE;
}
function wr(r: number): number {
  return r * SCALE;
}

interface TowerVisual {
  group: THREE.Group;
  crown: THREE.Mesh;
  baseY: number;
}

interface PreviewVisual {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerDisc: THREE.Mesh;
}

export class LagendaRoyaleScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private hudCanvas: HTMLCanvasElement;
  private hudCtx: CanvasRenderingContext2D;
  private arenaId: LagendaArenaId;

  private sunLight!: THREE.DirectionalLight;
  private ambientLight!: THREE.AmbientLight;
  private riverMesh!: THREE.Mesh;
  private rainPoints!: THREE.Points;
  private lanternLights: THREE.PointLight[] = [];

  private towerMeshes = new Map<string, TowerVisual>();
  private unitRigs = new Map<number, UnitVisualRig>();
  private projectileMeshes = new Map<number, THREE.Mesh>();
  private spellMeshes = new Map<number, THREE.Group>();
  private vfxMeshes = new Map<number, THREE.Group>();
  private previews: Record<TeamSide, PreviewVisual>;

  private baseCamPos = new THREE.Vector3(0, 19.6, 17.6);
  private projVec = new THREE.Vector3();
  private width = 1280;
  private height = 720;
  private disposed = false;

  constructor(container: HTMLElement, arenaId: LagendaArenaId) {
    this.container = container;
    this.arenaId = arenaId;
    this.width = Math.max(320, container.clientWidth);
    this.height = Math.max(240, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Crisp 2D overlay canvas for HP bars, status icons, and combat callouts
    this.hudCanvas = document.createElement('canvas');
    this.hudCanvas.width = this.width;
    this.hudCanvas.height = this.height;
    this.hudCanvas.style.position = 'absolute';
    this.hudCanvas.style.inset = '0';
    this.hudCanvas.style.width = '100%';
    this.hudCanvas.style.height = '100%';
    this.hudCanvas.style.pointerEvents = 'none';
    container.appendChild(this.hudCanvas);
    const ctx = this.hudCanvas.getContext('2d');
    if (!ctx) throw new Error('2D context unavailable');
    this.hudCtx = ctx;

    this.scene = new THREE.Scene();
    const theme = ARENA_THEMES[arenaId];
    this.scene.background = new THREE.Color(theme.skyTop);
    this.scene.fog = new THREE.FogExp2(theme.fogColor, 0.013);

    this.camera = new THREE.PerspectiveCamera(36, this.width / this.height, 0.5, 140);
    this.updateCameraFraming();

    this.buildLightsAndEnvironment(arenaId);
    this.buildRainSystem();

    this.previews = {
      p1: this.createPreviewVisual(0x38bdf8),
      p2: this.createPreviewVisual(0xf87171),
    };
    this.scene.add(this.previews.p1.group);
    this.scene.add(this.previews.p2.group);

    window.addEventListener('resize', this.handleResize);
  }

  private createPreviewVisual(color: number): PreviewVisual {
    const group = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.84, 1.0, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const outerRing = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
      }),
    );
    outerRing.position.y = 0.09;
    group.add(outerRing);

    const discGeo = new THREE.CircleGeometry(0.84, 28);
    discGeo.rotateX(-Math.PI / 2);
    const innerDisc = new THREE.Mesh(
      discGeo,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
      }),
    );
    innerDisc.position.y = 0.08;
    group.add(innerDisc);

    group.visible = false;
    return { group, outerRing, innerDisc };
  }

  private buildLightsAndEnvironment(arenaId: LagendaArenaId) {
    const theme = ARENA_THEMES[arenaId];

    this.ambientLight = new THREE.AmbientLight(theme.ambientLight, 0.72);
    this.scene.add(this.ambientLight);

    const hemi = new THREE.HemisphereLight(theme.skyBottom, theme.groundColor, 0.52);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(theme.sunColor, theme.sunIntensity);
    this.sunLight.position.set(-12, 24, 14);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -20;
    this.sunLight.shadow.camera.right = 20;
    this.sunLight.shadow.camera.top = 13;
    this.sunLight.shadow.camera.bottom = -13;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 55;
    this.scene.add(this.sunLight);

    // Main diorama island slab
    const island = new THREE.Mesh(
      new THREE.BoxGeometry(34.5, 1.2, 20.2),
      new THREE.MeshStandardMaterial({
        color: theme.groundColor,
        roughness: 0.85,
      }),
    );
    island.position.y = -0.6;
    island.receiveShadow = true;
    this.scene.add(island);

    // Side cliff skirt
    const skirt = new THREE.Mesh(
      new THREE.BoxGeometry(35.2, 2.2, 20.8),
      new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.95 }),
    );
    skirt.position.y = -2.2;
    this.scene.add(skirt);

    // Two horizontal marching lanes (Top & Bottom)
    const laneMat = new THREE.MeshStandardMaterial({
      color: theme.laneColor,
      roughness: 0.82,
    });
    for (const ly of [TOP_LANE_Y, BOT_LANE_Y]) {
      const lane = new THREE.Mesh(new THREE.BoxGeometry(27.5, 0.06, 2.35), laneMat);
      lane.position.set(0, 0.01, wz(ly));
      lane.receiveShadow = true;
      this.scene.add(lane);
    }

    // Connecting cross paths near each Istana
    for (const cx of [280, 1640]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 9.2), laneMat);
      cross.position.set(wx(cx), 0.01, 0);
      cross.receiveShadow = true;
      this.scene.add(cross);
    }

    // Team territory faint ground borders
    const p1Floor = new THREE.Mesh(
      new THREE.PlaneGeometry(13.2, 16.5),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.05,
      }),
    );
    p1Floor.rotation.x = -Math.PI / 2;
    p1Floor.position.set(-7.8, 0.045, 0);
    this.scene.add(p1Floor);

    const p2Floor = new THREE.Mesh(
      new THREE.PlaneGeometry(13.2, 16.5),
      new THREE.MeshBasicMaterial({
        color: 0xf87171,
        transparent: true,
        opacity: 0.05,
      }),
    );
    p2Floor.rotation.x = -Math.PI / 2;
    p2Floor.position.set(7.8, 0.045, 0);
    this.scene.add(p2Floor);

    // Central River trench + water surface
    const riverMat = new THREE.MeshStandardMaterial({
      color: theme.riverColor,
      roughness: 0.16,
      metalness: 0.35,
      transparent: true,
      opacity: 0.92,
    });
    this.riverMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 20.3), riverMat);
    this.riverMesh.position.set(wx(RIVER_X), -0.02, 0);
    this.riverMesh.receiveShadow = true;
    this.scene.add(this.riverMesh);

    // Twin Bridges across river
    const bridgeMat = new THREE.MeshStandardMaterial({
      color: theme.bridgeColor,
      roughness: 0.72,
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
    for (const by of [TOP_LANE_Y, BOT_LANE_Y]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.24, 2.6), bridgeMat);
      deck.position.set(wx(RIVER_X), 0.08, wz(by));
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.scene.add(deck);

      for (const sx of [-1.15, 1.15]) {
        for (const sz of [-1.22, 1.22]) {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.09, 0.65, 6),
            postMat,
          );
          post.position.set(wx(RIVER_X) + sx, 0.38, wz(by) + sz);
          post.castShadow = true;
          this.scene.add(post);
        }
      }
    }

    // Arena-specific Malaysian 3D Scenery Props around perimeter
    if (arenaId === 'kampung-nelayan') {
      this.addKampungProps();
    } else if (arenaId === 'pasar-malam') {
      this.addPasarMalamProps();
    } else {
      this.addKotaAFamosaProps();
    }
  }

  private addPalmTree(x: number, z: number, scale = 1) {
    const tree = new THREE.Group();
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 });
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11 * scale, 0.19 * scale, 2.4 * scale, 7),
      trunkMat,
    );
    trunk.position.y = 1.2 * scale;
    trunk.rotation.z = 0.12;
    trunk.castShadow = true;
    tree.add(trunk);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const frond = new THREE.Mesh(
        new THREE.ConeGeometry(0.28 * scale, 1.45 * scale, 4),
        leafMat,
      );
      frond.position.set(
        Math.cos(ang) * 0.55 * scale + 0.14 * scale,
        2.35 * scale,
        Math.sin(ang) * 0.55 * scale,
      );
      frond.rotation.z = -Math.cos(ang) * 1.15;
      frond.rotation.x = Math.sin(ang) * 1.15;
      frond.castShadow = true;
      tree.add(frond);
    }
    tree.position.set(x, 0, z);
    this.scene.add(tree);
  }

  private addKampungProps() {
    const spots: Array<[number, number, number]> = [
      [-14.5, -8.2, 1.15],
      [-9.5, -8.6, 0.95],
      [-3.4, -8.4, 1.1],
      [3.8, -8.5, 1.0],
      [10.2, -8.6, 1.15],
      [14.8, -8.1, 1.0],
      [-14.2, 8.2, 1.0],
      [14.4, 8.1, 1.05],
    ];
    for (const [x, z, s] of spots) this.addPalmTree(x, z, s);

    // Traditional wooden stilt huts on top-left & top-right edge
    const wood = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.85 });
    const roof = new THREE.MeshStandardMaterial({ color: 0x713f12, roughness: 0.75 });
    for (const hx of [-6.6, 6.8]) {
      const hut = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.2, 1.4), wood);
      body.position.y = 0.9;
      body.castShadow = true;
      hut.add(body);
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.95, 4), roof);
      top.rotation.y = Math.PI / 4;
      top.position.y = 1.95;
      top.castShadow = true;
      hut.add(top);
      hut.position.set(hx, 0, -8.7);
      this.scene.add(hut);
    }
  }

  private addPasarMalamProps() {
    const canopyColors = [0xef4444, 0xf59e0b, 0x06b6d4, 0xec4899, 0x22c55e];
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5 });

    // Glowing hawker stalls along top border
    [-12.5, -7.8, -3.5, 3.5, 7.8, 12.5].forEach((sx, idx) => {
      const stall = new THREE.Group();
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.22, 1.7),
        new THREE.MeshStandardMaterial({
          color: canopyColors[idx % canopyColors.length],
          roughness: 0.45,
        }),
      );
      canopy.position.y = 1.65;
      canopy.castShadow = true;
      stall.add(canopy);
      const counter = new THREE.Mesh(
        new THREE.BoxGeometry(2.3, 0.72, 1.1),
        new THREE.MeshStandardMaterial({ color: 0x475569 }),
      );
      counter.position.y = 0.36;
      stall.add(counter);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      bulb.position.y = 1.45;
      stall.add(bulb);

      stall.position.set(sx, 0, -8.45);
      this.scene.add(stall);
    });

    // Warm golden street lamps illuminating Pasar Malam
    for (const lx of [-10, 0, 10]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 6), poleMat);
      pole.position.set(lx, 1.7, -7.2);
      this.scene.add(pole);

      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfde047 }),
      );
      lantern.position.set(lx, 3.4, -7.2);
      this.scene.add(lantern);

      const pt = new THREE.PointLight(0xfbbf24, 2.6, 15);
      pt.position.set(lx, 3.4, -6.2);
      this.scene.add(pt);
      this.lanternLights.push(pt);
    }
  }

  private addKotaAFamosaProps() {
    const laterite = new THREE.MeshStandardMaterial({ color: 0x8c3f32, roughness: 0.85 });
    const moss = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.8 });

    // Red fortress rampart wall segments along North & South borders
    for (const bz of [-8.8, 8.8]) {
      for (const bx of [-12, -6, 6, 12]) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.5, 0.9), laterite);
        wall.position.set(bx, 0.75, bz);
        wall.castShadow = true;
        wall.receiveShadow = true;
        this.scene.add(wall);
      }
    }
    // Iconic Porta de Santiago arch centerpiece on North border
    const arch = new THREE.Group();
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.8, 1.1), laterite);
    pillarL.position.set(-1.1, 1.4, 0);
    const pillarR = pillarL.clone();
    pillarR.position.x = 1.1;
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.95, 1.2), laterite);
    lintel.position.y = 2.95;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 1.1), moss);
    cap.position.y = 3.55;
    arch.add(pillarL, pillarR, lintel, cap);
    arch.position.set(0, 0, -8.8);
    this.scene.add(arch);
  }

  private buildRainSystem() {
    const count = 420;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 36;
      pos[i * 3 + 1] = Math.random() * 14 + 0.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 20;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbae6fd,
      size: 0.16,
      transparent: true,
      opacity: 0.78,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  private updateCameraFraming() {
    const aspect = Math.max(0.75, this.width / Math.max(1, this.height));
    // Ensure full 34-unit horizontal arena (including both Istana towers) fits any viewport aspect
    const zoomOut = aspect < 1.72 ? 1.72 / aspect : 1.0;
    this.baseCamPos.set(0, 19.6 * zoomOut, 17.6 * zoomOut);
    this.camera.aspect = aspect;
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(0, 0, 0.5);
    this.camera.updateProjectionMatrix();
  }

  private handleResize = () => {
    if (this.disposed) return;
    this.width = Math.max(320, this.container.clientWidth);
    this.height = Math.max(240, this.container.clientHeight);
    this.updateCameraFraming();
    this.renderer.setSize(this.width, this.height);
    this.hudCanvas.width = this.width;
    this.hudCanvas.height = this.height;
  };

  public syncAndRender(state: LagendaMatchState) {
    if (this.disposed) return;

    // 1. Camera shake + lightning sky flash
    const shake = state.screenShake * 0.025;
    this.camera.position.set(
      this.baseCamPos.x + (Math.random() - 0.5) * shake,
      this.baseCamPos.y + (Math.random() - 0.5) * shake,
      this.baseCamPos.z + (Math.random() - 0.5) * shake,
    );
    this.camera.lookAt(0, 0, 0.5);

    const theme = ARENA_THEMES[this.arenaId];
    if (state.lightningFlash > 0) {
      this.sunLight.intensity = theme.sunIntensity + 2.2;
      this.scene.background = new THREE.Color(0x93c5fd);
    } else if (state.musim === 'hujan-lebat') {
      this.sunLight.intensity = theme.sunIntensity * 0.65;
      this.scene.background = new THREE.Color(0x0f172a);
    } else {
      this.sunLight.intensity = theme.sunIntensity;
      this.scene.background = new THREE.Color(theme.skyTop);
    }

    // Animate rain during Hujan Lebat
    this.rainPoints.visible = state.musim === 'hujan-lebat';
    if (this.rainPoints.visible) {
      const attr = this.rainPoints.geometry.getAttribute(
        'position',
      ) as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - 0.52;
        let x = attr.getX(i) - 0.08;
        if (y < 0.1) {
          y = 14.5;
          x = (Math.random() - 0.5) * 36;
        }
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }

    // Subtle river shimmer
    this.riverMesh.position.y = -0.02 + Math.sin(state.frame * 0.07) * 0.025;

    // 2. Sync Towers
    for (const t of state.towers) {
      let tv = this.towerMeshes.get(t.id);
      if (!tv) {
        const built = createTowerMesh(this.arenaId, t.team, t.kind === 'istana');
        built.group.position.set(wx(t.x), 0, wz(t.y));
        this.scene.add(built.group);
        tv = { group: built.group, crown: built.crownCrystal, baseY: 0 };
        this.towerMeshes.set(t.id, tv);
      }
      tv.group.visible = t.alive;
      if (t.alive) {
        tv.crown.rotation.y += 0.035;
        tv.crown.position.y += Math.sin(state.frame * 0.09) * 0.004;
        const wobble = t.hitFlash > 0 ? Math.sin(state.frame * 1.4) * 0.08 : 0;
        tv.group.rotation.z = wobble;
      }
    }

    // 3. Sync Units
    const aliveUids = new Set<number>();
    for (const u of state.units) {
      aliveUids.add(u.uid);
      let rig = this.unitRigs.get(u.uid);
      if (!rig) {
        rig = createUnitRig(u.cardId, u.team);
        this.scene.add(rig.root);
        this.unitRigs.set(u.uid, rig);
      }

      const jumpArc =
        u.jumpFrames > 0 ? Math.sin((u.jumpFrames / 24) * Math.PI) * 2.1 : 0;
      rig.root.position.set(wx(u.x), jumpArc, wz(u.y));
      rig.root.rotation.y = u.facing >= 0 ? 0 : Math.PI;

      // Frog Hex visibility toggle
      const isFrog = u.frogFrames > 0;
      rig.body.visible = !isFrog;
      rig.frogMesh.visible = isFrog;
      if (isFrog) {
        rig.frogMesh.position.y = Math.abs(Math.sin(u.animPhase * 2)) * 0.42;
      } else {
        // Walk bob & attack swing
        const bob = u.layer === 'air' ? Math.sin(state.frame * 0.1 + u.uid) * 0.18 : Math.abs(Math.sin(u.animPhase)) * 0.12;
        rig.body.position.y = (u.layer === 'air' ? 1.55 : 0) + bob;
        if (u.cardId === 'C02') {
          rig.body.rotation.z = u.jumpFrames > 0 ? 0.52 : 0;
        } else {
          rig.body.rotation.z = u.attackSwing * -0.28;
        }
        if (rig.weapon) {
          rig.weapon.rotation.z = u.attackSwing * -0.9;
        }
      }

      if (rig.parryRing) {
        rig.parryRing.visible = u.parryReady && !isFrog;
        rig.parryRing.rotation.z += 0.06;
      }
      if (rig.kebalDome) {
        rig.kebalDome.visible = u.kebalFrames > 0;
        rig.kebalDome.rotation.y += 0.08;
      }

      // Stealth / Hit flash / Basah tint
      for (const m of rig.materials) {
        if (u.cardId === 'C07') {
          m.transparent = u.stealthed;
          m.opacity = u.stealthed ? 0.34 : 0.96;
        }
        if (u.hitFlash > 0) {
          m.emissive.setHex(0xffffff);
          m.emissiveIntensity = 0.55;
        } else if (u.basahFrames > 0) {
          m.emissive.setHex(0x0ea5e9);
          m.emissiveIntensity = 0.32;
        } else if (u.bisaStacks > 0) {
          m.emissive.setHex(0x22c55e);
          m.emissiveIntensity = 0.3;
        } else {
          m.emissiveIntensity = 0;
        }
      }
    }

    // Remove dead unit rigs
    for (const [uid, rig] of this.unitRigs) {
      if (!aliveUids.has(uid)) {
        this.scene.remove(rig.root);
        this.unitRigs.delete(uid);
      }
    }

    // 4. Sync Active Spells (Teh Tarik, falling Durian, Ribut Petir telegraph)
    const aliveSpells = new Set<number>();
    for (const sp of state.spells) {
      aliveSpells.add(sp.id);
      let grp = this.spellMeshes.get(sp.id);
      if (!grp) {
        grp = new THREE.Group();
        const rad = wr(sp.radius);
        const ringGeo = new THREE.RingGeometry(rad * 0.88, rad, 32);
        ringGeo.rotateX(-Math.PI / 2);
        const color =
          sp.cardId === 'C13'
            ? 0xf59e0b
            : sp.cardId === 'C15'
              ? 0x38bdf8
              : 0x84cc16;
        const ring = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.78,
            side: THREE.DoubleSide,
          }),
        );
        ring.position.y = 0.08;
        grp.add(ring);

        const discGeo = new THREE.CircleGeometry(rad * 0.88, 28);
        discGeo.rotateX(-Math.PI / 2);
        const disc = new THREE.Mesh(
          discGeo,
          new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: sp.cardId === 'C13' ? 0.24 : 0.16,
            side: THREE.DoubleSide,
          }),
        );
        disc.position.y = 0.07;
        grp.add(disc);

        if (sp.cardId === 'C14' || sp.cardId === 'MUSIM_DURIAN') {
          const durian = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.68, 0),
            new THREE.MeshStandardMaterial({
              color: 0x65a30d,
              roughness: 0.55,
              emissive: 0x365314,
              emissiveIntensity: 0.3,
            }),
          );
          durian.name = 'durianBall';
          durian.castShadow = true;
          grp.add(durian);
        }

        grp.position.set(wx(sp.x), 0, wz(sp.y));
        this.scene.add(grp);
        this.spellMeshes.set(sp.id, grp);
      }
      const progress = 1 - sp.timer / Math.max(1, sp.maxTimer);
      grp.rotation.y += sp.cardId === 'C13' ? 0.04 : 0.01;
      const durian = grp.getObjectByName('durianBall');
      if (durian) {
        durian.position.y = Math.max(0.45, (1 - progress * progress) * 11);
        durian.rotation.x += 0.18;
      }
    }
    for (const [id, grp] of this.spellMeshes) {
      if (!aliveSpells.has(id)) {
        this.scene.remove(grp);
        this.spellMeshes.delete(id);
      }
    }

    // 5. Sync Projectiles
    const aliveProj = new Set<number>();
    for (const p of state.projectiles) {
      aliveProj.add(p.id);
      let mesh = this.projectileMeshes.get(p.id);
      if (!mesh) {
        const size = p.kind === 'cannon' ? 0.2 : p.kind === 'orb' ? 0.22 : 0.13;
        mesh = new THREE.Mesh(
          new THREE.SphereGeometry(size, 8, 8),
          new THREE.MeshBasicMaterial({ color: p.color }),
        );
        this.scene.add(mesh);
        this.projectileMeshes.set(p.id, mesh);
      }
      mesh.position.set(wx(p.x), 0.95, wz(p.y));
    }
    for (const [id, mesh] of this.projectileMeshes) {
      if (!aliveProj.has(id)) {
        this.scene.remove(mesh);
        this.projectileMeshes.delete(id);
      }
    }

    // 6. Sync 3D Burst VFX (lightning pillars, shockwave rings, water jets)
    const aliveVfx = new Set<number>();
    for (const v of state.vfx) {
      if (v.kind === 'text') continue;
      aliveVfx.add(v.id);
      let grp = this.vfxMeshes.get(v.id);
      if (!grp) {
        grp = new THREE.Group();
        const col = new THREE.Color(v.color || '#FFFFFF').getHex();
        if (v.kind === 'lightning') {
          const bolt = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.34, 14, 6),
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.92,
            }),
          );
          bolt.position.y = 7;
          grp.add(bolt);
        } else if (v.kind === 'water-jet' && v.tx !== undefined && v.ty !== undefined) {
          const dx = wx(v.tx) - wx(v.x);
          const dz = wz(v.ty) - wz(v.y);
          const len = Math.max(0.4, Math.hypot(dx, dz));
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.26, len, 8),
            new THREE.MeshBasicMaterial({
              color: 0x38bdf8,
              transparent: true,
              opacity: 0.72,
            }),
          );
          beam.rotation.z = Math.PI / 2;
          beam.rotation.y = -Math.atan2(dz, dx);
          beam.position.set(dx / 2, 0.65, dz / 2);
          grp.add(beam);
        } else {
          const r = wr(v.radius ?? 60);
          const geo = new THREE.RingGeometry(r * 0.72, r, 24);
          geo.rotateX(-Math.PI / 2);
          const ring = new THREE.Mesh(
            geo,
            new THREE.MeshBasicMaterial({
              color: col,
              transparent: true,
              opacity: 0.85,
              side: THREE.DoubleSide,
            }),
          );
          ring.position.y = 0.14;
          grp.add(ring);
        }
        grp.position.set(wx(v.x), 0, wz(v.y));
        this.scene.add(grp);
        this.vfxMeshes.set(v.id, grp);
      }
      const life = v.ttl / Math.max(1, v.maxTtl);
      if (v.kind !== 'water-jet' && v.kind !== 'lightning') {
        const s = 0.55 + (1 - life) * 0.7;
        grp.scale.set(s, 1, s);
      }
      grp.traverse((child) => {
        if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) {
          child.material.opacity = life * 0.85;
        }
      });
    }
    for (const [id, grp] of this.vfxMeshes) {
      if (!aliveVfx.has(id)) {
        this.scene.remove(grp);
        this.vfxMeshes.delete(id);
      }
    }

    // 7. Sync Live Phone 3D Placement Preview Rings
    for (const side of ['p1', 'p2'] as const) {
      const pv = state.previews[side];
      const vis = this.previews[side];
      if (!pv || state.frame - pv.updatedAt > 90) {
        vis.group.visible = false;
      } else {
        vis.group.visible = true;
        const card = LAGENDA_CARDS_BY_ID[pv.cardId];
        const rad = card && card.layer === 'spell' ? wr(card.radius) : 0.95;
        const pulse = 1 + Math.sin(state.frame * 0.22) * 0.06;
        vis.group.position.set(wx(pv.x), 0, wz(pv.y));
        vis.group.scale.set(rad * pulse, 1, rad * pulse);
        const col = pv.valid ? (side === 'p1' ? 0x38bdf8 : 0xf87171) : 0x94a3b8;
        (vis.outerRing.material as THREE.MeshBasicMaterial).color.setHex(col);
        (vis.innerDisc.material as THREE.MeshBasicMaterial).color.setHex(col);
      }
    }

    // Render 3D scene
    this.renderer.render(this.scene, this.camera);

    // 8. Render crisp 2D projected HP bars & combat callouts
    this.renderHudOverlay(state);
  }

  private projectToScreen(x: number, y: number, worldY: number): { sx: number; sy: number } {
    this.projVec.set(wx(x), worldY, wz(y));
    this.projVec.project(this.camera);
    return {
      sx: (this.projVec.x * 0.5 + 0.5) * this.width,
      sy: (-this.projVec.y * 0.5 + 0.5) * this.height,
    };
  }

  private renderHudOverlay(state: LagendaMatchState) {
    const ctx = this.hudCtx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Tower HP Bars
    for (const t of state.towers) {
      if (!t.alive) continue;
      const p = this.projectToScreen(t.x, t.y, t.kind === 'istana' ? 3.9 : 2.8);
      const bw = t.kind === 'istana' ? 88 : 66;
      const bh = 10;
      const pct = Math.max(0, t.hp / t.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(p.sx - bw / 2 - 2, p.sy - bh / 2 - 2, bw + 4, bh + 4);
      ctx.fillStyle = t.team === 'p1' ? '#38BDF8' : '#EF4444';
      ctx.fillRect(p.sx - bw / 2, p.sy - bh / 2, bw * pct, bh);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(Math.ceil(t.hp).toString(), p.sx, p.sy - 9);
    }

    // Unit HP Bars & Status Badges
    for (const u of state.units) {
      if (!u.alive) continue;
      const elev = u.layer === 'air' ? 3.2 : u.cardId === 'C03' || u.cardId === 'C04' ? 2.4 : 1.7;
      const p = this.projectToScreen(u.x, u.y, elev);
      const bw = u.maxHp >= 1500 ? 48 : 34;
      const bh = 5;
      const pct = Math.max(0, u.hp / u.maxHp);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(p.sx - bw / 2 - 1, p.sy - bh / 2 - 1, bw + 2, bh + 2);
      ctx.fillStyle = u.team === 'p1' ? '#38BDF8' : '#F87171';
      ctx.fillRect(p.sx - bw / 2, p.sy - bh / 2, bw * pct, bh);

      const icons: string[] = [];
      if (u.kebalFrames > 0) icons.push('🛡️');
      if (u.frogFrames > 0) icons.push('🐸');
      if (u.basahFrames > 0) icons.push('💧');
      if (u.bisaStacks > 0) icons.push('☠️');
      if (u.stunFrames > 0) icons.push('⚡');
      if (icons.length > 0) {
        ctx.font = '12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(icons.join(''), p.sx, p.sy - 7);
      }
    }

    // Floating Combat Callouts
    ctx.textAlign = 'center';
    for (const v of state.vfx) {
      if (!v.label) continue;
      const life = v.ttl / Math.max(1, v.maxTtl);
      const p = this.projectToScreen(v.x, v.y, 2.2 + (1 - life) * 1.4);
      ctx.save();
      ctx.globalAlpha = Math.min(1, life * 1.4);
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.lineWidth = 4;
      ctx.strokeText(v.label, p.sx, p.sy);
      ctx.fillStyle = v.color || '#FDE047';
      ctx.fillText(v.label, p.sx, p.sy);
      ctx.restore();
    }
  }

  public dispose() {
    this.disposed = true;
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    if (this.hudCanvas.parentElement === this.container) {
      this.container.removeChild(this.hudCanvas);
    }
  }
}
