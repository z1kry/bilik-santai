import type { LumbaSantaiPhoneState, LumbaTrackId, LumbaVehicleId } from '@bilik-santai/shared';
import { VEHICLES_BY_ID } from '../games/lumba-santai/vehicleData';
import { getBuiltTrackCurve, TRACKS_BY_ID } from '../games/lumba-santai/trackData';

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
 * Artwork-First Illustrated 2.5D Phone Cockpit Engine:
 * - Zero blocky low-poly 3D cubes!
 * - Layer 1: Scrolling real painted Malaysian skyline backdrop (backdrops/T01..T12.webp)
 * - Layer 2: 60 FPS curved perspective road with wet neon reflections, kerbs, glowing green chevrons,
 *            roadside stalls/lanterns/palms, color-coded Malaysian Toll Gantries & Finish archway
 * - Layer 3: Real transparent rival vehicle sprites from all 8 turnaround sheets (rear + 3/4 rear)
 *            with drift sparks, twin nitro exhaust flames & Touch 'n Go shield domes
 * - Layer 4: Live rearview / dual moped side mirror reflections using real Front turnaround sprites
 * - Layer 5: Real transparent-windshield cockpit / handlebar artwork from Volume 1 & Volume 2 sheets
 *            with live KM/H cluster readout, monsoon rain wipers, nitro edge streaks & confetti!
 */
export class RacerCockpitCanvas {
  private container: HTMLDivElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private state: LumbaSantaiPhoneState | null = null;
  private interpCars = new Map<string, InterpCar>();
  private localSteer = 0;
  private localDrift = false;
  private roadScroll = 0;
  private smoothCurve = 0;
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

    // Pre-warm common vehicle sprites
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

  setLocalInput(steer: number, drift: boolean) {
    this.localSteer = steer;
    this.localDrift = drift;
  }

  updateState(next: LumbaSantaiPhoneState) {
    this.state = next;
    // Warm active cockpit & track backdrop immediately
    getImage(`/lumba-santai/cockpits/${next.myVehicleId}.png`);
    getImage(`/lumba-santai/backdrops/${next.trackId}.webp`);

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
    this.roadScroll += (speedKmh * 0.055 + 0.6) * dt;
    if (st.rainIntensity > 0.2) this.wiperPhase += dt * 4.6;

    // Sample upcoming track curvature for authentic curving 2.5D perspective road!
    let targetCurve = 0;
    if (me) {
      const curT = ((me.progress % 1) + 1) % 1;
      const tan0 = built.curve.getTangentAt(curT);
      const tan1 = built.curve.getTangentAt((curT + 0.045) % 1);
      const cross = tan0.x * tan1.z - tan0.z * tan1.x;
      targetCurve = Math.max(-1.3, Math.min(1.3, cross * 2.8));
    }
    this.smoothCurve += (targetCurve - this.smoothCurve) * Math.min(1, dt * 4.5);

    const isMoped = vSpec.isMoped;
    const horizonY = h * (isMoped ? 0.42 : 0.33);

    // ─── LAYER 1: SKY GRADIENT + REAL SCROLLING PAINTED HORIZON BACKDROP ───
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0, tSpec.skyTop);
    skyGrad.addColorStop(1, tSpec.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY + 8);

    const backdropImg = getImage(`/lumba-santai/backdrops/${st.trackId}.webp`);
    if (backdropImg) {
      const panoH = Math.round(horizonY * 0.86);
      const panoW = Math.round(panoH * (backdropImg.naturalWidth / backdropImg.naturalHeight));
      const panSpeed = ((me?.yaw ?? 0) * 190 - this.smoothCurve * 45);
      const offsetX = -(((panSpeed % panoW) + panoW) % panoW);
      const drawY = horizonY - panoH + 6;
      for (let x = offsetX; x < w; x += panoW) {
        ctx.drawImage(backdropImg, x, drawY, panoW + 1, panoH);
      }
      // Soft atmospheric feather at top edge of panorama so it blends seamlessly into skyTop
      const topBlend = ctx.createLinearGradient(0, drawY, 0, drawY + 26);
      topBlend.addColorStop(0, tSpec.skyTop);
      topBlend.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = topBlend;
      ctx.fillRect(0, drawY, w, 26);
    }

    // Victory / Final Lap Sky Fireworks!
    if (st.myLap >= st.totalLaps || st.myFinished) {
      this.drawSkyFireworks(ctx, w, horizonY, now);
    }

    // ─── LAYER 2: 60 FPS CURVED 2.5D PERSPECTIVE ROAD + CHEVRONS + PROPS ───
    const playerLatNorm = me ? this.computeMyLateralNorm(built, me) : 0;
    this.drawPerspectiveRoad(ctx, w, h, horizonY, st, tSpec, playerLatNorm, now);

    // ─── LAYER 3: REAL ILLUSTRATED RIVAL SPRITES, MYSTERY CUBES & DURIANS ───
    if (me) {
      this.drawRoadObjectsAndRivals(ctx, w, h, horizonY, st, me, playerLatNorm, now);
    }

    // ─── LAYER 4: MONSOON RAIN STREAKS & WIPERS (BEHIND COCKPIT FRAME) ───
    if (st.rainIntensity > 0.2) {
      this.drawRainAndWipers(ctx, w, h, st.rainIntensity, isMoped, now);
    }

    // Nitro golden edge speed streaks & Shield cyan shimmer
    if (st.myNitroActive) {
      this.drawNitroEdgeStreaks(ctx, w, h, now);
    }
    if (st.myShieldSec > 0) {
      const shGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.24, w * 0.5, h * 0.5, w * 0.62);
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

    // ─── LAYER 5: LIVE REARVIEW / SIDE MIRRORS + REAL ILLUSTRATED COCKPIT ARTWORK ───
    this.drawCockpitAndMirrors(ctx, w, h, st, me, vSpec.isMoped, now);

    // Victory Confetti Shower
    if (st.myFinished) {
      this.drawVictoryConfetti(ctx, w, h, now);
    }
  };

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

  private drawPerspectiveRoad(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    horizonY: number,
    st: LumbaSantaiPhoneState,
    tSpec: (typeof TRACKS_BY_ID)[LumbaTrackId],
    playerLatNorm: number,
    now: number,
  ) {
    const strips = 48;
    const roadBase = tSpec.roadColor;
    const isWet = tSpec.surface === 'wet';
    const isMud = tSpec.surface === 'mud';
    const isBrick = tSpec.surface === 'brick';

    for (let i = 0; i < strips; i++) {
      const p0 = i / strips;
      const p1 = (i + 1) / strips;
      const r0 = this.projectRoadPoint(w, h, horizonY, p0, 0, playerLatNorm);
      const r1 = this.projectRoadPoint(w, h, horizonY, p1, 0, playerLatNorm);

      // Perspective z-distance for alternating rumble strip band
      const zWorld = 1 / Math.max(0.04, p0);
      const band = Math.floor(zWorld * 0.75 + this.roadScroll * 1.45) % 2 === 0;

      // Ground / Shoulder
      ctx.fillStyle = band ? tSpec.groundColor : this.shadeHex(tSpec.groundColor, 14);
      ctx.fillRect(0, r0.y, w, Math.ceil(r1.y - r0.y) + 1);

      // Kerb / Barrier outer strips
      const k0 = r0.roadHalfW * 1.12;
      const k1 = r1.roadHalfW * 1.12;
      ctx.fillStyle = band ? tSpec.kerbA : tSpec.kerbB;
      ctx.beginPath();
      ctx.moveTo(r0.centerX - k0, r0.y);
      ctx.lineTo(r0.centerX + k0, r0.y);
      ctx.lineTo(r1.centerX + k1, r1.y + 1);
      ctx.lineTo(r1.centerX - k1, r1.y + 1);
      ctx.closePath();
      ctx.fill();

      // Road Surface
      const surfaceCol = isMud
        ? band ? '#7C4523' : '#6D3B1E'
        : isBrick
          ? band ? '#6B382E' : '#5E3027'
          : band ? roadBase : this.shadeHex(roadBase, 8);
      ctx.fillStyle = surfaceCol;
      ctx.beginPath();
      ctx.moveTo(r0.centerX - r0.roadHalfW, r0.y);
      ctx.lineTo(r0.centerX + r0.roadHalfW, r0.y);
      ctx.lineTo(r1.centerX + r1.roadHalfW, r1.y + 1);
      ctx.lineTo(r1.centerX - r1.roadHalfW, r1.y + 1);
      ctx.closePath();
      ctx.fill();

      // Wet neon reflection sheen on monsoon / city twilight tracks
      if (isWet && i > 6) {
        ctx.fillStyle = band ? 'rgba(56,189,248,0.08)' : 'rgba(250,204,21,0.06)';
        ctx.beginPath();
        ctx.moveTo(r0.centerX - r0.roadHalfW * 0.72, r0.y);
        ctx.lineTo(r0.centerX + r0.roadHalfW * 0.72, r0.y);
        ctx.lineTo(r1.centerX + r1.roadHalfW * 0.72, r1.y + 1);
        ctx.lineTo(r1.centerX - r1.roadHalfW * 0.72, r1.y + 1);
        ctx.closePath();
        ctx.fill();
      }

      // Dashed Lane Markings + Outer White Lines
      if (band && !isMud) {
        ctx.fillStyle = 'rgba(248,250,252,0.65)';
        for (const lf of [-0.33, 0.33]) {
          const lx0 = r0.centerX + lf * r0.roadHalfW;
          const lx1 = r1.centerX + lf * r1.roadHalfW;
          const lw0 = Math.max(1, r0.roadHalfW * 0.025);
          const lw1 = Math.max(1.5, r1.roadHalfW * 0.025);
          ctx.beginPath();
          ctx.moveTo(lx0 - lw0, r0.y);
          ctx.lineTo(lx0 + lw0, r0.y);
          ctx.lineTo(lx1 + lw1, r1.y + 1);
          ctx.lineTo(lx1 - lw1, r1.y + 1);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Glowing Neon Green Floor Boost Chevrons (>>>) matching all 3 gameplay videos!
    for (let ci = 0; ci < 5; ci++) {
      const p = ((this.roadScroll * 0.34 + ci / 5) % 1);
      if (p < 0.1) continue;
      const pt = this.projectRoadPoint(w, h, horizonY, p, 0, playerLatNorm);
      const cw = pt.roadHalfW * 0.36;
      const ch = 6 + p * 18;
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.42 + p * 0.45})`;
      ctx.shadowColor = '#22C55E';
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2 + p * 4;
      ctx.beginPath();
      ctx.moveTo(pt.x - cw * 0.5, pt.y + ch * 0.4);
      ctx.lineTo(pt.x, pt.y - ch * 0.5);
      ctx.lineTo(pt.x + cw * 0.5, pt.y + ch * 0.4);
      ctx.stroke();
      ctx.restore();
    }

    // Roadside Iconic Scenery Props rushing past (Stalls / Lanterns / Palms / Streetlamps)
    for (let pi = 0; pi < 6; pi++) {
      const p = ((this.roadScroll * 0.28 + pi / 6) % 1);
      if (p < 0.08) continue;
      for (const side of [-1, 1] as const) {
        const pt = this.projectRoadPoint(w, h, horizonY, p, side * 1.32, playerLatNorm);
        const s = 14 + p * 74;
        if (tSpec.landmark === 'kampung-sawit' || tSpec.landmark === 'langkawi-eagle') {
          // Palm tree silhouette
          ctx.fillStyle = '#5C2D16';
          ctx.fillRect(pt.x - s * 0.06, pt.y - s, s * 0.12, s);
          ctx.fillStyle = '#15803D';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y - s, s * 0.42, Math.PI, 0);
          ctx.fill();
        } else if (tSpec.landmark === 'kl-pasar' || tSpec.landmark === 'jonker-street') {
          // Glowing Pasar Malam / Jonker Red Lantern stall
          const col = tSpec.landmark === 'jonker-street' ? '#DC2626' : pi % 2 === 0 ? '#F59E0B' : '#0284C7';
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(pt.x - s * 0.55, pt.y - s * 0.45);
          ctx.lineTo(pt.x, pt.y - s * 0.85);
          ctx.lineTo(pt.x + s * 0.55, pt.y - s * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
          ctx.fillRect(pt.x - s * 0.4, pt.y - s * 0.45, s * 0.8, s * 0.45);
        } else {
          // Highway glowing streetlamp + chevron board
          ctx.fillStyle = '#334155';
          ctx.fillRect(pt.x - s * 0.04, pt.y - s, s * 0.08, s);
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y - s, s * 0.12, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Overhead Color-Coded Malaysian Toll Plaza Gantry on KL Expressway (T05) when approaching t ≈ 0.48!
    const me = this.interpCars.get(st.myId);
    if (me && tSpec.hasTollPlaza) {
      const curT = ((me.progress % 1) + 1) % 1;
      const distToll = ((0.48 - curT + 1) % 1);
      if (distToll > 0.002 && distToll < 0.14) {
        const depth = 1 - distToll / 0.14;
        this.drawOverheadTollGantry(ctx, w, h, horizonY, depth, playerLatNorm);
      }
    }

    // Overhead Illuminated FINISH / VICTORY Archway when approaching Start/Finish line!
    if (me) {
      const curT = ((me.progress % 1) + 1) % 1;
      const distFin = ((1.0 - curT) % 1);
      if (distFin > 0.002 && distFin < 0.12) {
        const depth = 1 - distFin / 0.12;
        this.drawFinishArchway(ctx, w, h, horizonY, depth, playerLatNorm, st.myLap >= st.totalLaps, now);
      }
    }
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
    // Pillars
    ctx.fillStyle = '#334155';
    for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.fillRect(x0 + gw * frac - 3 * depth, gy, 6 * depth, gh);
    }
    // Overhead beam
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(x0, gy - 12 * depth, gw, 26 * depth);
    // 4 Authentic Malaysian Toll Lane Signs!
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
            // Glowing holographic purple/cyan '?' cube matching all 3 videos!
            const grad = ctx.createLinearGradient(pt.x - sz * 0.5, pt.y - sz, pt.x + sz * 0.5, pt.y);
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
            // Spiky golden-green Durian Bomb!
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
          // Ground contact shadow
          ctx.fillStyle = 'rgba(0,0,0,0.48)';
          ctx.beginPath();
          ctx.ellipse(pt.x, pt.y + 2, drawW * 0.45, drawH * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();

          // Drift magenta/amber/cyan spark trails behind tires!
          if (c.drift && c.driftTier > 0) {
            const spCol = c.driftTier === 3 ? '#22D3EE' : c.driftTier === 2 ? '#EC4899' : '#FACC15';
            ctx.fillStyle = spCol;
            ctx.shadowColor = spCol;
            ctx.shadowBlur = 10;
            for (let s = 0; s < 6; s++) {
              const sx = pt.x + ((s - 2.5) * drawW * 0.16) + Math.sin(now * 0.03 + s) * 8;
              const sy = pt.y - 4 - ((now * 0.06 + s * 9) % 16);
              ctx.fillRect(sx, sy, 4 * depth + 2, 2.5 * depth + 1);
            }
            ctx.shadowBlur = 0;
          }

          // Twin fiery nitro exhaust flames!
          if (c.nitro) {
            ctx.fillStyle = '#FF7A1A';
            ctx.shadowColor = '#FACC15';
            ctx.shadowBlur = 12;
            const fLen = (14 + Math.sin(now * 0.05) * 6) * depth;
            for (const fx of vSpec.isMoped ? [0] : [-drawW * 0.22, drawW * 0.22]) {
              ctx.beginPath();
              ctx.ellipse(pt.x + fx, pt.y - drawH * 0.16, 4 + 5 * depth, fLen * 0.4, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.shadowBlur = 0;
          }

          // Draw real transparent Turnaround Vehicle Sprite!
          if (sprite) {
            ctx.translate(pt.x, pt.y);
            // Flip 3/4 rear sprite cleanly when car sits on right flank / drifts right!
            const flipX = use34 && (lat > 0 || c.steer > 0.2) ? -1 : 1;
            ctx.scale(flipX, 1);
            ctx.drawImage(sprite, -drawW * 0.5, -drawH, drawW, drawH);
          }

          // Touch 'n Go translucent cyan shield bubble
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

    // Painter's algorithm: far -> near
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

  private drawMirrorBox(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    mw: number,
    mh: number,
    st: LumbaSantaiPhoneState,
    rivals: { lat: number; dist: number; vehicleId: LumbaVehicleId }[],
    now: number,
  ) {
    const tSpec = TRACKS_BY_ID[st.trackId];
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, mw, mh, 8);
    ctx.clip();

    // Sky + receding road inside mirror
    ctx.fillStyle = tSpec.skyHorizon;
    ctx.fillRect(x, y, mw, mh * 0.48);
    ctx.fillStyle = tSpec.roadColor;
    ctx.fillRect(x, y + mh * 0.48, mw, mh * 0.52);

    // Draw real Front-View Turnaround Rival Sprites chasing behind!
    for (const rv of rivals) {
      const sprite = getImage(`/lumba-santai/sprites/${rv.vehicleId}_front.png`);
      const sc = Math.max(0.28, Math.min(1.0, 13 / rv.dist));
      const rx = x + mw * 0.5 - (rv.lat / 9.5) * (mw * 0.36);
      const ry = y + mh * 0.58 + sc * mh * 0.24;
      const sh = mh * 0.58 * sc;
      const sw = sprite ? sh * (sprite.naturalWidth / sprite.naturalHeight) : sh * 1.25;
      if (sprite) {
        ctx.drawImage(sprite, rx - sw * 0.5, ry - sh * 0.65, sw, sh);
      }
      // Glowing headlights facing us!
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(rx - sw * 0.32, ry - sh * 0.14, 3 * sc + 1, 2.5 * sc + 1);
      ctx.fillRect(rx + sw * 0.22, ry - sh * 0.14, 3 * sc + 1, 2.5 * sc + 1);
    }

    if (st.myHighBeamWarn) {
      ctx.fillStyle = `rgba(255,255,220,${0.38 + Math.sin(now * 0.04) * 0.28})`;
      ctx.fillRect(x, y, mw, mh);
    }
    ctx.restore();
  }

  private drawCockpitAndMirrors(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    st: LumbaSantaiPhoneState,
    me: InterpCar | undefined,
    isMoped: boolean,
    now: number,
  ) {
    const cockpitImg = getImage(`/lumba-santai/cockpits/${st.myVehicleId}.png`);
    const chasing = this.getChasingRivals(st, me);

    // Subtle tactile road rumble + steering lean!
    const rumbleY = st.mySpeedKmh > 15 ? Math.sin(now * 0.045) * (st.myDriftTier > 0 ? 2.2 : 0.9) : 0;
    const swayX = -this.localSteer * (this.localDrift ? 7 : 3);

    ctx.save();
    if (isMoped) {
      // Mopeds (V04 Kapcai / V05 Delivery Scooter): lean smoothly into curves!
      const drawW = Math.min(w * 0.92, h * 1.95);
      const drawH = drawW * (420 / 960);
      const dx = (w - drawW) * 0.5;
      const dy = h - drawH * 0.94 + rumbleY;

      ctx.translate(w * 0.5, h);
      ctx.rotate(this.localSteer * 0.14);
      ctx.translate(-w * 0.5, -h);

      // Draw Live Dual Oval Side Mirrors behind the transparent mirror lenses!
      const leftChasers = chasing.filter((c) => c.lat <= 2.5);
      const rightChasers = chasing.filter((c) => c.lat >= -2.5);
      this.drawMirrorBox(ctx, dx + drawW * 0.09, dy + drawH * 0.05, drawW * 0.15, drawH * 0.22, st, leftChasers, now);
      this.drawMirrorBox(ctx, dx + drawW * 0.76, dy + drawH * 0.05, drawW * 0.15, drawH * 0.22, st, rightChasers, now);

      if (cockpitImg) {
        ctx.drawImage(cockpitImg, dx, dy, drawW, drawH);
      }

      // Live glowing digital KM/H badge right over the moped LCD speedo!
      const sx = dx + drawW * 0.525;
      const sy = dy + drawH * 0.42;
      ctx.fillStyle = 'rgba(8, 20, 42, 0.92)';
      ctx.beginPath();
      ctx.roundRect(sx - 26, sy - 11, 52, 22, 5);
      ctx.fill();
      ctx.fillStyle = st.myNitroActive ? '#FF7A1A' : '#38BDF8';
      ctx.font = '900 14px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${st.mySpeedKmh}`, sx, sy);
    } else {
      // 4-Wheel Malaysian Cars: Match the EXACT 1st-person gameplay mockup proportions!
      // Top ~62% = open windshield & live 2.5D road + rearview mirror/flag at top;
      // Bottom ~38% = real illustrated dashboard, gauges & steering wheel (cropping footwell pedals below screen!)
      const pad = 12;
      const dx = -pad + swayX;
      const drawW = w + pad * 2;

      // 1) Draw Live Rearview Mirror reflection tightly clipped inside top-center mirror bezel!
      const mirW = drawW * 0.14;
      const mirH = h * 0.068;
      const mirX = dx + drawW * 0.43;
      const mirY = 2 + rumbleY * 0.35;
      this.drawMirrorBox(ctx, mirX, mirY, mirW, mirH, st, chasing, now);

      if (cockpitImg) {
        const iw = cockpitImg.naturalWidth;
        const ih = cockpitImg.naturalHeight;

        // 2) Clean seamless angled A-pillars connecting roof corners down to the real dashboard!
        const pCol = VEHICLES_BY_ID[st.myVehicleId]?.interiorColor ?? '#1E293B';
        ctx.fillStyle = pCol;
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        // Left A-pillar
        ctx.beginPath();
        ctx.moveTo(dx, 0);
        ctx.lineTo(dx + drawW * 0.145, 0);
        ctx.lineTo(dx + drawW * 0.225, h * 0.59 + rumbleY);
        ctx.lineTo(dx, h * 0.59 + rumbleY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Right A-pillar
        ctx.beginPath();
        ctx.moveTo(dx + drawW, 0);
        ctx.lineTo(dx + drawW * 0.855, 0);
        ctx.lineTo(dx + drawW * 0.775, h * 0.59 + rumbleY);
        ctx.lineTo(dx + drawW, h * 0.59 + rumbleY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 3) Top Center Slice: Real Rearview Mirror bezel & hanging Malaysian flag / pandan leaves!
        ctx.drawImage(
          cockpitImg,
          Math.round(iw * 0.36),
          0,
          Math.round(iw * 0.28),
          Math.round(ih * 0.30),
          dx + drawW * 0.36,
          -2 + rumbleY * 0.35,
          drawW * 0.28,
          h * 0.33,
        );

        // 4) Lower Cabin Slice: Real illustrated dashboard, gauges, tissue box, taxi meter & steering wheel!
        const dashTopY = h * 0.54 + rumbleY;
        const dashDrawH = h * 0.49;
        ctx.drawImage(
          cockpitImg,
          0,
          Math.round(ih * 0.25),
          iw,
          Math.round(ih * 0.59),
          dx,
          dashTopY,
          drawW,
          dashDrawH,
        );
      }

      // 5) Live glowing digital KM/H badge right over the right-hand instrument cluster!
      const gx = dx + drawW * 0.725;
      const gy = h * 0.715 + rumbleY;
      ctx.fillStyle = 'rgba(7, 15, 32, 0.92)';
      ctx.beginPath();
      ctx.roundRect(gx - 28, gy - 12, 56, 24, 6);
      ctx.fill();
      ctx.strokeStyle = st.myNitroActive ? '#FF7A1A' : '#00D4FF';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '900 13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${st.mySpeedKmh}`, gx, gy - 0.5);
    }
    ctx.restore();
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
    ctx.strokeStyle = `rgba(186, 230, 253, ${0.42 * intensity})`;
    ctx.lineWidth = 1.6;
    const count = Math.round(52 * intensity);
    for (let i = 0; i < count; i++) {
      const rx = ((i * 73 + now * 0.18) % (w + 60)) - 30;
      const ry = ((i * 119 + now * 0.8) % (h * 0.65));
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 10, ry + 28);
      ctx.stroke();
    }

    if (!isMoped) {
      const sweep = Math.sin(this.wiperPhase) * 0.95;
      const baseY = h * 0.64;
      for (const anchorX of [w * 0.34, w * 0.64]) {
        ctx.save();
        ctx.translate(anchorX, baseY);
        ctx.rotate(-0.55 + sweep * 0.75);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -h * 0.42);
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
      const y = ((i * 53 + now * 0.14) % h);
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
      const phase = ((now * 0.0012 + i * 0.27) % 1);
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
      const x = ((i * 83 + Math.sin(now * 0.002 + i) * 35) % w + w) % w;
      const y = ((i * 41 + now * 0.14) % h);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x, y, 7, 10);
    }
  }

  private shadeHex(hex: string, delta: number): string {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return hex;
    const r = Math.min(255, Math.max(0, parseInt(clean.slice(0, 2), 16) + delta));
    const g = Math.min(255, Math.max(0, parseInt(clean.slice(2, 4), 16) + delta));
    const b = Math.min(255, Math.max(0, parseInt(clean.slice(4, 6), 16) + delta));
    return `rgb(${r},${g},${b})`;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.ro.disconnect();
  }
}
