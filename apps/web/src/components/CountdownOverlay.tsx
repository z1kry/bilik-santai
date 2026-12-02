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
    <div className="min-h-screen bg-[#0F172A] text-white flex flex-col items-center justify-center p-6 text-center select-none">
      <div
        className="neo-pill px-4 py-1.5 text-sm text-[#0F172A] mb-4"
        style={{ backgroundColor: game.accentColor }}
      >
        {game.emoji} {game.name}
      </div>

      <div
        key={step}
        className="font-display text-[8rem] sm:text-[11rem] font-bold leading-none text-[#FF7A1A] animate-pop"
        style={{ textShadow: '6px 6px 0px #000' }}
      >
        {step > 0 ? step : 'GO!'}
      </div>

      <p className="mt-4 text-base sm:text-xl font-bold text-white/85 max-w-md">
        {isHost ? game.tagline : game.rules.howToPlay}
      </p>
    </div>
  );
}
