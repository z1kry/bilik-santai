import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, Tv } from 'lucide-react';
import { sfx } from '../lib/sfx';

export interface PreviewScene {
  id: string;
  label: string;
  shortLabel: string;
  badge: string;
  videoSrc: string;
  posterSrc: string;
}

export const PREVIEW_SCENES: readonly PreviewScene[] = [
  {
    id: 'santai-soccer',
    label: 'Santai Soccer',
    shortLabel: 'Soccer',
    badge: 'Flick Pitch',
    videoSrc: '/previews/santai-soccer.mp4',
    posterSrc: '/previews/santai-soccer.jpg',
  },
  {
    id: 'lagenda-royale',
    label: 'Lagenda Royale',
    shortLabel: 'Royale',
    badge: 'Royale Deck',
    videoSrc: '/previews/lagenda-royale.mp4',
    posterSrc: '/previews/lagenda-royale.jpg',
  },
  {
    id: 'santai-fleet',
    label: 'Santai Fleet',
    shortLabel: 'Fleet',
    badge: 'Naval Grid',
    videoSrc: '/previews/santai-fleet.mp4',
    posterSrc: '/previews/santai-fleet.jpg',
  },
  {
    id: 'santai-jutaria',
    label: 'Santai Jutaria',
    shortLabel: 'Jutaria',
    badge: 'Tycoon Wallet',
    videoSrc: '/previews/santai-jutaria.mp4',
    posterSrc: '/previews/santai-jutaria.jpg',
  },
] as const;

export function HeroPreview() {
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const [paused, setPaused] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  });
  const [sceneIdx, setSceneIdx] = useState(0);

  const safeIdx =
    ((sceneIdx % PREVIEW_SCENES.length) + PREVIEW_SCENES.length) %
    PREVIEW_SCENES.length;
  const active = PREVIEW_SCENES[safeIdx] ?? PREVIEW_SCENES[0];
  const nextIdx = (safeIdx + 1) % PREVIEW_SCENES.length;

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeIdx]);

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
    <div className="neo-stage p-3 sm:p-4 bg-[#0F172A] text-white">
      {/* TV Status Bar: single honest playback indicator (no fake window dots) */}
      <div className="flex items-center justify-between gap-2 pb-2.5 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
              paused ? 'bg-slate-400' : 'bg-emerald-400'
            }`}
          />
          <span className="font-display text-sm tracking-wide text-white truncate">
            {paused ? 'Paused' : 'Live gameplay'} · {active.label}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 text-slate-200 text-xs font-semibold hidden sm:inline-flex items-center gap-1.5">
            <Tv className="w-3.5 h-3.5 text-[#FF7A1A]" aria-hidden="true" />
            {active.badge}
          </span>
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? 'Play gameplay preview' : 'Pause gameplay preview'}
            className="inline-flex items-center gap-1.5 text-xs font-bold px-3 min-h-[34px] rounded-lg bg-white/15 hover:bg-white/25 text-white transition"
          >
            {paused ? (
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{paused ? 'Play' : 'Pause'}</span>
          </button>
        </div>
      </div>

      {/* Real Gameplay 16:9 Stage (TV + Synchronized Corner Phone PiP) */}
      <div className="relative rounded-xl overflow-hidden border-2 border-white/15 bg-[#0B1120] aspect-video">
        {/* Eager hero poster guarantees instant above-the-fold paint with zero layout shift (R-40) */}
        <img
          src={active.posterSrc}
          alt={`${active.label} real TV and phone gameplay preview`}
          width={960}
          height={540}
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-cover"
        />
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
              width={960}
              height={540}
              autoPlay={isActive && !paused}
              muted
              playsInline
              preload={shouldPreload}
              onEnded={() => handleVideoEnded(idx)}
              aria-hidden={!isActive}
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              }`}
            />
          );
        })}
      </div>

      {/* Interactive 4-Game Switcher Tabs */}
      <div
        role="tablist"
        aria-label="Gameplay preview switcher"
        className="grid grid-cols-4 gap-1.5 pt-2.5"
      >
        {PREVIEW_SCENES.map((scene, idx) => {
          const isActive = idx === safeIdx;
          return (
            <button
              key={scene.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => jumpToScene(idx)}
              className={`px-2 min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center transition border ${
                isActive
                  ? 'bg-[#FF7A1A] text-[#0F172A] border-[#0F172A]'
                  : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20 hover:text-white'
              }`}
            >
              <span className="truncate hidden sm:inline">{scene.label}</span>
              <span className="truncate sm:hidden">{scene.shortLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
