import type {
  MostLikelyInput,
  MostLikelyPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface PlayerPickerControllerProps {
  phoneState: MostLikelyPhoneState | null;
  onInput: (input: MostLikelyInput) => void;
}

export function PlayerPickerController({
  phoneState,
  onInput,
}: PlayerPickerControllerProps) {
  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="font-display text-2xl font-bold">Get Ready!</div>
          <p className="text-sm font-semibold text-neutral-600 mt-1">
            Loading the first prompt on the host screen...
          </p>
        </div>
      </div>
    );
  }

  const canVote =
    phoneState.phase === 'voting' && phoneState.selectedPlayerId === null;

  return (
    <div className="controller-surface flex-1 flex flex-col p-4 gap-3 max-w-xl w-full mx-auto overflow-y-auto">
      <div className="flex items-center justify-between">
        <span className="neo-pill px-3 py-1 bg-[#A855F7] text-white text-xs">
          Round {phoneState.round} / {phoneState.totalRounds}
        </span>
        <span className="neo-pill px-3 py-1 bg-white text-xs">
          Secret Vote 🤫
        </span>
      </div>

      <div className="neo-card-sm p-3.5 bg-[#FFFDF5] text-center">
        <p className="font-display text-lg font-bold leading-snug">
          {phoneState.prompt}
        </p>
      </div>

      {phoneState.phase === 'reveal' && (
        <div
          className={`neo-card-sm p-3 text-center font-display text-xl font-bold animate-pop ${
            phoneState.matchedMajority ? 'bg-[#B8F83B]' : 'bg-[#FFD84D]'
          }`}
        >
          {phoneState.matchedMajority
            ? `Crowd Match! +${phoneState.pointsEarned ?? 120} pts`
            : `Crowd picked ${phoneState.winnerName ?? 'someone else'}!`}
        </div>
      )}

      {phoneState.phase === 'voting' && phoneState.selectedPlayerId && (
        <div className="neo-card-sm p-2.5 text-center font-display text-base font-bold bg-[#B8F83B]">
          Vote locked! Waiting for everyone else...
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 flex-1 content-start">
        {phoneState.candidates.map((c) => {
          const picked = phoneState.selectedPlayerId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              disabled={!canVote}
              onClick={() => {
                if (!canVote) return;
                triggerHaptic(24);
                onInput({
                  gameId: 'most-likely',
                  action: 'vote',
                  targetPlayerId: c.id,
                });
              }}
              className={`rounded-2xl border-[3px] border-[#141413] p-3.5 flex items-center gap-2.5 text-left transition ${
                picked
                  ? 'bg-[#B8F83B] shadow-[2px_2px_0_#141413] ring-2 ring-[#141413]'
                  : 'bg-white shadow-[4px_4px_0_#141413]'
              } ${
                !canVote && !picked ? 'opacity-50' : ''
              } ${canVote ? 'cursor-pointer active:translate-y-0.5' : 'cursor-default'}`}
            >
              <span
                className="w-6 h-6 rounded-full border-2 border-[#141413] shrink-0"
                style={{ backgroundColor: c.color }}
              />
              <span className="font-display text-lg font-bold truncate">
                {c.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
