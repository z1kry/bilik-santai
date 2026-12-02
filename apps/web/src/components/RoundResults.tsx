import { Crown, Home, RotateCcw, Trophy, Vote } from 'lucide-react';
import { GAMES_BY_ID, type RoomState } from '@bilik-santai/shared';
import { Avatar } from './Avatar';
import { sfx } from '../lib/sfx';

interface RoundResultsProps {
  room: RoomState;
  onPlayAgain: () => void;
  onVoteNext: () => void;
  onReturnLobby: () => void;
}

export function RoundResults({
  room,
  onPlayAgain,
  onVoteNext,
  onReturnLobby,
}: RoundResultsProps) {
  const results = room.lastResults;
  if (!results) return null;

  const game = GAMES_BY_ID[results.gameId];
  const winner = results.entries[0];
  const sessionBoard = [...results.entries].sort(
    (a, b) => b.totalScore - a.totalScore,
  );
  const hasHumans = room.players.some((p) => !p.isBot && p.connected);

  return (
    <div className="min-h-screen bg-lounge text-slate-50 flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl space-y-6 animate-pop">
        {/* Glowing Winner Spotlight */}
        <div className="lounge-card p-6 sm:p-8 text-center relative overflow-hidden border-[#34D399]/35">
          <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-96 h-48 rounded-full bg-[#34D399]/25 blur-3xl pointer-events-none" />

          <div className="relative lounge-pill px-3.5 py-1 bg-white/10 text-xs text-[#34D399] mb-3">
            {game.emoji} {game.name} · Round #{room.roundNumber} Complete
          </div>

          <h1 className="relative font-display text-3xl sm:text-5xl font-bold text-white mb-2">
            {results.headline}
          </h1>

          {winner && (
            <div className="relative mt-5 inline-flex items-center gap-3.5 lounge-card-sm px-5 py-3 bg-white/10 border-[#FACC15]/40">
              <Avatar
                color={winner.color}
                accessory={winner.accessory}
                size={54}
                isBot={winner.isBot}
              />
              <div className="text-left">
                <div className="flex items-center gap-1.5 font-display text-2xl font-bold text-white">
                  <Crown className="w-5 h-5 text-[#FACC15] fill-[#FACC15]" />
                  {winner.name}
                </div>
                <div className="text-xs font-extrabold text-[#34D399]">
                  +{winner.roundPoints} pts this round
                  {winner.badge ? ` · ${winner.badge}` : ''}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Round Standings + Session Leaderboard */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="lounge-card p-5">
            <h2 className="font-display text-2xl font-bold text-white mb-3.5">
              Round Results
            </h2>
            <div className="space-y-2.5">
              {results.entries.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className="lounge-card-sm px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-display text-lg font-bold w-6 text-center text-slate-300">
                      {idx === 0
                        ? '🥇'
                        : idx === 1
                          ? '🥈'
                          : idx === 2
                            ? '🥉'
                            : `#${idx + 1}`}
                    </span>
                    <Avatar
                      color={entry.color}
                      accessory={entry.accessory}
                      size={36}
                      isBot={entry.isBot}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white truncate">
                        {entry.name}
                      </div>
                      {entry.badge && (
                        <div className="text-[11px] font-bold text-slate-400">
                          {entry.badge}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="lounge-pill px-2.5 py-0.5 bg-[#34D399]/20 text-[#34D399] border-[#34D399]/35 text-xs shrink-0">
                    +{entry.roundPoints}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lounge-card p-5">
            <h2 className="font-display text-2xl font-bold text-white mb-3.5 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#FACC15]" />
              Session Leaderboard
            </h2>
            <div className="space-y-2.5">
              {sessionBoard.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className={`lounge-card-sm px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                    idx === 0
                      ? 'bg-[#FACC15]/12 border-[#FACC15]/35'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-display text-base font-bold w-6 text-center text-slate-300">
                      #{idx + 1}
                    </span>
                    <Avatar
                      color={entry.color}
                      accessory={entry.accessory}
                      size={34}
                      isBot={entry.isBot}
                    />
                    <span className="font-bold text-sm text-white truncate">
                      {entry.name}
                    </span>
                  </div>
                  <span className="font-display text-lg font-bold text-[#FACC15] shrink-0">
                    {entry.totalScore} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 3D Push-Down Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => {
              sfx.pop();
              onPlayAgain();
            }}
            className="lounge-btn lounge-btn-mint px-7 py-3.5 text-lg"
          >
            <RotateCcw className="w-5 h-5" />
            Play Again
          </button>

          {hasHumans && (
            <button
              type="button"
              onClick={() => {
                sfx.pop();
                onVoteNext();
              }}
              className="lounge-btn lounge-btn-sky px-6 py-3.5 text-lg"
            >
              <Vote className="w-5 h-5" />
              Vote Next Game
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              sfx.pop();
              onReturnLobby();
            }}
            className="lounge-btn lounge-btn-glass px-6 py-3.5 text-lg"
          >
            <Home className="w-5 h-5" />
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
