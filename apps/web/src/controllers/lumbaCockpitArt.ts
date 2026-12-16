import type { LumbaSantaiPhoneState, LumbaVehicleId } from '@bilik-santai/shared';
import { VEHICLES_BY_ID } from '../games/lumba-santai/vehicleData';
import { TRACKS_BY_ID } from '../games/lumba-santai/trackData';

export interface MirrorRival {
  lat: number;
  dist: number;
  vehicleId: LumbaVehicleId;
}

export type SpriteLookup = (url: string) => HTMLImageElement | null;

/**
 * Hand-Crafted Smooth Cinematic Arcade Malaysian Cockpits & Banking Mopeds
 * Strictly follows Volume 1 & Volume 2 Interior Concept Sheets with ZERO callout lines,
 * ZERO cropped photo seams, multi-stop metallic/leather shading, live rotating wheels,
 * live sweeping analog+digital gauges, spinning fans, ticking taxi meters & live mirrors!
 */
export function drawSculptedCockpit(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: LumbaSantaiPhoneState,
  chasing: MirrorRival[],
  localSteer: number,
  flagAngle: number,
  now: number,
  getSprite: SpriteLookup,
) {
  const vSpec = VEHICLES_BY_ID[st.myVehicleId] ?? VEHICLES_BY_ID.V01;
  if (vSpec.isMoped) {
    drawSculptedMopedHandlebars(ctx, w, h, st, chasing, localSteer, now, getSprite);
  } else {
    drawSculptedCarInterior(ctx, w, h, st, chasing, localSteer, flagAngle, now, getSprite);
  }
}

function drawLiveMirrorLens(
  ctx: CanvasRenderingContext2D,
  mx: number,
  my: number,
  mw: number,
  mh: number,
  radius: number,
  st: LumbaSantaiPhoneState,
  rivals: MirrorRival[],
  now: number,
  getSprite: SpriteLookup,
) {
  const tSpec = TRACKS_BY_ID[st.trackId];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, radius);

  // Outer sleek chrome/dark mirror casing
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = st.myHighBeamWarn && Math.sin(now * 0.03) > 0 ? '#FEF08A' : '#334155';
  ctx.stroke();

  ctx.clip();

  // Reflected sky + receding road gradient
  const mSky = ctx.createLinearGradient(mx, my, mx, my + mh * 0.52);
  mSky.addColorStop(0, tSpec.skyTop);
  mSky.addColorStop(1, tSpec.skyHorizon);
  ctx.fillStyle = mSky;
  ctx.fillRect(mx, my, mw, mh * 0.52);
  ctx.fillStyle = tSpec.roadColor;
  ctx.fillRect(mx, my + mh * 0.52, mw, mh * 0.48);

  // Receding lane lines in mirror
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(mx + mw * 0.44, my + mh * 0.52);
  ctx.lineTo(mx + mw * 0.22, my + mh);
  ctx.moveTo(mx + mw * 0.56, my + mh * 0.52);
  ctx.lineTo(mx + mw * 0.78, my + mh);
  ctx.stroke();

  // Real Front-View Turnaround Rival Sprites chasing behind!
  for (const rv of rivals) {
    const sprite = getSprite(`/lumba-santai/sprites/${rv.vehicleId}_front.png`);
    const sc = Math.max(0.28, Math.min(1.0, 14 / rv.dist));
    const rx = mx + mw * 0.5 - (rv.lat / 9.5) * (mw * 0.36);
    const ry = my + mh * 0.56 + sc * mh * 0.26;
    const sh = mh * 0.62 * sc;
    const sw = sprite ? sh * (sprite.naturalWidth / sprite.naturalHeight) : sh * 1.25;
    if (sprite) {
      ctx.drawImage(sprite, rx - sw * 0.5, ry - sh * 0.65, sw, sh);
    }
    // Bright glowing headlights facing us!
    ctx.fillStyle = '#FEF08A';
    ctx.shadowColor = '#FEF08A';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.arc(rx - sw * 0.28, ry - sh * 0.14, 2.5 * sc + 1, 0, Math.PI * 2);
    ctx.arc(rx + sw * 0.28, ry - sh * 0.14, 2.5 * sc + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Subtle mirror glass gloss reflection
  const glass = ctx.createLinearGradient(mx, my, mx + mw * 0.4, my + mh);
  glass.addColorStop(0, 'rgba(255,255,255,0.16)');
  glass.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = glass;
  ctx.fillRect(mx, my, mw, mh);

  if (st.myHighBeamWarn) {
    ctx.fillStyle = `rgba(255,255,220,${0.42 + Math.sin(now * 0.04) * 0.28})`;
    ctx.fillRect(mx, my, mw, mh);
  }
  ctx.restore();
}

function drawSculptedCarInterior(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: LumbaSantaiPhoneState,
  chasing: MirrorRival[],
  localSteer: number,
  flagAngle: number,
  now: number,
  getSprite: SpriteLookup,
) {
  const vSpec = VEHICLES_BY_ID[st.myVehicleId] ?? VEHICLES_BY_ID.V01;
  const props = vSpec.cockpitProps;
  const rumbleY = st.mySpeedKmh > 15 ? Math.sin(now * 0.045) * (st.myDriftTier > 0 ? 1.8 : 0.7) : 0;
  const dashY = h * 0.64 + rumbleY;

  ctx.save();

  // 1) Tinted Top Windshield Sunstrip + Roof Headliner
  const tint = ctx.createLinearGradient(0, 0, 0, h * 0.12);
  tint.addColorStop(0, 'rgba(7,12,24,0.82)');
  tint.addColorStop(1, 'rgba(7,12,24,0)');
  ctx.fillStyle = tint;
  ctx.fillRect(0, 0, w, h * 0.12);

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, w, h * 0.036);

  // 2) Sculpted Metallic/Interior-Colored A-Pillars with Inner Soft Edge Bevel!
  for (const side of [-1, 1] as const) {
    const xOuter = side === -1 ? 0 : w;
    const xTopIn = side === -1 ? w * 0.105 : w * 0.895;
    const xBotIn = side === -1 ? w * 0.195 : w * 0.805;

    const pGrad = ctx.createLinearGradient(xOuter, 0, xBotIn, 0);
    pGrad.addColorStop(0, '#0B0F19');
    pGrad.addColorStop(0.55, vSpec.interiorColor);
    pGrad.addColorStop(1, '#334155');

    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.moveTo(xOuter, 0);
    ctx.lineTo(xTopIn, 0);
    ctx.lineTo(xBotIn, dashY + 12);
    ctx.lineTo(xOuter, dashY + 12);
    ctx.closePath();
    ctx.fill();

    // Subtle windshield glass specular glare line right inside A-pillar!
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xTopIn - side * 4, h * 0.04);
    ctx.lineTo(xBotIn - side * 4, dashY - 4);
    ctx.stroke();
  }

  // Modified Tuner (V07): Interior Purple Roll-Cage Pipe + Backlit Triple A-Pillar Gauge Pods!
  if (props.hasRollCage) {
    ctx.strokeStyle = '#6B21A8';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(w * 0.86, 0);
    ctx.lineTo(w * 0.77, dashY);
    ctx.stroke();
  }
  if (props.hasGaugePod) {
    const rpmNorm = Math.min(1, st.mySpeedKmh / 210);
    [h * 0.42, h * 0.50, h * 0.58].forEach((gy, gi) => {
      const gx = w * 0.825;
      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.arc(gx, gy, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      const ang = -2.1 + rpmNorm * 2.8 + gi * 0.25;
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(ang) * 8, gy + Math.sin(ang) * 8);
      ctx.stroke();
    });
  }

  // Green Malaysian Probationary 'P' Sticker (bottom-left windshield corner!)
  if (props.hasPSticker) {
    const px = w * 0.205;
    const py = dashY - 32;
    ctx.fillStyle = '#15803D';
    ctx.beginPath();
    ctx.roundRect(px, py, 26, 26, 3);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 2.5, py + 2.5, 21, 21);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('P', px + 13, py + 14);
  }

  // SmartTAG Sensor Sticker (top-right windshield on V01 or Toll Plaza T05!)
  if (props.hasSmartTag || st.trackId === 'T05') {
    const sx = w * 0.635;
    const sy = h * 0.055;
    ctx.fillStyle = 'rgba(241,245,249,0.92)';
    ctx.beginPath();
    ctx.roundRect(sx, sy, 56, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#0284C7';
    ctx.fillRect(sx + 3, sy + 3, 50, 9);
    ctx.fillStyle = '#FACC15';
    ctx.font = '900 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SmartTAG', sx + 28, sy + 10);
  }

  // 3) Top-Center Live Functional Rearview Mirror + Swaying Jalur Gemilang / Pandan Leaves!
  const mw = Math.min(182, w * 0.23);
  const mh = 42;
  const mx = w * 0.5 - mw * 0.5;
  const my = h * 0.032;

  // Mirror stalk
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(w * 0.5 - 5, 0, 10, my + 4);

  // Swaying Malaysian Flag (+ Pandan Leaf Bundle on Kampung Pickup V06!)
  ctx.save();
  ctx.translate(w * 0.5, my + mh);
  ctx.rotate(flagAngle);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 13);
  ctx.stroke();

  if (props.hasPandanLeaves) {
    // Rich shaded tied bundle of Pandan leaves!
    for (const a of [-0.34, -0.14, 0.08, 0.28]) {
      ctx.save();
      ctx.translate(-12, 12);
      ctx.rotate(a);
      const pg = ctx.createLinearGradient(-3, 0, 3, 28);
      pg.addColorStop(0, '#4ADE80');
      pg.addColorStop(1, '#15803D');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.roundRect(-2.5, 0, 5, 28, 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Hanging Jalur Gemilang charm
  const fx = props.hasPandanLeaves ? 2 : -11;
  const fy = 12;
  const fw = 22;
  const fh = 32;
  for (let s = 0; s < 6; s++) {
    ctx.fillStyle = s % 2 === 0 ? '#DC2626' : '#F8FAFC';
    ctx.fillRect(fx + (s * fw) / 6, fy, fw / 6 + 0.5, fh);
  }
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(fx, fy, fw * 0.52, fh * 0.48);
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(fx + fw * 0.26, fy + fh * 0.24, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  drawLiveMirrorLens(ctx, mx, my, mw, mh, 10, st, chasing, now, getSprite);

  // 4) Sculpted Multi-Layer Curved Right-Hand-Drive Dashboard (Bottom 36%!)
  const dashTopGrad = ctx.createLinearGradient(0, dashY - 14, 0, h);
  dashTopGrad.addColorStop(0, '#334155');
  dashTopGrad.addColorStop(0.14, '#1E293B');
  dashTopGrad.addColorStop(0.42, '#0F172A');
  dashTopGrad.addColorStop(1, '#050811');

  ctx.fillStyle = dashTopGrad;
  ctx.beginPath();
  ctx.moveTo(0, dashY + 4);
  ctx.quadraticCurveTo(w * 0.5, dashY - 18, w, dashY + 4);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Crisp backlit accent trim strip across the sculpted dash brow
  ctx.strokeStyle = vSpec.dashAccent;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.moveTo(w * 0.12, dashY + 14);
  ctx.quadraticCurveTo(w * 0.5, dashY - 4, w * 0.88, dashY + 14);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Center Infotainment / AC Vent Console
  const cX = w * 0.43;
  const cW = w * 0.14;
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.roundRect(cX, dashY + 16, cW, h - dashY - 12, 8);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Dual AC Louver Vents
  for (const vx of [cX + 6, cX + cW * 0.5 + 3]) {
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(vx, dashY + 22, cW * 0.42, 16);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    for (let ly = 4; ly <= 12; ly += 4) {
      ctx.beginPath();
      ctx.moveTo(vx + 2, dashY + 22 + ly);
      ctx.lineTo(vx + cW * 0.42 - 2, dashY + 22 + ly);
      ctx.stroke();
    }
  }

  // Center GPS Nav Screen (King / Tuner) OR Retro Cassette Deck (Saga / Teksi / Kancil)
  if (props.hasDigitalDash) {
    ctx.fillStyle = '#0C2D48';
    ctx.fillRect(cX + 8, dashY + 44, cW - 16, 36);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cX + 8, dashY + 44, cW - 16, 36);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cX + cW * 0.5, dashY + 76);
    ctx.quadraticCurveTo(cX + cW * 0.5 - localSteer * 10, dashY + 60, cX + cW * 0.5, dashY + 48);
    ctx.stroke();
  } else {
    // Classic 80s/90s Cassette Radio Deck!
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(cX + 8, dashY + 46, cW - 16, 22);
    ctx.fillStyle = '#F59E0B';
    ctx.font = '800 8px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FM 97.6', cX + cW * 0.5, dashY + 60);
  }

  // 5) Authentic Signature Dashboard Props (Zero flat blobs — shaded & animated!)
  if (props.hasTissueBox || props.hasCrochetTissue) {
    const tx = w * 0.27;
    const ty = dashY - 14;
    const boxGrad = ctx.createLinearGradient(tx, ty, tx, ty + 18);
    boxGrad.addColorStop(0, props.hasCrochetTissue ? '#FEF3C7' : '#BAE6FD');
    boxGrad.addColorStop(1, props.hasCrochetTissue ? '#B45309' : '#0284C7');
    ctx.fillStyle = boxGrad;
    ctx.beginPath();
    ctx.roundRect(tx, ty, 48, 18, 3);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Soft popped white tissue
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(tx + 15, ty);
    ctx.quadraticCurveTo(tx + 24, ty - 14, tx + 33, ty);
    ctx.fill();
  }

  if (props.hasTaxiMeter) {
    // Live Ticking Red LED Taxi Meter (RM 5.20+)
    const tx = w * 0.445;
    const ty = dashY - 22;
    ctx.fillStyle = '#090D16';
    ctx.beginPath();
    ctx.roundRect(tx, ty, 74, 24, 4);
    ctx.fill();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.shadowColor = '#EF4444';
    ctx.shadowBlur = 8;
    ctx.font = '900 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fare = (5.2 + (st.myLap - 1) * 2.4 + st.myDriftScore * 0.002).toFixed(2);
    ctx.fillText(`RM ${fare}`, tx + 37, ty + 12);
    ctx.shadowBlur = 0;
  }

  if (props.hasCoolingFan) {
    // Actually Spinning Mini Dashboard Cooling Fan!
    const fx = w * 0.375;
    const fy = dashY - 22;
    ctx.fillStyle = '#334155';
    ctx.fillRect(fx - 3, fy + 11, 6, 9);
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(now * 0.032);
    ctx.fillStyle = '#38BDF8';
    for (let b = 0; b < 3; b++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath();
      ctx.ellipse(0, -6.5, 3, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(fx, fy, 13.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (props.hasClipboard) {
    ctx.save();
    ctx.translate(w * 0.31, dashY - 3);
    ctx.rotate(-0.15);
    ctx.fillStyle = '#92400E';
    ctx.beginPath();
    ctx.roundRect(-22, -11, 44, 22, 3);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.fillRect(-17, -7, 34, 15);
    ctx.restore();
  }

  // 6) Right-Hand-Drive Backlit Instrument Cluster + Rotating Stitched Steering Wheel!
  const wheelX = w * 0.69;
  const wheelY = h * 0.88 + rumbleY;
  const wheelR = Math.min(h * 0.27, 94);

  // Sculpted Gauge Hood Binnacle
  ctx.fillStyle = '#070B14';
  ctx.beginPath();
  ctx.arc(wheelX, dashY + 24, wheelR * 0.96, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Glowing Backlit Dual Analog Dials + Center Digital KM/H & Gear Readout!
  const rpmNorm = Math.min(1, st.mySpeedKmh / 210);
  const gear = Math.min(6, Math.max(1, Math.ceil(st.mySpeedKmh / 34)));
  for (const [dx, isRpm] of [[-wheelR * 0.44, false], [wheelR * 0.44, true]] as const) {
    const gx = wheelX + dx;
    const gy = dashY + 18;
    const gr = wheelR * 0.28;
    ctx.fillStyle = '#0B132B';
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = vSpec.dashAccent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Sweeping illuminated red needle
    const val = isRpm ? ((rpmNorm * 3.8) % 1) * 0.72 + 0.22 : rpmNorm;
    const ang = Math.PI * (0.8 + val * 1.4);
    ctx.strokeStyle = '#F43F5E';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(ang) * (gr * 0.78), gy + Math.sin(ang) * (gr * 0.78));
    ctx.stroke();
  }

  // Center Digital Speedo + Gear
  ctx.fillStyle = st.myNitroActive ? '#FF7A1A' : '#FFFFFF';
  ctx.font = '900 19px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${st.mySpeedKmh}`, wheelX, dashY + 12);
  ctx.fillStyle = vSpec.dashAccent;
  ctx.font = '800 8.5px system-ui, sans-serif';
  ctx.fillText(`KM/H · G${gear}`, wheelX, dashY + 26);

  // Smoothly Rotating Stitched Leather/Carbon Steering Wheel + Gloved Hands!
  ctx.save();
  ctx.translate(wheelX, wheelY);
  ctx.rotate(localSteer * 0.78);

  // Drop shadow behind wheel
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 14;

  // Outer leather rim
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  const rimGrad = ctx.createLinearGradient(-wheelR, -wheelR, wheelR, wheelR);
  rimGrad.addColorStop(0, '#475569');
  rimGrad.addColorStop(0.5, '#1E293B');
  rimGrad.addColorStop(1, '#334155');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
  ctx.stroke();

  // Top 12-o'clock racing marker band
  ctx.strokeStyle = vSpec.accentColor;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, -Math.PI * 0.55, -Math.PI * 0.45);
  ctx.stroke();

  // Brushed aluminum 3 spokes
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(-wheelR + 7, 0);
  ctx.lineTo(wheelR - 7, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, wheelR - 7);
  ctx.stroke();

  // Center Horn Pad + Emblem
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.arc(0, 0, wheelR * 0.33, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFC83D';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#FFC83D';
  ctx.font = '900 8.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(props.wheelEmblem, 0, 0);

  // Driver Racing Gloves gripping 9 & 3 o'clock!
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = vSpec.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(sx * wheelR - 13, -18, 26, 36, 10);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.restore();
}

function drawSculptedMopedHandlebars(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  st: LumbaSantaiPhoneState,
  chasing: MirrorRival[],
  localSteer: number,
  now: number,
  getSprite: SpriteLookup,
) {
  const vSpec = VEHICLES_BY_ID[st.myVehicleId] ?? VEHICLES_BY_ID.V04;
  const rumbleY = st.mySpeedKmh > 15 ? Math.sin(now * 0.05) * 1.4 : 0;
  const barY = h * 0.76 + rumbleY;

  ctx.save();
  // Authentic Moped Corner Banking Lean!
  ctx.translate(w * 0.5, h * 1.02);
  ctx.rotate(localSteer * 0.16);
  ctx.translate(-w * 0.5, -h * 1.02);

  // 1) Dual Left & Right Chrome Side Mirrors showing real Front rival sprites!
  for (const side of [-1, 1] as const) {
    const mx = w * (side === -1 ? 0.25 : 0.75);
    const my = h * 0.57;
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(w * (side === -1 ? 0.36 : 0.64), barY + 4);
    ctx.lineTo(mx, my + 16);
    ctx.stroke();

    const flankRivals = chasing.filter((c) => (side === -1 ? c.lat <= 2.5 : c.lat >= -2.5));
    drawLiveMirrorLens(ctx, mx - 42, my - 22, 84, 44, 22, st, flankRivals, now, getSprite);
  }

  // 2) Smoked Racing Windscreen
  const wsGrad = ctx.createLinearGradient(w * 0.5, barY - 62, w * 0.5, barY);
  wsGrad.addColorStop(0, 'rgba(15,23,42,0.58)');
  wsGrad.addColorStop(1, 'rgba(30,41,59,0.28)');
  ctx.fillStyle = wsGrad;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, barY - 12, w * 0.13, 46, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3) Sculpted Glossy Moped Fairing Body (Sporty Kapcai Red/Blue OR Makan Go! Pink/Lime)
  const fairGrad = ctx.createLinearGradient(w * 0.25, barY - 20, w * 0.75, h);
  fairGrad.addColorStop(0, vSpec.primaryColor);
  fairGrad.addColorStop(0.65, vSpec.interiorColor);
  fairGrad.addColorStop(1, '#0F172A');
  ctx.fillStyle = fairGrad;
  ctx.beginPath();
  ctx.moveTo(w * 0.22, barY + 12);
  ctx.quadraticCurveTo(w * 0.5, barY - 30, w * 0.78, barY + 12);
  ctx.lineTo(w * 0.68, h + 20);
  ctx.lineTo(w * 0.32, h + 20);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = vSpec.secondaryColor;
  ctx.lineWidth = 3;
  ctx.stroke();

  // 4) Center Backlit Digital Speedo & RPM Bar
  ctx.fillStyle = '#090D16';
  ctx.beginPath();
  ctx.roundRect(w * 0.5 - 60, barY - 14, 120, 56, 12);
  ctx.fill();
  ctx.strokeStyle = vSpec.dashAccent;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const rpmFill = Math.min(1, st.mySpeedKmh / 200);
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(w * 0.5 - 48, barY - 6, 96, 6);
  ctx.fillStyle = st.myNitroActive ? '#FF7A1A' : vSpec.dashAccent;
  ctx.fillRect(w * 0.5 - 48, barY - 6, 96 * rpmFill, 6);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 24px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${st.mySpeedKmh}`, w * 0.5, barY + 16);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.fillText(`KM/H · ${vSpec.plate}`, w * 0.5, barY + 33);

  // Malaysian Flag Sticker on fairing
  const fx = w * 0.5 - 15;
  const fy = barY + 48;
  for (let s = 0; s < 4; s++) {
    ctx.fillStyle = s % 2 === 0 ? '#DC2626' : '#FFFFFF';
    ctx.fillRect(fx, fy + s * 4, 30, 4);
  }
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(fx, fy, 14, 9);

  // Left-Handlebar Smartphone GPS Mount
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.roundRect(w * 0.355, barY - 34, 36, 56, 6);
  ctx.fill();
  ctx.fillStyle = '#0C2D48';
  ctx.fillRect(w * 0.355 + 3, barY - 30, 30, 46);
  ctx.strokeStyle = '#4ADE80';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.355 + 18, barY + 12);
  ctx.lineTo(w * 0.355 + 18 - localSteer * 7, barY - 20);
  ctx.stroke();

  // MAKAN GO! Rider Badge on Delivery Scooter (V05)
  if (st.myVehicleId === 'V05') {
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.roundRect(w * 0.585, barY + 20, 36, 28, 4);
    ctx.fill();
    ctx.fillStyle = '#DB2777';
    ctx.font = '900 7px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MAKAN', w * 0.585 + 18, barY + 30);
    ctx.fillText('GO!', w * 0.585 + 18, barY + 40);
  }

  // Gloved Hands Gripping Handlebars!
  for (const side of [-1, 1] as const) {
    const gx = w * (side === -1 ? 0.24 : 0.76);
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
