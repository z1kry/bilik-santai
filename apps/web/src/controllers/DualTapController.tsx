import { useState } from 'react';
import type { TapSprintInput, TapSprintPhoneState } from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface DualTapControllerProps {
  phoneState: TapSprintPhoneState | null;
  onInput: (input: TapSprintInput) => void;
}

export function DualTapController({
  phoneState,
  onInput,
}: DualTapControllerProps) {
  const [lastTapped, setLastTapped] = useState<'L' | 'R' | null>(null);
  const finished = phoneState?.finishedRank !== undefined;
  const nextFoot = phoneState?.nextFoot ?? (lastTapped === 'L' ? 'R' : lastTapped === 'R' ? 'L' : null);

  const handleStep = (foot: 'L' | 'R', e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (finished) return;
    const stumbled = lastTapped === foot;
    setLastTapped(foot);
    triggerHaptic(stumbled ? 55 : 16);
    onInput({ gameId: 'tap-sprint', action: 'step', foot });
  };

  if (finished) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-[#B8F83B] max-w-sm w-full animate-pop">
          <div className="text-5xl mb-2">🏁</div>
          <h2 className="font-display text-3xl font-bold">
            Finished #{phoneState?.finishedRank}!
          </h2>
          <p className="text-sm font-bold mt-1">
            Catch your breath while others cross the line!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="controller-surface flex-1 flex flex-col p-4 gap-4">
      {/* Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-extrabold">
          <span>
            {phoneState?.stumbled
              ? '⚠️ STUMBLED! Alternate L / R!'
              : phoneState?.message || 'Alternate LEFT & RIGHT fast!'}
          </span>
          <span>{Math.round(phoneState?.progressPct ?? 0)}m / 100m</span>
        </div>
        <div className="h-4 rounded-full border-[2.5px] border-[#141413] bg-white overflow-hidden">
          <div
            className="h-full bg-[#B8F83B] transition-all duration-100"
            style={{ width: `${Math.min(100, phoneState?.progressPct ?? 0)}%` }}
          />
        </div>
      </div>

      {/* Giant Left & Right Foot Pads */}
      <div className="flex-1 grid grid-cols-2 gap-4">
        <button
          type="button"
          onPointerDown={(e) => handleStep('L', e)}
          className={`rounded-3xl border-[4px] border-[#141413] shadow-[6px_6px_0_#141413] active:translate-x-1 active:translate-y-1 active:shadow-[1px_1px_0_#141413] font-display text-4xl sm:text-5xl font-bold flex flex-col items-center justify-center gap-2 transition ${
            nextFoot === 'L' || nextFoot === null
              ? 'bg-[#B8F83B] text-[#141413]'
              : 'bg-white text-neutral-400'
          }`}
        >
          <span>👟</span>
          <span>LEFT</span>
        </button>

        <button
          type="button"
          onPointerDown={(e) => handleStep('R', e)}
          className={`rounded-3xl border-[4px] border-[#141413] shadow-[6px_6px_0_#141413] active:translate-x-1 active:translate-y-1 active:shadow-[1px_1px_0_#141413] font-display text-4xl sm:text-5xl font-bold flex flex-col items-center justify-center gap-2 transition ${
            nextFoot === 'R' || nextFoot === null
              ? 'bg-[#FFD84D] text-[#141413]'
              : 'bg-white text-neutral-400'
          }`}
        >
          <span>👟</span>
          <span>RIGHT</span>
        </button>
      </div>
    </div>
  );
}
