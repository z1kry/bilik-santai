import type {
  DontFlinchInput,
  DontFlinchPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface ReactionButtonControllerProps {
  phoneState: DontFlinchPhoneState | null;
  onInput: (input: DontFlinchInput) => void;
}

export function ReactionButtonController({
  phoneState,
  onInput,
}: ReactionButtonControllerProps) {
  const status = phoneState?.status ?? 'waiting';
  const canTap = phoneState ? phoneState.canTap : true;

  const handleTap = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!canTap) return;
    triggerHaptic(30);
    onInput({
      gameId: 'dont-flinch',
      action: 'tap',
      clientTs: Date.now(),
    });
  };

  let buttonBg = 'bg-[#B8F83B] text-[#141413]';
  let label = 'TAP ON GO!';
  if (status === 'foul') {
    buttonBg = 'bg-[#FF5D5D] text-white';
    label = 'FLINCHED!';
  } else if (status === 'scored' || status === 'locked') {
    buttonBg = 'bg-[#FFD84D] text-[#141413]';
    label = phoneState?.reactionMs ? `${phoneState.reactionMs}ms!` : 'LOCKED IN!';
  } else if (status === 'done') {
    buttonBg = 'bg-white text-[#141413]';
    label = 'ROUND OVER';
  }

  return (
    <div className="controller-surface flex-1 flex flex-col items-center justify-center p-5 gap-5 text-center">
      <div className="neo-pill px-4 py-1.5 bg-white text-xs uppercase tracking-wider">
        Round {phoneState?.round ?? 1} of {phoneState?.totalRounds ?? 5}
      </div>

      <button
        type="button"
        disabled={!canTap}
        onPointerDown={handleTap}
        className={`w-64 h-64 sm:w-72 sm:h-72 rounded-full border-[5px] border-[#141413] shadow-[8px_8px_0_#141413] active:translate-x-1 active:translate-y-1 active:shadow-[2px_2px_0_#141413] font-display text-4xl font-bold flex flex-col items-center justify-center gap-2 transition ${buttonBg} ${
          !canTap ? 'opacity-90 cursor-default' : 'cursor-pointer'
        }`}
      >
        <span>{label}</span>
        <span className="text-sm font-sans font-extrabold px-4 opacity-85">
          {phoneState?.message || 'Watch the big screen—ignore fake-outs!'}
        </span>
      </button>

      {phoneState?.subMessage && (
        <p className="text-sm font-bold text-neutral-700 max-w-xs">
          {phoneState.subMessage}
        </p>
      )}
    </div>
  );
}
