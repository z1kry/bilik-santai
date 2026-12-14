import * as THREE from 'three';
import type { PianoChartNote } from '@bilik-santai/shared';
import type { PianoAudioEngine } from './pianoSynth';

const LANE_XS = [-2.1, -0.7, 0.7, 2.1] as const;
const LANE_COLORS = ['#38BDF8', '#A855F7', '#EC4899', '#F59E0B'] as const;
const HIT_Z = 2.85;
const SPAWN_Z = -13.5;

interface NotePoolSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  bornAt: number;
  life: number;
}

export class PianoStage3D {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rafId = 0;
  private disposed = false;

  private audioEngine: PianoAudioEngine;
  private notes: PianoChartNote[] = [];
  private scrollWindowMs = 1350;
  private songTimeMs = -9999;
  private feverActive = false;

  private keyMeshes: THREE.Mesh[] = [];
  private keyGlowMats: THREE.MeshStandardMaterial[] = [];
  private keyPressLevel = [0, 0, 0, 0];
  private laneBeams: THREE.Mesh[] = [];
  private laneBeamMats: THREE.MeshBasicMaterial[] = [];

  private eqBarsLeft: THREE.Mesh[] = [];
  private eqBarsRight: THREE.Mesh[] = [];
  private spotLeft: THREE.SpotLight;
  private spotRight: THREE.SpotLight;
  private hitBarMat: THREE.MeshStandardMaterial;

  private notePool: NotePoolSlot[] = [];
  private particles: BurstParticle[] = [];
  private particleGeo: THREE.OctahedronGeometry;

  constructor(container: HTMLElement, audioEngine: PianoAudioEngine) {
    this.container = container;
    this.audioEngine = audioEngine;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#060916');
    this.scene.fog = new THREE.FogExp2('#060916', 0.042);

    const w = Math.max(container.clientWidth, 640);
    const h = Math.max(container.clientHeight, 360);
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 80);
    this.camera.position.set(0, 5.1, 7.6);
    this.camera.lookAt(0, 0.3, -2.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    // Concert Lighting
    const ambient = new THREE.AmbientLight('#A5B4FC', 0.55);
    this.scene.add(ambient);

    const overhead = new THREE.DirectionalLight('#FFFFFF', 1.2);
    overhead.position.set(0, 12, 6);
    this.scene.add(overhead);

    this.spotLeft = new THREE.SpotLight('#38BDF8', 48, 32, Math.PI / 4, 0.6, 1.3);
    this.spotLeft.position.set(-7, 9, -2);
    this.scene.add(this.spotLeft);

    this.spotRight = new THREE.SpotLight('#EC4899', 48, 32, Math.PI / 4, 0.6, 1.3);
    this.spotRight.position.set(7, 9, -2);
    this.scene.add(this.spotRight);

    // 1. Dark Polished Concert Highway Deck
    const deckGeo = new THREE.BoxGeometry(6.0, 0.25, 19.0);
    const deckMat = new THREE.MeshStandardMaterial({
      color: '#0B1024',
      roughness: 0.22,
      metalness: 0.45,
    });
    const deck = new THREE.Mesh(deckGeo, deckMat);
    deck.position.set(0, -0.14, -4.6);
    this.scene.add(deck);

    // Glowing Lane Divider Rails
    const railGeo = new THREE.BoxGeometry(0.05, 0.04, 18.8);
    const railMat = new THREE.MeshBasicMaterial({
      color: '#6366F1',
      transparent: true,
      opacity: 0.45,
    });
    for (const rx of [-2.85, -1.4, 0, 1.4, 2.85]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(rx, 0.01, -4.6);
      this.scene.add(rail);
    }

    // Glowing Hit-Zone Laser Bar
    this.hitBarMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 1.4,
      roughness: 0.2,
    });
    const hitBar = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.06, 0.14), this.hitBarMat);
    hitBar.position.set(0, 0.04, HIT_Z);
    this.scene.add(hitBar);

    // 2. 4 Interactive 3D Grand Piano Keys + Vertical Neon Light Beams
    const keyGeo = new THREE.BoxGeometry(1.24, 0.32, 1.75);
    const beamGeo = new THREE.CylinderGeometry(0.45, 0.55, 8.5, 12, 1, true);

    for (let i = 0; i < 4; i++) {
      const kMat = new THREE.MeshStandardMaterial({
        color: '#F8FAFC',
        emissive: LANE_COLORS[i],
        emissiveIntensity: 0.14,
        roughness: 0.18,
        metalness: 0.12,
      });
      const key = new THREE.Mesh(keyGeo, kMat);
      key.position.set(LANE_XS[i], -0.02, HIT_Z + 1.0);
      this.scene.add(key);
      this.keyMeshes.push(key);
      this.keyGlowMats.push(kMat);

      const bMat = new THREE.MeshBasicMaterial({
        color: LANE_COLORS[i],
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, bMat);
      beam.position.set(LANE_XS[i], 4.2, HIT_Z);
      this.scene.add(beam);
      this.laneBeams.push(beam);
      this.laneBeamMats.push(bMat);
    }

    // Decorative Glossy Black Sharp/Flat Piano Keys between main lanes
    const sharpGeo = new THREE.BoxGeometry(0.32, 0.28, 1.05);
    const sharpMat = new THREE.MeshStandardMaterial({
      color: '#0F172A',
      roughness: 0.15,
      metalness: 0.5,
    });
    for (const sx of [-1.4, 0, 1.4]) {
      const sharp = new THREE.Mesh(sharpGeo, sharpMat);
      sharp.position.set(sx, 0.14, HIT_Z + 0.65);
      this.scene.add(sharp);
    }

    // 3. Twin 3D Audio Spectrum Equalizer Towers (12 bars left + 12 bars right)
    const eqGeo = new THREE.BoxGeometry(0.38, 1.0, 0.38);
    for (let i = 0; i < 12; i++) {
      const hue = 0.56 + (i / 12) * 0.32;
      const col = new THREE.Color().setHSL(hue, 0.92, 0.58);
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });
      const zPos = 1.6 - i * 1.18;

      const leftBar = new THREE.Mesh(eqGeo, mat);
      leftBar.position.set(-4.35, 0.5, zPos);
      this.scene.add(leftBar);
      this.eqBarsLeft.push(leftBar);

      const rightBar = new THREE.Mesh(eqGeo, mat);
      rightBar.position.set(4.35, 0.5, zPos);
      this.scene.add(rightBar);
      this.eqBarsRight.push(rightBar);
    }

    // 4. Starry Concert Backdrop Particles
    const starPts = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) {
      starPts[i * 3] = (Math.random() - 0.5) * 34;
      starPts[i * 3 + 1] = 1.5 + Math.random() * 14;
      starPts[i * 3 + 2] = -6 - Math.random() * 26;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPts, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#E0E7FF',
      size: 0.12,
      transparent: true,
      opacity: 0.75,
    });
    this.scene.add(new THREE.Points(starGeo, starMat));

    // 5. Pooled 3D Note Tile Meshes (48 slots -> zero allocation during gameplay!)
    const tileGeo = new THREE.BoxGeometry(1.12, 0.18, 1.0);
    for (let i = 0; i < 48; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: '#111827',
        emissive: '#38BDF8',
        emissiveIntensity: 0.55,
        roughness: 0.2,
        metalness: 0.35,
      });
      const mesh = new THREE.Mesh(tileGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.notePool.push({ mesh, mat });
    }

    this.particleGeo = new THREE.OctahedronGeometry(0.09, 0);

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

  setTrackChart(notes: PianoChartNote[], scrollWindowMs: number) {
    this.notes = notes;
    this.scrollWindowMs = Math.max(600, scrollWindowMs);
  }

  setPlaybackState(songTimeMs: number, feverActive: boolean) {
    this.songTimeMs = songTimeMs;
    this.feverActive = feverActive;
  }

  pulseLane(lane: number, intensity = 1.0, burstParticles = false) {
    if (lane < 0 || lane > 3) return;
    this.keyPressLevel[lane] = Math.max(this.keyPressLevel[lane], intensity);
    if (burstParticles) {
      const mat = new THREE.MeshBasicMaterial({ color: LANE_COLORS[lane] });
      const now = performance.now();
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(this.particleGeo, mat);
        m.position.set(LANE_XS[lane] + (Math.random() - 0.5) * 0.5, 0.25, HIT_Z);
        this.scene.add(m);
        this.particles.push({
          mesh: m,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 2.6,
            2.4 + Math.random() * 2.8,
            (Math.random() - 0.5) * 1.8,
          ),
          bornAt: now,
          life: 480 + Math.random() * 260,
        });
      }
    }
  }

  private animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);
    const now = performance.now();
    const tSec = now * 0.001;

    // 1. Subtle concert camera breathing + FEVER spotlight overdrive
    this.camera.position.x = Math.sin(tSec * 0.45) * 0.35;
    this.camera.lookAt(0, 0.25, -2.6);

    if (this.feverActive) {
      this.spotLeft.color.set('#FACC15');
      this.spotRight.color.set('#F43F5E');
      this.hitBarMat.color.set('#FDE047');
      this.hitBarMat.emissive.set('#F59E0B');
      this.hitBarMat.emissiveIntensity = 1.9 + Math.sin(tSec * 14) * 0.4;
    } else {
      this.spotLeft.color.set('#38BDF8');
      this.spotRight.color.set('#A855F7');
      this.hitBarMat.color.set('#38BDF8');
      this.hitBarMat.emissive.set('#38BDF8');
      this.hitBarMat.emissiveIntensity = 1.25;
    }

    // 2. Real-time Audio Equalizer Towers (12 bands mirrored!)
    const spectrum = this.audioEngine.getSpectrumLevels(12);
    for (let i = 0; i < 12; i++) {
      const idleWave = 0.14 + Math.sin(tSec * 3.2 + i * 0.55) * 0.07;
      const lvl = Math.max(idleWave, spectrum[i] * 3.6);
      const h = 0.25 + lvl * 1.35;
      const lb = this.eqBarsLeft[i];
      const rb = this.eqBarsRight[i];
      lb.scale.y += (h - lb.scale.y) * 0.32;
      lb.position.y = lb.scale.y * 0.5;
      rb.scale.y = lb.scale.y;
      rb.position.y = lb.position.y;
    }

    // 3. Render 3D Falling Notes along the Highway synced to songTimeMs
    const speedZPerMs = (HIT_Z - SPAWN_Z) / this.scrollWindowMs;
    let poolIdx = 0;
    const minT = this.songTimeMs - 240;
    const maxT = this.songTimeMs + this.scrollWindowMs + 120;

    for (let i = 0; i < this.notes.length && poolIdx < this.notePool.length; i++) {
      const n = this.notes[i];
      const endMs = n.timeMs + n.durationMs;
      if (endMs < minT) continue;
      if (n.timeMs > maxT) break;

      const slot = this.notePool[poolIdx++];
      const headZ = HIT_Z - (n.timeMs - this.songTimeMs) * speedZPerMs;
      const isHold = n.durationMs > 0;
      const tileLen = isHold
        ? Math.max(1.15, n.durationMs * speedZPerMs)
        : 0.96;
      const centerZ = headZ - tileLen * 0.5;

      slot.mesh.visible = true;
      slot.mesh.position.set(LANE_XS[n.lane], isHold ? 0.12 : 0.1, centerZ);
      slot.mesh.scale.set(1, 1, tileLen);
      slot.mat.color.set(isHold ? LANE_COLORS[n.lane] : '#0F172A');
      slot.mat.emissive.set(
        this.feverActive ? '#FACC15' : LANE_COLORS[n.lane],
      );
      slot.mat.emissiveIntensity = isHold ? 0.95 : 0.45;
    }
    for (let k = poolIdx; k < this.notePool.length; k++) {
      this.notePool[k].mesh.visible = false;
    }

    // 4. Animate 3D Piano Keys & Vertical Light Beams
    for (let i = 0; i < 4; i++) {
      this.keyPressLevel[i] = Math.max(0, this.keyPressLevel[i] - 0.085);
      const p = this.keyPressLevel[i];
      this.keyMeshes[i].position.y = -0.02 - p * 0.16;
      this.keyMeshes[i].rotation.x = p * 0.13;
      this.keyGlowMats[i].emissiveIntensity = 0.12 + p * 1.45;
      this.laneBeamMats[i].opacity = p * 0.36;
    }

    // 5. Sparkle Burst Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      const age = now - pt.bornAt;
      if (age >= pt.life) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vel.y -= 0.09;
      pt.mesh.position.addScaledVector(pt.vel, 0.016);
      pt.mesh.rotation.x += 0.16;
      pt.mesh.rotation.y += 0.14;
      pt.mesh.scale.setScalar(Math.max(0.01, 1 - age / pt.life));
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
