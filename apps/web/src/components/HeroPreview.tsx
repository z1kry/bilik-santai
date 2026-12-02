import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Tv } from 'lucide-react';
import { drawCanvasAvatar } from './Avatar';
import { sfx } from '../lib/sfx';

const DEMO_SCENES = [
  {
    id: 'soccer',
    emoji: '⚽',
    label: 'Santai Soccer',
    badge: 'Pure Flick Pad',
    accent: '#34D399',
  },
  {
    id: 'bump',
    emoji: '🏝️',
    label: 'Bump Island',
    badge: 'Joystick + Dash',
    accent: '#38BDF8',
  },
  {
    id: 'flinch',
    emoji: '⚡',
    label: "Don't Flinch!",
    badge: 'Reaction Tap',
    accent: '#FACC15',
  },
  {
    id: 'quiz',
    emoji: '🧠',
    label: 'Speed Quiz',
    badge: '4-Choice Pad',
    accent: '#C084FC',
  },
] as const;

export function HeroPreview() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const manualOverrideRef = useRef<{ idx: number; time: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;
    let lastTime = performance.now();

    const bots = [
      { angle: 0.4, dist: 56, speed: 1.3, color: '#FB7185', acc: 'crown' as const },
      { angle: 2.2, dist: 64, speed: -1.1, color: '#38BDF8', acc: 'cap' as const },
      { angle: 4.1, dist: 50, speed: 1.5, color: '#34D399', acc: 'glasses' as const },
      { angle: 5.5, dist: 68, speed: -0.9, color: '#FACC15', acc: 'peci' as const },
    ];

    const render = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;

      if (manualOverrideRef.current) {
        t = manualOverrideRef.current.idx * 4.5 + 0.05;
        manualOverrideRef.current = null;
      } else if (!paused) {
        t = Math.max(0, t + dt);
      }

      const currentScene =
        Math.max(0, Math.floor(t / 4.5)) % DEMO_SCENES.length;
      setSceneIdx((prev) => (prev === currentScene ? prev : currentScene));
      const localT = Math.max(0, t % 4.5);

      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      if (currentScene === 0) {
        // Santai Soccer vertical stadium preview
        ctx.fillStyle = '#2B531B';
        ctx.fillRect(0, 0, w, h);

        const px = 112;
        const pw = w - 224;
        const py = 16;
        const ph = h - 32;

        // Horizontal stripes
        for (let i = 0; i < 8; i += 1) {
          ctx.fillStyle = i % 2 === 0 ? '#4D9930' : '#3E8225';
          ctx.fillRect(px, py + (ph / 8) * i, pw, ph / 8 + 1);
        }

        // Pitch lines
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(px + 6, py + 6, pw - 12, ph - 12);
        ctx.beginPath();
        ctx.moveTo(px + 6, h / 2);
        ctx.lineTo(px + pw - 6, h / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 26, 0, Math.PI * 2);
        ctx.stroke();

        // Top & bottom goals
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.strokeRect(w / 2 - 36, py - 8, 72, 14);
        ctx.strokeRect(w / 2 - 36, py + ph - 6, 72, 14);

        // Mini bleachers left/right
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(px - 26, py + 10, 20, ph - 20);
        ctx.fillRect(px + pw + 6, py + 10, 20, ph - 20);
        const crowd = ['#FB7185', '#38BDF8', '#FACC15', '#34D399', '#F97316'];
        for (let r = 0; r < 14; r += 1) {
          ctx.fillStyle = crowd[r % crowd.length];
          ctx.fillRect(px - 22, py + 18 + r * 14, 5, 5);
          ctx.fillRect(px - 14, py + 18 + r * 14, 5, 5);
          ctx.fillRect(px + pw + 10, py + 18 + r * 14, 5, 5);
          ctx.fillRect(px + pw + 18, py + 18 + r * 14, 5, 5);
        }

        // Animated shot
        const phase = Math.min(1, Math.max(0, (localT - 1.4) / 1.1));
        const puckX = w / 2 + 24 - phase * 22;
        const puckY = h / 2 + 44 - phase * 42;
        const ballProgress = Math.min(1, Math.max(0, (localT - 2.15) / 1.1));
        const ballX = w / 2 - ballProgress * 8;
        const ballY = h / 2 - ballProgress * (ph / 2 - 10);

        // Plato aim circle before kick
        if (localT < 1.4) {
          const aimGrow = Math.min(1, localT / 1.1);
          ctx.fillStyle = 'rgba(10, 20, 12, 0.42)';
          ctx.beginPath();
          ctx.arc(puckX, puckY, 22 + aimGrow * 26, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(puckX, puckY);
          ctx.lineTo(puckX - 18 * aimGrow, puckY - 38 * aimGrow);
          ctx.stroke();
        }

        // Team pucks
        const drawPuck = (x: number, y: number, col: string) => {
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(x, y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(x, y, 9.5, 0, Math.PI * 2);
          ctx.fill();
        };
        drawPuck(w / 2, py + 24, '#38BDF8');
        drawPuck(w / 2 - 48, py + 62, '#38BDF8');
        drawPuck(w / 2 + 48, py + 62, '#38BDF8');
        drawPuck(w / 2, py + ph - 24, '#EF4444');
        drawPuck(w / 2 - 44, py + ph - 62, '#EF4444');
        drawPuck(puckX, puckY, '#EF4444');

        // Ball
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ballX, ballY, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#18181B';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (localT > 3.2) {
          ctx.fillStyle = 'rgba(12, 15, 34, 0.78)';
          ctx.beginPath();
          ctx.roundRect(w / 2 - 74, h / 2 - 22, 148, 44, 14);
          ctx.fill();
          ctx.fillStyle = '#34D399';
          ctx.font = '700 24px Fredoka, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚽ GOAL!!', w / 2, h / 2 + 1);
        }
      } else if (currentScene === 1) {
        // Bump Island preview
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#1E3A8A');
        sky.addColorStop(1, '#38BDF8');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        const cloudX = ((t * 22) % (w + 120)) - 60;
        ctx.beginPath();
        ctx.ellipse(cloudX, 44, 42, 15, 0, 0, Math.PI * 2);
        ctx.ellipse(w - cloudX * 0.7, 72, 34, 12, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#92400E';
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2 + 26, 152, 86, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2 + 8, 152, 82, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2 + 8, 108, 56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        bots.forEach((b, idx) => {
          const a = b.angle + t * b.speed;
          const wobble = Math.sin(t * 3 + idx * 2) * 14;
          const x = w / 2 + Math.cos(a) * (b.dist + wobble);
          const y = h / 2 + 6 + Math.sin(a) * ((b.dist + wobble) * 0.54);
          drawCanvasAvatar(
            ctx,
            x,
            y,
            17,
            b.color,
            b.acc,
            a + 1.2,
            idx === 0 ? (Math.sin(t * 4) + 1) * 0.45 : 0,
          );
        });
      } else if (currentScene === 2) {
        // Don't Flinch! preview
        const isGo = localT > 2.3;
        const isFake = localT > 1.1 && localT < 1.7;
        ctx.fillStyle = isGo ? '#10B981' : isFake ? '#E11D48' : '#1E1B4B';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 44px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = isGo ? 'GO!! TAP!' : isFake ? 'FAKE OUT!' : 'HOLD STEADY...';
        ctx.fillText(label, w / 2, h / 2 - 22);

        bots.forEach((b, idx) => {
          const bx = w * 0.22 + idx * (w * 0.185);
          const jump = isGo && idx === 1 ? -16 : 0;
          drawCanvasAvatar(ctx, bx, h - 54 + jump, 17, b.color, b.acc, -Math.PI / 2);
        });
      } else {
        // Speed Quiz preview
        const bg = ctx.createLinearGradient(0, 0, w, h);
        bg.addColorStop(0, '#1E1B4B');
        bg.addColorStop(1, '#312E81');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(36, 26, w - 72, 74, 18);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 22px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('QUICK MATH: 14 × 3 + 8 = ?', w / 2, 63);

        const colors = ['#FB7185', '#38BDF8', '#34D399', '#FACC15'];
        const answers = ['48', '50', '52', '46'];
        answers.forEach((ans, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const rx = 36 + col * ((w - 84) / 2 + 12);
          const ry = 116 + row * 58;
          const rw = (w - 84) / 2;
          const highlight = localT > 2.3 && idx === 1;
          ctx.fillStyle = highlight ? '#34D399' : colors[idx];
          ctx.beginPath();
          ctx.roundRect(rx, ry, rw, 46, 14);
          ctx.fill();

          ctx.fillStyle = '#0F172A';
          ctx.font = '700 20px Fredoka, sans-serif';
          ctx.fillText(ans, rx + rw / 2, ry + 24);
        });
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [paused]);

  const safeIdx =
    ((sceneIdx % DEMO_SCENES.length) + DEMO_SCENES.length) % DEMO_SCENES.length;
  const active = DEMO_SCENES[safeIdx] ?? DEMO_SCENES[0];

  const jumpToScene = (idx: number) => {
    sfx.pop();
    manualOverrideRef.current = { idx, time: performance.now() };
    setSceneIdx(idx);
    setPaused(false);
  };

  return (
    <div className="relative">
      {/* Soft ambient TV backlight glow */}
      <div
        className="absolute -inset-3 rounded-[2rem] blur-2xl opacity-35 pointer-events-none transition-colors duration-500"
        style={{ backgroundColor: active.accent }}
      />

      <div className="relative lounge-card p-3.5 sm:p-4">
        {/* Top TV Status Bar */}
        <div className="flex items-center justify-between gap-2 pb-3 px-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 text-[#34D399]">
              <Tv className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-[#34D399] animate-pulse" />
                <span className="font-display text-sm tracking-wide text-white truncate">
                  TV PREVIEW · {active.label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="lounge-pill px-2.5 py-0.5 bg-white/10 text-[11px] text-[#34D399] hidden sm:inline-flex">
              {active.badge}
            </span>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
            >
              {paused ? (
                <Play className="w-3.5 h-3.5" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
              {paused ? 'Play' : 'Pause'}
            </button>
          </div>
        </div>

        {/* Live Animated Canvas Stage */}
        <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#090C1C] shadow-inner">
          <canvas
            ref={canvasRef}
            width={480}
            height={252}
            className="w-full h-auto block"
          />
        </div>

        {/* Interactive Clickable Scene Switcher Tabs */}
        <div className="grid grid-cols-4 gap-1.5 pt-3">
          {DEMO_SCENES.map((scene, idx) => {
            const isActive = idx === safeIdx;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => jumpToScene(idx)}
                className={`px-2 py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer border ${
                  isActive
                    ? 'bg-white/15 text-white border-white/30 shadow-sm'
                    : 'bg-white/5 text-slate-400 border-transparent hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{scene.emoji}</span>
                <span className="truncate hidden sm:inline">{scene.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
