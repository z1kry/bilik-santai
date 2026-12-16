import type { LumbaTrackId } from '@bilik-santai/shared';
import { TRACKS_BY_ID } from '../games/lumba-santai/trackData';

export interface RoadProjectFn {
  (depth01: number, laneNorm: number): {
    x: number;
    y: number;
    roadHalfW: number;
    centerX: number;
    scale: number;
  };
}

/**
 * Hand-crafted Smooth Cinematic Arcade Malaysian Skyline & Landscape Renderer
 * Zero smeared photo crops, zero seams — rich multi-layer parallax vector-painted art for all 9 flagship circuits!
 */
export function drawMalaysianSkyline(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizonY: number,
  trackId: LumbaTrackId,
  panOffset: number,
  now: number,
) {
  const spec = TRACKS_BY_ID[trackId];
  ctx.save();

  // 1) Rich Multi-Stop Atmospheric Sky Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 8);
  sky.addColorStop(0, spec.skyTop);
  sky.addColorStop(0.65, spec.fogColor);
  sky.addColorStop(1, spec.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizonY + 8);

  // Subtle stars on night circuits OR glowing golden sunset orb on dusk/sunset circuits
  const isSunset = trackId === 'T12' || trackId === 'T04' || trackId === 'T06' || trackId === 'T09';
  if (isSunset) {
    const sunX = w * 0.34 - (panOffset % 140) * 0.25;
    const sunY = horizonY * 0.72;
    const halo = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 120);
    halo.addColorStop(0, 'rgba(255,250,210,0.95)');
    halo.addColorStop(0.28, 'rgba(251,146,60,0.55)');
    halo.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, horizonY + 6);

    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(sunX, sunY, trackId === 'T12' ? 28 : 22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 28; i++) {
      const sx = (((i * 97 - panOffset * 0.15) % w) + w) % w;
      const sy = (i * 43) % Math.max(20, horizonY * 0.65);
      ctx.fillRect(sx, sy, i % 3 === 0 ? 2 : 1.3, i % 3 === 0 ? 2 : 1.3);
    }
  }

  // Soft atmospheric horizon haze glow
  const haze = ctx.createLinearGradient(0, horizonY - 46, 0, horizonY + 4);
  haze.addColorStop(0, 'rgba(255,255,255,0)');
  haze.addColorStop(1, isSunset ? 'rgba(253,186,116,0.34)' : 'rgba(56,189,248,0.22)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, horizonY - 46, w, 50);

  const shift = -(((panOffset * 0.45) % w) + w) % w;

  // 2) Circuit-Specific Hand-Illustrated Malaysian Landmark Silhouettes
  if (trackId === 'T01' || trackId === 'T05') {
    // KL Skyline: Petronas Twin Towers + KL Tower + Distant Skyscrapers + Gliding Monorail (T01)
    drawCityBuildingsLayer(ctx, w, horizonY, shift * 0.5, '#0F172A', '#38BDF8', 0.35);
    const towerX = (((w * 0.68 + shift * 0.35) % (w + 180)) + (w + 180)) % (w + 180) - 90;
    drawPetronasTwinTowers(ctx, towerX, horizonY, horizonY * 0.86, trackId === 'T05');
    drawKLTower(ctx, towerX + 122, horizonY, horizonY * 0.68);

    if (trackId === 'T01') {
      // Animated Overhead KL Monorail Beam & Glowing Train!
      const railY = horizonY - 38;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, railY, w, 6);
      for (let px = 30; px < w; px += 95) {
        ctx.fillRect(px, railY + 6, 8, 34);
      }
      const trainX = ((now * 0.09) % (w + 180)) - 120;
      const tGrad = ctx.createLinearGradient(trainX, railY - 12, trainX, railY);
      tGrad.addColorStop(0, '#F8FAFC');
      tGrad.addColorStop(1, '#38BDF8');
      ctx.fillStyle = tGrad;
      ctx.beginPath();
      ctx.roundRect(trainX, railY - 12, 92, 12, 5);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      for (let wx = 10; wx < 80; wx += 14) {
        ctx.fillRect(trainX + wx, railY - 9, 9, 5);
      }
    }
  } else if (trackId === 'T06') {
    // Penang Bridge Twilight Sprint: Shimmering Strait + Twin Cable-Stayed Pylons + Suspension Cables!
    drawMountainRidge(ctx, w, horizonY, shift * 0.25, '#2E1A47', 0.32);
    const bCenter = w * 0.54 + Math.sin(panOffset * 0.004) * 55;
    drawPenangBridgePylons(ctx, bCenter, horizonY, horizonY * 0.8);
  } else if (trackId === 'T12') {
    // Langkawi Coastal Highway: Limestone Karst Cliffs + Dataran Lang Spread-Wing Eagle + Palm Bay!
    drawMountainRidge(ctx, w, horizonY, shift * 0.25, '#4A2545', 0.44);
    const eagleX = w * 0.26 - Math.sin(panOffset * 0.004) * 35;
    drawDataranLangEagle(ctx, eagleX, horizonY, horizonY * 0.62);
    drawPalmSilhouetteCluster(ctx, w * 0.78, horizonY, 5);
  } else if (trackId === 'T03') {
    // Genting Touge: Layered Misty Mountain Ridges + Glowing Hilltop Genting Resort + Awana SkyWay Cable Cars!
    drawMountainRidge(ctx, w, horizonY, shift * 0.2, '#13263A', 0.62);
    drawMountainRidge(ctx, w, horizonY, shift * 0.45 + 90, '#0E1F30', 0.44);
    drawGentingResort(ctx, w * 0.72, horizonY - horizonY * 0.38);
    // Overhead cable + gliding colorful Awana SkyWay gondolas!
    ctx.strokeStyle = 'rgba(203,213,225,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, horizonY * 0.22);
    ctx.quadraticCurveTo(w * 0.5, horizonY * 0.36, w, horizonY * 0.14);
    ctx.stroke();
    const pods = ['#EF4444', '#00D4FF', '#FACC15'];
    pods.forEach((col, i) => {
      const t = ((now * 0.00008 + i * 0.33) % 1);
      const px = t * w;
      const py = horizonY * (0.22 + Math.sin(t * Math.PI) * 0.09);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(px - 8, py + 4, 16, 11, 3);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(px - 6, py + 6, 12, 4);
    });
  } else if (trackId === 'T09') {
    // Cameron Highlands: Rolling Emerald Terraced Tea Hills + Tudor Cottages + Soft Valley Mist!
    drawTeaTerraces(ctx, w, horizonY, shift * 0.25, '#14532D', 0.52);
    drawTeaTerraces(ctx, w, horizonY, shift * 0.5 + 70, '#15803D', 0.34);
    drawTudorCottage(ctx, w * 0.22, horizonY - 22);
    drawTudorCottage(ctx, w * 0.76, horizonY - 26);
  } else if (trackId === 'T11') {
    // Sepang International Circuit: Stadium Floodlight Cones + Iconic Curved White Hibiscus Grandstand Roof!
    drawSepangGrandstand(ctx, w, horizonY, shift * 0.3);
  } else if (trackId === 'T08') {
    // Jonker Street Night Run: Melaka Red Christ Church + Clock Tower + Glowing Overhead Chinese Red Lanterns!
    drawJonkerSkyline(ctx, w, horizonY, shift * 0.28);
  } else if (trackId === 'T04') {
    // Kampung Sawit Dirt Circuit: Golden Palm Oil Plantation Hills + Wooden Stilt Houses!
    drawMountainRidge(ctx, w, horizonY, shift * 0.2, '#365314', 0.36);
    drawPalmSilhouetteCluster(ctx, w * 0.2, horizonY, 6);
    drawPalmSilhouetteCluster(ctx, w * 0.78, horizonY, 6);
    drawKampungHut(ctx, w * 0.84, horizonY - 2);
    drawKampungHut(ctx, w * 0.14, horizonY - 2);
  }

  ctx.restore();
}

function drawCityBuildingsLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizonY: number,
  shift: number,
  fill: string,
  winColor: string,
  density: number,
) {
  ctx.fillStyle = fill;
  for (let i = 0; i < 24; i++) {
    const bw = 24 + (i % 4) * 14;
    const bh = 26 + ((i * 37) % 62);
    const bx = (((i * 46 + shift) % (w + 60)) + (w + 60)) % (w + 60) - 30;
    ctx.fillStyle = fill;
    ctx.fillRect(bx, horizonY - bh, bw, bh + 4);
    ctx.fillStyle = winColor;
    ctx.globalAlpha = density;
    for (let wy = horizonY - bh + 6; wy < horizonY - 6; wy += 9) {
      for (let wx = bx + 4; wx < bx + bw - 5; wx += 7) {
        if ((wx + wy + i) % 3 !== 0) ctx.fillRect(wx, wy, 3, 4);
      }
    }
    ctx.globalAlpha = 1;
  }
}

function drawPetronasTwinTowers(
  ctx: CanvasRenderingContext2D,
  cx: number,
  horizonY: number,
  height: number,
  rainy: boolean,
) {
  ctx.save();
  const bodyGrad = ctx.createLinearGradient(cx - 26, horizonY - height, cx + 26, horizonY);
  bodyGrad.addColorStop(0, rainy ? '#BAE6FD' : '#E0F2FE');
  bodyGrad.addColorStop(0.5, '#64748B');
  bodyGrad.addColorStop(1, '#1E293B');

  for (const dx of [-18, 18]) {
    const tx = cx + dx;
    // Tapered twin tower tiers
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(tx - 9, horizonY - height * 0.62, 18, height * 0.62);
    ctx.fillRect(tx - 7, horizonY - height * 0.80, 14, height * 0.20);
    ctx.fillRect(tx - 4.5, horizonY - height * 0.90, 9, height * 0.12);
    // Needle spire
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, horizonY - height * 0.90);
    ctx.lineTo(tx, horizonY - height);
    ctx.stroke();

    // Glowing horizontal ring lights
    ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
    for (let y = horizonY - height * 0.85; y < horizonY - 8; y += 8) {
      ctx.fillRect(tx - 6, y, 12, 2);
    }
  }

  // Iconic Double-Decker Skybridge
  ctx.fillStyle = '#E0F2FE';
  ctx.fillRect(cx - 12, horizonY - height * 0.44, 24, 4);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 11, horizonY - height * 0.34);
  ctx.lineTo(cx, horizonY - height * 0.44);
  ctx.lineTo(cx + 11, horizonY - height * 0.34);
  ctx.stroke();
  ctx.restore();
}

function drawKLTower(ctx: CanvasRenderingContext2D, cx: number, horizonY: number, height: number) {
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - 3, horizonY - height * 0.76, 6, height * 0.76);
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.ellipse(cx, horizonY - height * 0.76, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, horizonY - height * 0.81);
  ctx.lineTo(cx, horizonY - height);
  ctx.stroke();
}

function drawMountainRidge(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizonY: number,
  shift: number,
  color: string,
  amp: number,
) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 4);
  for (let x = 0; x <= w + 20; x += 20) {
    const a = (x - shift) * 0.012;
    const mh = (Math.sin(a) * 0.5 + Math.sin(a * 2.3 + 1.2) * 0.3 + 0.85) * horizonY * amp;
    ctx.lineTo(x, horizonY - mh);
  }
  ctx.lineTo(w, horizonY + 4);
  ctx.closePath();
  ctx.fill();
}

function drawPenangBridgePylons(ctx: CanvasRenderingContext2D, cx: number, horizonY: number, height: number) {
  ctx.save();
  // Shimmering sea reflection stripe right at horizon
  ctx.fillStyle = 'rgba(244,114,182,0.22)';
  ctx.fillRect(0, horizonY - 10, ctx.canvas.width, 14);
  for (const dx of [-58, 58]) {
    const px = cx + dx;
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(px - 4, horizonY - height, 8, height);
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(px - 6, horizonY - height, 12, 5);
    // Fan suspension cables
    ctx.strokeStyle = 'rgba(248,250,252,0.48)';
    ctx.lineWidth = 1;
    for (let k = 1; k <= 5; k++) {
      ctx.beginPath();
      ctx.moveTo(px, horizonY - height + k * 8);
      ctx.lineTo(px - k * 14, horizonY - 4);
      ctx.moveTo(px, horizonY - height + k * 8);
      ctx.lineTo(px + k * 14, horizonY - 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawDataranLangEagle(ctx: CanvasRenderingContext2D, cx: number, horizonY: number, h: number) {
  ctx.save();
  // Pedestal pier
  ctx.fillStyle = '#334155';
  ctx.fillRect(cx - 26, horizonY - 10, 52, 12);
  // Spread wings silhouette
  ctx.fillStyle = '#78350F';
  ctx.beginPath();
  ctx.moveTo(cx, horizonY - 12);
  ctx.lineTo(cx - h * 0.85, horizonY - h * 0.92);
  ctx.lineTo(cx - h * 0.16, horizonY - h * 0.56);
  ctx.lineTo(cx, horizonY - h * 0.72);
  ctx.lineTo(cx + h * 0.18, horizonY - h * 0.54);
  ctx.lineTo(cx + h * 0.72, horizonY - h * 0.82);
  ctx.lineTo(cx + 10, horizonY - 12);
  ctx.closePath();
  ctx.fill();
  // Iconic golden-white eagle head
  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.arc(cx + 4, horizonY - h * 0.66, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPalmSilhouetteCluster(ctx: CanvasRenderingContext2D, cx: number, horizonY: number, count: number) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const px = cx + (i - count / 2) * 34;
    const ph = 42 + (i % 3) * 14;
    ctx.strokeStyle = '#3F2312';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px, horizonY + 2);
    ctx.quadraticCurveTo(px + (i % 2 === 0 ? 7 : -7), horizonY - ph * 0.5, px, horizonY - ph);
    ctx.stroke();
    ctx.fillStyle = '#14532D';
    for (let a = 0; a < 6; a++) {
      const ang = -Math.PI + (a / 5) * Math.PI;
      ctx.beginPath();
      ctx.ellipse(px + Math.cos(ang) * 14, horizonY - ph + Math.sin(ang) * 7, 14, 3.5, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawKampungHut(ctx: CanvasRenderingContext2D, cx: number, horizonY: number) {
  ctx.fillStyle = '#451A03';
  ctx.fillRect(cx - 18, horizonY - 22, 36, 22);
  ctx.fillStyle = '#78350F';
  ctx.beginPath();
  ctx.moveTo(cx - 24, horizonY - 22);
  ctx.lineTo(cx, horizonY - 38);
  ctx.lineTo(cx + 24, horizonY - 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FEF08A';
  ctx.fillRect(cx - 6, horizonY - 15, 12, 8);
}

function drawGentingResort(ctx: CanvasRenderingContext2D, cx: number, baseY: number) {
  const cols = ['#EC4899', '#38BDF8', '#FACC15', '#A855F7'];
  for (let i = 0; i < 4; i++) {
    const bx = cx + i * 24 - 40;
    const bh = 22 + (i % 2) * 12;
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(bx, baseY - bh, 20, bh);
    ctx.fillStyle = cols[i];
    ctx.fillRect(bx + 2, baseY - bh + 2, 16, 3);
    ctx.fillStyle = 'rgba(254,240,138,0.75)';
    for (let y = baseY - bh + 8; y < baseY - 4; y += 5) {
      ctx.fillRect(bx + 4, y, 12, 2);
    }
  }
}

function drawTeaTerraces(
  ctx: CanvasRenderingContext2D,
  w: number,
  horizonY: number,
  shift: number,
  color: string,
  amp: number,
) {
  drawMountainRidge(ctx, w, horizonY, shift, color, amp);
  ctx.strokeStyle = 'rgba(134, 239, 172, 0.28)';
  ctx.lineWidth = 1.5;
  for (let row = 1; row <= 3; row++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const a = (x - shift) * 0.012;
      const mh = (Math.sin(a) * 0.5 + 0.7) * horizonY * amp * (row / 3.5);
      if (x === 0) ctx.moveTo(x, horizonY - mh);
      else ctx.lineTo(x, horizonY - mh);
    }
    ctx.stroke();
  }
}

function drawTudorCottage(ctx: CanvasRenderingContext2D, cx: number, y: number) {
  ctx.fillStyle = '#FEF3C7';
  ctx.fillRect(cx - 14, y - 16, 28, 16);
  ctx.fillStyle = '#451A03';
  ctx.beginPath();
  ctx.moveTo(cx - 18, y - 16);
  ctx.lineTo(cx, y - 30);
  ctx.lineTo(cx + 18, y - 16);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FACC15';
  ctx.fillRect(cx - 5, y - 11, 10, 6);
}

function drawSepangGrandstand(ctx: CanvasRenderingContext2D, w: number, horizonY: number, shift: number) {
  // Curved white hibiscus grandstand canopy + stadium floodlight cones!
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const px = (((i * 110 + shift) % (w + 120)) + (w + 120)) % (w + 120) - 60;
    // Volumetric floodlight beam
    const cone = ctx.createRadialGradient(px, horizonY - 68, 2, px, horizonY - 22, 65);
    cone.addColorStop(0, 'rgba(254,249,195,0.62)');
    cone.addColorStop(1, 'rgba(254,249,195,0)');
    ctx.fillStyle = cone;
    ctx.fillRect(px - 65, horizonY - 78, 130, 82);
    // Hibiscus petal canopy arc
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(px, horizonY - 24, 46, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(px - 44, horizonY - 24, 88, 26);
  }
  ctx.restore();
}

function drawJonkerSkyline(ctx: CanvasRenderingContext2D, w: number, horizonY: number, shift: number) {
  ctx.save();
  // Red Christ Church & Clock Tower
  const cx = w * 0.62 + Math.sin(shift * 0.01) * 30;
  ctx.fillStyle = '#991B1B';
  ctx.fillRect(cx - 32, horizonY - 46, 64, 48);
  ctx.beginPath();
  ctx.moveTo(cx - 34, horizonY - 46);
  ctx.lineTo(cx, horizonY - 66);
  ctx.lineTo(cx + 34, horizonY - 46);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(cx + 42, horizonY - 62, 24, 64);
  ctx.fillStyle = '#FEF08A';
  ctx.beginPath();
  ctx.arc(cx + 54, horizonY - 46, 5, 0, Math.PI * 2);
  ctx.fill();

  // Warm overhead string of glowing red Melaka lanterns!
  ctx.strokeStyle = 'rgba(253,224,71,0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, horizonY * 0.34);
  ctx.quadraticCurveTo(w * 0.5, horizonY * 0.48, w, horizonY * 0.32);
  ctx.stroke();
  for (let i = 1; i <= 11; i++) {
    const t = i / 12;
    const lx = t * w;
    const ly = horizonY * (0.33 + Math.sin(t * Math.PI) * 0.14);
    ctx.fillStyle = '#EF4444';
    ctx.shadowColor = '#F97316';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.ellipse(lx, ly + 7, 6, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.restore();
}

/**
 * Silky-Smooth Continuous Perspective Curved Road (ZERO harsh horizontal zebra stripes!)
 */
export function drawSmoothArcadeRoad(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizonY: number,
  trackId: LumbaTrackId,
  roadScroll: number,
  project: RoadProjectFn,
) {
  const spec = TRACKS_BY_ID[trackId];
  const isWet = spec.surface === 'wet';
  const isMud = spec.surface === 'mud';
  const isBrick = spec.surface === 'brick';

  ctx.save();

  // 1) Continuous Rich Ground Gradient below horizon
  const gGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  gGrad.addColorStop(0, spec.fogColor);
  gGrad.addColorStop(0.22, spec.groundColor);
  gGrad.addColorStop(1, '#070B14');
  ctx.fillStyle = gGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Sample smooth curved left/right edges along 24 vertices (ZERO scanline seams!)
  const steps = 24;
  const pts: ReturnType<RoadProjectFn>[] = [];
  for (let i = 0; i <= steps; i++) {
    pts.push(project(i / steps, 0));
  }

  // Helper to fill a smooth perspective ribbon between two roadHalfW multipliers
  const fillRibbon = (multL: number, multR: number, fill: string | CanvasGradient) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = pts[i];
      const x = p.centerX + p.roadHalfW * multL;
      if (i === 0) ctx.moveTo(x, p.y);
      else ctx.lineTo(x, p.y);
    }
    for (let i = steps; i >= 0; i--) {
      const p = pts[i];
      ctx.lineTo(p.centerX + p.roadHalfW * multR, p.y);
    }
    ctx.closePath();
    ctx.fill();
  };

  // 2) Smooth Metallic Outer Guardrails / Shoulder Glow
  fillRibbon(-1.18, 1.18, '#1E293B');

  // 3) Smooth Continuous Road Surface with Depth Gradient!
  const rGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  if (isMud) {
    rGrad.addColorStop(0, '#5C3118');
    rGrad.addColorStop(0.45, '#7C4523');
    rGrad.addColorStop(1, '#4A2511');
  } else if (isBrick) {
    rGrad.addColorStop(0, '#4E261E');
    rGrad.addColorStop(0.45, '#6B382E');
    rGrad.addColorStop(1, '#3D1D17');
  } else {
    rGrad.addColorStop(0, '#171E2E');
    rGrad.addColorStop(0.4, spec.roadColor);
    rGrad.addColorStop(1, '#111827');
  }
  fillRibbon(-1.0, 1.0, rGrad);

  // 4) Glossy Specular Wet Asphalt Reflections (Horizon Chase / Asphalt look!)
  if (isWet) {
    const sheen = ctx.createLinearGradient(0, horizonY, 0, h);
    sheen.addColorStop(0, 'rgba(56,189,248,0.22)');
    sheen.addColorStop(0.5, 'rgba(250,204,21,0.10)');
    sheen.addColorStop(1, 'rgba(236,72,153,0.14)');
    fillRibbon(-0.78, 0.78, sheen);
  } else if (isMud) {
    // Mud tire ruts
    fillRibbon(-0.55, -0.35, 'rgba(38,16,4,0.35)');
    fillRibbon(0.35, 0.55, 'rgba(38,16,4,0.35)');
  }

  // 5) Crisp Alternating Edge Kerbs (drawn ONLY along outer shoulder, keeping the asphalt 100% silky-smooth!)
  for (let i = 0; i < steps; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const zBand = Math.floor(1 / Math.max(0.05, i / steps) * 0.9 + roadScroll * 1.6) % 2 === 0;
    ctx.fillStyle = zBand ? spec.kerbA : spec.kerbB;
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(p0.centerX + side * p0.roadHalfW * 1.0, p0.y);
      ctx.lineTo(p0.centerX + side * p0.roadHalfW * 1.11, p0.y);
      ctx.lineTo(p1.centerX + side * p1.roadHalfW * 1.11, p1.y + 0.5);
      ctx.lineTo(p1.centerX + side * p1.roadHalfW * 1.0, p1.y + 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 6) Smooth Continuous White Edge Lines + Animated Perspective Lane Dashes!
  if (!isMud) {
    ctx.strokeStyle = 'rgba(248,250,252,0.82)';
    for (const edge of [-0.94, 0.94]) {
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const x = p.centerX + p.roadHalfW * edge;
        if (idx === 0) ctx.moveTo(x, p.y);
        else ctx.lineTo(x, p.y);
      });
      ctx.stroke();
    }

    // Subtle glowing green racing line center ribbon
    fillRibbon(-0.22, 0.22, 'rgba(34,197,94,0.08)');

    // Perspective dashed lane dividers rushing smoothly forward
    for (let d = 0; d < 7; d++) {
      const p0 = ((roadScroll * 0.42 + d / 7) % 1);
      const p1 = Math.min(1, p0 + 0.06 + p0 * 0.06);
      if (p0 < 0.06) continue;
      for (const lane of [-0.34, 0.34]) {
        const a = project(p0, lane);
        const b = project(p1, lane);
        ctx.strokeStyle = 'rgba(248,250,252,0.68)';
        ctx.lineWidth = 1.4 + p0 * 3.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  // 7) Animated Glowing Neon Green Boost / Drift Chevrons (>>>) matching all 3 videos!
  for (let ci = 0; ci < 5; ci++) {
    const p = ((roadScroll * 0.36 + ci / 5) % 1);
    if (p < 0.12) continue;
    const pt = project(p, 0);
    const cw = pt.roadHalfW * 0.42;
    const ch = 6 + p * 22;
    ctx.save();
    ctx.strokeStyle = `rgba(74, 222, 128, ${0.38 + p * 0.55})`;
    ctx.shadowColor = '#22C55E';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.2 + p * 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pt.x - cw * 0.5, pt.y + ch * 0.42);
    ctx.lineTo(pt.x, pt.y - ch * 0.5);
    ctx.lineTo(pt.x + cw * 0.5, pt.y + ch * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  // 8) Roadside Themed Props rushing cleanly along both shoulders!
  for (let pi = 0; pi < 6; pi++) {
    const p = ((roadScroll * 0.30 + pi / 6) % 1);
    if (p < 0.08) continue;
    for (const side of [-1, 1] as const) {
      const pt = project(p, side * 1.38);
      const s = 14 + p * 76;
      if (trackId === 'T04' || trackId === 'T12') {
        // Shaded palm tree
        ctx.strokeStyle = '#5C2D16';
        ctx.lineWidth = Math.max(2, s * 0.09);
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.quadraticCurveTo(pt.x + side * s * 0.12, pt.y - s * 0.55, pt.x, pt.y - s);
        ctx.stroke();
        ctx.fillStyle = '#15803D';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y - s, s * 0.36, Math.PI, 0);
        ctx.fill();
      } else if (trackId === 'T01' || trackId === 'T08') {
        // Glowing Pasar Malam / Jonker Street stall tent
        const col = trackId === 'T08' ? '#DC2626' : pi % 2 === 0 ? '#F59E0B' : '#0284C7';
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(pt.x - s * 0.55, pt.y - s * 0.48);
        ctx.lineTo(pt.x, pt.y - s * 0.85);
        ctx.lineTo(pt.x + s * 0.55, pt.y - s * 0.48);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(254, 240, 138, 0.82)';
        ctx.fillRect(pt.x - s * 0.42, pt.y - s * 0.48, s * 0.84, s * 0.48);
      } else {
        // Sleek highway light pole with warm glow halo
        ctx.fillStyle = '#334155';
        ctx.fillRect(pt.x - s * 0.035, pt.y - s, s * 0.07, s);
        ctx.fillRect(pt.x - (side > 0 ? s * 0.22 : 0), pt.y - s, s * 0.22, s * 0.05);
        const lx = pt.x - side * s * 0.2;
        const glow = ctx.createRadialGradient(lx, pt.y - s, 1, lx, pt.y - s, s * 0.28);
        glow.addColorStop(0, 'rgba(254,249,195,0.95)');
        glow.addColorStop(1, 'rgba(254,249,195,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, pt.y - s, s * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  ctx.restore();
}
