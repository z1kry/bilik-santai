import { useEffect, useRef, useState } from 'react';
import { Home } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

const TOTAL_ROUNDS = 5;
const FAKE_PROMPTS = [
  'WAIT FOR IT...',
  'NOT YET!!',
  'HOLD STILL!',
  'DON’T TAP!!',
  'ALMOST... NO!',
  'BANANA!! 🍌',
];

type SubPhase = 'ready' | 'waiting' | 'fakeout' | 'go' | 'summary';

interface PlayerRoundRecord {
  status: 'idle' | 'foul' | 'hit';
  reactionMs?: number;
  pointsEarned: number;
}

export function DontFlinchHost({
  room,
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const [roundNum, setRoundNum] = useState(1);
  const [subPhase, setSubPhase] = useState<SubPhase>('ready');
  const [bannerText, setBannerText] = useState('HANDS ON YOUR PHONE...');
  const [records, setRecords] = useState<Record<string, PlayerRoundRecord>>({});
  const [totals, setTotals] = useState<Record<string, number>>(() =>
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );

  const subPhaseRef = useRef<SubPhase>('ready');
  const roundNumRef = useRef(1);
  const goTimeRef = useRef<number>(0);
  const recordsRef = useRef<Record<string, PlayerRoundRecord>>({});
  const totalsRef = useRef<Record<string, number>>(
    Object.fromEntries(room.players.map((p) => [p.id, 0])),
  );
  const bestReactionRef = useRef<Record<string, number>>({});
  const endedRef = useRef(false);

  const syncRecordsState = () => {
    setRecords({ ...recordsRef.current });
  };

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const schedule = (fn: () => void, ms: number) => {
      const id = setTimeout(fn, ms);
      timers.push(id);
      return id;
    };
    const clearAllTimers = () => {
      while (timers.length) clearTimeout(timers.pop());
    };

    const finishSubRound = () => {
      if (subPhaseRef.current === 'summary') return;
      clearAllTimers();
      subPhaseRef.current = 'summary';
      setSubPhase('summary');

      // Rank clean hits by fastest reactionMs
      const hits = room.players
        .map((p) => ({
          playerId: p.id,
          rec: recordsRef.current[p.id],
        }))
        .filter((x) => x.rec?.status === 'hit' && x.rec.reactionMs !== undefined)
        .sort((a, b) => (a.rec.reactionMs ?? 9999) - (b.rec.reactionMs ?? 9999));

      const rewardLadder = [120, 90, 65, 50, 40, 35, 30, 25];
      hits.forEach((h, idx) => {
        const pts = rewardLadder[idx] ?? 25;
        recordsRef.current[h.playerId].pointsEarned = pts;
        totalsRef.current[h.playerId] = (totalsRef.current[h.playerId] ?? 0) + pts;

        const prevBest = bestReactionRef.current[h.playerId];
        if (
          h.rec.reactionMs !== undefined &&
          (prevBest === undefined || h.rec.reactionMs < prevBest)
        ) {
          bestReactionRef.current[h.playerId] = h.rec.reactionMs;
        }
      });

      syncRecordsState();
      setTotals({ ...totalsRef.current });
      setBannerText(
        hits.length > 0
          ? `${room.players.find((p) => p.id === hits[0].playerId)?.name} wins Round ${roundNumRef.current} (${hits[0].rec.reactionMs}ms)!`
          : 'Nobody scored this round!',
      );

      onSendPhoneState({
        gameId: 'dont-flinch',
        round: roundNumRef.current,
        totalRounds: TOTAL_ROUNDS,
        status: 'done',
        message: 'Check the TV for standings!',
        canTap: false,
      });

      schedule(() => {
        if (roundNumRef.current >= TOTAL_ROUNDS) {
          if (endedRef.current) return;
          endedRef.current = true;
          sfx.victory();

          const sorted = [...room.players].sort(
            (a, b) => (totalsRef.current[b.id] ?? 0) - (totalsRef.current[a.id] ?? 0),
          );
          const scores: Record<string, { points: number; badge?: string }> = {};
          for (const p of room.players) {
            const best = bestReactionRef.current[p.id];
            scores[p.id] = {
              points: totalsRef.current[p.id] ?? 0,
              badge: best !== undefined ? `Best: ${best}ms` : 'Trigger Happy',
            };
          }
          onFinishRound({
            gameId: 'dont-flinch',
            headline: `${sorted[0]?.name ?? 'Winner'} has lightning reflexes!`,
            scores,
          });
        } else {
          startRound(roundNumRef.current + 1);
        }
      }, 2800);
    };

    const handlePlayerTap = (playerId: string, nowTs = performance.now()) => {
      const rec = recordsRef.current[playerId];
      if (!rec || rec.status !== 'idle') return;
      const phase = subPhaseRef.current;

      if (phase === 'waiting' || phase === 'fakeout') {
        rec.status = 'foul';
        rec.pointsEarned = 0;
        sfx.foul();
        syncRecordsState();

        const player = room.players.find((p) => p.id === playerId);
        if (player && !player.isBot) {
          onSendPhoneState(
            {
              gameId: 'dont-flinch',
              round: roundNumRef.current,
              totalRounds: TOTAL_ROUNDS,
              status: 'foul',
              message: 'Too early! You flinched!',
              subMessage: 'Sit tight for the next round.',
              canTap: false,
              vibrate: 120,
            },
            playerId,
          );
        }

        // If every single player fouled, wrap up early
        const anyLeft = room.players.some(
          (p) => recordsRef.current[p.id]?.status === 'idle',
        );
        if (!anyLeft) {
          schedule(finishSubRound, 800);
        }
        return;
      }

      if (phase === 'go') {
        const reactionMs = Math.max(45, Math.round(nowTs - goTimeRef.current));
        rec.status = 'hit';
        rec.reactionMs = reactionMs;
        sfx.correct();
        syncRecordsState();

        const player = room.players.find((p) => p.id === playerId);
        if (player && !player.isBot) {
          onSendPhoneState(
            {
              gameId: 'dont-flinch',
              round: roundNumRef.current,
              totalRounds: TOTAL_ROUNDS,
              status: 'scored',
              message: 'Clean hit!',
              reactionMs,
              canTap: false,
              vibrate: 40,
            },
            playerId,
          );
        }

        const anyLeft = room.players.some(
          (p) => recordsRef.current[p.id]?.status === 'idle',
        );
        if (!anyLeft) {
          schedule(finishSubRound, 650);
        }
      }
    };

    const startRound = (num: number) => {
      clearAllTimers();
      roundNumRef.current = num;
      setRoundNum(num);
      subPhaseRef.current = 'ready';
      setSubPhase('ready');
      setBannerText(`ROUND ${num} OF ${TOTAL_ROUNDS} — HANDS READY!`);

      recordsRef.current = Object.fromEntries(
        room.players.map((p) => [
          p.id,
          { status: 'idle', pointsEarned: 0 } satisfies PlayerRoundRecord,
        ]),
      );
      syncRecordsState();

      onSendPhoneState({
        gameId: 'dont-flinch',
        round: num,
        totalRounds: TOTAL_ROUNDS,
        status: 'waiting',
        message: 'WAIT FOR GREEN GO! ON TV',
        subMessage: 'Do NOT tap on fake-outs!',
        canTap: false,
      });

      schedule(() => {
        subPhaseRef.current = 'waiting';
        setSubPhase('waiting');
        setBannerText('HOLD STEADY...');

        onSendPhoneState({
          gameId: 'dont-flinch',
          round: num,
          totalRounds: TOTAL_ROUNDS,
          status: 'waiting',
          message: 'DON’T FLINCH! WAIT FOR GO!',
          canTap: true,
        });

        const hasFakeOut = Math.random() < 0.65;
        const fakeDelay = 1100 + Math.random() * 1100;
        const goDelay = hasFakeOut
          ? fakeDelay + 1150 + Math.random() * 1400
          : 1500 + Math.random() * 2100;

        if (hasFakeOut) {
          schedule(() => {
            if (subPhaseRef.current !== 'waiting') return;
            subPhaseRef.current = 'fakeout';
            setSubPhase('fakeout');
            const bait =
              FAKE_PROMPTS[Math.floor(Math.random() * FAKE_PROMPTS.length)];
            setBannerText(bait);
            sfx.fakeOut();

            // Bots occasionally fall for the fake-out!
            room.players
              .filter((p) => p.isBot)
              .forEach((bot) => {
                if (Math.random() < 0.16) {
                  schedule(
                    () => handlePlayerTap(bot.id),
                    150 + Math.random() * 240,
                  );
                }
              });

            schedule(() => {
              if (subPhaseRef.current !== 'fakeout') return;
              subPhaseRef.current = 'waiting';
              setSubPhase('waiting');
              setBannerText('PHEW... KEEP WAITING...');
            }, 560);
          }, fakeDelay);
        }

        // Real GO signal!
        schedule(() => {
          if (subPhaseRef.current === 'summary') return;
          subPhaseRef.current = 'go';
          goTimeRef.current = performance.now();
          setSubPhase('go');
          setBannerText('GO!! TAP NOW!!');
          sfx.goSignal();

          // Schedule bot reactions
          room.players
            .filter((p) => p.isBot)
            .forEach((bot) => {
              const botMs = 230 + Math.random() * 340;
              schedule(() => {
                handlePlayerTap(bot.id, goTimeRef.current + botMs);
              }, botMs);
            });

          // Hard cap for round end
          schedule(finishSubRound, 2700);
        }, goDelay);
      }, 1150);
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'dont-flinch') return;
      handlePlayerTap(playerId);
    });

    startRound(1);

    return () => {
      clearAllTimers();
      unsub();
    };
  }, [room.players, onFinishRound, onSendPhoneState, subscribeInputs]);

  let stageBg = 'bg-[#FFFDF5]';
  if (subPhase === 'go') stageBg = 'bg-[#B8F83B]';
  else if (subPhase === 'fakeout') stageBg = 'bg-[#FF5D5D] text-white';
  else if (subPhase === 'summary') stageBg = 'bg-[#FFD84D]';

  return (
    <div
      className={`min-h-screen transition-colors duration-100 flex flex-col p-4 sm:p-6 select-none ${stageBg}`}
    >
      {/* Header */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="neo-pill px-3.5 py-1 bg-white text-[#141413] text-sm">
            ⚡ Don&apos;t Flinch!
          </span>
          <span className="neo-pill px-3.5 py-1 bg-[#141413] text-white text-sm">
            Round {roundNum} / {TOTAL_ROUNDS}
          </span>
        </div>

        <button
          type="button"
          onClick={onExitToLobby}
          className="neo-pill px-3.5 py-1 bg-white text-[#141413] text-xs cursor-pointer"
        >
          <Home className="w-3.5 h-3.5" />
          End Early
        </button>
      </div>

      {/* Center Signal Arena */}
      <div className="flex-1 flex flex-col items-center justify-center text-center my-6">
        <div
          key={`${roundNum}-${subPhase}-${bannerText}`}
          className="font-display text-5xl sm:text-8xl font-bold tracking-tight leading-none animate-pop max-w-4xl"
        >
          {bannerText}
        </div>
        <p
          className={`mt-4 text-base sm:text-xl font-extrabold ${
            subPhase === 'fakeout' ? 'text-white/90' : 'text-neutral-700'
          }`}
        >
          {subPhase === 'waiting' && 'Keep your thumb ready—only tap on bright GREEN GO!'}
          {subPhase === 'fakeout' && 'TRICK SIGNAL!!'}
          {subPhase === 'go' && 'FASTEST CLEAN TAP WINS THE ROUND!'}
          {subPhase === 'summary' && 'Next standoff coming up...'}
        </p>
      </div>

      {/* Live Player Status Strip */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-2 sm:grid-cols-4 gap-3">
        {room.players.map((p) => {
          const rec = records[p.id];
          const status = rec?.status ?? 'idle';
          return (
            <div
              key={p.id}
              className={`neo-card-sm p-3 flex items-center justify-between gap-2 transition ${
                status === 'foul'
                  ? 'bg-[#FF5D5D] text-white'
                  : status === 'hit'
                    ? 'bg-white ring-4 ring-[#141413]'
                    : 'bg-white/95 text-[#141413]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Avatar
                  color={p.color}
                  accessory={p.accessory}
                  size={40}
                  isBot={p.isBot}
                />
                <div className="min-w-0">
                  <div className="font-bold text-sm truncate">{p.name}</div>
                  <div className="text-xs font-extrabold opacity-80">
                    {totals[p.id] ?? 0} pts
                  </div>
                </div>
              </div>

              <div className="text-right shrink-0">
                {status === 'foul' && (
                  <span className="font-display text-sm font-bold">FOUL ❌</span>
                )}
                {status === 'hit' && (
                  <div>
                    <div className="font-display text-base font-bold text-green-700">
                      {rec.reactionMs}ms
                    </div>
                    {rec.pointsEarned > 0 && (
                      <div className="text-[11px] font-extrabold text-green-800">
                        +{rec.pointsEarned}
                      </div>
                    )}
                  </div>
                )}
                {status === 'idle' && (
                  <span className="text-xs font-bold opacity-55">READY</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
