import type {
  LagendaArenaId,
  LagendaCardSummary,
  LagendaLiveBattleSnapshot,
  LagendaMusimId,
} from '@bilik-santai/shared';
import {
  ARENA_THEMES,
  FROG_HEX_UNIT_URL,
  LAGENDA_CARDS,
  LAGENDA_CARDS_BY_ID,
} from '../games/lagenda-royale/lagendaData';
import { ARENA_H, ARENA_W } from '../games/lagenda-royale/lagendaEngine';

// Vertical Clash Royale portrait logical space (9:16 rotated from 1920x1080)
export const PV_W = 1080;
export const PV_H = 1920;

interface InterpUnit {
  x: number;
  y: number;
  tx: number;
  ty: number;
  anim: number;
}

export interface PhoneAimPreview {
  card: LagendaCardSummary;
  vx: number;
  vy: number;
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

export class RoyalePhoneArenaCanvas {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private arenaId: LagendaArenaId;
  private arenaImg: HTMLImageElement | null = null;
  private spriteCache = new Map<string, HTMLImageElement>();
  private rimCache = new Map<string, HTMLCanvasElement>();
  private interp = new Map<number, InterpUnit>();
  private stateInput: PhoneCanvasStateInput;

  private viewW = 360;
  private viewH = 560;
  private drawX = 0;
  private drawY = 0;
  private drawW = 360;
  private drawH = 560;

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

    // Update interpolation targets from latest 15Hz live snapshot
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
          });
        } else {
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
    const pad = 14;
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
      octx.shadowBlur = 12;
      octx.drawImage(img, pad, pad);
      octx.shadowBlur = 0;
      octx.drawImage(img, pad, pad);
      octx.restore();
      this.rimCache.set(ck, off);
    }
  }

  public handleResize = () => {
    if (this.disposed) return;
    this.viewW = Math.max(200, this.container.clientWidth);
    this.viewH = Math.max(220, this.container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fill portrait viewport cleanly while keeping all 6 towers & bridges inside frame
    const targetAspect = PV_W / PV_H; // 0.5625
    const viewAspect = this.viewW / this.viewH;
    if (viewAspect > targetAspect) {
      // Slightly wider than 9:16: gently expand width up to 1.22x to avoid wide black bars
      this.drawH = this.viewH;
      this.drawW = Math.min(this.viewW, this.viewH * targetAspect * 1.22);
      this.drawX = (this.viewW - this.drawW) / 2;
      this.drawY = 0;
    } else {
      this.drawW = this.viewW;
      this.drawH = Math.min(this.viewH, (this.viewW / targetAspect) * 1.15);
      this.drawX = 0;
      this.drawY = (this.viewH - this.drawH) / 2;
    }
  };

  /** Map horizontal TV arena coords (ax, ay) -> vertical phone coords (vx, vy) */
  private toVert(ax: number, ay: number): { vx: number; vy: number } {
    if (this.stateInput.role === 'p1') {
      return { vx: ay, vy: ARENA_W - ax };
    }
    return { vx: ARENA_H - ay, vy: ax };
  }

  /** Map pointer clientX/clientY -> vertical canvas coords (vx, vy) + engine normalized (nx, ny) */
  public clientToArena(
    clientX: number,
    clientY: number,
    thumbLiftPx = 0,
  ): {
    inside: boolean;
    vx: number;
    vy: number;
    nx: number;
    ny: number;
  } {
    const rect = this.canvas.getBoundingClientRect();
    const lx = clientX - rect.left - this.drawX;
    const ly = clientY - rect.top - thumbLiftPx - this.drawY;
    const inside =
      clientX >= rect.left - 12 &&
      clientX <= rect.right + 12 &&
      clientY - thumbLiftPx >= rect.top - 12 &&
      clientY - thumbLiftPx <= rect.bottom + 8;

    const vx = Math.max(0, Math.min(PV_W, (lx / Math.max(1, this.drawW)) * PV_W));
    const vy = Math.max(0, Math.min(PV_H, (ly / Math.max(1, this.drawH)) * PV_H));

    // Inverse transform back to horizontal engine space (1920x1080)
    let ax: number;
    let ay: number;
    if (this.stateInput.role === 'p1') {
      ax = ARENA_W - vy;
      ay = vx;
    } else {
      ax = vy;
      ay = ARENA_H - vx;
    }

    const nx = Math.max(0, Math.min(1, (ax - 140) / (ARENA_W - 280)));
    const ny = Math.max(0, Math.min(1, (ay - 140) / (ARENA_H - 280)));
    return { inside, vx, vy, nx, ny };
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const dt = Math.min(0.08, (now - this.lastTs) / 1000);
    this.lastTs = now;
    this.localFrame++;

    // Smooth 60 FPS interpolation of unit positions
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
    ctx.fillStyle = '#0f0b08';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.translate(this.drawX, this.drawY);
    ctx.scale(this.drawW / PV_W, this.drawH / PV_H);

    ctx.beginPath();
    ctx.rect(0, 0, PV_W, PV_H);
    ctx.clip();

    // 1. Rotated Illustrated Arena Background (YOUR Base ALWAYS at Bottom!)
    if (this.arenaImg && this.arenaImg.complete) {
      ctx.save();
      if (inp.role === 'p1') {
        ctx.translate(0, PV_H);
        ctx.rotate(-Math.PI / 2);
      } else {
        ctx.translate(PV_W, 0);
        ctx.rotate(Math.PI / 2);
      }
      ctx.drawImage(this.arenaImg, 0, 0, ARENA_W, ARENA_H);
      ctx.restore();
    } else {
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, PV_W, PV_H);
    }

    // 2. Dynamic Deploy Zone Overlay (Shows where you can drop selected card!)
    this.drawDeployZones(ctx, inp);

    // 3. Tower Rubble Craters (destroyed towers)
    if (live) {
      for (const t of live.towers) {
        if (t.alive) continue;
        const p = this.toVert(t.x, t.y);
        const r = t.kind === 'istana' ? 88 : 66;
        ctx.save();
        ctx.fillStyle = 'rgba(20, 16, 14, 0.85)';
        ctx.beginPath();
        ctx.arc(p.vx, p.vy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#57534e';
        ctx.lineWidth = 6;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Active Spells (Teh Tarik, Durian shadow, Ribut Petir ring)
    if (live) {
      for (const sp of live.spells) {
        const p = this.toVert(sp.x, sp.y);
        ctx.save();
        if (sp.cardId === 'C13') {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
          ctx.strokeStyle = '#fde047';
        } else if (sp.cardId === 'C15') {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.strokeStyle = '#38bdf8';
        } else {
          ctx.fillStyle = `rgba(15, 23, 42, ${0.22 + sp.progress * 0.35})`;
          ctx.strokeStyle = '#bef264';
        }
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.vx, p.vy, sp.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 5. Upright Hand-Drawn Cutout Units (Y-sorted vertically!)
    if (live) {
      const renderList = live.units
        .map((u) => {
          const it = this.interp.get(u.uid);
          const ax = it ? it.x : u.x;
          const ay = it ? it.y : u.y;
          const p = this.toVert(ax, ay);
          return { u, vx: p.vx, vy: p.vy, anim: it ? it.anim : 0 };
        })
        .sort((a, b) => a.vy - b.vy);

      for (const item of renderList) {
        this.drawUprightUnit(ctx, item.u, item.vx, item.vy, item.anim);
      }

      // Falling Durians
      const durianImg = this.spriteCache.get('C14');
      for (const sp of live.spells) {
        if (sp.cardId !== 'C14' && sp.cardId !== 'MUSIM_DURIAN') continue;
        const p = this.toVert(sp.x, sp.y);
        const dropY = p.vy - (1 - sp.progress * sp.progress) * 420;
        ctx.save();
        ctx.translate(p.vx, dropY);
        ctx.rotate(sp.progress * 4);
        if (durianImg) {
          ctx.drawImage(durianImg, -68, -68, 136, 136);
        }
        ctx.restore();
      }

      // Projectiles
      for (const pr of live.projectiles) {
        const p = this.toVert(pr.x, pr.y);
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
        ctx.arc(p.vx, p.vy - 24, pr.kind === 'cannon' ? 12 : 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Burst Combat FX (Bomba water spray, lightning, durian slam)
      for (const fx of live.fx) {
        const p = this.toVert(fx.x, fx.y);
        ctx.save();
        if (fx.kind === 'water-jet' && fx.tx !== undefined && fx.ty !== undefined) {
          const tp = this.toVert(fx.tx, fx.ty);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = 22;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.vx, p.vy - 30);
          ctx.lineTo(tp.vx, tp.vy - 30);
          ctx.stroke();
        } else if (fx.kind === 'lightning') {
          ctx.strokeStyle = '#e0f2fe';
          ctx.shadowColor = '#38bdf8';
          ctx.shadowBlur = 18;
          ctx.lineWidth = 10;
          ctx.beginPath();
          ctx.moveTo(p.vx + (Math.random() - 0.5) * 40, 0);
          ctx.lineTo(p.vx, p.vy);
          ctx.stroke();
        } else {
          ctx.strokeStyle = fx.color ?? '#fde047';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.arc(p.vx, p.vy, fx.radius ?? 80, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Tower HP Plaques (Upright!)
      for (const t of live.towers) {
        if (!t.alive) continue;
        const p = this.toVert(t.x, t.y);
        const bw = t.kind === 'istana' ? 148 : 112;
        const bh = 18;
        const by = p.vy - (t.kind === 'istana' ? 92 : 76);
        const pct = Math.max(0, t.hp / t.maxHp);

        ctx.save();
        ctx.fillStyle = 'rgba(15, 12, 10, 0.9)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(p.vx - bw / 2 - 3, by - 3, bw + 6, bh + 6, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = t.team === 'p1' ? '#38bdf8' : '#ef4444';
        ctx.beginPath();
        ctx.roundRect(p.vx - bw / 2, by, bw * pct, bh, 5);
        ctx.fill();

        ctx.font = '900 22px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 5;
        const label = `${t.kind === 'istana' ? '👑 ' : ''}${t.hp}`;
        ctx.strokeText(label, p.vx, by - 8);
        ctx.fillStyle = '#fef3c7';
        ctx.fillText(label, p.vx, by - 8);
        ctx.restore();
      }
    }

    // 6. Hujan Lebat Monsoon Rain & Lightning Flash
    if (inp.musim === 'hujan-lebat') {
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
      ctx.fillRect(0, 0, PV_W, PV_H);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 42; i++) {
        const rx = ((i * 89 + this.localFrame * 9) % (PV_W + 120)) - 60;
        const ry = ((i * 173 + this.localFrame * 28) % (PV_H + 120)) - 60;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 14, ry + 48);
      }
      ctx.stroke();
      ctx.restore();
    }
    if (live && live.lightningFlash > 0) {
      ctx.fillStyle = `rgba(186, 230, 253, ${(live.lightningFlash / 14) * 0.42})`;
      ctx.fillRect(0, 0, PV_W, PV_H);
    }

    // 7. Live Thumb Aim Placement Ghost & Spell AoE Ring!
    if (inp.aim) {
      this.drawAimGhost(ctx, inp.aim, inp.role);
    }

    ctx.restore();
  }

  private drawDeployZones(ctx: CanvasRenderingContext2D, inp: PhoneCanvasStateInput) {
    const active = inp.aim?.card ?? inp.selectedCard;
    if (!active) return;

    ctx.save();
    if (active.isSpell) {
      // Spells can drop ANYWHERE! Subtle golden border pulse
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      ctx.lineWidth = 8;
      ctx.setLineDash([24, 16]);
      ctx.strokeRect(18, 18, PV_W - 36, PV_H - 36);
      ctx.setLineDash([]);
    } else {
      // Troop/building: show subtle red no-drop zone on enemy half (above river vy=960)
      // Automatically carve out unlocked enemy pockets if an enemy Balai is down!
      const leftPocketOpen =
        inp.role === 'p1' ? inp.unlockedEnemyTop : inp.unlockedEnemyBot;
      const rightPocketOpen =
        inp.role === 'p1' ? inp.unlockedEnemyBot : inp.unlockedEnemyTop;

      ctx.fillStyle = 'rgba(220, 38, 38, 0.22)';
      // Deep enemy territory (always locked for troops)
      ctx.fillRect(0, 0, PV_W, 640);
      // Mid enemy pockets (640..960)
      if (!leftPocketOpen) ctx.fillRect(0, 640, PV_W / 2, 320);
      if (!rightPocketOpen) ctx.fillRect(PV_W / 2, 640, PV_W / 2, 320);

      // Glowing valid frontline boundary
      ctx.strokeStyle =
        inp.role === 'p1' ? 'rgba(56, 189, 248, 0.78)' : 'rgba(248, 113, 113, 0.78)';
      ctx.lineWidth = 6;
      ctx.setLineDash([22, 14]);
      ctx.beginPath();
      ctx.moveTo(0, leftPocketOpen ? 640 : 960);
      ctx.lineTo(PV_W / 2, leftPocketOpen ? 640 : 960);
      ctx.lineTo(PV_W / 2, rightPocketOpen ? 640 : 960);
      ctx.lineTo(PV_W, rightPocketOpen ? 640 : 960);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  private drawUprightUnit(
    ctx: CanvasRenderingContext2D,
    u: LagendaLiveBattleSnapshot['units'][number],
    vx: number,
    vy: number,
    anim: number,
  ) {
    const card = LAGENDA_CARDS_BY_ID[u.cardId];
    if (!card) return;

    const isAir = u.layer === 'air';
    const lift =
      (isAir ? 46 + Math.sin(this.localFrame * 0.1 + u.uid) * 8 : 0) +
      (u.jump > 0 ? Math.sin((u.jump / 24) * Math.PI) * 95 : 0);
    const bob =
      u.frog
        ? Math.abs(Math.sin(anim * 2)) * 18
        : isAir || u.layer === 'building'
          ? 0
          : Math.abs(Math.sin(anim)) * 6;

    const ringR = Math.max(30, card.radius * 2.0);
    const targetH = u.frog ? 68 : Math.round(card.spriteHeight * 1.12);

    ctx.save();
    // Shadow + Team Ring
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(vx, vy + 4, ringR * 0.9, ringR * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = u.team === 'p1' ? '#38bdf8' : '#ef4444';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(vx, vy + 4, ringR, ringR * 0.54, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Upright Cutout Sprite
    const key = u.frog ? 'frog_hex' : u.cardId;
    const src = this.rimCache.get(`${key}_${u.team}`) ?? this.spriteCache.get(key);
    const drawY = vy - lift - bob;

    ctx.save();
    ctx.translate(vx, drawY);
    if (u.stealth) ctx.globalAlpha = 0.42;
    // Flip enemy units vs friendly units slightly for visual variety while keeping every sprite upright!
    const isMine = u.team === this.stateInput.role;
    const flipX = !isMine ? -1 : 1;
    ctx.scale(flipX, 1);

    if (src) {
      const sw = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
      const sh = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
      const h = targetH * (this.rimCache.has(`${key}_${u.team}`) ? 1.12 : 1);
      const w = (sw / Math.max(1, sh)) * h;
      ctx.drawImage(src, -w / 2, -h * 0.88, w, h);
    }
    ctx.restore();

    if (u.kebal) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(vx, drawY - targetH * 0.45, targetH * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp Unit HP Bar
    const bw = u.maxHp >= 1500 ? 96 : u.maxHp >= 500 ? 72 : 56;
    const bh = 11;
    const by = drawY - targetH - 14;
    const pct = Math.max(0, Math.min(1, u.hp / u.maxHp));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(vx - bw / 2 - 2, by - 2, bw + 4, bh + 4, 5);
    ctx.fill();
    ctx.fillStyle = u.team === 'p1' ? '#38bdf8' : '#ef4444';
    ctx.beginPath();
    ctx.roundRect(vx - bw / 2, by, bw * pct, bh, 4);
    ctx.fill();

    const badges: string[] = [];
    if (u.kebal) badges.push('🛡️');
    if (u.frog) badges.push('🐸');
    if (u.basah) badges.push('💧');
    if (u.bisa > 0) badges.push('☠️');
    if (u.stun) badges.push('⚡');
    if (badges.length > 0) {
      ctx.font = '24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(badges.join(''), vx, by - 6);
    }
    ctx.restore();
  }

  private drawAimGhost(
    ctx: CanvasRenderingContext2D,
    aim: PhoneAimPreview,
    role: 'p1' | 'p2',
  ) {
    const rad = aim.card.isSpell ? aim.card.radius : 68;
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
    ctx.arc(aim.vx, aim.vy, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = col;
    ctx.lineWidth = 6;
    ctx.setLineDash([16, 10]);
    ctx.lineDashOffset = -this.localFrame * 2;
    ctx.beginPath();
    ctx.arc(aim.vx, aim.vy, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const img = this.spriteCache.get(aim.card.id);
    if (img) {
      const h = 155;
      const w = (img.naturalWidth / Math.max(1, img.naturalHeight)) * h;
      ctx.globalAlpha = aim.canAfford ? 0.88 : 0.45;
      ctx.drawImage(img, aim.vx - w / 2, aim.vy - h * 0.85, w, h);
    }
    ctx.restore();
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
