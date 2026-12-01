import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import type { AccessoryId, BumpIslandInput } from '@bilik-santai/shared';
import { drawCanvasAvatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface IslandPlayer {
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
  alive: boolean;
  eliminatedAt: number | null;
  kos: number;
  lastHitBy: string | null;
  lastHitAt: number;
  inputDx: number;
  inputDy: number;
  charging: boolean;
  chargeTime: number;
  dashTimer: number;
  dashCooldown: number;
  shielded: boolean;
  powerBoostTimer: number;
  botTargetTimer: number;
  botAimAngle: number;
}

interface PowerUp {
  id: number;
  x: number;
  y: number;
  kind: 'shield' | 'mega';
  spawnedAt: number;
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

const ARENA_W = 1040;
const ARENA_H = 620;
const CENTER_X = ARENA_W / 2;
const CENTER_Y = ARENA_H / 2 + 12;
const ROUND_SECONDS = 75;
const SHRINK_STAGES = [258, 220, 182, 146, 110];
const PLAYER_RADIUS = 23;

export function BumpIslandHost({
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
    timeLeft: ROUND_SECONDS,
    aliveCount: room.players.length,
    totalCount: room.players.length,
    shrinkWarning: null as string | null,
    koFeed: [] as { id: number; text: string }[],
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const total = room.players.length;
    const actors: IslandPlayer[] = room.players.map((p, idx) => {
      const angle = (idx / Math.max(1, total)) * Math.PI * 2;
      const dist = 128;
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        x: CENTER_X + Math.cos(angle) * dist,
        y: CENTER_Y + Math.sin(angle) * dist * 0.72,
        vx: 0,
        vy: 0,
        facing: angle + Math.PI,
        alive: true,
        eliminatedAt: null,
        kos: 0,
        lastHitBy: null,
        lastHitAt: 0,
        inputDx: 0,
        inputDy: 0,
        charging: false,
        chargeTime: 0,
        dashTimer: 0,
        dashCooldown: 0,
        shielded: false,
        powerBoostTimer: 0,
        botTargetTimer: 0,
        botAimAngle: angle + Math.PI,
      };
    });

    const powerUps: PowerUp[] = [];
    const particles: Particle[] = [];
    let nextId = 1;
    let elapsed = 0;
    let currentRadius = SHRINK_STAGES[0];
    let targetRadius = SHRINK_STAGES[0];
    let stageIndex = 0;
    let powerSpawnTimer = 5;
    let shake = 0;
    let finished = false;
    let koFeedLocal: { id: number; text: string }[] = [];

    // Notify all phones they are alive
    onSendPhoneState({
      gameId: 'bump-island',
      alive: true,
      aliveCount: total,
      totalCount: total,
      hint: 'Steer with stick · TAP Dash or HOLD for Mega Ram!',
    });

    const spawnBurst = (x: number, y: number, color: string, count = 12) => {
      for (let i = 0; i < count; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const sp = 70 + Math.random() * 190;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color,
          size: 4 + Math.random() * 5,
        });
      }
    };

    const triggerDash = (actor: IslandPlayer) => {
      if (!actor.alive || actor.dashCooldown > 0) return;
      const power = 0.45 + Math.min(1, actor.chargeTime / 1.0) * 0.85;
      const dirX =
        Math.hypot(actor.inputDx, actor.inputDy) > 0.15
          ? actor.inputDx
          : Math.cos(actor.facing);
      const dirY =
        Math.hypot(actor.inputDx, actor.inputDy) > 0.15
          ? actor.inputDy
          : Math.sin(actor.facing);
      const len = Math.hypot(dirX, dirY) || 1;
      const impulse = (420 + 340 * power) * (actor.powerBoostTimer > 0 ? 1.25 : 1);

      actor.vx += (dirX / len) * impulse;
      actor.vy += (dirY / len) * impulse;
      actor.dashTimer = 0.28 + power * 0.12;
      actor.dashCooldown = 1.05;
      actor.charging = false;
      actor.chargeTime = 0;

      sfx.dash();
      spawnBurst(actor.x, actor.y, '#FFD84D', 9);
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'bump-island') return;
      const bi = input as BumpIslandInput;
      const actor = actors.find((a) => a.id === playerId);
      if (!actor || !actor.alive) return;

      actor.inputDx = Math.max(-1, Math.min(1, bi.dx));
      actor.inputDy = Math.max(-1, Math.min(1, bi.dy));
      if (Math.hypot(actor.inputDx, actor.inputDy) > 0.12) {
        actor.facing = Math.atan2(actor.inputDy, actor.inputDx);
      }

      if (bi.dashReleased) {
        triggerDash(actor);
      } else {
        actor.charging = Boolean(bi.charging) && actor.dashCooldown <= 0;
        if (!actor.charging) actor.chargeTime = 0;
      }
    });

    const pushKoFeed = (text: string) => {
      koFeedLocal = [{ id: nextId++, text }, ...koFeedLocal].slice(0, 3);
    };

    const finishGame = () => {
      if (finished) return;
      finished = true;
      sfx.victory();

      const aliveActors = actors.filter((a) => a.alive);
      const scores: Record<string, { points: number; badge?: string }> = {};

      // Rank eliminated by survival time, alive at top
      const ranked = [...actors].sort((a, b) => {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        if (a.eliminatedAt !== b.eliminatedAt) {
          return (b.eliminatedAt ?? Infinity) - (a.eliminatedAt ?? Infinity);
        }
        return b.kos - a.kos;
      });

      ranked.forEach((a, idx) => {
        const placementPoints = Math.max(25, 130 - idx * 22);
        const koPoints = a.kos * 35;
        const badge =
          idx === 0 && a.alive
            ? 'Last Standing!'
            : a.kos >= 2
              ? `${a.kos} Knockouts`
              : undefined;
        scores[a.id] = {
          points: placementPoints + koPoints,
          badge,
        };
      });

      const headline =
        aliveActors.length === 1
          ? `${aliveActors[0].name} rules Bump Island!`
          : aliveActors.length > 1
            ? `Time's up! ${ranked[0].name} leads!`
            : 'Double Knockout Chaos!';

      setTimeout(() => {
        onFinishRound({
          gameId: 'bump-island',
          headline,
          scores,
        });
      }, 1100);
    };

    let rafId = 0;
    let lastNow = performance.now();
    let lastHudSync = 0;

    const updateBots = (dt: number) => {
      for (const bot of actors) {
        if (!bot.isBot || !bot.alive) continue;
        bot.botTargetTimer -= dt;

        const dxCenter = CENTER_X - bot.x;
        const dyCenter = (CENTER_Y - bot.y) / 0.72;
        const distFromCenter = Math.hypot(dxCenter, dyCenter);

        // Priority 1: get back from danger edge
        if (distFromCenter > currentRadius * 0.7) {
          const angle = Math.atan2(CENTER_Y - bot.y, CENTER_X - bot.x);
          bot.inputDx = Math.cos(angle);
          bot.inputDy = Math.sin(angle);
          bot.facing = angle;
          bot.charging = false;
          continue;
        }

        // Priority 2: grab close power-up or chase nearest rival
        let targetX = CENTER_X;
        let targetY = CENTER_Y;
        let closestDist = Infinity;

        if (powerUps.length > 0) {
          const p = powerUps[0];
          targetX = p.x;
          targetY = p.y;
          closestDist = Math.hypot(p.x - bot.x, p.y - bot.y);
        }

        let targetRival: IslandPlayer | null = null;
        for (const other of actors) {
          if (other.id === bot.id || !other.alive) continue;
          const d = Math.hypot(other.x - bot.x, other.y - bot.y);
          if (d < closestDist) {
            closestDist = d;
            targetX = other.x;
            targetY = other.y;
            targetRival = other;
          }
        }

        const angle = Math.atan2(targetY - bot.y, targetX - bot.x);
        bot.inputDx = Math.cos(angle) * 0.9;
        bot.inputDy = Math.sin(angle) * 0.9;
        bot.facing = angle;

        if (targetRival && closestDist < 170 && bot.dashCooldown <= 0) {
          if (!bot.charging && Math.random() < dt * 2.4) {
            bot.charging = true;
          } else if (bot.charging && bot.chargeTime > 0.35 + Math.random() * 0.45) {
            triggerDash(bot);
          }
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current && !finished) {
        elapsed += dt;
        const timeLeft = Math.max(0, ROUND_SECONDS - elapsed);

        // Stage shrinking every 15s
        const nextStage = Math.min(
          SHRINK_STAGES.length - 1,
          Math.floor(elapsed / 15),
        );
        if (nextStage !== stageIndex) {
          stageIndex = nextStage;
          targetRadius = SHRINK_STAGES[stageIndex];
          shake = 9;
        }
        currentRadius += (targetRadius - currentRadius) * Math.min(1, dt * 3.5);

        // Power-up spawning
        powerSpawnTimer -= dt;
        if (powerSpawnTimer <= 0 && powerUps.length < 2) {
          powerSpawnTimer = 8.5;
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * (currentRadius * 0.55);
          powerUps.push({
            id: nextId++,
            x: CENTER_X + Math.cos(a) * r,
            y: CENTER_Y + Math.sin(a) * r * 0.72,
            kind: Math.random() < 0.5 ? 'shield' : 'mega',
            spawnedAt: elapsed,
          });
        }

        updateBots(dt);

        // Move players
        for (const a of actors) {
          if (!a.alive) continue;
          if (a.dashCooldown > 0) a.dashCooldown = Math.max(0, a.dashCooldown - dt);
          if (a.dashTimer > 0) a.dashTimer = Math.max(0, a.dashTimer - dt);
          if (a.powerBoostTimer > 0) {
            a.powerBoostTimer = Math.max(0, a.powerBoostTimer - dt);
          }
          if (a.charging) {
            a.chargeTime = Math.min(1.1, a.chargeTime + dt);
          }

          const moveAccel = a.charging ? 460 : 940;
          a.vx += a.inputDx * moveAccel * dt;
          a.vy += a.inputDy * moveAccel * dt;

          // Friction
          const drag = Math.pow(0.06, dt);
          a.vx *= drag;
          a.vy *= drag;

          a.x += a.vx * dt;
          a.y += a.vy * dt;

          // Pick up power-ups
          for (let i = powerUps.length - 1; i >= 0; i -= 1) {
            const pu = powerUps[i];
            if (Math.hypot(pu.x - a.x, pu.y - a.y) < PLAYER_RADIUS + 18) {
              if (pu.kind === 'shield') a.shielded = true;
              else a.powerBoostTimer = 6.5;
              sfx.powerup();
              spawnBurst(pu.x, pu.y, pu.kind === 'shield' ? '#38BDF8' : '#FFD84D', 14);
              powerUps.splice(i, 1);
            }
          }
        }

        // Player-to-player collisions & knockback
        for (let i = 0; i < actors.length; i += 1) {
          for (let j = i + 1; j < actors.length; j += 1) {
            const a = actors[i];
            const b = actors[j];
            if (!a.alive || !b.alive) continue;

            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = PLAYER_RADIUS * 2;
            if (dist > 0 && dist < minDist) {
              const nx = dx / dist;
              const ny = dy / dist;
              const overlap = minDist - dist;

              a.x -= nx * (overlap / 2);
              a.y -= ny * (overlap / 2);
              b.x += nx * (overlap / 2);
              b.y += ny * (overlap / 2);

              const aSpeed = Math.hypot(a.vx, a.vy);
              const bSpeed = Math.hypot(b.vx, b.vy);
              const aDashing = a.dashTimer > 0;
              const bDashing = b.dashTimer > 0;

              let knockToB =
                180 + aSpeed * (aDashing ? 1.35 : 0.6) * (a.powerBoostTimer > 0 ? 1.5 : 1);
              let knockToA =
                180 + bSpeed * (bDashing ? 1.35 : 0.6) * (b.powerBoostTimer > 0 ? 1.5 : 1);

              if (b.shielded && knockToB > 250) {
                b.shielded = false;
                knockToB *= 0.25;
                spawnBurst(b.x, b.y, '#38BDF8', 12);
              }
              if (a.shielded && knockToA > 250) {
                a.shielded = false;
                knockToA *= 0.25;
                spawnBurst(a.x, a.y, '#38BDF8', 12);
              }

              b.vx += nx * knockToB;
              b.vy += ny * knockToB;
              a.vx -= nx * knockToA;
              a.vy -= ny * knockToA;

              if (knockToB > 240) {
                b.lastHitBy = a.id;
                b.lastHitAt = elapsed;
              }
              if (knockToA > 240) {
                a.lastHitBy = b.id;
                a.lastHitAt = elapsed;
              }

              sfx.bump();
              shake = Math.min(12, Math.max(shake, (aDashing || bDashing ? 8 : 3.5)));
              spawnBurst((a.x + b.x) / 2, (a.y + b.y) / 2, '#FFFFFF', 8);
            }
          }
        }

        // Check fall-offs (elliptical island boundary)
        let aliveCount = 0;
        for (const a of actors) {
          if (!a.alive) continue;
          const normDist = Math.hypot(
            (a.x - CENTER_X) / currentRadius,
            (a.y - CENTER_Y) / (currentRadius * 0.72),
          );
          if (normDist > 1.03) {
            a.alive = false;
            a.eliminatedAt = elapsed;
            sfx.eliminated();
            shake = 10;
            spawnBurst(a.x, a.y, a.color, 18);

            let reason = 'Fell off the shrinking edge!';
            if (a.lastHitBy && elapsed - a.lastHitAt < 4.5) {
              const killer = actors.find((k) => k.id === a.lastHitBy);
              if (killer) {
                killer.kos += 1;
                reason = `Sent flying by ${killer.name}!`;
                pushKoFeed(`${killer.name} knocked out ${a.name}!`);
              }
            } else {
              pushKoFeed(`${a.name} slipped off the island!`);
            }

            const remaining = actors.filter((x) => x.alive).length;
            if (!a.isBot) {
              onSendPhoneState(
                {
                  gameId: 'bump-island',
                  alive: false,
                  eliminatedReason: reason,
                  aliveCount: remaining,
                  totalCount: total,
                  vibrate: 90,
                },
                a.id,
              );
            }
          } else {
            aliveCount += 1;
          }
        }

        // Update particles
        for (let i = particles.length - 1; i >= 0; i -= 1) {
          const p = particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) particles.splice(i, 1);
        }

        shake = Math.max(0, shake - dt * 26);

        // Check win conditions
        if (aliveCount <= 1 || timeLeft <= 0) {
          finishGame();
        }

        // Sync lightweight HUD every ~120ms
        if (now - lastHudSync > 120) {
          lastHudSync = now;
          const secInStage = elapsed % 15;
          const willShrink =
            stageIndex < SHRINK_STAGES.length - 1 && secInStage > 11.5;
          setHud({
            timeLeft: Math.ceil(timeLeft),
            aliveCount,
            totalCount: total,
            shrinkWarning: willShrink
              ? `EDGE CRUMBLING IN ${Math.ceil(15 - secInStage)}...`
              : null,
            koFeed: koFeedLocal,
          });
        }
      }

      // Draw frame
      ctx.save();
      if (shake > 0.2) {
        ctx.translate(
          (Math.random() - 0.5) * shake * 2,
          (Math.random() - 0.5) * shake * 2,
        );
      }

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, ARENA_H);
      sky.addColorStop(0, '#38BDF8');
      sky.addColorStop(0.65, '#BAE6FD');
      sky.addColorStop(1, '#FEF3C7');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);

      // Drifting clouds
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      for (let i = 0; i < 4; i += 1) {
        const cx = ((elapsed * (16 + i * 5) + i * 290) % (ARENA_W + 220)) - 110;
        const cy = 65 + i * 58;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 68, 22, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 38, cy - 8, 44, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const ry = currentRadius * 0.72;

      // Floating island rock cliff underside
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#141413';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(CENTER_X, CENTER_Y + 34, currentRadius, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Main island grassy deck
      ctx.fillStyle = '#B8F83B';
      ctx.beginPath();
      ctx.ellipse(CENTER_X, CENTER_Y, currentRadius, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Next shrink zone preview ring
      if (stageIndex < SHRINK_STAGES.length - 1) {
        const nextR = SHRINK_STAGES[stageIndex + 1];
        const warningPulse = elapsed % 15 > 11.5;
        ctx.strokeStyle = warningPulse
          ? `rgba(255, 93, 93, ${0.55 + Math.sin(elapsed * 16) * 0.35})`
          : 'rgba(20, 20, 19, 0.2)';
        ctx.lineWidth = warningPulse ? 4 : 2.5;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.ellipse(CENTER_X, CENTER_Y, nextR, nextR * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Power-ups
      for (const pu of powerUps) {
        const bob = Math.sin(elapsed * 5 + pu.id) * 4;
        ctx.fillStyle = pu.kind === 'shield' ? '#38BDF8' : '#FFD84D';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(pu.x, pu.y + bob, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = '18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pu.kind === 'shield' ? '🛡️' : '⚡', pu.x, pu.y + bob + 1);
      }

      // Draw players sorted by Y for 2.5D depth
      const sortedDraw = [...actors]
        .filter((a) => a.alive)
        .sort((a, b) => a.y - b.y);

      for (const a of sortedDraw) {
        drawCanvasAvatar(
          ctx,
          a.x,
          a.y,
          PLAYER_RADIUS,
          a.color,
          a.accessory,
          a.facing,
          a.charging ? a.chargeTime / 1.0 : 0,
          a.shielded,
        );

        // Nameplate pill
        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
        const label = a.powerBoostTimer > 0 ? `⚡ ${a.name}` : a.name;
        const tw = ctx.measureText(label).width + 14;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(a.x - tw / 2, a.y + PLAYER_RADIUS + 6, tw, 21, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#141413';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, a.x, a.y + PLAYER_RADIUS + 17);
      }

      // Particles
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

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-[#141413] flex flex-col p-3 sm:p-4 select-none relative">
      {/* Top HUD */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
        <div className="flex items-center gap-2.5">
          <span className="neo-pill px-3.5 py-1 bg-[#B8F83B] text-[#141413] text-sm">
            🏝️ Bump Island
          </span>
          <span className="neo-pill px-3.5 py-1 bg-white text-[#141413] text-sm">
            {hud.aliveCount} / {hud.totalCount} Standing
          </span>
          <span className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-[#141413] text-sm font-display">
            ⏱ {hud.timeLeft}s
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleFullscreen}
            className="neo-pill px-3 py-1 bg-white/15 text-white border-white/30 text-xs cursor-pointer hover:bg-white/25"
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

      {/* Main Canvas Stage */}
      <div className="flex-1 flex items-center justify-center relative max-w-6xl w-full mx-auto">
        <div className="w-full rounded-3xl overflow-hidden border-4 border-white/90 shadow-2xl relative bg-[#BAE6FD]">
          <canvas
            ref={canvasRef}
            width={ARENA_W}
            height={ARENA_H}
            className="w-full h-auto block"
          />

          {/* Crumbling Warning Banner */}
          {hud.shrinkWarning && (
            <div className="absolute top-4 left-1/2 -translate-x-1/2 neo-pill px-5 py-1.5 bg-[#FF5D5D] text-white text-sm sm:text-base shadow-[3px_3px_0_#141413] animate-bounce">
              ⚠️ {hud.shrinkWarning}
            </div>
          )}

          {/* KO Feed */}
          {hud.koFeed.length > 0 && (
            <div className="absolute bottom-4 left-4 space-y-1.5 pointer-events-none">
              {hud.koFeed.map((item) => (
                <div
                  key={item.id}
                  className="neo-pill px-3 py-1 bg-white/95 text-[#141413] text-xs shadow-[2px_2px_0_#141413]"
                >
                  💥 {item.text}
                </div>
              ))}
            </div>
          )}

          {/* Pause Overlay */}
          {room.paused && (
            <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center">
              <div className="neo-card p-6 bg-[#FFD84D] text-center">
                <Pause className="w-10 h-10 mx-auto mb-2" />
                <div className="font-display text-3xl font-bold">Paused</div>
                <div className="text-sm font-bold mt-1">
                  {room.pauseReason || 'Return to this tab to resume!'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
