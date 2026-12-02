import { useEffect, useRef, useState } from 'react';
import { GAMES_BY_ID, type GameId } from '@bilik-santai/shared';
import { sfx } from '../lib/sfx';

interface CountdownOverlayProps {
  gameId: GameId;
  endsAt?: number;
  isHost: boolean;
}

export function CountdownOverlay({
  gameId,
  endsAt,
  isHost,
}: CountdownOverlayProps) {
  const game = GAMES_BY_ID[gameId];
  const [step, setStep] = useState(3);
  const lastSpokenRef = useRef<number | null>(null);

  useEffect(() => {
    const target = endsAt ?? Date.now() + 3000;
    const tick = () => {
      const remaining = Math.max(0, target - Date.now());
      const nextStep = Math.ceil(remaining / 1000);
      setStep(nextStep);
      if (isHost && lastSpokenRef.current !== nextStep) {
        lastSpokenRef.current = nextStep;
        if (nextStep > 0) sfx.countdownTick();
        else sfx.goSignal();
      }
    };
    tick();
    const id = setInterval(tick, 80);
    return () => clearInterval(id);
  }, [endsAt, isHost]);

  return (
    <div className="min-h-screen bg-lounge text-white flex flex-col items-center justify-center p-6 text-center select-none relative overflow-hidden">
      <div
        className="absolute w-[34rem] h-[34rem] rounded-full blur-[120px] opacity-25 pointer-events-none"
        style={{ backgroundColor: game.accentColor }}
      />

      <div
        className="relative lounge-pill px-4 py-1.5 text-sm font-bold text-[#0C0F22] mb-5 shadow-lg"
        style={{ backgroundColor: game.accentColor }}
      >
        {game.emoji} {game.name}
      </div>

      <div
        key={step}
        className="relative font-display text-[8rem] sm:text-[11rem] font-bold leading-none bg-gradient-to-b from-white via-[#34D399] to-[#38BDF8] bg-clip-text text-transparent animate-pop drop-shadow-[0_12px_32px_rgba(52,211,153,0.45)]"
      >
        {step > 0 ? step : 'GO!'}
      </div>

      <p className="relative mt-5 text-base sm:text-xl font-bold text-slate-200 max-w-md">
        {isHost ? game.tagline : game.rules.howToPlay}
      </p>
    </div>
  );
}
