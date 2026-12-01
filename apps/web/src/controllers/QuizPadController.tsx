import type {
  SpeedQuizInput,
  SpeedQuizPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface QuizPadControllerProps {
  phoneState: SpeedQuizPhoneState | null;
  onInput: (input: SpeedQuizInput) => void;
}

const CHOICE_STYLES = [
  { letter: 'A', bg: '#FF5D5D', text: '#FFFFFF' },
  { letter: 'B', bg: '#38BDF8', text: '#141413' },
  { letter: 'C', bg: '#B8F83B', text: '#141413' },
  { letter: 'D', bg: '#FFD84D', text: '#141413' },
];

export function QuizPadController({
  phoneState,
  onInput,
}: QuizPadControllerProps) {
  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="font-display text-2xl font-bold">Get Ready!</div>
          <p className="text-sm font-semibold text-neutral-600 mt-1">
            Look at the host screen for the first question...
          </p>
        </div>
      </div>
    );
  }

  const canAnswer =
    phoneState.phase === 'answering' && phoneState.selectedIndex === null;

  const handleChoose = (idx: number) => {
    if (!canAnswer) return;
    triggerHaptic(24);
    onInput({
      gameId: 'speed-quiz',
      action: 'answer',
      choiceIndex: idx,
    });
  };

  return (
    <div className="controller-surface flex-1 flex flex-col p-4 gap-3 max-w-xl w-full mx-auto">
      {/* Status Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="neo-pill px-3 py-1 bg-white text-xs">
          Q{phoneState.questionNumber} / {phoneState.totalQuestions} ·{' '}
          {phoneState.category}
        </span>
        {phoneState.streak !== undefined && phoneState.streak >= 2 && (
          <span className="neo-pill px-3 py-1 bg-[#FFD84D] text-xs">
            🔥 {phoneState.streak} Streak!
          </span>
        )}
      </div>

      {/* Reveal feedback banner */}
      {phoneState.phase === 'reveal' && (
        <div
          className={`neo-card-sm p-3 text-center font-display text-xl font-bold animate-pop ${
            phoneState.selectedIndex === phoneState.correctIndex
              ? 'bg-[#B8F83B]'
              : 'bg-[#FF5D5D] text-white'
          }`}
        >
          {phoneState.selectedIndex === phoneState.correctIndex
            ? `Correct! +${phoneState.pointsEarned ?? 0} pts`
            : phoneState.selectedIndex === null
              ? "Time's up!"
              : 'Not quite!'}
        </div>
      )}

      {phoneState.phase === 'answering' && phoneState.selectedIndex !== null && (
        <div className="neo-card-sm p-3 text-center font-display text-lg font-bold bg-[#FFFDF5]">
          Answer locked! Waiting for reveal...
        </div>
      )}

      {/* 4 Answer Buttons */}
      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 landscape:grid-cols-2 gap-3">
        {phoneState.choices.map((label, idx) => {
          const style = CHOICE_STYLES[idx] ?? CHOICE_STYLES[0];
          const isSelected = phoneState.selectedIndex === idx;
          const isCorrect =
            phoneState.phase === 'reveal' && phoneState.correctIndex === idx;
          const isWrongSelection =
            phoneState.phase === 'reveal' && isSelected && !isCorrect;

          let opacity = 'opacity-100';
          if (phoneState.phase === 'answering' && phoneState.selectedIndex !== null && !isSelected) {
            opacity = 'opacity-45';
          } else if (phoneState.phase === 'reveal' && !isCorrect && !isSelected) {
            opacity = 'opacity-35';
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={!canAnswer}
              onClick={() => handleChoose(idx)}
              style={{
                backgroundColor: isCorrect
                  ? '#B8F83B'
                  : isWrongSelection
                    ? '#FF5D5D'
                    : style.bg,
                color: isCorrect
                  ? '#141413'
                  : isWrongSelection
                    ? '#FFFFFF'
                    : style.text,
              }}
              className={`rounded-2xl border-[3.5px] border-[#141413] shadow-[4px_4px_0_#141413] active:translate-x-0.5 active:translate-y-0.5 active:shadow-[1px_1px_0_#141413] p-4 flex items-center gap-3 text-left transition ${opacity} ${
                isSelected ? 'ring-4 ring-[#141413]' : ''
              } ${canAnswer ? 'cursor-pointer' : 'cursor-default'}`}
            >
              <span className="w-10 h-10 rounded-xl bg-white/90 text-[#141413] border-2 border-[#141413] font-display text-xl font-bold flex items-center justify-center shrink-0">
                {style.letter}
              </span>
              <span className="font-display text-lg sm:text-xl font-bold leading-snug">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
