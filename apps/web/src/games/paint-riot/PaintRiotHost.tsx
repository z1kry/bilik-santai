import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import type { AccessoryId, JoystickDashInput } from '@bilik-santai/shared';
import { drawCanvasAvatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface PaintActor {
  id: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  inputDx: number;
  inputDy: number;
  charging: boolean;
  chargeTime: number;
  dashCooldown: number;
  splashes: number;
}

interface PaintBomb {
  id: number;
  x: number;
  y: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const COLS = 26;
const ROWS = 15;
const TILE = 40;
const W = COLS * TILE; // 1040
const H = ROWS * TILE; // 600
const PLAYER_R = 20;
const ROUND_SEC = 45;

export function PaintRiotHost({
  room,
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(room.paused);
  pausedRef.current = room.paused;

  const [hud, setHud] = useState({
    timeLeft: ROUND_SEC,
    percents: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      pct: 0,
    })),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalTiles = COLS * ROWS;
    // Grid stores owner player index (-1 = unpainted)
    const grid = new Int16Array(totalTiles).fill(-1);

    const total = room.players.length;
    const actors: PaintActor[] = room.players.map((p, idx) => {
      const a = (idx / Math.max(1, total)) * Math.PI * 2;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        x: W / 2 + Math.cos(a) * 260,
        y: H / 2 + Math.sin(a) * 160,
        vx: 0,
        vy: 0,
        facing: a + Math.PI,
        inputDx: 0,
        inputDy: 0,
        charging: false,
        chargeTime: 0,
        dashCooldown: 0,
        splashes: 0,
      };
    });

    const paintBombs: PaintBomb[] = [];
    const particles: Particle[] = [];
    let nextId = 1;
    let elapsed = 0;
    let bombTimer = 5.0;
    let shake = 0;
    let finished = false;

    const spawnBurst = (x: number, y: number, color: string, count = 12) => {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 70 + Math.random() * 210;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.4 + Math.random() * 0.25,
          maxLife: 0.65,
          color,
          size: 5 + Math.random() * 6,
        });
      }
    };

    const paintCircle = (ownerIdx: number, px: number, py: number, radiusTiles: number) => {
      const cx = Math.floor(px / TILE);
      const cy = Math.floor(py / TILE);
      const rCeil = Math.ceil(radiusTiles);
      for (let gy = cy - rCeil; gy <= cy + rCeil; gy += 1) {
        if (gy < 0 || gy >= ROWS) continue;
        for (let gx = cx - rCeil; gx <= cx + rCeil; gx += 1) {
          if (gx < 0 || gx >= COLS) continue;
          if (Math.hypot(gx - cx, gy - cy) <= radiusTiles) {
            grid[gy * COLS + gx] = ownerIdx;
          }
        }
      }
    };

    const paintCross = (ownerIdx: number, px: number, py: number) => {
      const cx = Math.floor(px / TILE);
      const cy = Math.floor(py / TILE);
      for (let gx = 0; gx < COLS; gx += 1) {
        if (Math.abs(gx - cx) <= 6) {
          grid[cy * COLS + gx] = ownerIdx;
          if (cy > 0) grid[(cy - 1) * COLS + gx] = ownerIdx;
        }
      }
      for (let gy = 0; gy < ROWS; gy += 1) {
        if (Math.abs(gy - cy) <= 5) {
          grid[gy * COLS + cx] = ownerIdx;
          if (cx > 0) grid[gy * COLS + (cx - 1)] = ownerIdx;
        }
      }
    };

    const countPercents = () => {
      const counts = new Array<number>(actors.length).fill(0);
      for (let i = 0; i < totalTiles; i += 1) {
        const o = grid[i];
        if (o >= 0 && o < counts.length) counts[o] += 1;
      }
      return counts.map((c) => Math.round((c / totalTiles) * 1000) / 10);
    };

    const triggerSplashDash = (actorIdx: number) => {
      const actor = actors[actorIdx];
      if (!actor || actor.dashCooldown > 0) return;
      const power = 0.4 + Math.min(1, actor.chargeTime / 0.9) * 0.6;
      const dx =
        Math.hypot(actor.inputDx, actor.inputDy) > 0.12
          ? actor.inputDx
          : Math.cos(actor.facing);
      const dy =
        Math.hypot(actor.inputDx, actor.inputDy) > 0.12
          ? actor.inputDy
          : Math.sin(actor.facing);
      const len = Math.hypot(dx, dy) || 1;
      actor.vx += (dx / len) * (440 + 220 * power);
      actor.vy += (dy / len) * (440 + 220 * power);
      actor.dashCooldown = 1.4;
      actor.charging = false;
      actor.chargeTime = 0;
      actor.splashes += 1;

      paintCircle(actorIdx, actor.x, actor.y, 1.8 + power * 1.5);
      sfx.dash();
      shake = 5 + power * 4;
      spawnBurst(actor.x, actor.y, actor.color, 16);
    };

    onSendPhoneState({
      gameId: 'paint-riot',
      alive: true,
      scoreLabel: '🎨 0% Turf',
      hint: 'Run to paint · HOLD Dash for mega ink splash!',
    });

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'paint-riot') return;
      const ji = input as JoystickDashInput;
      const idx = actors.findIndex((a) => a.id === playerId);
      if (idx === -1) return;
      const actor = actors[idx];
      actor.inputDx = Math.max(-1, Math.min(1, ji.dx));
      actor.inputDy = Math.max(-1, Math.min(1, ji.dy));
      if (Math.hypot(actor.inputDx, actor.inputDy) > 0.12) {
        actor.facing = Math.atan2(actor.inputDy, actor.inputDx);
      }
      if (ji.dashReleased) {
        triggerSplashDash(idx);
      } else {
        actor.charging = Boolean(ji.charging) && actor.dashCooldown <= 0;
        if (!actor.charging) actor.chargeTime = 0;
      }
    });

    const finishGame = () => {
      if (finished) return;
      finished = true;
      sfx.victory();
      const pcts = countPercents();
      const ranked = actors
        .map((a, idx) => ({ actor: a, pct: pcts[idx] }))
        .sort((a, b) => b.pct - a.pct);

      const scores: Record<string, { points: number; badge?: string }> = {};
      ranked.forEach(({ actor, pct }, idx) => {
        const rankBonus = Math.max(25, 110 - idx * 18);
        scores[actor.id] = {
          points: rankBonus + Math.round(pct * 4),
          badge: `🎨 ${pct.toFixed(1)}% Turf`,
        };
      });

      setTimeout(() => {
        onFinishRound({
          gameId: 'paint-riot',
          headline: `${ranked[0]?.actor.name ?? 'Winner'} painted ${ranked[0]?.pct.toFixed(1) ?? 0}% of the floor!`,
          scores,
        });
      }, 950);
    };

    const updateBots = (dt: number) => {
      actors.forEach((bot, idx) => {
        if (!bot.isBot) return;

        // Target paint bomb if available
        let tx = bot.x + Math.cos(bot.facing) * 140;
        let ty = bot.y + Math.sin(bot.facing) * 140;

        if (paintBombs.length > 0) {
          tx = paintBombs[0].x;
          ty = paintBombs[0].y;
        } else {
          // Sample 6 random tiles and head toward the closest non-owned tile
          let bestDist = Infinity;
          for (let s = 0; s < 8; s += 1) {
            const gx = Math.floor(Math.random() * COLS);
            const gy = Math.floor(Math.random() * ROWS);
            if (grid[gy * COLS + gx] !== idx) {
              const px = gx * TILE + TILE / 2;
              const py = gy * TILE + TILE / 2;
              const d = Math.hypot(px - bot.x, py - bot.y);
              if (d < bestDist) {
                bestDist = d;
                tx = px;
                ty = py;
              }
            }
          }
        }

        const desired = Math.atan2(ty - bot.y, tx - bot.x);
        const diff = Math.atan2(
          Math.sin(desired - bot.facing),
          Math.cos(desired - bot.facing),
        );
        bot.facing += diff * Math.min(1, dt * 6);
        bot.inputDx = Math.cos(bot.facing);
        bot.inputDy = Math.sin(bot.facing);

        if (bot.dashCooldown <= 0) {
          if (!bot.charging && Math.random() < dt * 1.4) {
            bot.charging = true;
          } else if (bot.charging && bot.chargeTime > 0.45) {
            triggerSplashDash(idx);
          }
        }
      });
    };

    let rafId = 0;
    let lastNow = performance.now();
    let lastHud = 0;
    let lastPhoneSync = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current && !finished) {
        elapsed += dt;
        const timeLeft = Math.max(0, ROUND_SEC - elapsed);

        bombTimer -= dt;
        if (bombTimer <= 0 && paintBombs.length < 2) {
          bombTimer = 8.5;
          paintBombs.push({
            id: nextId++,
            x: 80 + Math.random() * (W - 160),
            y: 80 + Math.random() * (H - 160),
          });
        }

        updateBots(dt);

        actors.forEach((a, idx) => {
          if (a.dashCooldown > 0) a.dashCooldown = Math.max(0, a.dashCooldown - dt);
          if (a.charging) a.chargeTime = Math.min(0.95, a.chargeTime + dt);

          const accel = a.charging ? 540 : 1080;
          a.vx += a.inputDx * accel * dt;
          a.vy += a.inputDy * accel * dt;
          const drag = Math.pow(0.045, dt);
          a.vx *= drag;
          a.vy *= drag;
          a.x = Math.max(PLAYER_R, Math.min(W - PLAYER_R, a.x + a.vx * dt));
          a.y = Math.max(PLAYER_R, Math.min(H - PLAYER_R, a.y + a.vy * dt));

          // Paint tiles under player
          paintCircle(idx, a.x, a.y, 1.05);

          // Check paint bomb pickup
          for (let i = paintBombs.length - 1; i >= 0; i -= 1) {
            const pb = paintBombs[i];
            if (Math.hypot(a.x - pb.x, a.y - pb.y) < PLAYER_R + 18) {
              paintCross(idx, pb.x, pb.y);
              sfx.powerup();
              shake = 9;
              spawnBurst(pb.x, pb.y, a.color, 22);
              paintBombs.splice(i, 1);
            }
          }
        });

        // Bump bounce
        for (let i = 0; i < actors.length; i += 1) {
          for (let j = i + 1; j < actors.length; j += 1) {
            const a = actors[i];
            const b = actors[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 0 && dist < PLAYER_R * 2) {
              const nx = dx / dist;
              const ny = dy / dist;
              const ov = PLAYER_R * 2 - dist;
              a.x -= nx * (ov / 2);
              a.y -= ny * (ov / 2);
              b.x += nx * (ov / 2);
              b.y += ny * (ov / 2);
              a.vx -= nx * 160;
              a.vy -= ny * 160;
              b.vx += nx * 160;
              b.vy += ny * 160;
            }
          }
        }

        for (let i = particles.length - 1; i >= 0; i -= 1) {
          const p = particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) particles.splice(i, 1);
        }
        shake = Math.max(0, shake - dt * 26);

        if (timeLeft <= 0) finishGame();

        if (now - lastHud > 160) {
          lastHud = now;
          const pcts = countPercents();
          setHud({
            timeLeft: Math.ceil(timeLeft),
            percents: actors
              .map((a, idx) => ({
                id: a.id,
                name: a.name,
                color: a.color,
                pct: pcts[idx],
              }))
              .sort((a, b) => b.pct - a.pct),
          });
        }

        if (now - lastPhoneSync > 700) {
          lastPhoneSync = now;
          const pcts = countPercents();
          actors.forEach((a, idx) => {
            if (!a.isBot) {
              onSendPhoneState(
                {
                  gameId: 'paint-riot',
                  alive: true,
                  scoreLabel: `🎨 ${pcts[idx].toFixed(1)}% Turf`,
                  hint: 'HOLD Dash for a huge ink splash!',
                },
                a.id,
              );
            }
          });
        }
      }

      // Draw grid
      ctx.save();
      if (shake > 0.2) {
        ctx.translate(
          (Math.random() - 0.5) * shake * 2,
          (Math.random() - 0.5) * shake * 2,
        );
      }

      ctx.fillStyle = '#F4F3E8';
      ctx.fillRect(0, 0, W, H);

      for (let gy = 0; gy < ROWS; gy += 1) {
        for (let gx = 0; gx < COLS; gx += 1) {
          const owner = grid[gy * COLS + gx];
          ctx.fillStyle = owner >= 0 ? actors[owner].color : '#FFFFFF';
          ctx.fillRect(gx * TILE + 1, gy * TILE + 1, TILE - 2, TILE - 2);
          if (owner < 0) {
            ctx.strokeStyle = 'rgba(20,20,19,0.06)';
            ctx.strokeRect(gx * TILE + 1, gy * TILE + 1, TILE - 2, TILE - 2);
          }
        }
      }

      // Paint Bombs
      for (const pb of paintBombs) {
        const bob = Math.sin(elapsed * 6 + pb.id) * 4;
        ctx.fillStyle = '#FFD84D';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pb.x, pb.y + bob, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💥', pb.x, pb.y + bob + 1);
      }

      // Players
      for (const a of [...actors].sort((a, b) => a.y - b.y)) {
        drawCanvasAvatar(
          ctx,
          a.x,
          a.y,
          PLAYER_R,
          a.color,
          a.accessory,
          a.facing,
          a.charging ? a.chargeTime : 0,
        );
        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(a.name).width + 14;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(a.x - tw / 2, a.y + PLAYER_R + 5, tw, 20, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#141413';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(a.name, a.x, a.y + PLAYER_R + 15);
      }

      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      unsub();
    };
  }, [room.players, onFinishRound, onSendPhoneState, subscribeInputs]);

  return (
    <div className="min-h-screen bg-[#141413] flex flex-col p-3 sm:p-4 select-none">
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 pb-2.5 text-white">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="neo-pill px-3.5 py-1 bg-[#EC4899] text-white text-sm">
            🎨 Paint Riot
          </span>
          <span className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-[#141413] text-sm font-display">
            ⏱ {hud.timeLeft}s
          </span>
          {hud.percents.slice(0, 4).map((p) => (
            <span
              key={p.id}
              className="neo-pill px-2.5 py-1 bg-white text-[#141413] text-xs hidden sm:inline-flex"
            >
              <span
                className="w-3 h-3 rounded-full border border-black"
                style={{ backgroundColor: p.color }}
              />
              {p.name}: {p.pct.toFixed(0)}%
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})}
            className="neo-pill px-3 py-1 bg-white/15 text-white border-white/30 text-xs cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fullscreen
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            className="neo-pill px-3 py-1 bg-white text-[#141413] text-xs cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            End Early
          </button>
        </div>
      </div>

      {/* Live Turf Distribution Bar */}
      <div className="max-w-6xl w-full mx-auto h-4 rounded-full overflow-hidden border-2 border-white/80 bg-neutral-700 flex mb-3">
        {hud.percents.map((p) => (
          <div
            key={p.id}
            style={{ width: `${p.pct}%`, backgroundColor: p.color }}
            className="h-full transition-all duration-150"
          />
        ))}
      </div>

      <div className="flex-1 flex items-center justify-center max-w-6xl w-full mx-auto">
        <div className="w-full rounded-3xl overflow-hidden border-4 border-white/90 shadow-2xl relative">
          <canvas ref={canvasRef} width={W} height={H} className="w-full h-auto block" />
          {room.paused && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <div className="neo-card p-6 bg-[#FFD84D] text-center">
                <Pause className="w-10 h-10 mx-auto mb-2" />
                <div className="font-display text-3xl font-bold">Paused</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
