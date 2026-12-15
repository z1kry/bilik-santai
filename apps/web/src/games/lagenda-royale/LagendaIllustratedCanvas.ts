import type { LagendaArenaId } from '@bilik-santai/shared';
import {
  ARENA_THEMES,
  FROG_HEX_UNIT_URL,
  LAGENDA_CARDS,
  LAGENDA_CARDS_BY_ID,
} from './lagendaData';
import {
  ARENA_H,
  ARENA_W,
  RIVER_X,
  type LagendaMatchState,
  type TeamSide,
  type UnitEntity,
} from './lagendaEngine';

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  spd: number;
}

// Torch positions aligned to the 4 glowing braziers in all 6 arena paintings
const TORCH_SPOTS: Array<{ x: number; y: number; team: TeamSide }> = [
  { x: 392, y: 425, team: 'p1' },
  { x: 318, y: 585, team: 'p1' },
  { x: 1528, y: 425, team: 'p2' },
  { x: 1602, y: 585, team: 'p2' },
];

export class LagendaIllustratedCanvas {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private arenaId: LagendaArenaId;

  private arenaImg: HTMLImageElement | null = null;
  private spriteCache = new Map<string, HTMLImageElement>();
  private rimCache = new Map<string, HTMLCanvasElement>();
  private ambient: AmbientParticle[] = [];
  private rainDrops: RainDrop[] = [];

  private viewW = 1280;
  private viewH = 720;
  private drawX = 0;
  private drawY = 0;
  private drawW = 1280;
  private drawH = 720;
  private disposed = false;

  constructor(container: HTMLElement, arenaId: LagendaArenaId) {
    this.container = container;
    this.arenaId = arenaId;

    this.canvas = document.createElement('canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas context unavailable');
    this.ctx = ctx;

    this.initParticles();
    this.loadAssets(arenaId);
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
  }

  public setArena(arenaId: LagendaArenaId) {
    if (this.arenaId === arenaId && this.arenaImg) return;
    this.arenaId = arenaId;
    const img = new Image();
    img.src = ARENA_THEMES[arenaId].imageUrl;
    img.onload = () => {
      if (!this.disposed && this.arenaId === arenaId) {
        this.arenaImg = img;
      }
    };
  }

  private loadAssets(arenaId: LagendaArenaId) {
    this.setArena(arenaId);

    // Preload all 16 unit/spell cutout sprites + frog hex
    for (const card of LAGENDA_CARDS) {
      if (!this.spriteCache.has(card.id)) {
        const img = new Image();
        img.src = card.unitUrl;
        img.onload = () => {
          this.spriteCache.set(card.id, img);
          this.buildTeamRimVariants(card.id, img);
        };
      }
    }
    if (!this.spriteCache.has('frog_hex')) {
      const frog = new Image();
      frog.src = FROG_HEX_UNIT_URL;
      frog.onload = () => {
        this.spriteCache.set('frog_hex', frog);
        this.buildTeamRimVariants('frog_hex', frog);
      };
    }
  }

  private buildTeamRimVariants(key: string, img: HTMLImageElement) {
    // Pre-bake subtle Blue/Red team rim-glow offscreen canvases once so 60 FPS stays silky smooth
    const pad = 18;
    for (const team of ['p1', 'p2'] as const) {
      const cacheKey = `${key}_${team}`;
      if (this.rimCache.has(cacheKey)) continue;
      const off = document.createElement('canvas');
      off.width = img.naturalWidth + pad * 2;
      off.height = img.naturalHeight + pad * 2;
      const octx = off.getContext('2d');
      if (!octx) continue;
      octx.save();
      octx.shadowColor = team === 'p1' ? 'rgba(56, 189, 248, 0.92)' : 'rgba(248, 113, 113, 0.92)';
      octx.shadowBlur = 14;
      octx.drawImage(img, pad, pad);
      // Second crisp pass on top keeps 100% of original hand-drawn ink & colors vivid
      octx.shadowBlur = 0;
      octx.drawImage(img, pad, pad);
      octx.restore();
      this.rimCache.set(cacheKey, off);
    }
  }

  private initParticles() {
    this.ambient = Array.from({ length: 34 }, () => ({
      x: Math.random() * ARENA_W,
      y: Math.random() * ARENA_H,
      vx: (Math.random() - 0.5) * 0.45,
      vy: -0.25 - Math.random() * 0.45,
      r: 2.5 + Math.random() * 3.5,
      phase: Math.random() * Math.PI * 2,
    }));

    this.rainDrops = Array.from({ length: 160 }, () => ({
      x: Math.random() * ARENA_W,
      y: Math.random() * ARENA_H,
      len: 26 + Math.random() * 34,
      spd: 20 + Math.random() * 14,
    }));
  }

  private handleResize = () => {
    if (this.disposed) return;
    this.viewW = Math.max(320, this.container.clientWidth);
    this.viewH = Math.max(200, this.container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Exact 16:9 fit so all 6 towers & lanes are 100% visible on every screen ratio
    const targetAspect = ARENA_W / ARENA_H;
    const viewAspect = this.viewW / this.viewH;
    if (viewAspect > targetAspect) {
      this.drawH = this.viewH;
      this.drawW = this.viewH * targetAspect;
      this.drawX = (this.viewW - this.drawW) / 2;
      this.drawY = 0;
    } else {
      this.drawW = this.viewW;
      this.drawH = this.viewW / targetAspect;
      this.drawX = 0;
      this.drawY = (this.viewH - this.drawH) / 2;
    }
  };

  public screenToNormalized(clientX: number, clientY: number): { nx: number; ny: number } {
    const rect = this.canvas.getBoundingClientRect();
    const lx = clientX - rect.left - this.drawX;
    const ly = clientY - rect.top - this.drawY;
    const ax = (lx / Math.max(1, this.drawW)) * ARENA_W;
    const ay = (ly / Math.max(1, this.drawH)) * ARENA_H;
    return {
      nx: Math.max(0, Math.min(1, (ax - 140) / (ARENA_W - 280))),
      ny: Math.max(0, Math.min(1, (ay - 140) / (ARENA_H - 280))),
    };
  }

  public syncAndRender(state: LagendaMatchState) {
    if (this.disposed) return;
    if (state.arenaId !== this.arenaId) {
      this.setArena(state.arenaId);
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = '#0c0a09';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Subtle camera shake in logical space
    const shakeX = (Math.random() - 0.5) * state.screenShake * 1.4;
    const shakeY = (Math.random() - 0.5) * state.screenShake * 1.4;

    ctx.translate(this.drawX + shakeX, this.drawY + shakeY);
    const scaleX = this.drawW / ARENA_W;
    const scaleY = this.drawH / ARENA_H;
    ctx.scale(scaleX, scaleY);

    // Clip strictly to 1920x1080 arena frame
    ctx.beginPath();
    ctx.rect(0, 0, ARENA_W, ARENA_H);
    ctx.clip();

    // 1. Clean Hand-Drawn Arena Plate
    if (this.arenaImg && this.arenaImg.complete) {
      ctx.drawImage(this.arenaImg, 0, 0, ARENA_W, ARENA_H);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    // 2. Animated Environmental Overlays (Water shimmer + Torch flames)
    this.drawWaterShimmer(ctx, state);
    this.drawTorchFlames(ctx, state);

    // 3. Tower Damage Overlays (Smoke, Fire, Destroyed Rubble Craters)
    this.drawTowerStates(ctx, state);

    // 4. Ground Spell Zones & Live Phone Placement Preview Rings
    this.drawSpellZonesGround(ctx, state);
    this.drawPhonePreviews(ctx, state);

    // 5. Y-Sorted Hand-Drawn Character Units!
    const sortedUnits = [...state.units].sort((a, b) => {
      // Air units render slightly above ground units at same Y
      const ya = a.y + (a.layer === 'air' ? 35 : 0);
      const yb = b.y + (b.layer === 'air' ? 35 : 0);
      return ya - yb;
    });
    for (const u of sortedUnits) {
      if (u.alive) this.drawUnit(ctx, state, u);
    }

    // 6. Projectiles, Falling Durians & Comic Combat VFX
    this.drawProjectiles(ctx, state);
    this.drawFallingDurians(ctx, state);
    this.drawVfx(ctx, state);

    // 7. Ambient Arena Particles + Hujan Lebat Monsoon Rain + Lightning Flash
    this.drawAmbientParticles(ctx, state);
    if (state.musim === 'hujan-lebat') {
      this.drawMonsoonRain(ctx);
    }
    if (state.lightningFlash > 0) {
      ctx.fillStyle = `rgba(186, 230, 253, ${(state.lightningFlash / 14) * 0.45})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    // 8. Crisp Tower HP Bars & Floating Combat Callouts
    this.drawTowerHpBars(ctx, state);
    this.drawFloatingCallouts(ctx, state);

    ctx.restore();
  }

  private drawWaterShimmer(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    const theme = ARENA_THEMES[this.arenaId];
    ctx.save();
    ctx.strokeStyle = theme.waterTint;
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const y = ((i * 92 + state.frame * 1.15) % (ARENA_H - 120)) + 60;
      // Skip directly over the 2 bridges
      if ((y > 350 && y < 485) || (y > 755 && y < 895)) continue;
      const x = RIVER_X + Math.sin(state.frame * 0.04 + i * 1.7) * 58;
      const w = 28 + Math.sin(state.frame * 0.08 + i) * 14;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.lineTo(x + w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawTorchFlames(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    ctx.save();
    for (let i = 0; i < TORCH_SPOTS.length; i++) {
      const t = TORCH_SPOTS[i];
      const flick = Math.sin(state.frame * 0.24 + i * 2.1) * 0.16;
      const r = 42 * (1 + flick);
      const grad = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, r);
      if (t.team === 'p1') {
        grad.addColorStop(0, 'rgba(224, 242, 254, 0.82)');
        grad.addColorStop(0.45, 'rgba(56, 189, 248, 0.36)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        grad.addColorStop(0, 'rgba(254, 243, 199, 0.82)');
        grad.addColorStop(0.45, 'rgba(249, 115, 22, 0.38)');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTowerStates(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    for (const t of state.towers) {
      if (!t.alive) {
        // Charred smoking rubble crater over destroyed tower!
        ctx.save();
        const r = t.kind === 'istana' ? 88 : 66;
        const grad = ctx.createRadialGradient(t.x, t.y, 8, t.x, t.y, r);
        grad.addColorStop(0, 'rgba(15, 12, 10, 0.92)');
        grad.addColorStop(0.6, 'rgba(41, 37, 36, 0.78)');
        grad.addColorStop(1, 'rgba(28, 25, 23, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(t.x, t.y + 8, r, r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();

        // Broken timber & stone rubble chunks
        ctx.fillStyle = '#44403c';
        ctx.strokeStyle = '#1c1917';
        ctx.lineWidth = 3;
        for (let k = 0; k < 7; k++) {
          const ang = k * 0.92 + 0.3;
          const dist = (k % 3) * 16 + 10;
          const rx = t.x + Math.cos(ang) * dist;
          const ry = t.y + Math.sin(ang) * dist * 0.6;
          ctx.beginPath();
          ctx.roundRect(rx - 14, ry - 9, 28, 16, 4);
          ctx.fill();
          ctx.stroke();
        }
        // Drifting dark smoke wisps
        for (let s = 0; s < 3; s++) {
          const p = ((state.frame * 0.9 + s * 28) % 85) / 85;
          ctx.fillStyle = `rgba(100, 116, 139, ${(1 - p) * 0.45})`;
          ctx.beginPath();
          ctx.arc(
            t.x + Math.sin(p * 6 + s) * 18,
            t.y - p * 95,
            14 + p * 26,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.restore();
      } else {
        // Hit flash pulse + smoke/embers below 50% HP
        if (t.hitFlash > 0) {
          ctx.save();
          ctx.fillStyle = `rgba(255, 255, 255, ${(t.hitFlash / 10) * 0.38})`;
          ctx.beginPath();
          ctx.arc(t.x, t.y - 25, t.radius + 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        const hpRatio = t.hp / t.maxHp;
        if (hpRatio < 0.55) {
          ctx.save();
          for (let s = 0; s < 2; s++) {
            const p = ((state.frame * 1.1 + s * 35) % 70) / 70;
            ctx.fillStyle = `rgba(51, 65, 85, ${(1 - p) * 0.48})`;
            ctx.beginPath();
            ctx.arc(t.x + Math.sin(p * 5 + s) * 14, t.y - 45 - p * 75, 10 + p * 18, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.beginPath();
          ctx.arc(
            t.x + Math.sin(state.frame * 0.3) * 18,
            t.y - 38 - (state.frame % 26),
            4.5,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          ctx.restore();
        }
      }
    }
  }

  private drawSpellZonesGround(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    for (const sp of state.spells) {
      const progress = 1 - sp.timer / Math.max(1, sp.maxTimer);
      ctx.save();
      if (sp.cardId === 'C13') {
        // Teh Tarik golden foamy swirl buff zone + translucent Abang Teh Tarik emblem
        const grad = ctx.createRadialGradient(sp.x, sp.y, 12, sp.x, sp.y, sp.radius);
        grad.addColorStop(0, 'rgba(254, 243, 199, 0.42)');
        grad.addColorStop(0.6, 'rgba(245, 158, 11, 0.34)');
        grad.addColorStop(1, 'rgba(217, 119, 6, 0.04)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.radius, sp.radius * 0.68, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(253, 224, 71, 0.9)';
        ctx.lineWidth = 4;
        ctx.setLineDash([18, 12]);
        ctx.lineDashOffset = -state.frame * 2;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.radius, sp.radius * 0.68, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Floating Abang Teh Tarik cutout sprite pulsing in center
        const img = this.spriteCache.get('C13');
        if (img) {
          const h = 115;
          const w = (img.naturalWidth / img.naturalHeight) * h;
          ctx.globalAlpha = 0.78;
          ctx.drawImage(
            img,
            sp.x - w / 2,
            sp.y - h * 0.72 + Math.sin(state.frame * 0.12) * 5,
            w,
            h,
          );
        }
      } else if (sp.cardId === 'C14' || sp.cardId === 'MUSIM_DURIAN') {
        // Growing ominous falling shadow ring for Durian Runtuh / Musim Durian
        ctx.fillStyle = `rgba(15, 23, 42, ${0.18 + progress * 0.35})`;
        ctx.beginPath();
        ctx.ellipse(
          sp.x,
          sp.y,
          sp.radius * (0.4 + progress * 0.6),
          sp.radius * 0.65 * (0.4 + progress * 0.6),
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.strokeStyle = '#bef264';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.radius, sp.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (sp.cardId === 'C15') {
        // Crackling electric Ribut Petir zone
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.radius, sp.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.radius, sp.radius * 0.65, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawPhonePreviews(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    for (const side of ['p1', 'p2'] as const) {
      const pv = state.previews[side];
      if (!pv || state.frame - pv.updatedAt > 90) continue;
      const card = LAGENDA_CARDS_BY_ID[pv.cardId];
      if (!card) continue;

      const rad = card.layer === 'spell' ? card.radius : 56;
      const pulse = 1 + Math.sin(state.frame * 0.22) * 0.06;
      const col = pv.valid ? (side === 'p1' ? '#38bdf8' : '#f87171') : '#94a3b8';

      ctx.save();
      ctx.fillStyle = pv.valid
        ? side === 'p1'
          ? 'rgba(56, 189, 248, 0.22)'
          : 'rgba(248, 113, 113, 0.22)'
        : 'rgba(148, 163, 184, 0.2)';
      ctx.beginPath();
      ctx.ellipse(pv.x, pv.y, rad * pulse, rad * 0.66 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = col;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -state.frame * 1.5;
      ctx.beginPath();
      ctx.ellipse(pv.x, pv.y, rad * pulse, rad * 0.66 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Translucent ghost preview of the selected hand-drawn unit!
      const img = this.spriteCache.get(card.id);
      if (img) {
        const h = Math.min(130, card.spriteHeight * 0.85);
        const w = (img.naturalWidth / img.naturalHeight) * h;
        ctx.globalAlpha = pv.valid ? 0.7 : 0.35;
        ctx.drawImage(img, pv.x - w / 2, pv.y - h * 0.82, w, h);
      }
      ctx.restore();
    }
  }

  private drawUnit(
    ctx: CanvasRenderingContext2D,
    state: LagendaMatchState,
    u: UnitEntity,
  ) {
    const card = LAGENDA_CARDS_BY_ID[u.cardId];
    if (!card) return;

    const isFrog = u.frogFrames > 0;
    const isAir = u.layer === 'air';
    const jumpArc =
      u.jumpFrames > 0 ? Math.sin((u.jumpFrames / 24) * Math.PI) * 115 : 0;
    const airLift = isAir ? 54 + Math.sin(state.frame * 0.1 + u.uid) * 9 : 0;
    const strideBob =
      isFrog
        ? Math.abs(Math.sin(u.animPhase * 2.2)) * 22
        : isAir || u.layer === 'building'
          ? 0
          : Math.abs(Math.sin(u.animPhase)) * 7;

    const ringR = Math.max(24, card.radius * 1.65);

    ctx.save();

    // 1. Contact Ground Shadow
    ctx.fillStyle = isAir ? 'rgba(0, 0, 0, 0.32)' : 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(u.x, u.y + 4, ringR * 0.92, ringR * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Crisp Blue/Red Team Ground Aura Ring
    ctx.strokeStyle =
      u.team === 'p1' ? 'rgba(56, 189, 248, 0.95)' : 'rgba(248, 113, 113, 0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(u.x, u.y + 4, ringR, ringR * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle inner glow ring
    ctx.fillStyle =
      u.team === 'p1' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(248, 113, 113, 0.16)';
    ctx.fill();

    // 3. Hand-Drawn Cutout Sprite with Pre-Cached Subtle Team Rim-Glow!
    const spriteKey = isFrog ? 'frog_hex' : card.id;
    const rimmed = this.rimCache.get(`${spriteKey}_${u.team}`);
    const rawImg = this.spriteCache.get(spriteKey);
    const drawSource = rimmed ?? rawImg;

    const targetH = isFrog ? 56 : card.spriteHeight;
    const drawY = u.y - jumpArc - airLift - strideBob;

    ctx.save();
    ctx.translate(u.x, drawY);

    // Orang Minyak stealth transparency
    if (u.stealthed) {
      ctx.globalAlpha = 0.42;
    }

    // Flip horizontally so P1 faces Right & P2 faces Left cleanly
    const defaultRight = isFrog ? false : card.defaultFacesRight;
    const wantRight = u.facing >= 0;
    const flipX = wantRight !== defaultRight ? -1 : 1;

    // Attack lunge & wheelie tilt
    const lungeX = u.attackSwing * 14 * u.facing;
    const tilt =
      u.cardId === 'C02' && u.jumpFrames > 0
        ? -0.38 * u.facing
        : u.attackSwing * 0.12 * u.facing +
          (u.layer === 'ground' ? Math.sin(u.animPhase) * 0.035 : 0);

    ctx.translate(lungeX, 0);
    ctx.rotate(tilt);
    ctx.scale(flipX, 1);

    if (drawSource) {
      const srcW = drawSource instanceof HTMLImageElement ? drawSource.naturalWidth : drawSource.width;
      const srcH = drawSource instanceof HTMLImageElement ? drawSource.naturalHeight : drawSource.height;
      // Compensate for 18px rim-glow padding when using rimCache
      const padScale = rimmed ? 1.12 : 1.0;
      const h = targetH * padScale;
      const w = (srcW / Math.max(1, srcH)) * h;
      ctx.drawImage(drawSource, -w / 2, -h * 0.9, w, h);
    } else {
      ctx.font = '48px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(card.icon, 0, -24);
    }

    // White hit flash overlay
    if (u.hitFlash > 0) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.fillRect(-140, -240, 280, 260);
    }
    ctx.restore();

    // 4. Special Unit Auras (Kebal Shield Dome, Silat Tangkis Parry Arc, Basah Drops, Bisa Poison)
    if (u.kebalFrames > 0) {
      const domeR = targetH * 0.55;
      const g = ctx.createRadialGradient(u.x, drawY - targetH * 0.45, 8, u.x, drawY - targetH * 0.45, domeR);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.08)');
      g.addColorStop(0.75, 'rgba(250, 204, 21, 0.32)');
      g.addColorStop(1, 'rgba(245, 158, 11, 0.85)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(u.x, drawY - targetH * 0.45, domeR, 0, Math.PI * 2);
      ctx.fill();
    }

    if (u.parryReady && !isFrog) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = 4;
      const a0 = state.frame * 0.08;
      ctx.beginPath();
      ctx.arc(u.x, drawY - targetH * 0.46, 48, a0, a0 + Math.PI * 1.1);
      ctx.stroke();
    }

    if (u.basahFrames > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.85)';
      for (let d = 0; d < 3; d++) {
        const dy = ((state.frame * 2.2 + d * 22) % 60);
        ctx.beginPath();
        ctx.arc(u.x + (d - 1) * 18, drawY - targetH * 0.7 + dy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (u.bisaStacks > 0) {
      ctx.fillStyle = 'rgba(74, 222, 128, 0.85)';
      for (let d = 0; d < u.bisaStacks; d++) {
        const dy = ((state.frame * 1.8 + d * 19) % 55);
        ctx.beginPath();
        ctx.arc(u.x + (d - 1) * 16, drawY - 14 - dy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Crisp Rounded HP Bar + Status Badges
    const barW = u.maxHp >= 1500 ? 78 : u.maxHp >= 500 ? 58 : 44;
    const barH = 8;
    const barY = drawY - targetH - 12;
    const pct = Math.max(0, Math.min(1, u.hp / u.maxHp));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(u.x - barW / 2 - 2, barY - 2, barW + 4, barH + 4, 4);
    ctx.fill();

    ctx.fillStyle = u.team === 'p1' ? '#38bdf8' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(u.x - barW / 2, barY, barW * pct, barH, 3);
    ctx.fill();

    const badges: string[] = [];
    if (u.kebalFrames > 0) badges.push('🛡️');
    if (isFrog) badges.push('🐸');
    if (u.basahFrames > 0) badges.push('💧');
    if (u.bisaStacks > 0) badges.push('☠️');
    if (u.stunFrames > 0) badges.push('⚡');
    if (badges.length > 0) {
      ctx.font = '18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(badges.join(''), u.x, barY - 6);
    }

    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    ctx.save();
    for (const p of state.projectiles) {
      if (p.kind === 'cannon') {
        // Dark iron cannonball with glowing fuse spark (matches Meriam Melaka painting!)
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 36, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (p.kind === 'dart') {
        // Glowing lime-green Pemanah Sumpit poison dart
        const ang = Math.atan2(p.ty - p.y, p.tx - p.x);
        ctx.save();
        ctx.translate(p.x, p.y - 42);
        ctx.rotate(ang);
        ctx.strokeStyle = '#4ade80';
        ctx.lineWidth = 5;
        ctx.shadowColor = '#22c55e';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'magic') {
        // Swirling emerald green Bomoh energy bolt
        ctx.fillStyle = '#4ade80';
        ctx.shadowColor = '#22c55e';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 44, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        ctx.fillStyle = p.team === 'p1' ? '#38bdf8' : '#f87171';
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 42, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    ctx.restore();
  }

  private drawFallingDurians(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    const durianImg = this.spriteCache.get('C14');
    for (const sp of state.spells) {
      if (sp.cardId !== 'C14' && sp.cardId !== 'MUSIM_DURIAN') continue;
      const progress = 1 - sp.timer / Math.max(1, sp.maxTimer);
      const dropY = sp.y - (1 - progress * progress) * 580;
      ctx.save();
      ctx.translate(sp.x, dropY);
      ctx.rotate(progress * 4.2);
      if (durianImg) {
        const size = 128 + progress * 24;
        ctx.drawImage(durianImg, -size / 2, -size / 2, size, size);
      } else {
        ctx.font = '72px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('🍈', 0, 24);
      }
      ctx.restore();
    }
  }

  private drawVfx(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    for (const v of state.vfx) {
      if (v.kind === 'text') continue;
      const life = v.ttl / Math.max(1, v.maxTtl);
      ctx.save();
      ctx.globalAlpha = Math.min(1, life * 1.15);

      if (v.kind === 'water-jet' && v.tx !== undefined && v.ty !== undefined) {
        // Comic Bomba pressurized cyan-white water spray cone!
        const ang = Math.atan2(v.ty - v.y, v.tx - v.x);
        const len = Math.hypot(v.tx - v.x, v.ty - v.y);
        ctx.translate(v.x, v.y - 48);
        ctx.rotate(ang);
        const grad = ctx.createLinearGradient(0, 0, len, 0);
        grad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
        grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.82)');
        grad.addColorStop(1, 'rgba(186, 230, 253, 0.35)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.lineTo(len, -28);
        ctx.lineTo(len + 18, 0);
        ctx.lineTo(len, 28);
        ctx.lineTo(0, 6);
        ctx.closePath();
        ctx.fill();

        // Foamy splash arcs at impact tip
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(len, 0, 26 * (1.2 - life * 0.5), -1.1, 1.1);
        ctx.stroke();
      } else if (v.kind === 'lightning') {
        // Jagged forked blue-gold lightning bolt from the sky (matches Ribut Petir painting!)
        ctx.strokeStyle = '#e0f2fe';
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 22;
        ctx.lineWidth = 9 * life + 3;
        ctx.beginPath();
        let lx = v.x + (Math.random() - 0.5) * 40;
        let ly = 0;
        ctx.moveTo(lx, ly);
        const segs = 7;
        for (let i = 1; i <= segs; i++) {
          const t = i / segs;
          lx = v.x + (i === segs ? 0 : (Math.random() - 0.5) * 70);
          ly = v.y * t;
          ctx.lineTo(lx, ly);
        }
        ctx.stroke();
        // Bright impact star
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(v.x, v.y, 44 * life, 0, Math.PI * 2);
        ctx.fill();
      } else if (v.kind === 'durian-slam' || v.kind === 'tower-boom') {
        const r = (v.radius ?? 110) * (1.25 - life * 0.45);
        ctx.strokeStyle = v.color ?? '#fde047';
        ctx.lineWidth = 9 * life + 2;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y, r, r * 0.65, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle =
          v.kind === 'tower-boom'
            ? `rgba(251, 146, 60, ${life * 0.55})`
            : `rgba(190, 242, 100, ${life * 0.42})`;
        ctx.fill();
      } else if (v.kind === 'slash') {
        // Golden Keris crescent slash
        ctx.strokeStyle = v.color ?? '#fde047';
        ctx.shadowColor = v.color ?? '#f59e0b';
        ctx.shadowBlur = 14;
        ctx.lineWidth = 10 * life + 2;
        ctx.beginPath();
        ctx.arc(v.x, v.y - 45, (v.radius ?? 56) * (1.2 - life * 0.3), -0.9, 1.0);
        ctx.stroke();
      } else {
        // Expanding shockwave / taunt / heal / death-mist / parry ring
        const r = (v.radius ?? 65) * (1.2 - life * 0.4);
        ctx.strokeStyle = v.color ?? '#ffffff';
        ctx.lineWidth = 5 * life + 2;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y, r, r * 0.66, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawAmbientParticles(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    const kind = ARENA_THEMES[this.arenaId].ambientKind;
    ctx.save();
    for (const p of this.ambient) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.y < -20) {
        p.y = ARENA_H + 20;
        p.x = Math.random() * ARENA_W;
      }
      if (p.x < -20) p.x = ARENA_W + 20;
      if (p.x > ARENA_W + 20) p.x = -20;

      const glow = 0.35 + 0.5 * Math.sin(state.frame * 0.06 + p.phase);
      ctx.fillStyle =
        kind === 'fireflies'
          ? `rgba(163, 230, 53, ${glow})`
          : kind === 'sparks'
            ? `rgba(56, 189, 248, ${glow})`
            : kind === 'lanterns'
              ? `rgba(253, 224, 71, ${glow * 0.85})`
              : `rgba(254, 243, 199, ${glow * 0.6})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawMonsoonRain(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.58)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (const d of this.rainDrops) {
      d.x -= d.spd * 0.25;
      d.y += d.spd;
      if (d.y > ARENA_H) {
        d.y = -40;
        d.x = Math.random() * (ARENA_W + 260);
      }
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.25, d.y + d.len);
    }
    ctx.stroke();
    ctx.restore();
  }

  private drawTowerHpBars(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const t of state.towers) {
      if (!t.alive) continue;
      const bw = t.kind === 'istana' ? 128 : 96;
      const bh = 14;
      const bx = t.x;
      const by = t.kind === 'istana' ? t.y - 115 : t.y - 98;
      const pct = Math.max(0, t.hp / t.maxHp);

      // Ornate golden-framed HP plaque
      ctx.fillStyle = 'rgba(15, 12, 10, 0.88)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(bx - bw / 2 - 3, by - 3, bw + 6, bh + 6, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = t.team === 'p1' ? '#38bdf8' : '#ef4444';
      ctx.beginPath();
      ctx.roundRect(bx - bw / 2, by, bw * pct, bh, 4);
      ctx.fill();

      ctx.font = '900 15px system-ui, sans-serif';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      const label = `${t.kind === 'istana' ? '👑 ' : ''}${Math.ceil(t.hp)}`;
      ctx.strokeText(label, bx, by - 7);
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(label, bx, by - 7);
    }
    ctx.restore();
  }

  private drawFloatingCallouts(ctx: CanvasRenderingContext2D, state: LagendaMatchState) {
    ctx.save();
    ctx.textAlign = 'center';
    for (const v of state.vfx) {
      if (!v.label) continue;
      const life = v.ttl / Math.max(1, v.maxTtl);
      const fy = v.y - 88 - (1 - life) * 58;
      ctx.globalAlpha = Math.min(1, life * 1.4);
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.lineWidth = 6;
      ctx.strokeText(v.label, v.x, fy);
      ctx.fillStyle = v.color || '#fde047';
      ctx.fillText(v.label, v.x, fy);
    }
    ctx.restore();
  }

  public dispose() {
    this.disposed = true;
    window.removeEventListener('resize', this.handleResize);
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
