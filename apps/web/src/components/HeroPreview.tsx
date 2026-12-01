import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { drawCanvasAvatar } from './Avatar';

const DEMO_SCENES = [
  { id: 'bump', label: 'Bump Island', badge: 'Joystick + Dash', bg: '#7DD3FC' },
  { id: 'flinch', label: "Don't Flinch!", badge: 'Tap Button', bg: '#FFD84D' },
  { id: 'quiz', label: 'Speed Quiz', badge: '4-Choice Pad', bg: '#C4B5FD' },
] as const;

export function HeroPreview() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;
    let lastTime = performance.now();

    const bots = [
      { angle: 0.4, dist: 56, speed: 1.3, color: '#FF5D5D', acc: 'crown' as const },
      { angle: 2.2, dist: 64, speed: -1.1, color: '#3B82F6', acc: 'cap' as const },
      { angle: 4.1, dist: 50, speed: 1.5, color: '#22C55E', acc: 'glasses' as const },
      { angle: 5.5, dist: 68, speed: -0.9, color: '#F59E0B', acc: 'peci' as const },
    ];

    const render = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;
      if (!paused) {
        t = Math.max(0, t + dt);
        const nextScene = Math.floor(t / 4.2) % DEMO_SCENES.length;
        setSceneIdx((prev) => (prev === nextScene ? prev : nextScene));
      }

      const w = canvas.width;
      const h = canvas.height;
      const currentScene = Math.max(0, Math.floor(t / 4.2)) % DEMO_SCENES.length;
      const localT = Math.max(0, t % 4.2);

      ctx.clearRect(0, 0, w, h);

      if (currentScene === 0) {
        // Bump Island mini preview
        const sky = ctx.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, '#60A5FA');
        sky.addColorStop(1, '#BAE6FD');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        // Clouds
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        const cloudX = ((t * 22) % (w + 120)) - 60;
        ctx.beginPath();
        ctx.ellipse(cloudX, 44, 42, 16, 0, 0, Math.PI * 2);
        ctx.ellipse(w - cloudX * 0.7, 72, 34, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        // Island cliff base
        ctx.fillStyle = '#B45309';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2 + 26, 152, 86, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Island grass top
        ctx.fillStyle = '#B8F83B';
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2 + 8, 152, 82, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner danger ring
        ctx.strokeStyle = 'rgba(20,20,19,0.22)';
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.ellipse(w / 2, h / 2 + 8, 108, 56, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Animated blobs bumping
        bots.forEach((b, idx) => {
          const a = b.angle + t * b.speed;
          const wobble = Math.sin(t * 3 + idx * 2) * 14;
          const x = w / 2 + Math.cos(a) * (b.dist + wobble);
          const y = h / 2 + 6 + Math.sin(a) * ((b.dist + wobble) * 0.54);
          drawCanvasAvatar(ctx, x, y, 17, b.color, b.acc, a + 1.2, idx === 0 ? (Math.sin(t * 4) + 1) * 0.45 : 0);
        });
      } else if (currentScene === 1) {
        // Don't Flinch! preview
        const isGo = localT > 2.2;
        const isFake = localT > 1.1 && localT < 1.65;
        ctx.fillStyle = isGo ? '#B8F83B' : isFake ? '#FF5D5D' : '#FFFBEB';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#141413';
        ctx.font = '700 46px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = isGo ? 'GO!! TAP!' : isFake ? 'WAIT... NO!' : 'HOLD STEADY...';
        ctx.fillText(label, w / 2, h / 2 - 22);

        bots.forEach((b, idx) => {
          const bx = w * 0.22 + idx * (w * 0.185);
          const jump = isGo && idx === 1 ? -14 : 0;
          drawCanvasAvatar(ctx, bx, h - 56 + jump, 17, b.color, b.acc, -Math.PI / 2);
        });
      } else {
        // Speed Quiz preview
        ctx.fillStyle = '#EDE9FE';
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#141413';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(36, 28, w - 72, 74, 16);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#141413';
        ctx.font = '700 22px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('QUICK MATH: 14 × 3 + 8 = ?', w / 2, 65);

        const colors = ['#FF5D5D', '#38BDF8', '#B8F83B', '#FFD84D'];
        const answers = ['48', '50', '52', '46'];
        answers.forEach((ans, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const rx = 36 + col * ((w - 84) / 2 + 12);
          const ry = 118 + row * 58;
          const rw = (w - 84) / 2;
          const highlight = localT > 2.3 && idx === 1;
          ctx.fillStyle = highlight ? '#B8F83B' : colors[idx];
          ctx.beginPath();
          ctx.roundRect(rx, ry, rw, 46, 12);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#141413';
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

  return (
    <div className="neo-card p-3 sm:p-4 bg-[#141413] text-white">
      <div className="flex items-center justify-between gap-2 pb-2.5 px-1">
        <div className="flex items-center gap-2">
          <span className="inline-block w-3 h-3 rounded-full bg-[#FF5D5D] border border-black" />
          <span className="inline-block w-3 h-3 rounded-full bg-[#FFD84D] border border-black" />
          <span className="inline-block w-3 h-3 rounded-full bg-[#B8F83B] border border-black" />
          <span className="ml-2 font-display text-sm tracking-wide text-[#B8F83B]">
            LIVE PREVIEW · {active.label}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
        >
          {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          {paused ? 'Resume' : 'Pause'}
        </button>
      </div>
      <div className="rounded-xl overflow-hidden border-2 border-black bg-[#F4F3E8]">
        <canvas
          ref={canvasRef}
          width={480}
          height={252}
          className="w-full h-auto block"
        />
      </div>
      <div className="flex items-center justify-between pt-2.5 px-1 text-xs text-white/80 font-semibold">
        <span>TV / Laptop Host Screen</span>
        <span className="px-2 py-0.5 rounded-full bg-white/15 text-[#B8F83B]">
          Controller: {active.badge}
        </span>
      </div>
    </div>
  );
}
