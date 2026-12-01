import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import type { AccessoryId, CupPongInput } from '@bilik-santai/shared';
import { drawCanvasAvatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface PongPlayer {
  id: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  x: number;
  score: number;
  sinks: number;
  streak: number;
  bestStreak: number;
  cooldown: number;
  botTimer: number;
}

interface CupTarget {
  id: number;
  x: number;
  y: number;
  vx: number;
  radius: number;
  golden: boolean;
  points: number;
}

interface PongBall {
  id: number;
  ownerId: string;
  color: string;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  progress: number;
  duration: number;
}

interface FloatText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

const W = 1040;
const H = 600;
const ROUND_SEC = 60;

export function CupPongHost({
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
    wind: 0,
    standings: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      score: 0,
    })),
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const total = room.players.length;
    const players: PongPlayer[] = room.players.map((p, idx) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      accessory: p.accessory,
      isBot: p.isBot,
      x: 120 + ((W - 240) / Math.max(1, total - 1 || 1)) * (total === 1 ? 0.5 : idx),
      score: 0,
      sinks: 0,
      streak: 0,
      bestStreak: 0,
      cooldown: 0,
      botTimer: 0.8 + Math.random() * 1.4,
    }));

    const cups: CupTarget[] = [];
    const balls: PongBall[] = [];
    const floats: FloatText[] = [];
    let nextId = 1;
    let elapsed = 0;
    let wind = 0;
    let windTimer = 10;
    let finished = false;

    const spawnCup = (lane: number, golden = false) => {
      const laneYs = [125, 220, 315];
      const y = laneYs[lane % laneYs.length];
      const dir = Math.random() < 0.5 ? -1 : 1;
      const speed = golden ? 145 : lane === 0 ? 95 : lane === 1 ? 65 : 42;
      cups.push({
        id: nextId++,
        x: 140 + Math.random() * (W - 280),
        y,
        vx: dir * speed,
        radius: golden ? 23 : 27,
        golden,
        points: golden ? 250 : 100,
      });
    };

    for (let i = 0; i < 9; i += 1) {
      spawnCup(i % 3, i === 0 || i === 4);
    }

    onSendPhoneState({
      gameId: 'cup-pong',
      ready: true,
      score: 0,
      streak: 0,
      message: 'DRAG DOWN & AIM, THEN RELEASE!',
    });

    const launchBall = (player: PongPlayer, aimX: number, power: number) => {
      if (player.cooldown > 0) return;
      player.cooldown = 0.65;
      const clampedAim = Math.max(-1, Math.min(1, aimX));
      const clampedPower = Math.max(0.22, Math.min(1, power));

      // Map power [0.22..1] to landing Y across the 3 lanes [360..95]
      const targetY = 390 - clampedPower * 295;
      const spreadX = clampedAim * 340 + wind * 55;
      const targetX = Math.max(70, Math.min(W - 70, player.x + spreadX));

      balls.push({
        id: nextId++,
        ownerId: player.id,
        color: player.color,
        startX: player.x,
        startY: H - 72,
        targetX,
        targetY,
        progress: 0,
        duration: 0.62 + clampedPower * 0.25,
      });

      sfx.dash();
      if (!player.isBot) {
        onSendPhoneState(
          {
            gameId: 'cup-pong',
            ready: false,
            score: player.score,
            streak: player.streak,
          },
          player.id,
        );
      }
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'cup-pong') return;
      const ci = input as CupPongInput;
      const player = players.find((p) => p.id === playerId);
      if (!player) return;
      launchBall(player, ci.aimX, ci.power);
    });

    const finishGame = () => {
      if (finished) return;
      finished = true;
      sfx.victory();
      const sorted = [...players].sort((a, b) => b.score - a.score);
      const scores: Record<string, { points: number; badge?: string }> = {};
      sorted.forEach((p) => {
        scores[p.id] = {
          points: p.score,
          badge:
            p.bestStreak >= 3
              ? `${p.sinks} Sinks · 🔥${p.bestStreak} Streak`
              : `${p.sinks} Cups Sunk`,
        };
      });
      setTimeout(() => {
        onFinishRound({
          gameId: 'cup-pong',
          headline: `${sorted[0]?.name ?? 'Winner'} is the Cup Pong Sharpshooter!`,
          scores,
        });
      }, 950);
    };

    let rafId = 0;
    let lastNow = performance.now();
    let lastHud = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current && !finished) {
        elapsed += dt;
        const timeLeft = Math.max(0, ROUND_SEC - elapsed);

        // Shifting light breeze every 12s
        windTimer -= dt;
        if (windTimer <= 0) {
          windTimer = 12;
          wind = Math.round((Math.random() * 2 - 1) * 10) / 10;
        }

        // Move cups
        for (const c of cups) {
          c.x += c.vx * dt;
          if (c.x < 95) {
            c.x = 95;
            c.vx = Math.abs(c.vx);
          } else if (c.x > W - 95) {
            c.x = W - 95;
            c.vx = -Math.abs(c.vx);
          }
        }

        // Player cooldowns & Bot aiming
        for (const p of players) {
          if (p.cooldown > 0) {
            const wasReady = p.cooldown <= 0;
            p.cooldown = Math.max(0, p.cooldown - dt);
            if (!wasReady && p.cooldown <= 0 && !p.isBot) {
              onSendPhoneState(
                {
                  gameId: 'cup-pong',
                  ready: true,
                  score: p.score,
                  streak: p.streak,
                },
                p.id,
              );
            }
          }

          if (p.isBot) {
            p.botTimer -= dt;
            if (p.botTimer <= 0 && cups.length > 0) {
              p.botTimer = 1.25 + Math.random() * 1.15;
              const target = cups[Math.floor(Math.random() * cups.length)];
              const leadX = target.x + target.vx * 0.72 + (Math.random() - 0.5) * 68;
              const leadY = target.y + (Math.random() - 0.5) * 44;
              const power = Math.max(0.25, Math.min(1, (390 - leadY) / 295));
              const aimX = Math.max(-1, Math.min(1, (leadX - p.x - wind * 55) / 340));
              launchBall(p, aimX, power);
            }
          }
        }

        // Update flying balls
        for (let i = balls.length - 1; i >= 0; i -= 1) {
          const b = balls[i];
          b.progress += dt / b.duration;
          if (b.progress >= 1) {
            const owner = players.find((p) => p.id === b.ownerId);
            // Check cup hit
            let hitIndex = -1;
            for (let ci = 0; ci < cups.length; ci += 1) {
              const c = cups[ci];
              if (Math.hypot(c.x - b.targetX, c.y - b.targetY) <= c.radius + 14) {
                hitIndex = ci;
                break;
              }
            }

            if (hitIndex !== -1 && owner) {
              const cup = cups[hitIndex];
              owner.sinks += 1;
              owner.streak += 1;
              owner.bestStreak = Math.max(owner.bestStreak, owner.streak);
              const bonus = owner.streak >= 2 ? (owner.streak - 1) * 35 : 0;
              const gained = cup.points + bonus;
              owner.score += gained;

              if (cup.golden) sfx.powerup();
              else sfx.correct();

              floats.push({
                id: nextId++,
                x: cup.x,
                y: cup.y - 16,
                text: owner.streak >= 2 ? `+${gained} 🔥` : `+${gained}`,
                color: cup.golden ? '#FFD84D' : '#B8F83B',
                life: 1.0,
              });

              const lane = cup.y < 170 ? 0 : cup.y < 270 ? 1 : 2;
              const wasGolden = cup.golden;
              cups.splice(hitIndex, 1);
              spawnCup(lane, wasGolden);

              if (!owner.isBot) {
                onSendPhoneState(
                  {
                    gameId: 'cup-pong',
                    ready: owner.cooldown <= 0,
                    score: owner.score,
                    streak: owner.streak,
                    message: cup.golden ? 'GOLDEN CUP!! +250!' : 'SWISH!!',
                    vibrate: 55,
                  },
                  owner.id,
                );
              }
            } else if (owner) {
              owner.streak = 0;
              sfx.bump();
              floats.push({
                id: nextId++,
                x: b.targetX,
                y: b.targetY,
                text: 'MISS',
                color: '#FFFFFF',
                life: 0.65,
              });
              if (!owner.isBot) {
                onSendPhoneState(
                  {
                    gameId: 'cup-pong',
                    ready: owner.cooldown <= 0,
                    score: owner.score,
                    streak: 0,
                    message: 'Adjust your aim and fire again!',
                  },
                  owner.id,
                );
              }
            }

            balls.splice(i, 1);
          }
        }

        for (let i = floats.length - 1; i >= 0; i -= 1) {
          floats[i].y -= dt * 36;
          floats[i].life -= dt;
          if (floats[i].life <= 0) floats.splice(i, 1);
        }

        if (timeLeft <= 0) finishGame();

        if (now - lastHud > 140) {
          lastHud = now;
          setHud({
            timeLeft: Math.ceil(timeLeft),
            wind,
            standings: [...players]
              .sort((a, b) => b.score - a.score)
              .map((p) => ({
                id: p.id,
                name: p.name,
                color: p.color,
                score: p.score,
              })),
          });
        }
      }

      // Draw Table
      ctx.fillStyle = '#0F766E';
      ctx.fillRect(0, 0, W, H);

      // Wooden Party Table
      ctx.fillStyle = '#14B8A6';
      ctx.strokeStyle = '#141413';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(38, 36, W - 76, H - 72, 28);
      ctx.fill();
      ctx.stroke();

      // Table center line & lane stripes
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      [172, 268, 390].forEach((ly) => {
        ctx.beginPath();
        ctx.moveTo(52, ly);
        ctx.lineTo(W - 52, ly);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      // Draw Cups
      for (const c of cups) {
        // Shadow
        ctx.fillStyle = 'rgba(20,20,19,0.25)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y + 18, c.radius * 0.9, c.radius * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();

        // Cup outer rim
        ctx.fillStyle = c.golden ? '#FFD84D' : '#FF5D5D';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Cup inner liquid hole
        ctx.fillStyle = c.golden ? '#B45309' : '#991B1B';
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.radius * 0.65, 0, Math.PI * 2);
        ctx.fill();

        if (c.golden) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 13px Fredoka, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('2.5×', c.x, c.y);
        }
      }

      // Draw Shooters at bottom
      for (const p of players) {
        drawCanvasAvatar(ctx, p.x, H - 70, 21, p.color, p.accessory, -Math.PI / 2);
        const label = `${p.name} (${p.score})`;
        ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(p.x - tw / 2, H - 42, tw, 20, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#141413';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, p.x, H - 32);
      }

      // Draw Flying Ping-Pong Balls with parabolic height arc
      for (const b of balls) {
        const t = Math.min(1, b.progress);
        const bx = b.startX + (b.targetX - b.startX) * t;
        const by = b.startY + (b.targetY - b.startY) * t;
        const arcHeight = Math.sin(t * Math.PI) * 115;

        // Ground shadow
        ctx.fillStyle = 'rgba(20,20,19,0.28)';
        ctx.beginPath();
        ctx.ellipse(bx, by + 4, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Ball
        const ballR = 10 + Math.sin(t * Math.PI) * 9;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(bx, by - arcHeight, ballR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Floating Score Callouts
      for (const f of floats) {
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life * 1.3));
        ctx.font = '700 22px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 4;
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;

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
          <span className="neo-pill px-3.5 py-1 bg-[#F97316] text-white text-sm">
            🏓 Cup Pong
          </span>
          <span className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-[#141413] text-sm font-display">
            ⏱ {hud.timeLeft}s
          </span>
          <span className="neo-pill px-3 py-1 bg-white text-[#141413] text-xs">
            💨 Wind:{' '}
            {Math.abs(hud.wind) < 0.15
              ? 'Calm'
              : hud.wind > 0
                ? `Right → (${Math.round(hud.wind * 10)})`
                : `← Left (${Math.round(Math.abs(hud.wind) * 10)})`}
          </span>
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
