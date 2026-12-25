import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Tv } from 'lucide-react';
import { sfx } from '../lib/sfx';

interface PreviewScene {
  id: string;
  emoji: string;
  label: string;
  badge: string;
  videoSrc: string;
  posterSrc: string;
}

const PREVIEW_SCENES: readonly PreviewScene[] = [
  {
    id: 'santai-soccer',
    emoji: '⚽',
    label: 'Santai Soccer',
    badge: 'Flick Pitch',
    videoSrc: '/previews/santai-soccer.mp4',
    posterSrc: '/previews/santai-soccer.jpg',
  },
  {
    id: 'lagenda-royale',
    emoji: '🏰',
    label: 'Lagenda Royale',
    badge: 'Royale Deck',
    videoSrc: '/previews/lagenda-royale.mp4',
    posterSrc: '/previews/lagenda-royale.jpg',
  },
  {
    id: 'santai-fleet',
    emoji: '⚓',
    label: 'Santai Fleet',
    badge: 'Naval Grid',
    videoSrc: '/previews/santai-fleet.mp4',
    posterSrc: '/previews/santai-fleet.jpg',
  },
  {
    id: 'santai-jutaria',
    emoji: '🏙️',
    label: 'Santai Jutaria',
    badge: 'Tycoon Wallet',
    videoSrc: '/previews/santai-jutaria.mp4',
    posterSrc: '/previews/santai-jutaria.jpg',
  },
] as const;

export function HeroPreview() {
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const [paused, setPaused] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);

  const safeIdx =
    ((sceneIdx % PREVIEW_SCENES.length) + PREVIEW_SCENES.length) %
    PREVIEW_SCENES.length;
  const active = PREVIEW_SCENES[safeIdx] ?? PREVIEW_SCENES[0];
  const nextIdx = (safeIdx + 1) % PREVIEW_SCENES.length;

  // Sync video playback across stacked clips when scene changes
  useEffect(() => {
    videoRefs.current.forEach((vid, idx) => {
      if (!vid) return;
      if (idx === safeIdx) {
        try {
          vid.currentTime = 0;
        } catch {
          // Ignore seek before metadata loaded
        }
        if (!paused) {
          vid.play().catch(() => {});
        }
      } else {
        vid.pause();
      }
    });
    // Only restart from 0 when safeIdx changes; paused is handled in the effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeIdx]);

  // Pause / resume active video cleanly without resetting timestamp
  useEffect(() => {
    const vid = videoRefs.current[safeIdx];
    if (!vid) return;
    if (paused) {
      vid.pause();
    } else {
      vid.play().catch(() => {});
    }
  }, [paused, safeIdx]);

  const handleVideoEnded = useCallback(
    (idx: number) => {
      if (idx !== safeIdx || paused) return;
      setSceneIdx((prev) => (prev + 1) % PREVIEW_SCENES.length);
    },
    [safeIdx, paused],
  );

  const jumpToScene = (idx: number) => {
    sfx.pop();
    if (idx === safeIdx) {
      const vid = videoRefs.current[idx];
      if (vid) {
        try {
          vid.currentTime = 0;
        } catch {
          // ignore
        }
        vid.play().catch(() => {});
      }
      setPaused(false);
      return;
    }
    setPaused(false);
    setSceneIdx(idx);
  };

  return (
    <div className="neo-card p-3 sm:p-4 bg-[#0F172A] text-white">
      {/* Top TV Status Bar */}
      <div className="flex items-center justify-between gap-2 pb-2.5 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-block w-3 h-3 rounded-full bg-[#FF7A1A] border border-black shrink-0" />
          <span className="inline-block w-3 h-3 rounded-full bg-[#FFC83D] border border-black shrink-0" />
          <span className="inline-block w-3 h-3 rounded-full bg-[#00D4FF] border border-black shrink-0" />
          <span className="ml-1.5 font-display text-sm tracking-wide text-[#00D4FF] truncate">
            LIVE PREVIEW · {active.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2 py-0.5 rounded-full bg-white/15 text-[#FFC83D] text-[11px] font-bold hidden sm:inline-flex items-center gap-1">
            <Tv className="w-3 h-3" />
            {active.badge}
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white transition cursor-pointer"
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

      {/* Real Gameplay 16:9 Video Stage (TV + Synchronized Corner Phone PiP) */}
      <div className="relative rounded-xl overflow-hidden border-[2.5px] border-black bg-[#0B1120] aspect-video">
        {PREVIEW_SCENES.map((scene, idx) => {
          const isActive = idx === safeIdx;
          const shouldPreload = isActive || idx === nextIdx ? 'auto' : 'metadata';
          return (
            <video
              key={scene.id}
              ref={(el) => {
                videoRefs.current[idx] = el;
              }}
              src={scene.videoSrc}
              poster={scene.posterSrc}
              autoPlay={isActive && !paused}
              muted
              playsInline
              preload={shouldPreload}
              onEnded={() => handleVideoEnded(idx)}
              aria-hidden={!isActive}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            />
          );
        })}
      </div>

      {/* Interactive Clickable 4-Scene Switcher Tabs */}
      <div className="grid grid-cols-4 gap-1.5 pt-2.5">
        {PREVIEW_SCENES.map((scene, idx) => {
          const isActive = idx === safeIdx;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => jumpToScene(idx)}
              className={`px-2 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center justify-center gap-1 transition cursor-pointer border-2 ${
                isActive
                  ? 'bg-[#FF7A1A] text-[#0F172A] border-black shadow-[2px_2px_0_#000]'
                  : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20 hover:text-white'
              }`}
            >
              <span>{scene.emoji}</span>
              <span className="truncate hidden sm:inline">{scene.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
