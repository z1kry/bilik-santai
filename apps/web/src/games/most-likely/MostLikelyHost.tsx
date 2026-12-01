import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crown, Home } from 'lucide-react';
import type { MostLikelyInput } from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import { pickMostLikelyDeck } from './prompts';

const VOTE_SECONDS = 14;
const TOTAL_ROUNDS = 6;

export function MostLikelyHost({
  room,
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const prompts = useMemo(() => pickMostLikelyDeck(TOTAL_ROUNDS), []);
  const [roundIdx, setRoundIdx] = useState(0);
  const [phase, setPhase] = useState<'voting' | 'reveal'>('voting');
  const [timeLeft, setTimeLeft] = useState(VOTE_SECONDS);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Record<string, number>>(() =>
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );
  const [winnerIds, setWinnerIds] = useState<string[]>([]);

  const roundIdxRef = useRef(0);
  const phaseRef = useRef<'voting' | 'reveal'>('voting');
  const roundStartRef = useRef(performance.now());
  const votesRef = useRef<Record<string, string>>({});
  const scoresRef = useRef<Record<string, number>>(
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );
  const roastedCountRef = useRef<Record<string, number>>(
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );

  const candidates = useMemo(
    () =>
      room.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
      })),
    [room.players],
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

    const revealRound = () => {
      if (phaseRef.current === 'reveal') return;
      clearTimers();
      phaseRef.current = 'reveal';
      setPhase('reveal');

      const tallies: Record<string, number> = Object.fromEntries(
        room.players.map((p) => [p.id, 0]),
      );
      for (const targetId of Object.values(votesRef.current)) {
        if (tallies[targetId] !== undefined) tallies[targetId] += 1;
      }

      const maxVotes = Math.max(0, ...Object.values(tallies));
      const topIds =
        maxVotes > 0
          ? room.players
              .filter((p) => tallies[p.id] === maxVotes)
              .map((p) => p.id)
          : [];

      setWinnerIds(topIds);
      topIds.forEach((id) => {
        roastedCountRef.current[id] = (roastedCountRef.current[id] ?? 0) + 1;
        scoresRef.current[id] = (scoresRef.current[id] ?? 0) + 40;
      });

      const topNames = topIds
        .map((id) => room.players.find((p) => p.id === id)?.name)
        .filter(Boolean)
        .join(' & ');

      for (const p of room.players) {
        const picked = votesRef.current[p.id] ?? null;
        const matched = Boolean(picked && topIds.includes(picked));
        const earned = matched ? 120 : 0;
        if (matched) {
          scoresRef.current[p.id] = (scoresRef.current[p.id] ?? 0) + earned;
        }
        if (!p.isBot) {
          onSendPhoneState(
            {
              gameId: 'most-likely',
              round: roundIdxRef.current + 1,
              totalRounds: prompts.length,
              prompt: prompts[roundIdxRef.current],
              phase: 'reveal',
              candidates,
              selectedPlayerId: picked,
              winnerName: topNames || 'No votes',
              matchedMajority: matched,
              pointsEarned: earned,
              vibrate: matched ? 45 : 25,
            },
            p.id,
          );
        }
      }

      sfx.correct();
      setScores({ ...scoresRef.current });

      schedule(() => {
        if (roundIdxRef.current + 1 >= prompts.length) {
          sfx.victory();
          const ranked = [...room.players].sort(
            (a, b) => (scoresRef.current[b.id] ?? 0) - (scoresRef.current[a.id] ?? 0),
          );
          const finalScores: Record<string, { points: number; badge?: string }> = {};
          for (const p of room.players) {
            const times = roastedCountRef.current[p.id] ?? 0;
            finalScores[p.id] = {
              points: scoresRef.current[p.id] ?? 0,
              badge: times >= 2 ? `Main Character (${times}×)` : 'Mind Reader',
            };
          }
          onFinishRound({
            gameId: 'most-likely',
            headline: `${ranked[0]?.name ?? 'Winner'} knows this group best!`,
            scores: finalScores,
          });
        } else {
          startRound(roundIdxRef.current + 1);
        }
      }, 3800);
    };

    const recordVote = (voterId: string, targetPlayerId: string) => {
      if (phaseRef.current !== 'voting') return;
      if (votesRef.current[voterId]) return;
      if (!room.players.some((p) => p.id === targetPlayerId)) return;

      votesRef.current[voterId] = targetPlayerId;
      setVotes({ ...votesRef.current });
      sfx.pop();

      const voter = room.players.find((p) => p.id === voterId);
      if (voter && !voter.isBot) {
        onSendPhoneState(
          {
            gameId: 'most-likely',
            round: roundIdxRef.current + 1,
            totalRounds: prompts.length,
            prompt: prompts[roundIdxRef.current],
            phase: 'voting',
            candidates,
            selectedPlayerId: targetPlayerId,
          },
          voterId,
        );
      }

      const allVoted = room.players.every((p) => Boolean(votesRef.current[p.id]));
      if (allVoted) {
        schedule(revealRound, 450);
      }
    };

    const startRound = (idx: number) => {
      clearTimers();
      roundIdxRef.current = idx;
      phaseRef.current = 'voting';
      roundStartRef.current = performance.now();
      votesRef.current = {};

      setRoundIdx(idx);
      setPhase('voting');
      setTimeLeft(VOTE_SECONDS);
      setVotes({});
      setWinnerIds([]);

      for (const p of room.players) {
        if (!p.isBot) {
          onSendPhoneState(
            {
              gameId: 'most-likely',
              round: idx + 1,
              totalRounds: prompts.length,
              prompt: prompts[idx],
              phase: 'voting',
              candidates,
              selectedPlayerId: null,
            },
            p.id,
          );
        }
      }

      // Bots pick a favored crowd favorite ~65% of the time so rounds feel lively
      const botFav =
        room.players[Math.floor(Math.random() * room.players.length)];
      room.players
        .filter((p) => p.isBot)
        .forEach((bot) => {
          const delay = 1400 + Math.random() * 4200;
          schedule(() => {
            const pick =
              Math.random() < 0.68
                ? botFav.id
                : room.players[Math.floor(Math.random() * room.players.length)].id;
            recordVote(bot.id, pick);
          }, delay);
        });

      tickInterval = setInterval(() => {
        const rem = Math.max(
          0,
          VOTE_SECONDS - (performance.now() - roundStartRef.current) / 1000,
        );
        setTimeLeft(rem);
        if (rem <= 0) revealRound();
      }, 90);
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'most-likely') return;
      recordVote(playerId, (input as MostLikelyInput).targetPlayerId);
    });

    startRound(0);

    return () => {
      clearTimers();
      unsub();
    };
  }, [candidates, prompts, room.players, onFinishRound, onSendPhoneState, subscribeInputs]);

  const currentPrompt = prompts[roundIdx];
  const progressPct = Math.max(0, Math.min(100, (timeLeft / VOTE_SECONDS) * 100));

  const tallyMap = Object.fromEntries(room.players.map((p) => [p.id, 0]));
  for (const targetId of Object.values(votes)) {
    if (tallyMap[targetId] !== undefined) tallyMap[targetId] += 1;
  }

  return (
    <div className="min-h-screen bg-[#F4F3E8] bg-dots flex flex-col p-4 sm:p-6 select-none">
      {/* Top Bar */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <span className="neo-pill px-3.5 py-1 bg-[#A855F7] text-white text-sm">
            🗣️ Most Likely To
          </span>
          <span className="neo-pill px-3.5 py-1 bg-white text-sm">
            Round {roundIdx + 1} / {prompts.length}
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
            className="h-full transition-all duration-75 bg-[#A855F7]"
            style={{ width: `${phase === 'reveal' ? 0 : progressPct}%` }}
          />
        </div>
      </div>

      {/* Main Prompt Card */}
      <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center gap-6">
        <div className="neo-card p-7 sm:p-10 bg-white text-center animate-pop">
          <div className="neo-pill px-3 py-1 bg-[#FFD84D] text-xs mb-3">
            {phase === 'voting' ? 'VOTE SECRETLY ON YOUR PHONE!' : 'THE GROUP HAS SPOKEN!'}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold leading-tight">
            {currentPrompt}
          </h1>
        </div>

        {/* Player Cards / Reveal Vote Bars */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {room.players.map((p) => {
            const hasVoted = Boolean(votes[p.id]);
            const voteCount = tallyMap[p.id] ?? 0;
            const isWinner = phase === 'reveal' && winnerIds.includes(p.id);

            return (
              <div
                key={p.id}
                className={`neo-card-sm p-4 flex flex-col items-center text-center gap-2 transition ${
                  isWinner
                    ? 'bg-[#B8F83B] scale-105 ring-4 ring-[#141413]'
                    : 'bg-white'
                }`}
              >
                <div className="relative">
                  <Avatar
                    color={p.color}
                    accessory={p.accessory}
                    size={54}
                    isBot={p.isBot}
                  />
                  {isWinner && (
                    <Crown className="w-6 h-6 text-amber-500 fill-amber-400 absolute -top-3 -right-2" />
                  )}
                </div>

                <div className="font-display text-xl font-bold truncate w-full">
                  {p.name}
                </div>

                {phase === 'voting' ? (
                  <span
                    className={`neo-pill px-2.5 py-0.5 text-xs ${
                      hasVoted ? 'bg-[#B8F83B]' : 'bg-[#F4F3E8] text-neutral-500'
                    }`}
                  >
                    {hasVoted ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Voted
                      </>
                    ) : (
                      'Thinking...'
                    )}
                  </span>
                ) : (
                  <div className="space-y-1">
                    <span className="neo-pill px-3 py-0.5 bg-white text-sm font-display">
                      {voteCount} {voteCount === 1 ? 'vote' : 'votes'}
                    </span>
                    <div className="text-xs font-extrabold text-neutral-700">
                      Total: {scores[p.id] ?? 0} pts
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
