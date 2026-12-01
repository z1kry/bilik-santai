import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Flame, Home } from 'lucide-react';
import type { SpeedQuizInput } from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import { buildQuizDeck } from './questions';

const QUESTION_SECONDS = 12;
const CHOICE_META = [
  { letter: 'A', bg: '#FF5D5D', text: '#FFFFFF' },
  { letter: 'B', bg: '#38BDF8', text: '#141413' },
  { letter: 'C', bg: '#B8F83B', text: '#141413' },
  { letter: 'D', bg: '#FFD84D', text: '#141413' },
];

export function SpeedQuizHost({
  room,
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const deck = useMemo(() => buildQuizDeck(10), []);
  const [qIndex, setQIndex] = useState(0);
  const [phase, setPhase] = useState<'answering' | 'reveal'>('answering');
  const [timeLeft, setTimeLeft] = useState(QUESTION_SECONDS);
  const [answers, setAnswers] = useState<
    Record<string, { choiceIndex: number; answeredAt: number }>
  >({});
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );
  const [streaks, setStreaks] = useState<Record<string, number>>(() =>
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );
  const [lastEarned, setLastEarned] = useState<Record<string, number>>({});

  const qIndexRef = useRef(0);
  const phaseRef = useRef<'answering' | 'reveal'>('answering');
  const questionStartRef = useRef(performance.now());
  const answersRef = useRef<
    Record<string, { choiceIndex: number; answeredAt: number }>
  >({});
  const scoresRef = useRef<Record<string, number>>(
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );
  const streaksRef = useRef<Record<string, number>>(
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );
  const bestStreakRef = useRef<Record<string, number>>(
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );
  const correctCountsRef = useRef<Record<string, number>>(
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let tickInterval: ReturnType<typeof setInterval> | null = null;

    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    };
    const clearTimers = () => {
      while (timers.length) clearTimeout(timers.pop());
      if (tickInterval) {
        clearInterval(tickInterval);
        tickInterval = null;
      }
    };

    const revealQuestion = () => {
      if (phaseRef.current === 'reveal') return;
      clearTimers();
      phaseRef.current = 'reveal';
      setPhase('reveal');

      const q = deck[qIndexRef.current];
      const earnedMap: Record<string, number> = {};
      let anyoneCorrect = false;

      for (const p of room.players) {
        const ans = answersRef.current[p.id];
        const isCorrect = ans && ans.choiceIndex === q.correctIndex;

        if (isCorrect) {
          anyoneCorrect = true;
          const elapsedSec = Math.max(
            0,
            (ans.answeredAt - questionStartRef.current) / 1000,
          );
          const speedRatio = Math.max(0, 1 - elapsedSec / QUESTION_SECONDS);
          const nextStreak = (streaksRef.current[p.id] ?? 0) + 1;
          streaksRef.current[p.id] = nextStreak;
          bestStreakRef.current[p.id] = Math.max(
            bestStreakRef.current[p.id] ?? 0,
            nextStreak,
          );
          correctCountsRef.current[p.id] =
            (correctCountsRef.current[p.id] ?? 0) + 1;

          const base = 100;
          const speedBonus = Math.round(speedRatio * 60);
          const streakBonus = nextStreak >= 2 ? Math.min(60, (nextStreak - 1) * 20) : 0;
          const totalPts = base + speedBonus + streakBonus;

          scoresRef.current[p.id] = (scoresRef.current[p.id] ?? 0) + totalPts;
          earnedMap[p.id] = totalPts;
        } else {
          streaksRef.current[p.id] = 0;
          earnedMap[p.id] = 0;
        }

        if (!p.isBot) {
          onSendPhoneState(
            {
              gameId: 'speed-quiz',
              questionNumber: qIndexRef.current + 1,
              totalQuestions: deck.length,
              category: q.category,
              phase: 'reveal',
              choices: q.choices,
              selectedIndex: ans ? ans.choiceIndex : null,
              correctIndex: q.correctIndex,
              pointsEarned: earnedMap[p.id],
              streak: streaksRef.current[p.id],
              vibrate: isCorrect ? 35 : 85,
            },
            p.id,
          );
        }
      }

      if (anyoneCorrect) sfx.correct();
      else sfx.wrong();

      setLastEarned(earnedMap);
      setScores({ ...scoresRef.current });
      setStreaks({ ...streaksRef.current });

      schedule(() => {
        if (qIndexRef.current + 1 >= deck.length) {
          sfx.victory();
          const ranked = [...room.players].sort(
            (a, b) => (scoresRef.current[b.id] ?? 0) - (scoresRef.current[a.id] ?? 0),
          );
          const finalScores: Record<string, { points: number; badge?: string }> = {};
          for (const p of room.players) {
            const c = correctCountsRef.current[p.id] ?? 0;
            const bs = bestStreakRef.current[p.id] ?? 0;
            finalScores[p.id] = {
              points: scoresRef.current[p.id] ?? 0,
              badge:
                bs >= 3
                  ? `${c}/${deck.length} · 🔥${bs} Streak`
                  : `${c}/${deck.length} Correct`,
            };
          }

          onFinishRound({
            gameId: 'speed-quiz',
            headline: `${ranked[0]?.name ?? 'Winner'} is the Big Brain!`,
            scores: finalScores,
          });
        } else {
          startQuestion(qIndexRef.current + 1);
        }
      }, 3100);
    };

    const recordAnswer = (playerId: string, choiceIndex: number) => {
      if (phaseRef.current !== 'answering') return;
      if (answersRef.current[playerId]) return;
      if (choiceIndex < 0 || choiceIndex > 3) return;

      answersRef.current[playerId] = {
        choiceIndex,
        answeredAt: performance.now(),
      };
      setAnswers({ ...answersRef.current });
      sfx.pop();

      const q = deck[qIndexRef.current];
      const player = room.players.find((p) => p.id === playerId);
      if (player && !player.isBot) {
        onSendPhoneState(
          {
            gameId: 'speed-quiz',
            questionNumber: qIndexRef.current + 1,
            totalQuestions: deck.length,
            category: q.category,
            phase: 'answering',
            choices: q.choices,
            selectedIndex: choiceIndex,
            correctIndex: null,
            streak: streaksRef.current[playerId] ?? 0,
          },
          playerId,
        );
      }

      const allAnswered = room.players.every((p) =>
        Boolean(answersRef.current[p.id]),
      );
      if (allAnswered) {
        schedule(revealQuestion, 380);
      }
    };

    const startQuestion = (idx: number) => {
      clearTimers();
      qIndexRef.current = idx;
      phaseRef.current = 'answering';
      questionStartRef.current = performance.now();
      answersRef.current = {};

      setQIndex(idx);
      setPhase('answering');
      setTimeLeft(QUESTION_SECONDS);
      setAnswers({});
      setLastEarned({});

      const q = deck[idx];
      for (const p of room.players) {
        if (!p.isBot) {
          onSendPhoneState(
            {
              gameId: 'speed-quiz',
              questionNumber: idx + 1,
              totalQuestions: deck.length,
              category: q.category,
              phase: 'answering',
              choices: q.choices,
              selectedIndex: null,
              correctIndex: null,
              streak: streaksRef.current[p.id] ?? 0,
            },
            p.id,
          );
        }
      }

      // Bot answers
      room.players
        .filter((p) => p.isBot)
        .forEach((bot) => {
          const delay = 1700 + Math.random() * 4800;
          schedule(() => {
            const pickRight = Math.random() < 0.72;
            const choice = pickRight
              ? q.correctIndex
              : (q.correctIndex + 1 + Math.floor(Math.random() * 3)) % 4;
            recordAnswer(bot.id, choice);
          }, delay);
        });

      tickInterval = setInterval(() => {
        const elapsed = (performance.now() - questionStartRef.current) / 1000;
        const rem = Math.max(0, QUESTION_SECONDS - elapsed);
        setTimeLeft(rem);
        if (rem <= 0) {
          revealQuestion();
        }
      }, 80);
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'speed-quiz') return;
      recordAnswer(playerId, (input as SpeedQuizInput).choiceIndex);
    });

    startQuestion(0);

    return () => {
      clearTimers();
      unsub();
    };
  }, [deck, room.players, onFinishRound, onSendPhoneState, subscribeInputs]);

  const currentQ = deck[qIndex];
  const progressPct = Math.max(0, Math.min(100, (timeLeft / QUESTION_SECONDS) * 100));

  return (
    <div className="min-h-screen bg-[#F4F3E8] bg-dots flex flex-col p-4 sm:p-6 select-none">
      {/* Top Bar */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <span className="neo-pill px-3.5 py-1 bg-[#38BDF8] text-sm">
            🧠 Speed Quiz
          </span>
          <span className="neo-pill px-3.5 py-1 bg-white text-sm">
            Question {qIndex + 1} / {deck.length}
          </span>
          <span className="neo-pill px-3 py-1 bg-[#FFD84D] text-xs">
            {currentQ.category}
          </span>
        </div>

        <button
          type="button"
          onClick={onExitToLobby}
          className="neo-pill px-3.5 py-1 bg-white text-xs cursor-pointer"
        >
          <Home className="w-3.5 h-3.5" />
          End Early
        </button>
      </div>

      {/* Timer Bar */}
      <div className="max-w-6xl w-full mx-auto mb-5">
        <div className="h-5 rounded-full border-[3px] border-[#141413] bg-white overflow-hidden">
          <div
            className="h-full transition-all duration-75"
            style={{
              width: `${phase === 'reveal' ? 0 : progressPct}%`,
              backgroundColor:
                timeLeft < 3.5 ? '#FF5D5D' : timeLeft < 7 ? '#FFD84D' : '#B8F83B',
            }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center gap-5">
        <div className="neo-card p-6 sm:p-9 bg-white text-center animate-pop">
          <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
            {currentQ.prompt}
          </h1>
        </div>

        {/* 4 Choice Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {currentQ.choices.map((choice, idx) => {
            const meta = CHOICE_META[idx];
            const isCorrect = phase === 'reveal' && idx === currentQ.correctIndex;
            const dimmed = phase === 'reveal' && idx !== currentQ.correctIndex;
            const pickCount =
              phase === 'reveal'
                ? Object.values(answers).filter((a) => a.choiceIndex === idx).length
                : 0;

            return (
              <div
                key={idx}
                style={{
                  backgroundColor: isCorrect ? '#B8F83B' : meta.bg,
                  color: isCorrect ? '#141413' : meta.text,
                }}
                className={`neo-card p-4 sm:p-5 flex items-center justify-between gap-3 transition ${
                  dimmed ? 'opacity-35 scale-[0.98]' : 'opacity-100'
                } ${isCorrect ? 'ring-4 ring-[#141413] scale-[1.01]' : ''}`}
              >
                <div className="flex items-center gap-3.5">
                  <span className="w-11 h-11 rounded-xl bg-white text-[#141413] border-[2.5px] border-[#141413] font-display text-2xl font-bold flex items-center justify-center shrink-0">
                    {meta.letter}
                  </span>
                  <span className="font-display text-2xl sm:text-3xl font-bold">
                    {choice}
                  </span>
                </div>

                {phase === 'reveal' && (
                  <span className="neo-pill px-2.5 py-1 bg-white text-[#141413] text-xs shrink-0">
                    {isCorrect ? '✓ ' : ''}
                    {pickCount} {pickCount === 1 ? 'vote' : 'votes'}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Live Player Bar */}
      <div className="max-w-6xl w-full mx-auto mt-6 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {room.players.map((p) => {
          const answered = Boolean(answers[p.id]);
          const earned = lastEarned[p.id] ?? 0;
          const streak = streaks[p.id] ?? 0;
          return (
            <div
              key={p.id}
              className={`neo-card-sm px-3 py-2.5 flex items-center justify-between gap-2 ${
                phase === 'reveal' && earned > 0
                  ? 'bg-[#B8F83B]'
                  : answered && phase === 'answering'
                    ? 'bg-[#FFFDF5]'
                    : 'bg-white'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Avatar
                  color={p.color}
                  accessory={p.accessory}
                  size={36}
                  isBot={p.isBot}
                />
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">{p.name}</div>
                  <div className="text-xs font-extrabold text-neutral-600 flex items-center gap-1">
                    <span>{scores[p.id] ?? 0} pts</span>
                    {streak >= 2 && (
                      <span className="inline-flex items-center text-orange-600">
                        <Flame className="w-3.5 h-3.5 fill-orange-500" />
                        {streak}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="shrink-0">
                {phase === 'answering' && answered && (
                  <span className="w-7 h-7 rounded-full bg-[#B8F83B] border-2 border-[#141413] flex items-center justify-center">
                    <Check className="w-4 h-4" />
                  </span>
                )}
                {phase === 'reveal' && (
                  <span className="font-display text-sm font-bold">
                    {earned > 0 ? `+${earned}` : '—'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
