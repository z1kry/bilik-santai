import type { LumbaSantaiPhoneState, LumbaVehicleId } from '@bilik-santai/shared';
import { VEHICLES_BY_ID } from '../games/lumba-santai/vehicleData';
import { getBuiltTrackCurve, TRACKS_BY_ID } from '../games/lumba-santai/trackData';
import { drawMalaysianSkyline, drawSmoothArcadeRoad } from './lumbaTrackArt';
import { drawSculptedCockpit } from './lumbaCockpitArt';

export type LumbaCameraMode = 'cockpit' | 'chase';

interface InterpCar {
  id: string;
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
  progress: number;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

const imageCache = new Map<string, HTMLImageElement>();

function getImage(url: string): HTMLImageElement | null {
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.src = url;
    imageCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * Smooth Cinematic Arcade Phone Racing Engine (v3):
 * - 100% hand-crafted Malaysian parallax skylines & silky-smooth continuous Bezier road
 * - Zero zebra scanline stripes, zero sliced concept-sheet artifacts, zero callout lines
 * - Real transparent turnaround sprites (V01..V08 front/rear/rear34) for rivals & 3rd-person Chase Cam
 * - Sculpted multi-stop metallic/leather animated RHD cockpits & banking moped handlebars
 * - Live 1-tap Camera Toggle: 1st-Person Cockpit <-> 3rd-Person Chase Cam
 */
export class RacerCockpitCanvas {
  private container: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private state: LumbaSantaiPhoneState | null = null;
  private interpCars = new Map<string, InterpCar>();
  private cameraMode: LumbaCameraMode = 'cockpit';
  private localSteer = 0;
  private localDrift = false;
  private roadScroll = 0;
  private smoothCurve = 0;
  private flagAngle = 0;
  private flagVel = 0;
  private wiperPhase = 0;
  private rafId = 0;
  private lastNow = performance.now();
  private ro: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLDivElement) {
    this.container = container;
    this.container.innerHTML = '';

    this.canvas = document.createElement('canvas');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    this.container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;

    // Pre-warm all 24 clean turnaround vehicle cutout sprites
    const vids: LumbaVehicleId[] = ['V01', 'V02', 'V03', 'V04', 'V05', 'V06', 'V07', 'V08'];
    for (const v of vids) {
      getImage(`/lumba-santai/sprites/${v}_rear.png`);
      getImage(`/lumba-santai/sprites/${v}_rear34.png`);
      getImage(`/lumba-santai/sprites/${v}_front.png`);
    }

    this.ro = new ResizeObserver(() => this.handleResize());
    this.ro.observe(this.container);
    this.handleResize();

    this.rafId = requestAnimationFrame(this.tick);
  }

  setCameraMode(mode: LumbaCameraMode) {
    this.cameraMode = mode;
  }

  setLocalInput(steer: number, drift: boolean) {
    this.localSteer = steer;
    this.localDrift = drift;
  }

  updateState(next: LumbaSantaiPhoneState) {
    this.state = next;

    for (const c of next.cars) {
      const ex = this.interpCars.get(c.id);
      if (!ex) {
        this.interpCars.set(c.id, {
          id: c.id,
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
          progress: c.progress,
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
        ex.progress = c.progress;
      }
    }
  }

  private handleResize() {
    const w = Math.max(320, this.container.clientWidth || 640);
    const h = Math.max(180, this.container.clientHeight || 360);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private tick = (now: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.tick);
    const dt = Math.max(0.001, Math.min(0.05, (now - this.lastNow) / 1000));
    this.lastNow = now;

    const w = this.container.clientWidth || 640;
    const h = this.container.clientHeight || 360;
    const ctx = this.ctx;
    const st = this.state;

    // Smooth 60 FPS pose interpolation
    const alpha = Math.min(1, dt * 16);
    for (const c of this.interpCars.values()) {
      c.x += (c.tx - c.x) * alpha;
      c.y += (c.ty - c.y) * alpha;
      c.z += (c.tz - c.z) * alpha;
      c.yaw = lerpAngle(c.yaw, c.tyaw, alpha);
    }

    if (!st) {
      ctx.fillStyle = '#0B132B';
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const me = this.interpCars.get(st.myId);
    const tSpec = TRACKS_BY_ID[st.trackId];
    const vSpec = VEHICLES_BY_ID[st.myVehicleId] ?? VEHICLES_BY_ID.V01;
    const built = getBuiltTrackCurve(st.trackId);

    const speedKmh = st.mySpeedKmh;
    this.roadScroll += (speedKmh * 0.055 + 0.55) * dt;
    if (st.rainIntensity > 0.2) this.wiperPhase += dt * 4.6;

    // Sample upcoming track curvature for smooth curving perspective road
    let targetCurve = 0;
    if (me) {
      const curT = ((me.progress % 1) + 1) % 1;
      const tan0 = built.curve.getTangentAt(curT);
      const tan1 = built.curve.getTangentAt((curT + 0.045) % 1);
      const cross = tan0.x * tan1.z - tan0.z * tan1.x;
      targetCurve = Math.max(-1.25, Math.min(1.25, cross * 2.6));
    }
    this.smoothCurve += (targetCurve - this.smoothCurve) * Math.min(1, dt * 4.5);

    // Spring-damper physics for hanging Jalur Gemilang / Pandan Leaf charm
    const targetFlag =
      -this.localSteer * (this.localDrift ? 0.58 : 0.34) - this.smoothCurve * 0.16;
    const springAcc = (targetFlag - this.flagAngle) * 34 - this.flagVel * 5.2;
    this.flagVel += springAcc * dt;
    this.flagAngle = Math.max(-0.72, Math.min(0.72, this.flagAngle + this.flagVel * dt));

    const isChase = this.cameraMode === 'chase';
    const isMoped = vSpec.isMoped;
    const horizonY = h * (isChase ? 0.40 : isMoped ? 0.42 : 0.34);

    // ─── LAYER 1: BESPOKE HAND-ILLUSTRATED MALAYSIAN PARALLAX SKYLINE ───
    const panOffset = (me?.yaw ?? 0) * 185 - this.smoothCurve * 48;
    drawMalaysianSkyline(ctx, w, horizonY, st.trackId, panOffset, now);

    // Victory / Final Lap Sky Fireworks!
    if (st.myLap >= st.totalLaps || st.myFinished) {
      this.drawSkyFireworks(ctx, w, horizonY, now);
    }

    // ─── LAYER 2: SILKY-SMOOTH CONTINUOUS CURVED ARCADE ROAD ───
    const playerLatNorm = me ? this.computeMyLateralNorm(built, me) : 0;
    const project = (depth01: number, laneNorm: number) =>
      this.projectRoadPoint(w, h, horizonY, depth01, laneNorm, playerLatNorm);

    drawSmoothArcadeRoad(ctx, w, h, horizonY, st.trackId, this.roadScroll, project);

    // Overhead Color-Coded Malaysian Toll Plaza Gantry on KL Expressway (T05)
    if (me && tSpec.hasTollPlaza) {
      const curT = ((me.progress % 1) + 1) % 1;
      const distToll = (0.48 - curT + 1) % 1;
      if (distToll > 0.002 && distToll < 0.14) {
        const depth = 1 - distToll / 0.14;
        this.drawOverheadTollGantry(ctx, w, h, horizonY, depth, playerLatNorm);
      }
    }

    // Overhead Illuminated FINISH / VICTORY Archway
    if (me) {
      const curT = ((me.progress % 1) + 1) % 1;
      const distFin = (1.0 - curT) % 1;
      if (distFin > 0.002 && distFin < 0.12) {
        const depth = 1 - distFin / 0.12;
        this.drawFinishArchway(
          ctx,
          w,
          h,
          horizonY,
          depth,
          playerLatNorm,
          st.myLap >= st.totalLaps,
          now,
        );
      }
    }

    // ─── LAYER 3: REAL ILLUSTRATED RIVAL SPRITES, MYSTERY CUBES & DURIANS ───
    if (me) {
      this.drawRoadObjectsAndRivals(ctx, w, h, horizonY, st, me, playerLatNorm, now);
    }

    // ─── LAYER 4: MONSOON RAIN STREAKS (+ WIPERS IN CAR COCKPIT MODE) ───
    if (st.rainIntensity > 0.2) {
      this.drawRainAndWipers(ctx, w, h, st.rainIntensity, isChase || isMoped, now);
    }

    // Nitro golden edge speed streaks & Shield cyan shimmer
    if (st.myNitroActive) {
      this.drawNitroEdgeStreaks(ctx, w, h, now);
    }
    if (st.myShieldSec > 0 && !isChase) {
      const shGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        w * 0.24,
        w * 0.5,
        h * 0.5,
        w * 0.62,
      );
      shGrad.addColorStop(0, 'rgba(0,212,255,0)');
      shGrad.addColorStop(1, 'rgba(0,212,255,0.32)');
      ctx.fillStyle = shGrad;
      ctx.fillRect(0, 0, w, h);
    }
    if (st.myBlindedSec > 0) {
      const fa = Math.min(0.75, st.myBlindedSec * 0.3) * (0.75 + Math.sin(now * 0.03) * 0.25);
      ctx.fillStyle = `rgba(255,255,245,${fa})`;
      ctx.fillRect(0, 0, w, h);
    }

    // ─── LAYER 5: SCULPTED 1ST-PERSON COCKPIT  OR  3RD-PERSON CHASE CAM ───
    if (isChase) {
      this.drawPlayerChaseCar(ctx, w, h, st, now);
    } else {
      const chasing = this.getChasingRivals(st, me);
      drawSculptedCockpit(ctx, w, h, st, chasing, this.localSteer, this.flagAngle, now, getImage);
    }

    // Victory Confetti Shower
    if (st.myFinished) {
      this.drawVictoryConfetti(ctx, w, h, now);
    }
  };

  /**
   * 3rd-Person Arcade Chase Cam:
   * Draws the player's own ultra-clean illustrated turnaround sprite (_rear / _rear34)
   * with dynamic lean/drift tilt, tire sparks, twin nitro flames, shield dome & sleek speed pill.
   */
  private drawPlayerChaseCar(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    st: LumbaSantaiPhoneState,
    now: number,
  ) {
    const vSpec = VEHICLES_BY_ID[st.myVehicleId] ?? VEHICLES_BY_ID.V01;
    const isDrifting = this.localDrift || st.myDriftTier > 0;
    const use34 = isDrifting || Math.abs(this.localSteer) > 0.36;
    const sprite = getImage(
      `/lumba-santai/sprites/${st.myVehicleId}_${use34 ? 'rear34' : 'rear'}.png`,
    );

    const rumbleY =
      st.mySpeedKmh > 12
        ? Math.sin(now * 0.05) * (isDrifting ? 2.6 : 1.1)
        : Math.sin(now * 0.008) * 0.5;
    const cx = w * 0.5 + this.localSteer * (isDrifting ? 28 : 14);
    const baseY = h * 0.90 + rumbleY;
    const drawH = h * (vSpec.isMoped ? 0.36 : 0.38);
    const aspect = sprite ? sprite.naturalWidth / sprite.naturalHeight : 1.38;
    const drawW = drawH * aspect;

    ctx.save();
    ctx.translate(cx, baseY);

    // Rich ground contact shadow under player vehicle
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.beginPath();
    ctx.ellipse(0, 3, drawW * 0.46, drawH * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dynamic body roll & drift angle
    const lean = this.localSteer * (vSpec.isMoped ? 0.18 : isDrifting ? 0.09 : 0.045);
    ctx.rotate(lean);

    // Tier 1-3 Tire Drift Sparks + Tire Smoke
    if (isDrifting && st.mySpeedKmh > 25) {
      const spCol =
        st.myDriftTier === 3 ? '#22D3EE' : st.myDriftTier === 2 ? '#EC4899' : '#FACC15';
      // Tire smoke puffs
      ctx.fillStyle = 'rgba(226,232,240,0.28)';
      for (let i = 0; i < 4; i++) {
        const sx = (i % 2 === 0 ? -drawW * 0.28 : drawW * 0.28) + Math.sin(now * 0.02 + i) * 10;
        const sy = -6 - ((now * 0.04 + i * 7) % 18);
        ctx.beginPath();
        ctx.arc(sx, sy, 8 + (i % 3) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glowing arcade sparks
      ctx.fillStyle = spCol;
      ctx.shadowColor = spCol;
      ctx.shadowBlur = 14;
      for (let s = 0; s < 10; s++) {
        const side = s % 2 === 0 ? -1 : 1;
        const sx = side * drawW * 0.28 + Math.sin(now * 0.045 + s * 1.7) * 18 - this.localSteer * 18;
        const sy = -4 - ((now * 0.08 + s * 11) % 24);
        ctx.fillRect(sx, sy, 6, 3);
      }
      ctx.shadowBlur = 0;
    }

    // Twin Fiery Nitro Exhaust Flames
    if (st.myNitroActive) {
      const fLen = 28 + Math.sin(now * 0.06) * 9;
      for (const fx of vSpec.isMoped ? [0] : [-drawW * 0.22, drawW * 0.22]) {
        const flame = ctx.createRadialGradient(fx, -drawH * 0.14, 2, fx, -drawH * 0.08, fLen);
        flame.addColorStop(0, '#FEF08A');
        flame.addColorStop(0.45, '#FF7A1A');
        flame.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = flame;
        ctx.beginPath();
        ctx.ellipse(fx, -drawH * 0.1, 10, fLen * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw Player's Crisp Turnaround Cutout Sprite
    if (sprite) {
      ctx.save();
      const flipX = use34 && this.localSteer > 0.12 ? -1 : 1;
      ctx.scale(flipX, 1);
      ctx.drawImage(sprite, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
    }

    // Glowing Red Tail Lights Bloom
    ctx.fillStyle = isDrifting ? 'rgba(239,68,68,0.85)' : 'rgba(239,68,68,0.45)';
    ctx.shadowColor = '#EF4444';
    ctx.shadowBlur = isDrifting ? 14 : 7;
    for (const tx of vSpec.isMoped ? [0] : [-drawW * 0.31, drawW * 0.31]) {
      ctx.beginPath();
      ctx.ellipse(tx, -drawH * 0.38, vSpec.isMoped ? 8 : 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    // Touch 'n Go Translucent Cyan Shield Dome around player vehicle
    if (st.myShieldSec > 0) {
      const shield = ctx.createRadialGradient(0, -drawH * 0.48, drawW * 0.12, 0, -drawH * 0.48, drawW * 0.62);
      shield.addColorStop(0, 'rgba(0,212,255,0.06)');
      shield.addColorStop(0.75, 'rgba(0,212,255,0.24)');
      shield.addColorStop(1, 'rgba(125,211,252,0.55)');
      ctx.fillStyle = shield;
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -drawH * 0.48, drawW * 0.56, drawH * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Sleek Bottom-Center Digital Speedometer Pill in Chase Cam
    const pillW = 92;
    const pillH = 26;
    const px = w * 0.5 - pillW * 0.5;
    const py = h - pillH - 6;
    ctx.save();
    ctx.fillStyle = 'rgba(11, 19, 43, 0.84)';
    ctx.strokeStyle = st.myNitroActive ? '#FF7A1A' : '#38BDF8';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 13);
    ctx.fill();
    ctx.stroke();

    const gear = Math.min(6, Math.max(1, Math.ceil(st.mySpeedKmh / 36)));
    ctx.fillStyle = st.myNitroActive ? '#FFC83D' : '#F8FAFC';
    ctx.font = '900 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${st.mySpeedKmh} KM/H · G${gear}`, w * 0.5, py + pillH * 0.5 + 0.5);
    ctx.restore();
  }

  private computeMyLateralNorm(built: ReturnType<typeof getBuiltTrackCurve>, me: InterpCar): number {
    const curT = ((me.progress % 1) + 1) % 1;
    const pt = built.curve.getPointAt(curT);
    const tan = built.curve.getTangentAt(curT).normalize();
    const rightX = -tan.z;
    const rightZ = tan.x;
    const lat = (me.x - pt.x) * rightX + (me.z - pt.z) * rightZ;
    return Math.max(-1, Math.min(1, lat / (built.spec.roadWidth * 0.5)));
  }

  private projectRoadPoint(
    w: number,
    h: number,
    horizonY: number,
    depth01: number, // 0 = horizon, 1 = bottom of screen
    laneNorm: number, // -1..+1 relative to road half-width
    playerLatNorm: number,
  ) {
    const p = Math.max(0.01, Math.min(1.15, depth01));
    const y = horizonY + p * p * (h - horizonY);
    const roadHalfW = w * (0.045 + p * p * 0.52);
    const curveShift = this.smoothCurve * (1 - p) * (1 - p) * w * 0.24;
    const camShift = -playerLatNorm * roadHalfW * 0.68;
    const centerX = w * 0.5 + curveShift + camShift;
    const x = centerX + laneNorm * roadHalfW;
    return { x, y, roadHalfW, centerX, scale: p };
  }

  private drawOverheadTollGantry(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    horizonY: number,
    depth: number,
    playerLatNorm: number,
  ) {
    const pt = this.projectRoadPoint(w, h, horizonY, depth, 0, playerLatNorm);
    const gw = pt.roadHalfW * 2.25;
    const gh = 22 + depth * 95;
    const gy = pt.y - gh;
    const x0 = pt.centerX - gw * 0.5;

    ctx.save();
    ctx.fillStyle = '#334155';
    for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.fillRect(x0 + gw * frac - 3 * depth, gy, 6 * depth, gh);
    }
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(x0, gy - 12 * depth, gw, 26 * depth);
    const signs = [
      { label: 'SMARTTAG', bg: '#FACC15', fg: '#0F172A' },
      { label: "TOUCH 'N GO", bg: '#0284C7', fg: '#FFFFFF' },
      { label: 'RFID', bg: '#EA580C', fg: '#FFFFFF' },
      { label: 'TUNAI', bg: '#16A34A', fg: '#FFFFFF' },
    ];
    signs.forEach((s, idx) => {
      const sw = gw * 0.22;
      const sx = x0 + gw * (0.015 + idx * 0.25);
      const sh = Math.max(8, 18 * depth);
      ctx.fillStyle = s.bg;
      ctx.fillRect(sx, gy - 8 * depth, sw, sh);
      if (depth > 0.28) {
        ctx.fillStyle = s.fg;
        ctx.font = `900 ${Math.max(7, Math.round(10 * depth))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(s.label, sx + sw * 0.5, gy - 8 * depth + sh * 0.5);
      }
    });
    ctx.restore();
  }

  private drawFinishArchway(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    horizonY: number,
    depth: number,
    playerLatNorm: number,
    isFinalLap: boolean,
    now: number,
  ) {
    const pt = this.projectRoadPoint(w, h, horizonY, depth, 0, playerLatNorm);
    const gw = pt.roadHalfW * 2.2;
    const gh = 26 + depth * 110;
    const gy = pt.y - gh;
    const x0 = pt.centerX - gw * 0.5;

    ctx.save();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(x0, gy, 8 * depth, gh);
    ctx.fillRect(x0 + gw - 8 * depth, gy, 8 * depth, gh);
    ctx.fillRect(x0, gy, gw, 24 * depth);
    ctx.strokeStyle = Math.sin(now * 0.015) > 0 ? '#00D4FF' : '#EC4899';
    ctx.lineWidth = Math.max(2, 4 * depth);
    ctx.strokeRect(x0, gy, gw, 24 * depth);
    if (depth > 0.24) {
      ctx.fillStyle = '#FFC83D';
      ctx.font = `900 ${Math.max(8, Math.round(14 * depth))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        isFinalLap ? 'LUMBA SANTAI · VICTORY / FINISH!' : 'LUMBA SANTAI · START / FINISH',
        pt.centerX,
        gy + 12 * depth,
      );
    }
    ctx.restore();
  }

  private drawRoadObjectsAndRivals(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    horizonY: number,
    st: LumbaSantaiPhoneState,
    me: InterpCar,
    playerLatNorm: number,
    now: number,
  ) {
    const built = getBuiltTrackCurve(st.trackId);
    const roadHalf = built.spec.roadWidth * 0.5;
    const fwdX = Math.sin(me.yaw);
    const fwdZ = Math.cos(me.yaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;

    type DrawEntry = { dist: number; draw: () => void };
    const entries: DrawEntry[] = [];

    // 1) Floating Holographic '?' Mystery Cubes & Spiky Durian Bombs
    for (const d of st.drops) {
      if (!d.active) continue;
      const dx = d.x - me.x;
      const dz = d.z - me.z;
      const along = dx * fwdX + dz * fwdZ;
      if (along < 3.5 || along > 88) continue;
      const lat = dx * rightX + dz * rightZ;
      const depth = Math.max(0.06, Math.min(1.0, 1 - along / 90));
      const laneNorm = Math.max(-1.1, Math.min(1.1, playerLatNorm + lat / roadHalf));

      entries.push({
        dist: along,
        draw: () => {
          const pt = this.projectRoadPoint(w, h, horizonY, depth, laneNorm, playerLatNorm);
          const sz = 14 + depth * 38;
          const bob = Math.sin(now * 0.006 + d.id) * 4 * depth;
          ctx.save();
          if (d.kind === 'box') {
            const grad = ctx.createLinearGradient(
              pt.x - sz * 0.5,
              pt.y - sz,
              pt.x + sz * 0.5,
              pt.y,
            );
            grad.addColorStop(0, 'rgba(56,189,248,0.88)');
            grad.addColorStop(1, 'rgba(168,85,247,0.88)');
            ctx.fillStyle = grad;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = Math.max(1.5, 2.5 * depth);
            ctx.shadowColor = '#00D4FF';
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.roundRect(pt.x - sz * 0.5, pt.y - sz + bob, sz, sz, 6 * depth);
            ctx.fill();
            ctx.stroke();
            ctx.shadowBlur = 0;
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `900 ${Math.round(sz * 0.7)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('?', pt.x, pt.y - sz * 0.5 + bob);
          } else {
            ctx.fillStyle = '#84CC16';
            ctx.strokeStyle = '#FACC15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y - sz * 0.45, sz * 0.44, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.font = `${Math.round(sz * 0.72)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🥭', pt.x, pt.y - sz * 0.45);
          }
          ctx.restore();
        },
      });
    }

    // 2) Real Illustrated Rival Vehicle Cutout Sprites (Rear / 3/4-Rear from Turnaround Sheets!)
    for (const c of this.interpCars.values()) {
      if (c.id === st.myId || c.eliminated) continue;
      const dx = c.x - me.x;
      const dz = c.z - me.z;
      const along = dx * fwdX + dz * fwdZ;
      if (along < 3.0 || along > 92) continue;
      const lat = dx * rightX + dz * rightZ;
      const depth = Math.max(0.06, Math.min(1.02, 1 - along / 94));
      const laneNorm = Math.max(-1.15, Math.min(1.15, playerLatNorm + lat / roadHalf));

      entries.push({
        dist: along,
        draw: () => {
          const pt = this.projectRoadPoint(w, h, horizonY, depth, laneNorm, playerLatNorm);
          const vSpec = VEHICLES_BY_ID[c.vehicleId] ?? VEHICLES_BY_ID.V01;
          const use34 = c.drift || Math.abs(lat) > 2.4;
          const sprite = getImage(
            `/lumba-santai/sprites/${c.vehicleId}_${use34 ? 'rear34' : 'rear'}.png`,
          );
          const drawH = (vSpec.isMoped ? 34 : 38) + depth * depth * (vSpec.isMoped ? 132 : 148);
          const aspect = sprite ? sprite.naturalWidth / sprite.naturalHeight : 1.35;
          const drawW = drawH * aspect;

          ctx.save();
          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + 2, drawW * 0.45, drawH * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();

          if (c.drift && c.driftTier > 0) {
            const spCol =
              c.driftTier === 3 ? '#22D3EE' : c.driftTier === 2 ? '#EC4899' : '#FACC15';
            ctx.fillStyle = spCol;
            ctx.shadowColor = spCol;
            ctx.shadowBlur = 10;
            for (let s = 0; s < 6; s++) {
              const sx = pt.x + (s - 2.5) * drawW * 0.16 + Math.sin(now * 0.03 + s) * 8;
              const sy = pt.y - 4 - ((now * 0.06 + s * 9) % 16);
              ctx.fillRect(sx, sy, 4 * depth + 2, 2.5 * depth + 1);
            }
            ctx.shadowBlur = 0;
          }

          if (c.nitro) {
            ctx.fillStyle = '#FF7A1A';
            ctx.shadowColor = '#FACC15';
            ctx.shadowBlur = 12;
            const fLen = (14 + Math.sin(now * 0.05) * 6) * depth;
            for (const fx of vSpec.isMoped ? [0] : [-drawW * 0.22, drawW * 0.22]) {
              ctx.beginPath();
              ctx.ellipse(
                pt.x + fx,
                pt.y - drawH * 0.16,
                4 + 5 * depth,
                fLen * 0.4,
                0,
                0,
                Math.PI * 2,
              );
              ctx.fill();
            }
            ctx.shadowBlur = 0;
          }

          if (sprite) {
            ctx.translate(pt.x, pt.y);
            const flipX = use34 && (lat > 0 || c.steer > 0.2) ? -1 : 1;
            ctx.scale(flipX, 1);
            ctx.drawImage(sprite, -drawW * 0.5, -drawH, drawW, drawH);
          }

          if (c.shield) {
            ctx.strokeStyle = '#00D4FF';
            ctx.fillStyle = 'rgba(0,212,255,0.22)';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.ellipse(0, -drawH * 0.5, drawW * 0.56, drawH * 0.58, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        },
      });
    }

    entries.sort((a, b) => b.dist - a.dist);
    for (const e of entries) e.draw();
  }

  private getChasingRivals(st: LumbaSantaiPhoneState, me?: InterpCar) {
    if (!me) return [];
    const fwdX = Math.sin(me.yaw);
    const fwdZ = Math.cos(me.yaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const behind: { lat: number; dist: number; vehicleId: LumbaVehicleId }[] = [];

    for (const c of this.interpCars.values()) {
      if (c.id === st.myId || c.eliminated) continue;
      const dx = c.x - me.x;
      const dz = c.z - me.z;
      const along = dx * fwdX + dz * fwdZ;
      if (along < -2.2 && along > -58) {
        const lat = dx * rightX + dz * rightZ;
        behind.push({ lat, dist: -along, vehicleId: c.vehicleId });
      }
    }
    return behind.sort((a, b) => b.dist - a.dist);
  }

  private drawRainAndWipers(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    intensity: number,
    skipWipers: boolean,
    now: number,
  ) {
    ctx.save();
    ctx.strokeStyle = `rgba(186, 230, 253, ${0.42 * intensity})`;
    ctx.lineWidth = 1.6;
    const count = Math.round(52 * intensity);
    for (let i = 0; i < count; i++) {
      const rx = ((i * 73 + now * 0.18) % (w + 60)) - 30;
      const ry = (i * 119 + now * 0.8) % (h * 0.65);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 28);
      ctx.stroke();
    }

    if (!skipWipers) {
      const sweep = Math.sin(this.wiperPhase) * 0.95;
      const baseY = h * 0.65;
      for (const anchorX of [w * 0.34, w * 0.64]) {
        ctx.save();
        ctx.translate(anchorX, baseY);
        ctx.rotate(-0.55 + sweep * 0.75);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -h * 0.40);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawNitroEdgeStreaks(ctx: CanvasRenderingContext2D, w: number, h: number, now: number) {
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? 0 : 1;
      const y = (i * 53 + now * 0.14) % h;
      const len = 42 + ((i * 23) % 52);
      const x = side === 0 ? 0 : w - len;
      const grad = ctx.createLinearGradient(x, y, x + len, y);
      grad.addColorStop(0, side === 0 ? 'rgba(255,122,26,0.85)' : 'rgba(255,200,61,0)');
      grad.addColorStop(1, side === 0 ? 'rgba(255,200,61,0)' : 'rgba(255,122,26,0.85)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + len, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawSkyFireworks(ctx: CanvasRenderingContext2D, w: number, horizonY: number, now: number) {
    const colors = ['#FFC83D', '#00D4FF', '#EC4899', '#22C55E', '#FF7A1A'];
    for (let i = 0; i < 4; i++) {
      const phase = (now * 0.0012 + i * 0.27) % 1;
      const cx = w * (0.24 + i * 0.18);
      const cy = horizonY * (0.35 + (i % 2) * 0.25);
      const r = phase * 36;
      const alpha = Math.max(0, 1 - phase);
      ctx.fillStyle = colors[i % colors.length];
      ctx.globalAlpha = alpha;
      for (let j = 0; j < 10; j++) {
        const a = (j / 10) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawVictoryConfetti(ctx: CanvasRenderingContext2D, w: number, h: number, now: number) {
    const colors = ['#FFC83D', '#00D4FF', '#EC4899', '#22C55E', '#FF7A1A'];
    for (let i = 0; i < 40; i++) {
      const x = (((i * 83 + Math.sin(now * 0.002 + i) * 35) % w) + w) % w;
      const y = (i * 41 + now * 0.14) % h;
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x, y, 7, 10);
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.ro.disconnect();
  }
}
