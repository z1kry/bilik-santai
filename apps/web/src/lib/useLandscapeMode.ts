import { useCallback, useEffect, useRef, useState } from 'react';

export type LandscapeRotation = 0 | 90 | -90;

interface LandscapeModeState {
  /** True when the browser viewport is still physically portrait and needs CSS 90deg landscape. */
  isCssRotated: boolean;
  /** Applied CSS rotation in degrees: 0 (native landscape), 90, or -90. */
  rotationDeg: LandscapeRotation;
  /** Toggle between +90deg and -90deg for CSS-rotated phones. */
  flipRotation: () => void;
  /** Try native fullscreen + screen.orientation.lock('landscape') on user gesture (Android). */
  requestNativeLandscape: () => void;
}

export function useLandscapeMode(active: boolean): LandscapeModeState {
  const [isPortrait, setIsPortrait] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerHeight > window.innerWidth
      : false,
  );
  const [preferredDeg, setPreferredDeg] = useState<90 | -90>(90);
  const attemptedLockRef = useRef(false);

  useEffect(() => {
    if (!active) return;

    const update = () => {
      setIsPortrait(window.innerHeight > window.innerWidth);
    };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, [active]);

  // Cleanly release orientation lock & fullscreen when leaving a joystick game
  useEffect(() => {
    if (!active) {
      attemptedLockRef.current = false;
      return;
    }

    return () => {
      try {
        const orientation = screen.orientation as unknown as {
          unlock?: () => void;
        };
        orientation?.unlock?.();
      } catch {
        // ignore unsupported browsers
      }
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, [active]);

  const requestNativeLandscape = useCallback(() => {
    if (!active || attemptedLockRef.current) return;
    attemptedLockRef.current = true;

    const lockOrientation = () => {
      try {
        const orientation = screen.orientation as unknown as {
          lock?: (mode: string) => Promise<void>;
        };
        orientation?.lock?.('landscape').catch(() => {});
      } catch {
        // ignore unsupported iOS Safari / desktop browsers
      }
    };

    try {
      const el = document.documentElement;
      if (!document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen()
          .then(lockOrientation)
          .catch(lockOrientation);
      } else {
        lockOrientation();
      }
    } catch {
      lockOrientation();
    }
  }, [active]);

  const flipRotation = useCallback(() => {
    setPreferredDeg((prev) => (prev === 90 ? -90 : 90));
  }, []);

  const isCssRotated = active && isPortrait;
  const rotationDeg: LandscapeRotation = isCssRotated ? preferredDeg : 0;

  return {
    isCssRotated,
    rotationDeg,
    flipRotation,
    requestNativeLandscape,
  };
}
