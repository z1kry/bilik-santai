import * as THREE from 'three';
import {
  getDonkeyCardBackTexture,
  getDonkeyCardTexture,
} from './donkeyCardArt';
import type { DonkeyEngineState } from './donkeyEngine';
import { getVictimNudgedIndex } from './donkeyEngine';

export interface SeatScreenAnchor {
  playerId: string;
  x: number; // 0..1 viewport ratio
  y: number; // 0..1 viewport ratio
}

interface FlyingCardAnim {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startRot: THREE.Euler;
  endRot: THREE.Euler;
  arcHeight: number;
  startTime: number;
  duration: number;
  keepOnPile: boolean;
}

interface SparkleParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  bornAt: number;
  life: number;
}

const TABLE_RADIUS = 5.9;
const SEAT_RADIUS = 4.35;
const CARD_W = 0.72;
const CARD_H = 1.03;
const CARD_THICK = 0.018;

function createFeltTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    30,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, '#146C43');
  grad.addColorStop(0.65, '#0F5132');
  grad.addColorStop(1, '#083320');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle felt weave noise
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let i = 0; i < 3200; i++) {
    ctx.fillRect(
      Math.random() * size,
      Math.random() * size,
      2,
      2,
    );
  }

  // Vintage gold parlor rings on felt
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class DonkeyTable3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rafId = 0;
  private disposed = false;

  private cardGeo: THREE.BoxGeometry;
  private cardBackMat: THREE.MeshStandardMaterial;
  private cardEdgeMat: THREE.MeshStandardMaterial;
  private faceMatCache = new Map<string, THREE.MeshStandardMaterial>();

  private seatAngles = new Map<string, number>();
  private seatHandsGroup = new Map<string, THREE.Group>();
  private seatRingMeshes = new Map<string, THREE.Mesh>();
  private seatShuffleUntil = new Map<string, number>();
  private seatCardMeshes = new Map<string, THREE.Mesh[]>();

  private hoverPointerGroup: THREE.Group;
  private hoverTargetPos = new THREE.Vector3(0, 1.8, 0);
  private hoverVisible = false;

  private discardGroup: THREE.Group;
  private discardStackMeshes: THREE.Mesh[] = [];
  private flyingAnims: FlyingCardAnim[] = [];
  private sparkles: SparkleParticle[] = [];

  private donkeyHeroCard: THREE.Mesh | null = null;
  private donkeyRevealStart = 0;

  private camAngle = Math.PI / 2;
  private targetCamAngle = Math.PI / 2;
  private camRadius = 10.6;
  private targetCamRadius = 10.6;
  private camHeight = 7.4;
  private targetCamHeight = 7.4;
  private camLookTarget = new THREE.Vector3(0, 0.25, 0);
  private targetLookAt = new THREE.Vector3(0, 0.25, 0);

  private latestState: DonkeyEngineState | null = null;
  private onAnchors?: (anchors: SeatScreenAnchor[]) => void;
  private lastAnchorEmit = 0;

  constructor(
    container: HTMLElement,
    onAnchors?: (anchors: SeatScreenAnchor[]) => void,
  ) {
    this.container = container;
    this.onAnchors = onAnchors;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0E1614');
    this.scene.fog = new THREE.Fog('#0E1614', 17, 32);

    const w = Math.max(container.clientWidth, 640);
    const h = Math.max(container.clientHeight, 360);
    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 60);
    this.camera.position.set(0, 7.4, 10.6);
    this.camera.lookAt(0, 0.25, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    container.appendChild(this.renderer.domElement);

    // Warm parlor lighting
    const hemi = new THREE.HemisphereLight('#FFF7ED', '#062016', 0.85);
    this.scene.add(hemi);

    const overhead = new THREE.SpotLight('#FFFBEB', 85, 28, Math.PI / 3.1, 0.5, 1.3);
    overhead.position.set(0, 12.5, 1.5);
    overhead.castShadow = true;
    overhead.shadow.mapSize.set(1024, 1024);
    overhead.shadow.bias = -0.0004;
    this.scene.add(overhead);

    const warmRim = new THREE.PointLight('#F59E0B', 22, 22, 1.5);
    warmRim.position.set(-7, 5, -6);
    this.scene.add(warmRim);

    const coolRim = new THREE.PointLight('#38BDF8', 12, 22, 1.6);
    coolRim.position.set(7, 4.5, 6);
    this.scene.add(coolRim);

    // Table construction: walnut outer rim, brass trim ring, emerald felt surface
    const feltGeo = new THREE.CylinderGeometry(TABLE_RADIUS, TABLE_RADIUS, 0.36, 64);
    const feltMat = new THREE.MeshStandardMaterial({
      map: createFeltTexture(),
      roughness: 0.9,
      metalness: 0.04,
    });
    const feltMesh = new THREE.Mesh(feltGeo, feltMat);
    feltMesh.position.y = -0.18;
    feltMesh.receiveShadow = true;
    this.scene.add(feltMesh);

    const woodRimGeo = new THREE.TorusGeometry(TABLE_RADIUS + 0.18, 0.32, 20, 72);
    const woodRimMat = new THREE.MeshStandardMaterial({
      color: '#4A2511',
      roughness: 0.42,
      metalness: 0.1,
    });
    const woodRim = new THREE.Mesh(woodRimGeo, woodRimMat);
    woodRim.rotation.x = Math.PI / 2;
    woodRim.position.y = 0.02;
    woodRim.receiveShadow = true;
    woodRim.castShadow = true;
    this.scene.add(woodRim);

    const brassTrimGeo = new THREE.TorusGeometry(TABLE_RADIUS - 0.06, 0.055, 12, 72);
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#EAB308',
      roughness: 0.28,
      metalness: 0.85,
    });
    const brassTrim = new THREE.Mesh(brassTrimGeo, brassMat);
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.03;
    this.scene.add(brassTrim);

    // Shared card geometry & materials
    this.cardGeo = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_THICK);
    this.cardBackMat = new THREE.MeshStandardMaterial({
      map: getDonkeyCardBackTexture(),
      roughness: 0.42,
      metalness: 0.06,
    });
    this.cardEdgeMat = new THREE.MeshStandardMaterial({
      color: '#F5EFE2',
      roughness: 0.7,
    });

    // Center discard pile group
    this.discardGroup = new THREE.Group();
    this.scene.add(this.discardGroup);

    // Floating 3D Picker Hover Pointer
    this.hoverPointerGroup = new THREE.Group();
    const coneMat = new THREE.MeshStandardMaterial({
      color: '#FACC15',
      emissive: '#F59E0B',
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.4,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.44, 16), coneMat);
    cone.rotation.x = Math.PI; // point down
    cone.position.y = 0.22;
    this.hoverPointerGroup.add(cone);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.035, 10, 24),
      coneMat,
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.46;
    this.hoverPointerGroup.add(halo);
    this.hoverPointerGroup.visible = false;
    this.scene.add(this.hoverPointerGroup);

    window.addEventListener('resize', this.handleResize);
    this.animate();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private getFaceMaterial(animalId: string): THREE.MeshStandardMaterial {
    let mat = this.faceMatCache.get(animalId);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        map: getDonkeyCardTexture(animalId),
        roughness: 0.38,
        metalness: 0.05,
      });
      this.faceMatCache.set(animalId, mat);
    }
    return mat;
  }

  private createCardMesh(animalId?: string): THREE.Mesh {
    const faceMat = animalId
      ? this.getFaceMaterial(animalId)
      : this.cardBackMat;
    const mats = [
      this.cardEdgeMat,
      this.cardEdgeMat,
      this.cardEdgeMat,
      this.cardEdgeMat,
      faceMat, // +Z face
      this.cardBackMat, // -Z back
    ];
    const mesh = new THREE.Mesh(this.cardGeo, mats);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  private ensureSeats(state: DonkeyEngineState) {
    if (this.seatAngles.size === state.seats.length) return;

    // Clear old seats if count changed
    for (const g of this.seatHandsGroup.values()) this.scene.remove(g);
    for (const r of this.seatRingMeshes.values()) this.scene.remove(r);
    this.seatAngles.clear();
    this.seatHandsGroup.clear();
    this.seatRingMeshes.clear();
    this.seatCardMeshes.clear();

    const n = state.seats.length;
    state.seats.forEach((seat, idx) => {
      // Clockwise around the table starting at bottom-front (+PI/2)
      const angle = Math.PI / 2 + (idx / n) * Math.PI * 2;
      this.seatAngles.set(seat.playerId, angle);

      const handGroup = new THREE.Group();
      handGroup.position.set(
        Math.cos(angle) * SEAT_RADIUS,
        0.04,
        Math.sin(angle) * SEAT_RADIUS,
      );
      // Face toward the center of the table
      handGroup.lookAt(0, 0.04, 0);
      this.scene.add(handGroup);
      this.seatHandsGroup.set(seat.playerId, handGroup);
      this.seatCardMeshes.set(seat.playerId, []);

      // Glowing seat coaster halo
      const ringGeo = new THREE.RingGeometry(0.76, 0.94, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: seat.color,
        transparent: true,
        opacity: 0.38,
        side: THREE.DoubleSide,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(
        Math.cos(angle) * (SEAT_RADIUS + 0.32),
        0.015,
        Math.sin(angle) * (SEAT_RADIUS + 0.32),
      );
      this.scene.add(ring);
      this.seatRingMeshes.set(seat.playerId, ring);
    });
  }

  syncState(state: DonkeyEngineState) {
    this.latestState = state;
    this.ensureSeats(state);

    const nudgedIdx = getVictimNudgedIndex(state);

    // Update each seat's fanned card mesh count & ring color
    for (const seat of state.seats) {
      const handGroup = this.seatHandsGroup.get(seat.playerId);
      const meshes = this.seatCardMeshes.get(seat.playerId);
      if (!handGroup || !meshes) continue;

      const desired = seat.hand.length;
      while (meshes.length < desired) {
        // Seat fans always show ornate backs to TV camera for privacy!
        const m = this.createCardMesh();
        handGroup.add(m);
        meshes.push(m);
      }
      while (meshes.length > desired) {
        const removed = meshes.pop()!;
        handGroup.remove(removed);
      }

      // Ring color based on role
      const ring = this.seatRingMeshes.get(seat.playerId);
      if (ring) {
        const mat = ring.material as THREE.MeshBasicMaterial;
        if (state.donkeyLoserId === seat.playerId) {
          mat.color.set('#EF4444');
          mat.opacity = 0.92;
        } else if (seat.escapedRank !== null) {
          mat.color.set('#22C55E');
          mat.opacity = 0.65;
        } else if (
          state.phase === 'picking' &&
          state.victimId === seat.playerId
        ) {
          mat.color.set('#F97316');
          mat.opacity = 0.9;
        } else if (
          (state.phase === 'picking' || state.phase === 'slam-pair') &&
          state.pickerId === seat.playerId
        ) {
          mat.color.set('#FACC15');
          mat.opacity = 0.92;
        } else {
          mat.color.set(seat.color);
          mat.opacity = 0.25;
        }
      }
    }

    // Update camera target angle to frame active Victim & Picker nicely
    if (state.phase === 'reveal-donkey' && state.donkeyLoserId) {
      const loserAngle = this.seatAngles.get(state.donkeyLoserId) ?? Math.PI / 2;
      this.targetCamAngle = loserAngle;
      this.targetCamRadius = 7.4;
      this.targetCamHeight = 4.6;
      this.targetLookAt.set(0, 1.35, 0);
    } else if (state.phase === 'picking' || state.phase === 'slam-pair') {
      const vAngle = this.seatAngles.get(state.victimId) ?? Math.PI / 2;
      const pAngle = this.seatAngles.get(state.pickerId) ?? Math.PI / 2;
      // Place camera slightly behind the Picker looking across the table at the Victim!
      let diff = vAngle - pAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.targetCamAngle = pAngle - diff * 0.18;
      this.targetCamRadius = 11.4;
      this.targetCamHeight = 7.7;
      this.targetLookAt.set(0, 0.25, 0);
    } else {
      this.targetCamRadius = 11.8;
      this.targetCamHeight = 8.0;
      this.targetLookAt.set(0, 0.25, 0);
    }

    // Hover pointer visibility & target
    this.hoverVisible =
      state.phase === 'picking' &&
      (this.seatCardMeshes.get(state.victimId)?.length ?? 0) > 0;
    if (this.hoverVisible) {
      this.updateHoverTarget(state.victimId, state.hoverIndex, nudgedIdx);
    }
  }

  private getSeatWorldPosition(playerId: string, y = 0.8): THREE.Vector3 {
    const angle = this.seatAngles.get(playerId) ?? 0;
    return new THREE.Vector3(
      Math.cos(angle) * SEAT_RADIUS,
      y,
      Math.sin(angle) * SEAT_RADIUS,
    );
  }

  private updateHoverTarget(
    victimId: string,
    hoverIndex: number,
    nudgedIdx: number | null,
  ) {
    const handGroup = this.seatHandsGroup.get(victimId);
    const meshes = this.seatCardMeshes.get(victimId);
    if (!handGroup || !meshes || meshes.length === 0) return;

    const clamped = Math.max(0, Math.min(meshes.length - 1, hoverIndex));
    const localPos = this.computeFanSlotLocalPos(
      clamped,
      meshes.length,
      nudgedIdx === clamped,
    );
    localPos.y += 0.92;
    handGroup.updateMatrixWorld();
    this.hoverTargetPos.copy(localPos.applyMatrix4(handGroup.matrixWorld));
  }

  private computeFanSlotLocalPos(
    index: number,
    total: number,
    isNudged: boolean,
  ): THREE.Vector3 {
    const spread = Math.min(2.6, Math.max(0.55, (total - 1) * 0.34));
    const t = total <= 1 ? 0 : (index / (total - 1)) * 2 - 1; // -1..1
    const x = t * (spread / 2);
    const arcZ = -Math.abs(t) * 0.22 + (isNudged ? 0.52 : 0);
    const y = 0.56 - Math.abs(t) * 0.08 + (isNudged ? 0.22 : 0);
    return new THREE.Vector3(x, y, arcZ);
  }

  triggerShuffleAnim(playerId: string) {
    this.seatShuffleUntil.set(playerId, performance.now() + 650);
  }

  triggerCardPullAnim(victimId: string, pickerId: string) {
    const startPos = this.getSeatWorldPosition(victimId, 0.9);
    const endPos = this.getSeatWorldPosition(pickerId, 0.9);
    const mesh = this.createCardMesh();
    mesh.position.copy(startPos);
    this.scene.add(mesh);

    this.flyingAnims.push({
      mesh,
      startPos,
      endPos,
      startRot: new THREE.Euler(-0.3, 0, 0),
      endRot: new THREE.Euler(-0.3, Math.PI, 0),
      arcHeight: 1.9,
      startTime: performance.now(),
      duration: 460,
      keepOnPile: false,
    });
  }

  triggerPairSlamAnim(playerId: string, animalId: string, dramatic = true) {
    const startBase = this.getSeatWorldPosition(playerId, 1.0);
    const stackY = 0.05 + Math.min(this.discardStackMeshes.length, 28) * 0.022;
    const baseYaw = (Math.random() - 0.5) * 0.9;

    for (let i = 0; i < 2; i++) {
      const mesh = this.createCardMesh(animalId);
      const startPos = startBase.clone().add(new THREE.Vector3((i - 0.5) * 0.45, 0, 0));
      const endPos = new THREE.Vector3(
        (i - 0.5) * 0.34 + (Math.random() - 0.5) * 0.14,
        stackY + i * 0.024,
        (Math.random() - 0.5) * 0.18,
      );
      mesh.position.copy(startPos);
      this.scene.add(mesh);

      this.flyingAnims.push({
        mesh,
        startPos,
        endPos,
        startRot: new THREE.Euler(0.3, Math.PI, 0),
        // Face-up flat on the emerald felt! (-PI/2 around X puts +Z face pointing UP!)
        endRot: new THREE.Euler(-Math.PI / 2, 0, baseYaw + (i === 0 ? -0.18 : 0.18)),
        arcHeight: dramatic ? 2.6 : 1.5,
        startTime: performance.now() + i * 70,
        duration: dramatic ? 560 : 380,
        keepOnPile: true,
      });
    }

    if (dramatic) {
      this.spawnSparkles(new THREE.Vector3(0, 0.55, 0), '#FACC15', 14);
    }
  }

  triggerSafeBurst(playerId: string) {
    const pos = this.getSeatWorldPosition(playerId, 1.2);
    this.spawnSparkles(pos, '#4ADE80', 18);
  }

  triggerDonkeyRevealAnim(loserId: string) {
    if (this.donkeyHeroCard) {
      this.scene.remove(this.donkeyHeroCard);
    }
    const hero = this.createCardMesh('donkey');
    hero.scale.set(2.4, 2.4, 2.4);
    const start = this.getSeatWorldPosition(loserId, 0.8);
    hero.position.copy(start);
    this.scene.add(hero);
    this.donkeyHeroCard = hero;
    this.donkeyRevealStart = performance.now();
    this.spawnSparkles(new THREE.Vector3(0, 1.8, 0), '#F59E0B', 26);
  }

  private spawnSparkles(origin: THREE.Vector3, hex: string, count: number) {
    const geo = new THREE.OctahedronGeometry(0.08, 0);
    const mat = new THREE.MeshBasicMaterial({ color: hex });
    const now = performance.now();
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin);
      this.scene.add(m);
      const angle = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 2.4;
      this.sparkles.push({
        mesh: m,
        vel: new THREE.Vector3(
          Math.cos(angle) * spd,
          2.2 + Math.random() * 2.5,
          Math.sin(angle) * spd,
        ),
        bornAt: now,
        life: 750 + Math.random() * 450,
      });
    }
  }

  private animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    const now = performance.now();
    const tSec = now * 0.001;

    // 1. Smoothly orbit camera toward active duel
    let angleDelta = this.targetCamAngle - this.camAngle;
    while (angleDelta > Math.PI) angleDelta -= Math.PI * 2;
    while (angleDelta < -Math.PI) angleDelta += Math.PI * 2;
    this.camAngle += angleDelta * 0.045;
    this.camRadius += (this.targetCamRadius - this.camRadius) * 0.05;
    this.camHeight += (this.targetCamHeight - this.camHeight) * 0.05;
    this.camLookTarget.lerp(this.targetLookAt, 0.06);

    this.camera.position.set(
      Math.cos(this.camAngle) * this.camRadius,
      this.camHeight,
      Math.sin(this.camAngle) * this.camRadius,
    );
    this.camera.lookAt(this.camLookTarget);

    // 2. Animate every seat's fanned cards (including nudge wiggle & shuffle wave!)
    const state = this.latestState;
    const nudgedIdx = state ? getVictimNudgedIndex(state) : null;

    if (state) {
      for (const seat of state.seats) {
        const meshes = this.seatCardMeshes.get(seat.playerId);
        if (!meshes || meshes.length === 0) continue;

        const isVictim =
          state.phase === 'picking' && state.victimId === seat.playerId;
        const shuffleEnd = this.seatShuffleUntil.get(seat.playerId) ?? 0;
        const shuffling = now < shuffleEnd;
        const shuffleRatio = shuffling ? (shuffleEnd - now) / 650 : 0;

        meshes.forEach((mesh, i) => {
          const isNudged = isVictim && nudgedIdx === i;
          const isHovered = isVictim && state.hoverIndex === i;
          const target = this.computeFanSlotLocalPos(i, meshes.length, isNudged);

          if (isHovered) {
            target.y += 0.14;
            target.z += 0.14;
          }
          if (shuffling) {
            target.y += Math.sin(tSec * 28 + i * 1.1) * 0.22 * shuffleRatio;
            target.x += Math.cos(tSec * 22 + i) * 0.16 * shuffleRatio;
          }

          mesh.position.lerp(target, 0.18);

          const total = meshes.length;
          const fanT = total <= 1 ? 0 : (i / (total - 1)) * 2 - 1;
          const targetRotZ =
            -fanT * 0.24 + (isNudged ? Math.sin(tSec * 12) * 0.12 : 0);
          const targetRotX = isNudged ? -0.34 : -0.18;
          mesh.rotation.x += (targetRotX - mesh.rotation.x) * 0.18;
          mesh.rotation.z += (targetRotZ - mesh.rotation.z) * 0.18;
          // Rotate Y by PI so -Z (ornate card back) faces inward toward the center/camera
          mesh.rotation.y = Math.PI;
        });
      }

      if (this.hoverVisible) {
        this.updateHoverTarget(state.victimId, state.hoverIndex, nudgedIdx);
      }
    }

    // 3. Hover pointer smooth glide & bob
    this.hoverPointerGroup.visible = this.hoverVisible;
    if (this.hoverVisible) {
      this.hoverPointerGroup.position.lerp(this.hoverTargetPos, 0.22);
      this.hoverPointerGroup.position.y += Math.sin(tSec * 7) * 0.015;
      this.hoverPointerGroup.rotation.y = tSec * 2.2;
    }

    // 4. Flying card animations
    for (let i = this.flyingAnims.length - 1; i >= 0; i--) {
      const a = this.flyingAnims[i];
      if (now < a.startTime) continue;
      const p = Math.min(1, (now - a.startTime) / a.duration);
      const ease = 1 - Math.pow(1 - p, 3);
      a.mesh.position.lerpVectors(a.startPos, a.endPos, ease);
      a.mesh.position.y += Math.sin(p * Math.PI) * a.arcHeight;
      a.mesh.rotation.set(
        THREE.MathUtils.lerp(a.startRot.x, a.endRot.x, ease),
        THREE.MathUtils.lerp(a.startRot.y, a.endRot.y, ease),
        THREE.MathUtils.lerp(a.startRot.z, a.endRot.z, ease),
      );
      if (p >= 1) {
        if (a.keepOnPile) {
          this.discardGroup.attach(a.mesh);
          this.discardStackMeshes.push(a.mesh);
          // Cap visible discard meshes to 36 to stay silky 60fps
          while (this.discardStackMeshes.length > 36) {
            const old = this.discardStackMeshes.shift()!;
            this.discardGroup.remove(old);
          }
        } else {
          this.scene.remove(a.mesh);
        }
        this.flyingAnims.splice(i, 1);
      }
    }

    // 5. Sparkles
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      const age = now - s.bornAt;
      if (age >= s.life) {
        this.scene.remove(s.mesh);
        this.sparkles.splice(i, 1);
        continue;
      }
      s.vel.y -= 0.08;
      s.mesh.position.addScaledVector(s.vel, 0.016);
      s.mesh.rotation.x += 0.14;
      s.mesh.rotation.y += 0.12;
      const sc = 1 - age / s.life;
      s.mesh.scale.setScalar(Math.max(0.01, sc));
    }

    // 6. Giant Finale Donkey Hero Card reveal!
    if (this.donkeyHeroCard) {
      const p = Math.min(1, (now - this.donkeyRevealStart) / 900);
      const ease = 1 - Math.pow(1 - p, 3);
      this.donkeyHeroCard.position.lerp(
        new THREE.Vector3(0, 1.95 + Math.sin(tSec * 3.5) * 0.12, 0),
        0.08 + ease * 0.08,
      );
      // Face camera smoothly with playful wobble
      const camYaw = Math.atan2(
        this.camera.position.x - this.donkeyHeroCard.position.x,
        this.camera.position.z - this.donkeyHeroCard.position.z,
      );
      this.donkeyHeroCard.rotation.set(
        -0.15,
        camYaw + Math.sin(tSec * 4.5) * 0.18,
        Math.sin(tSec * 3.2) * 0.08,
      );
    }

    // 7. Project seat world positions to screen anchors (every ~60ms)
    if (this.onAnchors && state && now - this.lastAnchorEmit > 60) {
      this.lastAnchorEmit = now;
      const anchors: SeatScreenAnchor[] = [];
      const proj = new THREE.Vector3();
      for (const seat of state.seats) {
        const angle = this.seatAngles.get(seat.playerId) ?? 0;
        // Anchor seat badges cleanly outside the walnut table rim so 3D cards & hover pointer are 100% unobstructed
        proj.set(
          Math.cos(angle) * (TABLE_RADIUS + 0.95),
          0.15,
          Math.sin(angle) * (TABLE_RADIUS + 0.95),
        );
        proj.project(this.camera);
        anchors.push({
          playerId: seat.playerId,
          x: Math.max(0.09, Math.min(0.91, (proj.x + 1) * 0.5)),
          y: Math.max(0.15, Math.min(0.92, (1 - proj.y) * 0.5)),
        });
      }
      this.onAnchors(anchors);
    }

    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
