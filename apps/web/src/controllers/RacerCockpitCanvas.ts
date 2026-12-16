import * as THREE from 'three';
import type { LumbaSantaiPhoneState, LumbaTrackId, LumbaVehicleId } from '@bilik-santai/shared';
import { VEHICLES_BY_ID } from '../games/lumba-santai/vehicleData';
import { TRACKS_BY_ID } from '../games/lumba-santai/trackData';
import { buildTrack3DScene, createVehicleRig, type BuiltTrackScene, type VehicleRig } from '../games/lumba-santai/racerModels';

interface InterpCar {
  x: number;
  y: number;
  z: number;
  yaw: number;
  tx: number;
  ty: number;
  tz: number;
  tyaw: number;
  vehicleId: LumbaVehicleId;
  color: string;
  speed: number;
  steer: number;
  drift: boolean;
  driftTier: 0 | 1 | 2 | 3;
  nitro: boolean;
  shield: boolean;
  eliminated: boolean;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

/**
 * Hybrid Phone 1st-Person Cockpit Engine:
 * - Bottom layer: Lightweight Three.js 3D forward track + rival vehicles (or 2D Lite fallback)
 * - Top layer: Crisp 60 FPS Canvas2D Right-Hand-Drive Malaysian Cockpit / Moped Handlebar overlay
 *   with rotating steering wheel / leaning handlebars, live speedo & RPM, working monsoon wipers,
 *   swaying Jalur Gemilang / pandan leaves, live rearview / dual moped side mirrors, nitro aura & confetti!
 */
export class RacerCockpitCanvas {
  private container: HTMLDivElement;
  private webglWrap: HTMLDivElement;
  private hudCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private trackScene: BuiltTrackScene | null = null;
  private activeTrackId: LumbaTrackId | null = null;

  private rigs = new Map<string, VehicleRig>();
  private interpCars = new Map<string, InterpCar>();
  private dropMeshes = new Map<number, THREE.Mesh>();
  private boxGeo = new THREE.BoxGeometry(2.0, 2.0, 2.0);
  private boxMat = new THREE.MeshStandardMaterial({
    color: '#38BDF8',
    emissive: '#A855F7',
    emissiveIntensity: 0.7,
    transparent: true,
    opacity: 0.85,
  });
  private durianGeo = new THREE.DodecahedronGeometry(1.1, 0);
  private durianMat = new THREE.MeshStandardMaterial({ color: '#84CC16', emissive: '#FACC15', emissiveIntensity: 0.25 });

  private state: LumbaSantaiPhoneState | null = null;
  private localSteer = 0;
  private localDrift = false;
  private liteMode = false;
  private flagAngle = 0;
  private flagVel = 0;
  private wiperPhase = 0;
  private roadScroll = 0;
  private rafId = 0;
  private lastNow = performance.now();
  private ro: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLDivElement) {
    this.container = container;
    this.container.innerHTML = '';

    this.webglWrap = document.createElement('div');
    this.webglWrap.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:hidden;';
    this.container.appendChild(this.webglWrap);

    this.hudCanvas = document.createElement('canvas');
    this.hudCanvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;';
    this.container.appendChild(this.hudCanvas);
    this.ctx = this.hudCanvas.getContext('2d')!;

    this.initWebGL();

    this.ro = new ResizeObserver(() => this.handleResize());
    this.ro.observe(this.container);
    this.handleResize();

    this.rafId = requestAnimationFrame(this.tick);
  }

  private initWebGL() {
    try {
      const w = this.container.clientWidth || 640;
      const h = this.container.clientHeight || 360;
      const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
      renderer.setSize(w, h);
      this.webglWrap.innerHTML = '';
      this.webglWrap.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(64, w / h, 0.3, 380);
      scene.add(new THREE.HemisphereLight('#FFF7ED', '#1E293B', 1.1));
      const sun = new THREE.DirectionalLight('#FFFFFF', 1.25);
      sun.position.set(40, 90, 50);
      scene.add(sun);

      this.renderer = renderer;
      this.scene = scene;
      this.camera = camera;
    } catch {
      this.liteMode = true;
    }
  }

  setLiteMode(lite: boolean) {
    this.liteMode = lite;
    this.webglWrap.style.display = lite ? 'none' : 'block';
  }

  setLocalInput(steer: number, drift: boolean) {
    this.localSteer = steer;
    this.localDrift = drift;
  }

  updateState(next: LumbaSantaiPhoneState) {
    this.state = next;

    // Build / switch 3D track if needed
    if (!this.liteMode && this.scene && this.activeTrackId !== next.trackId) {
      this.loadTrack(next.trackId);
    }

    // Update target poses for 60 FPS smooth interpolation
    const seen = new Set<string>();
    for (const c of next.cars) {
      seen.add(c.id);
      const ex = this.interpCars.get(c.id);
      if (!ex) {
        this.interpCars.set(c.id, {
          x: c.x,
          y: c.y,
          z: c.z,
          yaw: c.yaw,
          tx: c.x,
          ty: c.y,
          tz: c.z,
          tyaw: c.yaw,
          vehicleId: c.vehicleId,
          color: c.color,
          speed: c.speed,
          steer: c.steer,
          drift: c.drift,
          driftTier: c.driftTier,
          nitro: c.nitro,
          shield: c.shield,
          eliminated: c.eliminated,
        });
      } else {
        ex.tx = c.x;
        ex.ty = c.y;
        ex.tz = c.z;
        ex.tyaw = c.yaw;
        ex.speed = c.speed;
        ex.steer = c.steer;
        ex.drift = c.drift;
        ex.driftTier = c.driftTier;
        ex.nitro = c.nitro;
        ex.shield = c.shield;
        ex.eliminated = c.eliminated;
      }

      if (this.scene && c.id !== next.myId && !this.rigs.has(c.id)) {
        const rig = createVehicleRig(c.vehicleId, c.color);
        this.scene.add(rig.group);
        this.rigs.set(c.id, rig);
      }
    }

    // Sync Mystery Boxes & Durians in 3D scene
    if (this.scene) {
      const activeIds = new Set<number>();
      for (const d of next.drops) {
        if (!d.active) continue;
        activeIds.add(d.id);
        let m = this.dropMeshes.get(d.id);
        if (!m) {
          m = new THREE.Mesh(
            d.kind === 'box' ? this.boxGeo : this.durianGeo,
            d.kind === 'box' ? this.boxMat : this.durianMat,
          );
          this.scene.add(m);
          this.dropMeshes.set(d.id, m);
        }
        m.position.set(d.x, d.y, d.z);
      }
      for (const [id, m] of this.dropMeshes.entries()) {
        if (!activeIds.has(id)) {
          this.scene.remove(m);
          this.dropMeshes.delete(id);
        }
      }
    }
  }

  private loadTrack(trackId: LumbaTrackId) {
    if (!this.scene) return;
    if (this.trackScene) {
      this.scene.remove(this.trackScene.root);
      this.trackScene.dispose();
    }
    const spec = TRACKS_BY_ID[trackId];
    this.scene.background = new THREE.Color(spec.skyTop);
    this.scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity * (1 + spec.fogIntensity * 0.6));
    this.trackScene = buildTrack3DScene(trackId, true);
    this.scene.add(this.trackScene.root);
    this.activeTrackId = trackId;
  }

  private handleResize() {
    const w = Math.max(240, this.container.clientWidth || 640);
    const h = Math.max(160, this.container.clientHeight || 360);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.hudCanvas.width = Math.round(w * dpr);
    this.hudCanvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (this.renderer && this.camera) {
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    }
  }

  private tick = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
    const dt = Math.max(0.001, Math.min(0.05, (now - this.lastNow) / 1000));
    this.lastNow = now;

    const st = this.state;
    const w = this.container.clientWidth || 640;
    const h = this.container.clientHeight || 360;

    // Interpolate all racers smoothly at 60 FPS
    const alpha = Math.min(1, dt * 16);
    for (const c of this.interpCars.values()) {
      c.x += (c.tx - c.x) * alpha;
      c.y += (c.ty - c.y) * alpha;
      c.z += (c.tz - c.z) * alpha;
      c.yaw = lerpAngle(c.yaw, c.tyaw, alpha);
    }

    const me = st ? this.interpCars.get(st.myId) : undefined;
    const speedKmh = st?.mySpeedKmh ?? 0;
    this.roadScroll += (speedKmh * 0.04 + 0.5) * dt;

    // Swaying Jalur Gemilang / Pandan Leaf pendulum physics reacting to steering & drift G-force
    const targetForce = -this.localSteer * (this.localDrift ? 0.65 : 0.34);
    const springAcc = (targetForce - this.flagAngle) * 28 - this.flagVel * 5.2;
    this.flagVel += springAcc * dt;
    this.flagAngle = Math.max(-0.75, Math.min(0.75, this.flagAngle + this.flagVel * dt));

    if ((st?.rainIntensity ?? 0) > 0.2) {
      this.wiperPhase += dt * 4.4;
    }

    // ─── LAYER 1: 3D Forward Road Render (or Lite 2D Road) ──────────
    if (!this.liteMode && this.renderer && this.scene && this.camera && me && st) {
      if (this.trackScene) {
        if (this.trackScene.monorailMesh) {
          this.trackScene.monorailMesh.position.x = -110 + ((now * 0.025) % 220);
        }
        this.trackScene.chevronMat.opacity = 0.7 + Math.sin(now * 0.008) * 0.25;
        const showFw = st.myLap >= st.totalLaps || st.myFinished;
        this.trackScene.fireworkGroups.forEach((fg, idx) => {
          fg.visible = showFw;
          if (showFw) {
            fg.scale.setScalar(0.4 + ((now * 0.0014 + idx * 0.27) % 1) * 1.4);
          }
        });
      }

      // Sync rival 3D rigs
      for (const [id, rig] of this.rigs.entries()) {
        const c = this.interpCars.get(id);
        if (!c) continue;
        rig.group.visible = !c.eliminated;
        rig.group.position.set(c.x, c.y, c.z);
        rig.group.rotation.y = c.yaw;
        rig.shieldMesh.visible = c.shield;
        for (const fl of rig.nitroFlames) fl.visible = c.nitro;
        for (const sp of rig.sparkPoints) sp.visible = c.drift && c.driftTier > 0;
      }
      for (const m of this.dropMeshes.values()) {
        m.rotation.y += dt * 2.2;
      }

      // Place 1st-person driver camera inside cockpit/handlebars!
      const isMoped = VEHICLES_BY_ID[st.myVehicleId]?.isMoped;
      const eyeH = isMoped ? 1.82 : 1.56;
      const fwdX = Math.sin(me.yaw);
      const fwdZ = Math.cos(me.yaw);
      this.camera.position.set(me.x + fwdX * 0.45, me.y + eyeH, me.z + fwdZ * 0.45);
      this.camera.lookAt(me.x + fwdX * 36, me.y + eyeH - 0.55, me.z + fwdZ * 36);
      // Dynamic FOV surge on Nitro Boost!
      const targetFov = st.myNitroActive ? 78 : 64 + Math.min(6, speedKmh / 45);
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 7);
      this.camera.updateProjectionMatrix();
      this.camera.rotation.z += (isMoped ? -this.localSteer * 0.14 : -this.localSteer * 0.03);

      this.renderer.render(this.scene, this.camera);
    }

    // ─── LAYER 2: 2D Malaysian Cockpit / Handlebar + VFX Overlay ────
    const ctx = this.ctx;
    ctx.clearRect(0, 0, w, h);

    if (this.liteMode && st) {
      this.drawLiteRoadBackground(ctx, w, h, st);
    }

    if (!st) return;

    // Raindrops & sweeping windshield wipers on Monsoon Rain circuits!
    if (st.rainIntensity > 0.2) {
      this.drawRainAndWipers(ctx, w, h, st.rainIntensity, VEHICLES_BY_ID[st.myVehicleId].isMoped, now);
    }

    // Golden fiery screen-edge Nitro wind streaks
    if (st.myNitroActive) {
      this.drawNitroEdgeStreaks(ctx, w, h, now);
    }

    // Touch 'n Go cyan translucent Shield dome shimmer
    if (st.myShieldSec > 0) {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.62);
      grad.addColorStop(0, 'rgba(0,212,255,0)');
      grad.addColorStop(1, 'rgba(0,212,255,0.28)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // High-Beam Flash white blinding strobe!
    if (st.myBlindedSec > 0) {
      const alphaFlash = Math.min(0.72, st.myBlindedSec * 0.28) * (0.75 + Math.sin(now * 0.03) * 0.25);
      ctx.fillStyle = `rgba(255,255,245,${alphaFlash})`;
      ctx.fillRect(0, 0, w, h);
    }

    // Draw Bespoke Right-Hand-Drive Car Cockpit OR Moped Handlebars!
    const vSpec = VEHICLES_BY_ID[st.myVehicleId] ?? VEHICLES_BY_ID.V01;
    if (vSpec.isMoped) {
      this.drawMopedHandlebars(ctx, w, h, st, me, now);
    } else {
      this.drawCarCockpit(ctx, w, h, st, me, now);
    }

    // Victory Confetti Shower when finished!
    if (st.myFinished) {
      this.drawVictoryConfetti(ctx, w, h, now);
    }
  };

  private drawLiteRoadBackground(ctx: CanvasRenderingContext2D, w: number, h: number, st: LumbaSantaiPhoneState) {
    const spec = TRACKS_BY_ID[st.trackId];
    const horizon = h * 0.46;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, spec.skyTop);
    sky.addColorStop(1, spec.skyHorizon);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizon);

    ctx.fillStyle = spec.groundColor;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Perspective road trapezoid
    const shift = -this.localSteer * w * 0.14;
    ctx.fillStyle = spec.roadColor;
    ctx.beginPath();
    ctx.moveTo(w * 0.42 + shift, horizon);
    ctx.lineTo(w * 0.58 + shift, horizon);
    ctx.lineTo(w * 0.92, h);
    ctx.lineTo(w * 0.08, h);
    ctx.closePath();
    ctx.fill();

    // Scrolling green boost chevrons
    for (let i = 0; i < 6; i++) {
      const p = ((this.roadScroll * 0.45 + i / 6) % 1);
      const y = horizon + p * p * (h - horizon);
      const rw = (w * 0.06 + p * p * w * 0.24);
      const cx = w * 0.5 + shift * (1 - p);
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.72)';
      ctx.lineWidth = 2 + p * 4;
      ctx.beginPath();
      ctx.moveTo(cx - rw * 0.5, y + 6 * p);
      ctx.lineTo(cx, y - 8 * p);
      ctx.lineTo(cx + rw * 0.5, y + 6 * p);
      ctx.stroke();
    }
  }

  private drawRainAndWipers(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    intensity: number,
    isMoped: boolean,
    now: number,
  ) {
    ctx.save();
    ctx.strokeStyle = `rgba(186, 230, 253, ${0.35 * intensity})`;
    ctx.lineWidth = 1.5;
    const count = Math.round(48 * intensity);
    for (let i = 0; i < count; i++) {
      const rx = ((i * 73 + now * 0.18) % (w + 60)) - 30;
      const ry = ((i * 119 + now * 0.75) % (h * 0.78));
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 26);
      ctx.stroke();
    }

    // Animated Dual Windshield Wipers on 4-wheel cars!
    if (!isMoped) {
      const sweep = Math.sin(this.wiperPhase) * 0.95; // sweeps cleanly across windshield
      const baseY = h * 0.67;
      for (const anchorX of [w * 0.34, w * 0.64]) {
        ctx.save();
        ctx.translate(anchorX, baseY);
        ctx.rotate(-0.55 + sweep * 0.75);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -h * 0.34);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawNitroEdgeStreaks(ctx: CanvasRenderingContext2D, w: number, h: number, now: number) {
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? 0 : 1;
      const y = ((i * 57 + now * 0.12) % h);
      const len = 36 + ((i * 19) % 45);
      const x = side === 0 ? 0 : w - len;
      const grad = ctx.createLinearGradient(x, y, x + len, y);
      grad.addColorStop(0, side === 0 ? 'rgba(255,122,26,0.75)' : 'rgba(255,200,61,0)');
      grad.addColorStop(1, side === 0 ? 'rgba(255,200,61,0)' : 'rgba(255,122,26,0.75)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private getChasingRivals(st: LumbaSantaiPhoneState, me?: InterpCar) {
    if (!me) return [];
    const fwdX = Math.sin(me.yaw);
    const fwdZ = Math.cos(me.yaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const behind: { lat: number; dist: number; color: string; isMoped: boolean }[] = [];

    for (const [id, c] of this.interpCars.entries()) {
      if (id === st.myId || c.eliminated) continue;
      const dx = c.x - me.x;
      const dz = c.z - me.z;
      const along = dx * fwdX + dz * fwdZ;
      if (along < -2.2 && along > -55) {
        const lat = dx * rightX + dz * rightZ;
        behind.push({
          lat,
          dist: -along,
          color: VEHICLES_BY_ID[c.vehicleId]?.primaryColor ?? c.color,
          isMoped: VEHICLES_BY_ID[c.vehicleId]?.isMoped ?? false,
        });
      }
    }
    return behind.sort((a, b) => b.dist - a.dist);
  }

  private drawCarCockpit(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    st: LumbaSantaiPhoneState,
    me: InterpCar | undefined,
    now: number,
  ) {
    const vSpec = VEHICLES_BY_ID[st.myVehicleId] ?? VEHICLES_BY_ID.V01;
    const props = vSpec.cockpitProps;
    const dashY = h * 0.67;

    ctx.save();

    // Roof headliner + Left & Right Vehicle-Colored A-Pillars
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, w, h * 0.055);

    ctx.fillStyle = vSpec.interiorColor;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    // Left A-pillar
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.11, 0);
    ctx.lineTo(w * 0.21, dashY);
    ctx.lineTo(0, dashY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Right A-pillar
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w * 0.89, 0);
    ctx.lineTo(w * 0.79, dashY);
    ctx.lineTo(w, dashY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Modified Tuner A-pillar gauge pod!
    if (props.hasGaugePod) {
      for (const gy of [h * 0.45, h * 0.56]) {
        const gx = w * 0.815;
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(gx, gy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = '#EF4444';
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(-1.8 + (st.mySpeedKmh / 210) * 2.8) * 9, gy + Math.sin(-1.8 + (st.mySpeedKmh / 210) * 2.8) * 9);
        ctx.stroke();
      }
    }

    // Green Probationary 'P' Sticker (bottom-left windshield corner, authentic Malaysian placement!)
    if (props.hasPSticker) {
      const px = w * 0.22;
      const py = dashY - 34;
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(px, py, 28, 28);
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 2, py + 2, 24, 24);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('P', px + 14, py + 15);
    }

    // SmartTAG Windshield Sensor Sticker (top-right)
    if (props.hasSmartTag || st.trackId === 'T05') {
      const sx = w * 0.64;
      const sy = h * 0.08;
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(sx, sy, 58, 22);
      ctx.fillStyle = '#0284C7';
      ctx.fillRect(sx + 3, sy + 3, 52, 8);
      ctx.fillStyle = '#FACC15';
      ctx.font = '900 8px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SmartTAG', sx + 29, sy + 9);
    }

    // Live Top-Center Rearview Mirror + Swaying Jalur Gemilang / Pandan Leaves!
    const mw = Math.min(185, w * 0.25);
    const mh = 44;
    const mx = w * 0.5 - mw * 0.5;
    const my = h * 0.065;

    // Hanging Jalur Gemilang (+ Pandan bundle for Kampung Pickup)
    ctx.save();
    ctx.translate(w * 0.5, my + mh);
    ctx.rotate(this.flagAngle);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 14);
    ctx.stroke();

    if (props.hasPandanLeaves) {
      // Swaying Pandan Leaf Freshener bundle!
      ctx.fillStyle = '#22C55E';
      for (const a of [-0.32, -0.1, 0.12, 0.34]) {
        ctx.save();
        ctx.translate(-12, 12);
        ctx.rotate(a);
        ctx.fillRect(-3, 0, 6, 30);
        ctx.restore();
      }
    }

    // Mini Malaysian Flag (Jalur Gemilang)
    const fx = props.hasPandanLeaves ? 2 : -11;
    const fy = 13;
    const fw = 22;
    const fh = 32;
    for (let s = 0; s < 6; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#DC2626' : '#FFFFFF';
      ctx.fillRect(fx + (s * fw) / 6, fy, fw / 6 + 0.5, fh);
    }
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(fx, fy, fw * 0.52, fh * 0.48);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(fx + fw * 0.26, fy + fh * 0.24, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mirror Housing & Live Chasing Rivals Reflection
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(mx, my, mw, mh, 10);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = st.myHighBeamWarn && Math.sin(now * 0.03) > 0 ? '#FEF08A' : '#334155';
    ctx.stroke();
    ctx.clip();

    const tSpec = TRACKS_BY_ID[st.trackId];
    ctx.fillStyle = tSpec.skyHorizon;
    ctx.fillRect(mx, my, mw, mh * 0.48);
    ctx.fillStyle = tSpec.roadColor;
    ctx.fillRect(mx, my + mh * 0.48, mw, mh * 0.52);

    const rivalsBehind = this.getChasingRivals(st, me);
    for (const rv of rivalsBehind) {
      const scale = Math.max(0.25, Math.min(1, 14 / rv.dist));
      const rx = mx + mw * 0.5 - (rv.lat / 10) * (mw * 0.36);
      const ry = my + mh * 0.52 + scale * 10;
      const cw = (rv.isMoped ? 10 : 22) * scale;
      const ch = (rv.isMoped ? 12 : 13) * scale;
      ctx.fillStyle = rv.color;
      ctx.fillRect(rx - cw * 0.5, ry - ch * 0.5, cw, ch);
      // Bright headlights facing us in mirror!
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(rx - cw * 0.35, ry, 3 * scale, 2.5 * scale);
      ctx.fillRect(rx + cw * 0.2, ry, 3 * scale, 2.5 * scale);
    }

    if (st.myHighBeamWarn) {
      ctx.fillStyle = `rgba(255,255,220,${0.35 + Math.sin(now * 0.04) * 0.25})`;
      ctx.fillRect(mx, my, mw, mh);
    }
    ctx.restore();

    // Main Contoured Right-Hand-Drive Dashboard!
    const dashGrad = ctx.createLinearGradient(0, dashY, 0, h);
    dashGrad.addColorStop(0, '#1E293B');
    dashGrad.addColorStop(0.22, '#0F172A');
    dashGrad.addColorStop(1, '#070B14');
    ctx.fillStyle = dashGrad;
    ctx.beginPath();
    ctx.moveTo(0, dashY + 6);
    ctx.quadraticCurveTo(w * 0.5, dashY - 12, w, dashY + 6);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = vSpec.dashAccent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Signature Dashboard Props (Left/Center Dash)
    if (props.hasTissueBox || props.hasCrochetTissue) {
      const tx = w * 0.31;
      const ty = dashY - 14;
      ctx.fillStyle = props.hasCrochetTissue ? '#FDE68A' : '#BAE6FD';
      ctx.fillRect(tx, ty, 46, 18);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, ty, 46, 18);
      // Popping white tissue triangle
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(tx + 14, ty);
      ctx.lineTo(tx + 23, ty - 11);
      ctx.lineTo(tx + 32, ty);
      ctx.fill();
    }

    if (props.hasTaxiMeter) {
      // Iconic Glowing Red LED Taxi Meter (RM 5.20+)
      const tx = w * 0.45;
      const ty = dashY - 18;
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(tx, ty, 64, 22);
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, ty, 64, 22);
      ctx.fillStyle = '#EF4444';
      ctx.font = '900 12px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fare = (3.0 + (st.myLap - 1) * 2.2 + st.myDriftScore * 0.002).toFixed(2);
      ctx.fillText(`RM ${fare}`, tx + 32, ty + 11);
    }

    if (props.hasCoolingFan) {
      const fx = w * 0.39;
      const fy = dashY - 18;
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(fx, fy, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(now * 0.025);
      ctx.fillStyle = '#38BDF8';
      for (let b = 0; b < 3; b++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.fillRect(-2, -10, 4, 10);
      }
      ctx.restore();
    }

    if (props.hasClipboard) {
      ctx.save();
      ctx.translate(w * 0.34, dashY - 4);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#92400E';
      ctx.fillRect(-22, -12, 44, 24);
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(-18, -8, 36, 17);
      ctx.restore();
    }

    // Right-Hand-Drive Instrument Cluster (behind steering wheel at x = 67%!)
    const wheelX = w * 0.67;
    const wheelY = h * 0.87;
    const wheelR = Math.min(h * 0.25, 92);

    // Gauge Binnacle Hood
    ctx.fillStyle = '#0B1120';
    ctx.beginPath();
    ctx.arc(wheelX, dashY + 28, wheelR * 0.92, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Digital Speed Readout + Glowing RPM Arc
    const rpmNorm = Math.min(1, st.mySpeedKmh / 210);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(wheelX, dashY + 28, wheelR * 0.68, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    ctx.strokeStyle = st.myNitroActive ? '#FF7A1A' : vSpec.dashAccent;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(wheelX, dashY + 28, wheelR * 0.68, Math.PI * 1.12, Math.PI * (1.12 + 0.76 * rpmNorm));
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${st.mySpeedKmh}`, wheelX, dashY + 14);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '800 9px system-ui, sans-serif';
    ctx.fillText('KM/H', wheelX, dashY + 30);

    // Animated Right-Hand-Drive Steering Wheel (rotates smoothly with localSteer!)
    ctx.save();
    ctx.translate(wheelX, wheelY);
    ctx.rotate(this.localSteer * 0.72);

    // Outer wheel rim
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.stroke();

    // Top racing center stripe on wheel
    ctx.strokeStyle = vSpec.accentColor;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, -Math.PI * 0.56, -Math.PI * 0.44);
    ctx.stroke();

    // 3 Spokes
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(-wheelR + 6, 0);
    ctx.lineTo(wheelR - 6, 0);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, wheelR - 6);
    ctx.stroke();

    // Center Horn Boss + Emblem
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(0, 0, wheelR * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFC83D';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFC83D';
    ctx.font = '900 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(props.wheelEmblem, 0, 0);

    // Gloved Driver Hands at 9 & 3 o'clock!
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = vSpec.accentColor;
    ctx.lineWidth = 2;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.roundRect(sx * wheelR - 14, -18, 28, 36, 10);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    ctx.restore();
  }

  private drawMopedHandlebars(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    st: LumbaSantaiPhoneState,
    me: InterpCar | undefined,
    now: number,
  ) {
    const vSpec = VEHICLES_BY_ID[st.myVehicleId] ?? VEHICLES_BY_ID.V04;
    const rivalsBehind = this.getChasingRivals(st, me);
    const tSpec = TRACKS_BY_ID[st.trackId];

    ctx.save();
    // Lean the entire moped handlebar assembly smoothly into turns!
    ctx.translate(w * 0.5, h * 0.98);
    ctx.rotate(this.localSteer * 0.16);
    ctx.translate(-w * 0.5, -h * 0.98);

    const barY = h * 0.77;

    // Dual Left & Right Round Side Mirrors!
    for (const side of [-1, 1] as const) {
      const mx = w * (side === -1 ? 0.28 : 0.72);
      const my = h * 0.59;
      // Mirror stalk
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w * (side === -1 ? 0.37 : 0.63), barY);
      ctx.lineTo(mx, my + 16);
      ctx.stroke();

      // Mirror oval lens
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(mx, my, 42, 24, side * -0.1, 0, Math.PI * 2);
      ctx.fillStyle = '#0F172A';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = st.myHighBeamWarn && Math.sin(now * 0.03) > 0 ? '#FEF08A' : '#334155';
      ctx.stroke();
      ctx.clip();

      ctx.fillStyle = tSpec.skyHorizon;
      ctx.fillRect(mx - 44, my - 26, 88, 24);
      ctx.fillStyle = tSpec.roadColor;
      ctx.fillRect(mx - 44, my - 2, 88, 28);

      // Show chasing rivals on matching flank
      for (const rv of rivalsBehind) {
        if ((side === -1 && rv.lat > 1.5) || (side === 1 && rv.lat < -1.5)) continue;
        const sc = Math.max(0.3, Math.min(1, 12 / rv.dist));
        ctx.fillStyle = rv.color;
        ctx.fillRect(mx - 10 * sc, my - 2, 20 * sc, 12 * sc);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(mx - 6 * sc, my + 2, 3 * sc, 3 * sc);
        ctx.fillRect(mx + 3 * sc, my + 2, 3 * sc, 3 * sc);
      }
      ctx.restore();
    }

    // Tinted Mini Windscreen
    ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, barY - 20, w * 0.13, 38, 0, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    // Handlebar Grips + Colored Moped Fairing Body
    ctx.fillStyle = vSpec.primaryColor;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.24, barY + 12);
    ctx.quadraticCurveTo(w * 0.5, barY - 26, w * 0.76, barY + 12);
    ctx.lineTo(w * 0.66, h + 15);
    ctx.lineTo(w * 0.34, h + 15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Center Digital LCD Speedometer Cluster
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(w * 0.5 - 56, barY - 12, 112, 54, 12);
    ctx.fill();
    ctx.strokeStyle = vSpec.dashAccent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#38BDF8';
    ctx.font = '900 24px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${st.mySpeedKmh}`, w * 0.5, barY + 10);
    ctx.fillStyle = '#94A3B8';
    ctx.font = '800 9px system-ui, sans-serif';
    ctx.fillText('KM/H · ' + vSpec.plate, w * 0.5, barY + 29);

    // Malaysian Flag Sticker on Moped Fairing
    const fx = w * 0.5 - 14;
    const fy = barY + 46;
    for (let s = 0; s < 4; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#DC2626' : '#FFFFFF';
      ctx.fillRect(fx, fy + s * 4, 28, 4);
    }
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(fx, fy, 13, 9);

    // Left-Handlebar Phone GPS Mount
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(w * 0.36, barY - 30, 34, 54, 6);
    ctx.fill();
    ctx.fillStyle = '#1E3A5F';
    ctx.fillRect(w * 0.36 + 3, barY - 26, 28, 44);
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.36 + 17, barY + 14);
    ctx.lineTo(w * 0.36 + 17 - this.localSteer * 7, barY - 18);
    ctx.stroke();

    // Gloved Hands Gripping Left & Right Handlebars!
    for (const side of [-1, 1] as const) {
      const gx = w * (side === -1 ? 0.25 : 0.75);
      ctx.fillStyle = vSpec.primaryColor;
      ctx.strokeStyle = vSpec.secondaryColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(gx - 28, barY - 8, 56, 34, 14);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawVictoryConfetti(ctx: CanvasRenderingContext2D, w: number, h: number, now: number) {
    const colors = ['#FFC83D', '#00D4FF', '#EC4899', '#22C55E', '#FF7A1A'];
    for (let i = 0; i < 36; i++) {
      const x = ((i * 83 + Math.sin(now * 0.002 + i) * 35) % w + w) % w;
      const y = ((i * 41 + now * 0.14) % h);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x, y, 7, 10);
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.ro.disconnect();
    this.trackScene?.dispose();
    this.boxGeo.dispose();
    this.boxMat.dispose();
    this.durianGeo.dispose();
    this.durianMat.dispose();
    this.renderer?.dispose();
  }
}
