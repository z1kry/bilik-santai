import type {
  LagendaArenaId,
  LagendaCardSummary,
  LagendaLiveBattleSnapshot,
  LagendaMusimId,
} from '@bilik-santai/shared';
import type { LandscapeRotation } from '../lib/useLandscapeMode';
import {
  ARENA_THEMES,
  FROG_HEX_UNIT_URL,
  LAGENDA_CARDS,
  LAGENDA_CARDS_BY_ID,
} from '../games/lagenda-royale/lagendaData';
import {
  ARENA_H,
  ARENA_W,
  RIVER_X,
} from '../games/lagenda-royale/lagendaEngine';

interface InterpUnit {
  x: number;
  y: number;
  tx: number;
  ty: number;
  anim: number;
  facing: number;
}

export interface PhoneAimPreview {
  card: LagendaCardSummary;
  ax: number;
  ay: number;
  canAfford: boolean;
}

export interface PhoneCanvasStateInput {
  arenaId: LagendaArenaId;
  role: 'p1' | 'p2';
  musim: LagendaMusimId;
  unlockedEnemyTop: boolean;
  unlockedEnemyBot: boolean;
  selectedCard: LagendaCardSummary | null;
  aim: PhoneAimPreview | null;
  live: LagendaLiveBattleSnapshot | null;
}

const TORCH_SPOTS: Array<{ x: number; y: number; team: 'p1' | 'p2' }> = [
  { x: 392, y: 425, team: 'p1' },
  { x: 318, y: 585, team: 'p1' },
  { x: 1528, y: 425, team: 'p2' },
  { x: 1602, y: 585, team: 'p2' },
];

/**
 * Full 16:9 Landscape Live Battle Canvas for Mobile Phones.
 * Uses the exact same 6 hand-drawn 16:9 Malaysian arena paintings & 1:1 TV layout
 * (P1 Blue Left vs P2 Red Right) with 60 FPS interpolated upright cutout sprites
 * and CSS-rotation-aware pointer mapping (0deg, +90deg, -90deg).
 */
export class RoyalePhoneArenaCanvas {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private ro: ResizeObserver | null = null;

  private arenaId: LagendaArenaId;
  private arenaImg: HTMLImageElement | null = null;
  private spriteCache = new Map<string, HTMLImageElement>();
  private rimCache = new Map<string, HTMLCanvasElement>();
  private interp = new Map<number, InterpUnit>();
  private stateInput: PhoneCanvasStateInput;

  private viewW = 620;
  private viewH = 348;
  private drawX = 0;
  private drawY = 0;
  private drawW = 620;
  private drawH = 348;

  private rafId = 0;
  private lastTs = 0;
  private localFrame = 0;
  private disposed = false;

  constructor(container: HTMLElement, initial: PhoneCanvasStateInput) {
    this.container = container;
    this.arenaId = initial.arenaId;
    this.stateInput = initial;

    this.canvas = document.createElement('canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;

    this.loadAssets(initial.arenaId);
    this.handleResize();

    if (typeof ResizeObserver !== 'undefined') {
      this.ro = new ResizeObserver(() => this.handleResize());
      this.ro.observe(container);
    }
    window.addEventListener('resize', this.handleResize);

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  public updateState(next: PhoneCanvasStateInput) {
    if (next.arenaId !== this.arenaId) {
      this.arenaId = next.arenaId;
      this.loadArenaImage(next.arenaId);
    }
    this.stateInput = next;

    if (next.live) {
      const seen = new Set<number>();
      for (const u of next.live.units) {
        seen.add(u.uid);
        const existing = this.interp.get(u.uid);
        if (!existing) {
          this.interp.set(u.uid, {
            x: u.x,
            y: u.y,
            tx: u.x,
            ty: u.y,
            anim: Math.random() * Math.PI * 2,
            facing: u.team === 'p1' ? 1 : -1,
          });
        } else {
          if (Math.abs(u.x - existing.tx) > 1.5) {
            existing.facing = u.x > existing.tx ? 1 : -1;
          }
          existing.tx = u.x;
          existing.ty = u.y;
        }
      }
      for (const uid of this.interp.keys()) {
        if (!seen.has(uid)) this.interp.delete(uid);
      }
    }
  }

  private loadArenaImage(arenaId: LagendaArenaId) {
    const img = new Image();
    img.src = ARENA_THEMES[arenaId].imageUrl;
    img.onload = () => {
      if (!this.disposed && this.arenaId === arenaId) {
        this.arenaImg = img;
      }
    };
  }

  private loadAssets(arenaId: LagendaArenaId) {
    this.loadArenaImage(arenaId);
    for (const card of LAGENDA_CARDS) {
      if (!this.spriteCache.has(card.id)) {
        const img = new Image();
        img.src = card.unitUrl;
        img.onload = () => {
          this.spriteCache.set(card.id, img);
          this.buildRim(card.id, img);
        };
      }
    }
    if (!this.spriteCache.has('frog_hex')) {
      const frog = new Image();
      frog.src = FROG_HEX_UNIT_URL;
      frog.onload = () => {
        this.spriteCache.set('frog_hex', frog);
        this.buildRim('frog_hex', frog);
      };
    }
  }

  private buildRim(key: string, img: HTMLImageElement) {
    const pad = 16;
    for (const team of ['p1', 'p2'] as const) {
      const ck = `${key}_${team}`;
      if (this.rimCache.has(ck)) continue;
      const off = document.createElement('canvas');
      off.width = img.naturalWidth + pad * 2;
      off.height = img.naturalHeight + pad * 2;
      const octx = off.getContext('2d');
      if (!octx) continue;
      octx.save();
      octx.shadowColor =
        team === 'p1' ? 'rgba(56, 189, 248, 0.92)' : 'rgba(248, 113, 113, 0.92)';
      octx.shadowBlur = 14;
      octx.drawImage(img, pad, pad);
      octx.shadowBlur = 0;
      octx.drawImage(img, pad, pad);
      octx.restore();
      this.rimCache.set(ck, off);
    }
  }

  public handleResize = () => {
    if (this.disposed) return;
    this.viewW = Math.max(240, this.container.clientWidth);
    this.viewH = Math.max(160, this.container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Exact 16:9 fit filling full landscape height/width cleanly with zero clipped towers!
    const targetAspect = ARENA_W / ARENA_H;
    const viewAspect = this.viewW / this.viewH;
    if (viewAspect > targetAspect) {
      this.drawH = this.viewH;
      this.drawW = Math.min(this.viewW, this.viewH * targetAspect * 1.06);
      this.drawX = (this.viewW - this.drawW) / 2;
      this.drawY = 0;
    } else {
      this.drawW = this.viewW;
      this.drawH = Math.min(this.viewH, (this.viewW / targetAspect) * 1.06);
      this.drawX = 0;
      this.drawY = (this.viewH - this.drawH) / 2;
    }
  };

  /**
   * Convert viewport clientX/clientY -> local unrotated canvas coords (lx, ly)
   * accounting accurately for native landscape (0) and CSS-rotated (+90 / -90)!
   */
  public clientToArena(
    clientX: number,
    clientY: number,
    rotationDeg: LandscapeRotation,
    dragOffsetLeftPx = 0,
  ): {
    inside: boolean;
    ax: number;
    ay: number;
    nx: number;
    ny: number;
  } {
    const rect = this.canvas.getBoundingClientRect();
    let lx: number;
    let ly: number;

    if (rotationDeg === 90) {
      // Visual +X = physical +Y; Visual +Y = physical -X
      lx = clientY - rect.top - dragOffsetLeftPx;
      ly = rect.right - clientX;
    } else if (rotationDeg === -90) {
      // Visual +X = physical -Y; Visual +Y = physical +X
      lx = rect.bottom - clientY - dragOffsetLeftPx;
      ly = clientX - rect.left;
    } else {
      lx = clientX - rect.left - dragOffsetLeftPx;
      ly = clientY - rect.top;
    }

    const inside =
      lx >= -14 &&
      lx <= this.viewW + 14 &&
      ly >= -14 &&
      ly <= this.viewH + 14;

    const ax = Math.max(
      0,
      Math.min(ARENA_W, ((lx - this.drawX) / Math.max(1, this.drawW)) * ARENA_W),
    );
    const ay = Math.max(
      0,
      Math.min(ARENA_H, ((ly - this.drawY) / Math.max(1, this.drawH)) * ARENA_H),
    );

    const nx = Math.max(0, Math.min(1, (ax - 140) / (ARENA_W - 280)));
    const ny = Math.max(0, Math.min(1, (ay - 140) / (ARENA_H - 280)));
    return { inside, ax, ay, nx, ny };
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.08, (now - this.lastTs) / 1000);
    this.lastTs = now;
    this.localFrame++;

    const k = Math.min(1, dt * 16);
    for (const st of this.interp.values()) {
      const dx = st.tx - st.x;
      const dy = st.ty - st.y;
      if (Math.hypot(dx, dy) > 220) {
        st.x = st.tx;
        st.y = st.ty;
      } else {
        st.x += dx * k;
        st.y += dy * k;
      }
      if (Math.hypot(dx, dy) > 1.2) {
        st.anim += dt * 11;
      }
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private render() {
    const ctx = this.ctx;
    const inp = this.stateInput;
    const live = inp.live;

    ctx.save();
    ctx.fillStyle = '#0c0a09';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.translate(this.drawX, this.drawY);
    ctx.scale(this.drawW / ARENA_W, this.drawH / ARENA_H);

    ctx.beginPath();
    ctx.rect(0, 0, ARENA_W, ARENA_H);
    ctx.clip();

    // 1. Exact Hand-Drawn 16:9 Malaysian Arena Painting (All 6 Arenas!)
    if (this.arenaImg && this.arenaImg.complete) {
      ctx.drawImage(this.arenaImg, 0, 0, ARENA_W, ARENA_H);
    } else {
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    // 2. Subtle River Shimmer & Torch Flicker
    this.drawAmbientArenaLife(ctx);

    // 3. Dynamic Deploy Zone Veil (Left/Right side depending on role; Spell unlocks full arena!)
    this.drawDeployZones(ctx, inp);

    // 4. Destroyed Tower Rubble Craters
    if (live) {
      for (const t of live.towers) {
        if (t.alive) continue;
        const r = t.kind === 'istana' ? 86 : 64;
        ctx.save();
        ctx.fillStyle = 'rgba(18, 14, 12, 0.88)';
        ctx.beginPath();
        ctx.ellipse(t.x, t.y + 8, r, r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#57534e';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Active Ground Spells
    if (live) {
      for (const sp of live.spells) {
        ctx.save();
        if (sp.cardId === 'C13') {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.30)';
          ctx.strokeStyle = '#fde047';
        } else if (sp.cardId === 'C15') {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
          ctx.strokeStyle = '#38bdf8';
        } else {
          ctx.fillStyle = `rgba(15, 23, 42, ${0.22 + sp.progress * 0.35})`;
          ctx.strokeStyle = '#bef264';
        }
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, sp.radius, sp.radius * 0.66, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 6. Y-Sorted Hand-Drawn Cutout Units!
    if (live) {
      const renderList = live.units
        .map((u) => {
          const it = this.interp.get(u.uid);
          return {
            u,
            x: it ? it.x : u.x,
            y: it ? it.y : u.y,
            anim: it ? it.anim : 0,
            facing: it ? it.facing : u.team === 'p1' ? 1 : -1,
          };
        })
        .sort((a, b) => a.y + (a.u.layer === 'air' ? 35 : 0) - (b.y + (b.u.layer === 'air' ? 35 : 0)));

      for (const item of renderList) {
        this.drawUnit(ctx, item.u, item.x, item.y, item.anim, item.facing);
      }

      // Falling Durians
      const durianImg = this.spriteCache.get('C14');
      for (const sp of live.spells) {
        if (sp.cardId !== 'C14' && sp.cardId !== 'MUSIM_DURIAN') continue;
        const dropY = sp.y - (1 - sp.progress * sp.progress) * 520;
        ctx.save();
        ctx.translate(sp.x, dropY);
        ctx.rotate(sp.progress * 4.2);
        if (durianImg) ctx.drawImage(durianImg, -68, -68, 136, 136);
        ctx.restore();
      }

      // Projectiles
      for (const pr of live.projectiles) {
        ctx.save();
        ctx.fillStyle =
          pr.kind === 'dart' || pr.kind === 'magic'
            ? '#4ade80'
            : pr.kind === 'cannon'
              ? '#fbbf24'
              : pr.team === 'p1'
                ? '#38bdf8'
                : '#f87171';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y - 38, pr.kind === 'cannon' ? 11 : 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Burst Combat FX
      for (const fx of live.fx) {
        ctx.save();
        if (fx.kind === 'water-jet' && fx.tx !== undefined && fx.ty !== undefined) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.88)';
          ctx.lineWidth = 22;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(fx.x, fx.y - 44);
          ctx.lineTo(fx.tx, fx.ty - 44);
          ctx.stroke();
        } else if (fx.kind === 'lightning') {
          ctx.strokeStyle = '#e0f2fe';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 18;
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(fx.x + (Math.random() - 0.5) * 40, 0);
          ctx.lineTo(fx.x, fx.y);
          ctx.stroke();
        } else {
          ctx.strokeStyle = fx.color ?? '#fde047';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.ellipse(
            fx.x,
            fx.y,
            fx.radius ?? 80,
            (fx.radius ?? 80) * 0.66,
            0,
            0,
            Math.PI * 2,
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // Crisp Tower HP Plaques
      for (const t of live.towers) {
        if (!t.alive) continue;
        const bw = t.kind === 'istana' ? 132 : 98;
        const bh = 16;
        const by = t.kind === 'istana' ? t.y - 116 : t.y - 98;
        const pct = Math.max(0, t.hp / t.maxHp);

        ctx.save();
        ctx.fillStyle = 'rgba(15, 12, 10, 0.9)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(t.x - bw / 2 - 3, by - 3, bw + 6, bh + 6, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = t.team === 'p1' ? '#38bdf8' : '#ef4444';
        ctx.beginPath();
        ctx.roundRect(t.x - bw / 2, by, bw * pct, bh, 4);
        ctx.fill();

        ctx.font = '900 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        const label = `${t.kind === 'istana' ? '👑 ' : ''}${t.hp}`;
        ctx.strokeText(label, t.x, by - 7);
        ctx.fillStyle = '#fef3c7';
        ctx.fillText(label, t.x, by - 7);
        ctx.restore();
      }
    }

    // 7. Hujan Lebat Monsoon Rain & Lightning Flash
    if (inp.musim === 'hujan-lebat') {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.52)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 60; i++) {
        const rx = ((i * 97 + this.localFrame * 9) % (ARENA_W + 180)) - 90;
        const ry = ((i * 151 + this.localFrame * 26) % (ARENA_H + 120)) - 60;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 14, ry + 42);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (live && live.lightningFlash > 0) {
      ctx.fillStyle = `rgba(186, 230, 253, ${(live.lightningFlash / 14) * 0.42})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    // 8. Live Aim Placement Ghost & Spell AoE Ring
    if (inp.aim) {
      this.drawAimGhost(ctx, inp.aim, inp.role);
    }

    ctx.restore();
  }

  private drawAmbientArenaLife(ctx: CanvasRenderingContext2D) {
    const theme = ARENA_THEMES[this.arenaId];
    ctx.save();
    ctx.strokeStyle = theme.waterTint;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const y = ((i * 128 + this.localFrame * 1.2) % (ARENA_H - 140)) + 70;
      if ((y > 350 && y < 485) || (y > 755 && y < 895)) continue;
      const x = RIVER_X + Math.sin(this.localFrame * 0.04 + i * 1.7) * 52;
      ctx.beginPath();
      ctx.moveTo(x - 24, y);
      ctx.lineTo(x + 24, y);
      ctx.stroke();
    }

    for (let i = 0; i < TORCH_SPOTS.length; i++) {
      const t = TORCH_SPOTS[i];
      const r = 38 * (1 + Math.sin(this.localFrame * 0.22 + i * 2) * 0.14);
      const g = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, r);
      if (t.team === 'p1') {
        g.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        g.addColorStop(0, 'rgba(254, 243, 199, 0.72)');
        g.addColorStop(1, 'rgba(239, 68, 68, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawDeployZones(ctx: CanvasRenderingContext2D, inp: PhoneCanvasStateInput) {
    const active = inp.aim?.card ?? inp.selectedCard;
    if (!active) return;

    ctx.save();
    if (active.isSpell) {
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.62)';
      ctx.lineWidth = 8;
      ctx.setLineDash([24, 14]);
      ctx.strokeRect(24, 24, ARENA_W - 48, ARENA_H - 48);
      ctx.setLineDash([]);
    } else if (inp.role === 'p1') {
      // P1 Blue deploys on LEFT half (plus unlocked top/bot enemy pockets!)
      ctx.fillStyle = 'rgba(220, 38, 38, 0.16)';
      ctx.fillRect(1280, 0, ARENA_W - 1280, ARENA_H);
      if (!inp.unlockedEnemyTop) ctx.fillRect(RIVER_X, 0, 1280 - RIVER_X, ARENA_H / 2);
      if (!inp.unlockedEnemyBot) ctx.fillRect(RIVER_X, ARENA_H / 2, 1280 - RIVER_X, ARENA_H / 2);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = 6;
      ctx.setLineDash([22, 14]);
      ctx.beginPath();
      ctx.moveTo(inp.unlockedEnemyTop ? 1280 : RIVER_X, 0);
      ctx.lineTo(inp.unlockedEnemyTop ? 1280 : RIVER_X, ARENA_H / 2);
      ctx.lineTo(inp.unlockedEnemyBot ? 1280 : RIVER_X, ARENA_H / 2);
      ctx.lineTo(inp.unlockedEnemyBot ? 1280 : RIVER_X, ARENA_H);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // P2 Red deploys on RIGHT half (plus unlocked top/bot enemy pockets!)
      ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
      ctx.fillRect(0, 0, 640, ARENA_H);
      if (!inp.unlockedEnemyTop) ctx.fillRect(640, 0, RIVER_X - 640, ARENA_H / 2);
      if (!inp.unlockedEnemyBot) ctx.fillRect(640, ARENA_H / 2, RIVER_X - 640, ARENA_H / 2);

      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 6;
      ctx.setLineDash([22, 14]);
      ctx.beginPath();
      ctx.moveTo(inp.unlockedEnemyTop ? 640 : RIVER_X, 0);
      ctx.lineTo(inp.unlockedEnemyTop ? 640 : RIVER_X, ARENA_H / 2);
      ctx.lineTo(inp.unlockedEnemyBot ? 640 : RIVER_X, ARENA_H / 2);
      ctx.lineTo(inp.unlockedEnemyBot ? 640 : RIVER_X, ARENA_H);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  private drawUnit(
    ctx: CanvasRenderingContext2D,
    u: LagendaLiveBattleSnapshot['units'][number],
    x: number,
    y: number,
    anim: number,
    facing: number,
  ) {
    const card = LAGENDA_CARDS_BY_ID[u.cardId];
    if (!card) return;

    const isAir = u.layer === 'air';
    const lift =
      (isAir ? 54 + Math.sin(this.localFrame * 0.1 + u.uid) * 9 : 0) +
      (u.jump > 0 ? Math.sin((u.jump / 24) * Math.PI) * 115 : 0);
    const bob =
      u.frog
        ? Math.abs(Math.sin(anim * 2)) * 20
        : isAir || u.layer === 'building'
          ? 0
          : Math.abs(Math.sin(anim)) * 7;

    const ringR = Math.max(26, card.radius * 1.75);
    const targetH = u.frog ? 62 : Math.round(card.spriteHeight * 1.06);

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(x, y + 4, ringR * 0.92, ringR * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = u.team === 'p1' ? '#38bdf8' : '#ef4444';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y + 4, ringR, ringR * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    const key = u.frog ? 'frog_hex' : u.cardId;
    const src = this.rimCache.get(`${key}_${u.team}`) ?? this.spriteCache.get(key);
    const drawY = y - lift - bob;

    ctx.save();
    ctx.translate(x, drawY);
    if (u.stealth) ctx.globalAlpha = 0.42;
    const defaultRight = u.frog ? false : card.defaultFacesRight;
    const wantRight = facing >= 0;
    ctx.scale(wantRight !== defaultRight ? -1 : 1, 1);

    if (src) {
      const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
      const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
      const h = targetH * (this.rimCache.has(`${key}_${u.team}`) ? 1.12 : 1);
      const w = (sw / Math.max(1, sh)) * h;
      ctx.drawImage(src, -w / 2, -h * 0.9, w, h);
    }
    ctx.restore();

    if (u.kebal) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(x, drawY - targetH * 0.45, targetH * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }

    const bw = u.maxHp >= 1500 ? 86 : u.maxHp >= 500 ? 64 : 48;
    const bh = 9;
    const by = drawY - targetH - 12;
    const pct = Math.max(0, Math.min(1, u.hp / u.maxHp));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(x - bw / 2 - 2, by - 2, bw + 4, bh + 4, 4);
    ctx.fill();
    ctx.fillStyle = u.team === 'p1' ? '#38bdf8' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(x - bw / 2, by, bw * pct, bh, 3);
    ctx.fill();

    const badges: string[] = [];
    if (u.kebal) badges.push('🛡️');
    if (u.frog) badges.push('🐸');
    if (u.basah) badges.push('💧');
    if (u.bisa > 0) badges.push('☠️');
    if (u.stun) badges.push('⚡');
    if (badges.length > 0) {
      ctx.font = '20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(badges.join(''), x, by - 6);
    }
    ctx.restore();
  }

  private drawAimGhost(
    ctx: CanvasRenderingContext2D,
    aim: PhoneAimPreview,
    role: 'p1' | 'p2',
  ) {
    const rad = aim.card.isSpell ? aim.card.radius : 64;
    const col = aim.canAfford
      ? aim.card.isSpell
        ? '#facc15'
        : role === 'p1'
          ? '#38bdf8'
          : '#f87171'
      : '#94a3b8';

    ctx.save();
    ctx.fillStyle = aim.canAfford
      ? aim.card.isSpell
        ? 'rgba(250, 204, 21, 0.25)'
        : role === 'p1'
          ? 'rgba(56, 189, 248, 0.25)'
          : 'rgba(248, 113, 113, 0.25)'
      : 'rgba(148, 163, 184, 0.22)';
    ctx.beginPath();
    ctx.ellipse(aim.ax, aim.ay, rad, rad * 0.66, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    ctx.setLineDash([16, 10]);
    ctx.lineDashOffset = -this.localFrame * 2;
    ctx.beginPath();
    ctx.ellipse(aim.ax, aim.ay, rad, rad * 0.66, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const img = this.spriteCache.get(aim.card.id);
    if (img) {
      const h = 148;
      const w = (img.naturalWidth / Math.max(1, img.naturalHeight)) * h;
      ctx.globalAlpha = aim.canAfford ? 0.88 : 0.45;
      ctx.drawImage(img, aim.ax - w / 2, aim.ay - h * 0.85, w, h);
    }
    ctx.restore();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.ro?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
