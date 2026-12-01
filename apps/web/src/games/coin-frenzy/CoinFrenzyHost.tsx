import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import type { AccessoryId, JoystickDashInput } from '@bilik-santai/shared';
import { drawCanvasAvatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface CoinActor {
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
  coins: number;
  steals: number;
  inputDx: number;
  inputDy: number;
  charging: boolean;
  chargeTime: number;
  dashTimer: number;
  dashCooldown: number;
  stunTimer: number;
  hitInvuln: number;
}

interface CoinDrop {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  value: number;
  kind: 'coin' | 'chest';
  pickupDelay: number;
}

interface BombDrop {
  id: number;
  x: number;
  y: number;
  fuse: number;
  maxFuse: number;
  radius: number;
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

const W = 1040;
const H = 600;
const PAD = 48;
const PLAYER_R = 22;
const ROUND_SEC = 45;

export function CoinFrenzyHost({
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
    standings: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      coins: 0,
    })),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const total = room.players.length;
    const actors: CoinActor[] = room.players.map((p, idx) => {
      const a = (idx / Math.max(1, total)) * Math.PI * 2;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        x: W / 2 + Math.cos(a) * 190,
        y: H / 2 + Math.sin(a) * 130,
        vx: 0,
        vy: 0,
        facing: a + Math.PI,
        coins: 0,
        steals: 0,
        inputDx: 0,
        inputDy: 0,
        charging: false,
        chargeTime: 0,
        dashTimer: 0,
        dashCooldown: 0,
        stunTimer: 0,
        hitInvuln: 0,
      };
    });

    const drops: CoinDrop[] = [];
    const bombs: BombDrop[] = [];
    const particles: Particle[] = [];
    let nextId = 1;
    let elapsed = 0;
    let coinTimer = 0.2;
    let bombTimer = 5.5;
    let shake = 0;
    let finished = false;

    const spawnBurst = (x: number, y: number, color: string, count = 10) => {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 70 + Math.random() * 190;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.4 + Math.random() * 0.25,
          maxLife: 0.65,
          color,
          size: 4 + Math.random() * 4,
        });
      }
    };

    const spillCoins = (victim: CoinActor, amount: number) => {
      const actual = Math.min(victim.coins, amount);
      if (actual <= 0) return 0;
      victim.coins -= actual;
      for (let i = 0; i < actual; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 140 + Math.random() * 170;
        drops.push({
          id: nextId++,
          x: victim.x,
          y: victim.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          value: 1,
          kind: 'coin',
          pickupDelay: 0.45,
        });
      }
      return actual;
    };

    const triggerDash = (actor: CoinActor) => {
      if (actor.dashCooldown > 0 || actor.stunTimer > 0) return;
      const power = 0.5 + Math.min(1, actor.chargeTime / 0.9) * 0.7;
      const dx =
        Math.hypot(actor.inputDx, actor.inputDy) > 0.12
          ? actor.inputDx
          : Math.cos(actor.facing);
      const dy =
        Math.hypot(actor.inputDx, actor.inputDy) > 0.12
          ? actor.inputDy
          : Math.sin(actor.facing);
      const len = Math.hypot(dx, dy) || 1;
      actor.vx += (dx / len) * (460 + 260 * power);
      actor.vy += (dy / len) * (460 + 260 * power);
      actor.dashTimer = 0.28;
      actor.dashCooldown = 0.95;
      actor.charging = false;
      actor.chargeTime = 0;
      sfx.dash();
      spawnBurst(actor.x, actor.y, '#FFD84D', 8);
    };

    // Initial coin burst
    for (let i = 0; i < 14; i += 1) {
      drops.push({
        id: nextId++,
        x: PAD + 40 + Math.random() * (W - PAD * 2 - 80),
        y: PAD + 40 + Math.random() * (H - PAD * 2 - 80),
        vx: 0,
        vy: 0,
        value: 1,
        kind: 'coin',
        pickupDelay: 0,
      });
    }

    onSendPhoneState({
      gameId: 'coin-frenzy',
      alive: true,
      scoreLabel: '🪙 0 Coins',
      hint: 'Grab coins · DASH into rivals to steal theirs!',
    });

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'coin-frenzy') return;
      const ji = input as JoystickDashInput;
      const actor = actors.find((a) => a.id === playerId);
      if (!actor) return;
      actor.inputDx = Math.max(-1, Math.min(1, ji.dx));
      actor.inputDy = Math.max(-1, Math.min(1, ji.dy));
      if (Math.hypot(actor.inputDx, actor.inputDy) > 0.12) {
        actor.facing = Math.atan2(actor.inputDy, actor.inputDx);
      }
      if (ji.dashReleased) {
        triggerDash(actor);
      } else {
        actor.charging = Boolean(ji.charging) && actor.dashCooldown <= 0;
        if (!actor.charging) actor.chargeTime = 0;
      }
    });

    const finishGame = () => {
      if (finished) return;
      finished = true;
      sfx.victory();

      const sorted = [...actors].sort((a, b) => b.coins - a.coins);
      const scores: Record<string, { points: number; badge?: string }> = {};
      sorted.forEach((a, idx) => {
        const rankBonus = Math.max(20, 100 - idx * 18);
        scores[a.id] = {
          points: rankBonus + a.coins * 8,
          badge:
            a.steals >= 2
              ? `🪙 ${a.coins} · Pickpocket (${a.steals})`
              : `🪙 ${a.coins} Coins`,
        };
      });

      setTimeout(() => {
        onFinishRound({
          gameId: 'coin-frenzy',
          headline: `${sorted[0]?.name ?? 'Winner'} cashed out with ${sorted[0]?.coins ?? 0} coins!`,
          scores,
        });
      }, 950);
    };

    const updateBots = (dt: number) => {
      for (const bot of actors) {
        if (!bot.isBot) continue;

        // Evade nearby ticking bomb
        const dangerBomb = bombs.find(
          (b) => Math.hypot(b.x - bot.x, b.y - bot.y) < b.radius + 55,
        );
        if (dangerBomb) {
          const a = Math.atan2(bot.y - dangerBomb.y, bot.x - dangerBomb.x);
          bot.inputDx = Math.cos(a);
          bot.inputDy = Math.sin(a);
          bot.facing = a;
          bot.charging = false;
          continue;
        }

        // Look for chest first, then nearest coin, or rich rival
        let tx = W / 2;
        let ty = H / 2;
        let bestScore = -Infinity;
        let dashTarget = false;

        for (const d of drops) {
          if (d.pickupDelay > 0.15) continue;
          const dist = Math.hypot(d.x - bot.x, d.y - bot.y) + 25;
          const score = (d.kind === 'chest' ? 520 : 140) / dist;
          if (score > bestScore) {
            bestScore = score;
            tx = d.x;
            ty = d.y;
            dashTarget = false;
          }
        }

        for (const other of actors) {
          if (other.id === bot.id || other.coins < 5) continue;
          const dist = Math.hypot(other.x - bot.x, other.y - bot.y) + 30;
          const score = (other.coins * 38) / dist;
          if (score > bestScore) {
            bestScore = score;
            tx = other.x;
            ty = other.y;
            dashTarget = dist < 170;
          }
        }

        const a = Math.atan2(ty - bot.y, tx - bot.x);
        bot.inputDx = Math.cos(a);
        bot.inputDy = Math.sin(a);
        bot.facing = a;

        if (dashTarget && bot.dashCooldown <= 0 && Math.random() < dt * 3) {
          triggerDash(bot);
        }
      }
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

        // Spawn coins & golden chests
        coinTimer -= dt;
        if (coinTimer <= 0 && drops.length < 36) {
          coinTimer = elapsed > 30 ? 0.42 : 0.65;
          const isChest = Math.random() < 0.15;
          drops.push({
            id: nextId++,
            x: PAD + 36 + Math.random() * (W - PAD * 2 - 72),
            y: PAD + 36 + Math.random() * (H - PAD * 2 - 72),
            vx: 0,
            vy: 0,
            value: isChest ? 5 : 1,
            kind: isChest ? 'chest' : 'coin',
            pickupDelay: 0,
          });
        }

        // Spawn ticking bombs
        bombTimer -= dt;
        if (bombTimer <= 0 && bombs.length < 2) {
          bombTimer = 6.2;
          bombs.push({
            id: nextId++,
            x: PAD + 90 + Math.random() * (W - PAD * 2 - 180),
            y: PAD + 90 + Math.random() * (H - PAD * 2 - 180),
            fuse: 2.6,
            maxFuse: 2.6,
            radius: 108,
          });
        }

        updateBots(dt);

        // Move players
        for (const a of actors) {
          if (a.dashCooldown > 0) a.dashCooldown = Math.max(0, a.dashCooldown - dt);
          if (a.dashTimer > 0) a.dashTimer = Math.max(0, a.dashTimer - dt);
          if (a.stunTimer > 0) a.stunTimer = Math.max(0, a.stunTimer - dt);
          if (a.hitInvuln > 0) a.hitInvuln = Math.max(0, a.hitInvuln - dt);
          if (a.charging) a.chargeTime = Math.min(1, a.chargeTime + dt);

          const accel = a.stunTimer > 0 ? 150 : a.charging ? 520 : 1050;
          a.vx += a.inputDx * accel * dt;
          a.vy += a.inputDy * accel * dt;

          const drag = Math.pow(0.05, dt);
          a.vx *= drag;
          a.vy *= drag;

          a.x += a.vx * dt;
          a.y += a.vy * dt;

          // Bounce inside arena walls
          if (a.x < PAD + PLAYER_R) {
            a.x = PAD + PLAYER_R;
            a.vx = Math.abs(a.vx) * 0.5;
          } else if (a.x > W - PAD - PLAYER_R) {
            a.x = W - PAD - PLAYER_R;
            a.vx = -Math.abs(a.vx) * 0.5;
          }
          if (a.y < PAD + PLAYER_R) {
            a.y = PAD + PLAYER_R;
            a.vy = Math.abs(a.vy) * 0.5;
          } else if (a.y > H - PAD - PLAYER_R) {
            a.y = H - PAD - PLAYER_R;
            a.vy = -Math.abs(a.vy) * 0.5;
          }
        }

        // Player-to-player ramming & coin stealing
        for (let i = 0; i < actors.length; i += 1) {
          for (let j = i + 1; j < actors.length; j += 1) {
            const a = actors[i];
            const b = actors[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = PLAYER_R * 2;
            if (dist > 0 && dist < minDist) {
              const nx = dx / dist;
              const ny = dy / dist;
              const ov = minDist - dist;
              a.x -= nx * (ov / 2);
              a.y -= ny * (ov / 2);
              b.x += nx * (ov / 2);
              b.y += ny * (ov / 2);

              if (a.dashTimer > 0 && b.hitInvuln <= 0) {
                b.vx += nx * 420;
                b.vy += ny * 420;
                b.stunTimer = 0.45;
                b.hitInvuln = 1.0;
                const spilled = spillCoins(b, 4);
                if (spilled > 0) a.steals += 1;
                sfx.bump();
                shake = 8;
                spawnBurst(b.x, b.y, '#FFD84D', 12);
                if (!b.isBot) {
                  onSendPhoneState(
                    {
                      gameId: 'coin-frenzy',
                      alive: true,
                      scoreLabel: `🪙 ${b.coins} Coins`,
                      vibrate: 75,
                    },
                    b.id,
                  );
                }
              } else if (b.dashTimer > 0 && a.hitInvuln <= 0) {
                a.vx -= nx * 420;
                a.vy -= ny * 420;
                a.stunTimer = 0.45;
                a.hitInvuln = 1.0;
                const spilled = spillCoins(a, 4);
                if (spilled > 0) b.steals += 1;
                sfx.bump();
                shake = 8;
                spawnBurst(a.x, a.y, '#FFD84D', 12);
                if (!a.isBot) {
                  onSendPhoneState(
                    {
                      gameId: 'coin-frenzy',
                      alive: true,
                      scoreLabel: `🪙 ${a.coins} Coins`,
                      vibrate: 75,
                    },
                    a.id,
                  );
                }
              } else {
                a.vx -= nx * 90;
                a.vy -= ny * 90;
                b.vx += nx * 90;
                b.vy += ny * 90;
              }
            }
          }
        }

        // Update coins & pickups
        for (let i = drops.length - 1; i >= 0; i -= 1) {
          const d = drops[i];
          if (d.pickupDelay > 0) d.pickupDelay = Math.max(0, d.pickupDelay - dt);
          d.x = Math.max(PAD + 16, Math.min(W - PAD - 16, d.x + d.vx * dt));
          d.y = Math.max(PAD + 16, Math.min(H - PAD - 16, d.y + d.vy * dt));
          d.vx *= Math.pow(0.08, dt);
          d.vy *= Math.pow(0.08, dt);

          if (d.pickupDelay > 0) continue;
          const r = d.kind === 'chest' ? 19 : 12;
          for (const a of actors) {
            if (Math.hypot(a.x - d.x, a.y - d.y) < PLAYER_R + r) {
              a.coins += d.value;
              if (d.kind === 'chest') sfx.powerup();
              else sfx.pop();
              spawnBurst(d.x, d.y, '#FFD84D', d.kind === 'chest' ? 14 : 6);
              drops.splice(i, 1);
              break;
            }
          }
        }

        // Update ticking bombs
        for (let i = bombs.length - 1; i >= 0; i -= 1) {
          const b = bombs[i];
          b.fuse -= dt;
          if (b.fuse <= 0) {
            sfx.eliminated();
            shake = 12;
            spawnBurst(b.x, b.y, '#FF5D5D', 24);
            for (const a of actors) {
              const dist = Math.hypot(a.x - b.x, a.y - b.y);
              if (dist < b.radius) {
                const ang = Math.atan2(a.y - b.y, a.x - b.x);
                a.vx += Math.cos(ang) * 480;
                a.vy += Math.sin(ang) * 480;
                spillCoins(a, 5);
                if (!a.isBot) {
                  onSendPhoneState(
                    {
                      gameId: 'coin-frenzy',
                      alive: true,
                      scoreLabel: `🪙 ${a.coins} Coins`,
                      vibrate: 110,
                    },
                    a.id,
                  );
                }
              }
            }
            bombs.splice(i, 1);
          }
        }

        // Particles
        for (let i = particles.length - 1; i >= 0; i -= 1) {
          const p = particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) particles.splice(i, 1);
        }
        shake = Math.max(0, shake - dt * 28);

        if (timeLeft <= 0) finishGame();

        if (now - lastHud > 140) {
          lastHud = now;
          setHud({
            timeLeft: Math.ceil(timeLeft),
            standings: [...actors]
              .sort((a, b) => b.coins - a.coins)
              .map((a) => ({
                id: a.id,
                name: a.name,
                color: a.color,
                coins: a.coins,
              })),
          });
        }

        if (now - lastPhoneSync > 650) {
          lastPhoneSync = now;
          for (const a of actors) {
            if (!a.isBot) {
              onSendPhoneState(
                {
                  gameId: 'coin-frenzy',
                  alive: true,
                  scoreLabel: `🪙 ${a.coins} Coins`,
                  hint: 'DASH into rivals to steal coins!',
                },
                a.id,
              );
            }
          }
        }
      }

      // Draw
      ctx.save();
      if (shake > 0.2) {
        ctx.translate(
          (Math.random() - 0.5) * shake * 2,
          (Math.random() - 0.5) * shake * 2,
        );
      }

      // Arena outer frame
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(0, 0, W, H);

      // Floor court
      ctx.fillStyle = '#FFFBEB';
      ctx.strokeStyle = '#141413';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(PAD, PAD, W - PAD * 2, H - PAD * 2, 26);
      ctx.fill();
      ctx.stroke();

      // Subtle checkerboard grid
      ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
      const cell = 56;
      for (let gx = PAD + 14; gx < W - PAD - cell; gx += cell) {
        for (let gy = PAD + 14; gy < H - PAD - cell; gy += cell) {
          if ((Math.floor(gx / cell) + Math.floor(gy / cell)) % 2 === 0) {
            ctx.fillRect(gx, gy, cell, cell);
          }
        }
      }

      // Bombs
      for (const b of bombs) {
        const pct = 1 - b.fuse / b.maxFuse;
        ctx.fillStyle = `rgba(255, 93, 93, ${0.12 + pct * 0.25})`;
        ctx.strokeStyle = '#FF5D5D';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#141413';
        ctx.beginPath();
        ctx.arc(b.x, b.y, 18 + Math.sin(elapsed * 22) * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('💣', b.x, b.y + 1);
      }

      // Coins & Chests
      for (const d of drops) {
        const bob = Math.sin(elapsed * 6 + d.id) * 3;
        if (d.kind === 'chest') {
          ctx.fillStyle = '#F59E0B';
          ctx.strokeStyle = '#141413';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(d.x - 16, d.y - 14 + bob, 32, 26, 7);
          ctx.fill();
          ctx.stroke();
          ctx.font = '18px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('👑', d.x, d.y + bob);
        } else {
          ctx.fillStyle = '#FFD84D';
          ctx.strokeStyle = '#141413';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(d.x, d.y + bob, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#B45309';
          ctx.font = '700 12px Fredoka, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('$', d.x, d.y + bob + 0.5);
        }
      }

      // Players
      const sortedDraw = [...actors].sort((a, b) => a.y - b.y);
      for (const a of sortedDraw) {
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

        const tag = `${a.name} · 🪙${a.coins}`;
        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(tag).width + 14;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(a.x - tw / 2, a.y + PLAYER_R + 6, tw, 21, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#141413';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tag, a.x, a.y + PLAYER_R + 17);
      }

      // Particles
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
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
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-[#141413] text-sm">
            🪙 Coin Frenzy
          </span>
          <span className="neo-pill px-3.5 py-1 bg-white text-[#141413] text-sm font-display">
            ⏱ {hud.timeLeft}s
          </span>
          {hud.standings.slice(0, 3).map((s, idx) => (
            <span
              key={s.id}
              className="neo-pill px-3 py-1 bg-white/15 text-white border-white/25 text-xs hidden md:inline-flex"
            >
              {idx === 0 ? '👑' : `#${idx + 1}`} {s.name}: {s.coins}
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
