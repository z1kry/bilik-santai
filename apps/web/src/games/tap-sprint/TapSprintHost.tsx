import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import type { AccessoryId, TapSprintInput } from '@bilik-santai/shared';
import { drawCanvasAvatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface Runner {
  id: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  meters: number;
  speed: number;
  lastFoot: 'L' | 'R' | null;
  streak: number;
  stumbleTimer: number;
  finishedAt: number | null;
  finishRank: number | null;
  botStepTimer: number;
  botPace: number;
}

const W = 1040;
const H = 600;
const START_X = 95;
const FINISH_X = W - 115;
const ROUND_SEC = 45;

export function TapSprintHost({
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
    finishedCount: 0,
    totalCount: room.players.length,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const runners: Runner[] = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      accessory: p.accessory,
      isBot: p.isBot,
      meters: 0,
      speed: 0,
      lastFoot: null,
      streak: 0,
      stumbleTimer: 0,
      finishedAt: null,
      finishRank: null,
      botStepTimer: 0.1 + Math.random() * 0.2,
      botPace: 0.145 + Math.random() * 0.055,
    }));

    let elapsed = 0;
    let nextRank = 1;
    let finished = false;

    onSendPhoneState({
      gameId: 'tap-sprint',
      nextFoot: null,
      progressPct: 0,
      message: 'Alternate LEFT & RIGHT fast!',
    });

    const processStep = (r: Runner, foot: 'L' | 'R') => {
      if (r.finishedAt !== null || r.stumbleTimer > 0) return;

      if (r.lastFoot === foot) {
        // Stumbled!
        r.stumbleTimer = 0.36;
        r.streak = 0;
        r.speed = Math.max(0, r.speed * 0.25);
        sfx.foul();
        if (!r.isBot) {
          onSendPhoneState(
            {
              gameId: 'tap-sprint',
              nextFoot: foot === 'L' ? 'R' : 'L',
              progressPct: r.meters,
              stumbled: true,
              vibrate: 70,
            },
            r.id,
          );
        }
        return;
      }

      r.lastFoot = foot;
      r.streak += 1;
      const turboBonus = r.streak >= 8 ? 1.35 : r.streak >= 4 ? 1.15 : 1;
      r.speed = Math.min(20, r.speed + 2.35 * turboBonus);
      if (!r.isBot) {
        onSendPhoneState(
          {
            gameId: 'tap-sprint',
            nextFoot: foot === 'L' ? 'R' : 'L',
            progressPct: r.meters,
            stumbled: false,
            message: r.streak >= 8 ? '🔥 TURBO STRIDE!' : 'Keep alternating!',
          },
          r.id,
        );
      }
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'tap-sprint') return;
      const ti = input as TapSprintInput;
      const runner = runners.find((r) => r.id === playerId);
      if (!runner) return;
      processStep(runner, ti.foot);
    });

    const finishRace = () => {
      if (finished) return;
      finished = true;
      sfx.victory();

      const ranked = [...runners].sort((a, b) => {
        if (a.finishedAt !== null && b.finishedAt !== null) {
          return a.finishedAt - b.finishedAt;
        }
        if (a.finishedAt !== null) return -1;
        if (b.finishedAt !== null) return 1;
        return b.meters - a.meters;
      });

      const ladder = [160, 125, 95, 75, 60, 50, 40, 30];
      const scores: Record<string, { points: number; badge?: string }> = {};
      ranked.forEach((r, idx) => {
        scores[r.id] = {
          points: ladder[idx] ?? 30,
          badge:
            r.finishedAt !== null
              ? `⏱ ${r.finishedAt.toFixed(2)}s`
              : `${Math.round(r.meters)}m`,
        };
      });

      setTimeout(() => {
        onFinishRound({
          gameId: 'tap-sprint',
          headline: `${ranked[0]?.name ?? 'Winner'} takes gold in ${ranked[0]?.finishedAt ? `${ranked[0].finishedAt.toFixed(2)}s` : 'a photo finish'}!`,
          scores,
        });
      }, 1050);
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

        for (const r of runners) {
          if (r.finishedAt !== null) continue;
          if (r.stumbleTimer > 0) {
            r.stumbleTimer = Math.max(0, r.stumbleTimer - dt);
          }

          if (r.isBot) {
            r.botStepTimer -= dt;
            if (r.botStepTimer <= 0) {
              r.botStepTimer = r.botPace + (Math.random() - 0.45) * 0.05;
              const accidentalStumble = Math.random() < 0.04 && r.lastFoot !== null;
              const foot = accidentalStumble
                ? r.lastFoot!
                : r.lastFoot === 'L'
                  ? 'R'
                  : 'L';
              processStep(r, foot);
            }
          }

          r.meters = Math.min(100, r.meters + r.speed * dt);
          r.speed *= Math.pow(0.18, dt);

          if (r.meters >= 100 && r.finishedAt === null) {
            r.finishedAt = elapsed;
            r.finishRank = nextRank++;
            sfx.correct();
            if (!r.isBot) {
              onSendPhoneState(
                {
                  gameId: 'tap-sprint',
                  nextFoot: null,
                  progressPct: 100,
                  finishedRank: r.finishRank,
                  vibrate: 90,
                },
                r.id,
              );
            }
          }
        }

        const finishedCount = runners.filter((r) => r.finishedAt !== null).length;
        if (finishedCount === runners.length || timeLeft <= 0) {
          finishRace();
        }

        if (now - lastHud > 120) {
          lastHud = now;
          setHud({
            timeLeft: Math.ceil(timeLeft),
            finishedCount,
            totalCount: runners.length,
          });
        }
      }

      // Draw Stadium Track
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(0, 0, W, H);

      const trackTop = 58;
      const trackH = H - 116;
      ctx.fillStyle = '#EA580C';
      ctx.strokeStyle = '#141413';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(28, trackTop, W - 56, trackH, 22);
      ctx.fill();
      ctx.stroke();

      // Distance markers (25m, 50m, 75m)
      [25, 50, 75].forEach((m) => {
        const mx = START_X + ((FINISH_X - START_X) * m) / 100;
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(mx, trackTop + 4);
        ctx.lineTo(mx, trackTop + trackH - 4);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '700 14px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${m}m`, mx, trackTop - 10);
      });

      // Checkered Finish Line
      const sq = 12;
      for (let y = trackTop + 4; y < trackTop + trackH - 4; y += sq) {
        const row = Math.floor((y - trackTop) / sq);
        ctx.fillStyle = row % 2 === 0 ? '#FFFFFF' : '#141413';
        ctx.fillRect(FINISH_X, y, sq, Math.min(sq, trackTop + trackH - 4 - y));
        ctx.fillStyle = row % 2 === 0 ? '#141413' : '#FFFFFF';
        ctx.fillRect(FINISH_X + sq, y, sq, Math.min(sq, trackTop + trackH - 4 - y));
      }

      // Lanes & Runners
      const laneH = trackH / Math.max(1, runners.length);
      runners.forEach((r, idx) => {
        const ly = trackTop + laneH * idx;
        if (idx > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(32, ly);
          ctx.lineTo(W - 32, ly);
          ctx.stroke();
        }

        const centerY = ly + laneH / 2;
        const rx = START_X + ((FINISH_X - START_X) * r.meters) / 100;
        const bounce = r.speed > 1.5 ? Math.abs(Math.sin(elapsed * 22 + idx)) * 6 : 0;

        // Turbo flame trail
        if (r.streak >= 8 && r.speed > 4) {
          ctx.fillStyle = 'rgba(255, 216, 77, 0.75)';
          ctx.beginPath();
          ctx.ellipse(rx - 26, centerY + 4, 18, 9, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        const avatarR = Math.min(21, Math.max(14, laneH * 0.32));
        drawCanvasAvatar(
          ctx,
          rx,
          centerY - bounce,
          avatarR,
          r.color,
          r.accessory,
          0,
        );

        // Name / status tag
        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
        const tag =
          r.finishRank !== null
            ? `#${r.finishRank} ${r.name} (${r.finishedAt?.toFixed(2)}s)`
            : r.stumbleTimer > 0
              ? `💥 ${r.name}`
              : r.name;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 3;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.strokeText(tag, Math.min(rx + avatarR + 8, W - 210), centerY);
        ctx.fillText(tag, Math.min(rx + avatarR + 8, W - 210), centerY);
      });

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
        <div className="flex items-center gap-2">
          <span className="neo-pill px-3.5 py-1 bg-[#22C55E] text-[#141413] text-sm">
            🏃 Tap Sprint · 100m
          </span>
          <span className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-[#141413] text-sm font-display">
            ⏱ {hud.timeLeft}s
          </span>
          <span className="neo-pill px-3 py-1 bg-white text-[#141413] text-xs">
            🏁 {hud.finishedCount} / {hud.totalCount} Finished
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
