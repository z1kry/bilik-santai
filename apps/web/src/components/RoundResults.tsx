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
    <div className="min-h-screen bg-[#EEF6FF] bg-dots flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-4xl space-y-6 animate-pop">
        {/* Winner Headline */}
        <div className="neo-card p-6 sm:p-8 bg-[#FF7A1A] text-center">
          <div className="neo-pill px-3 py-1 bg-white text-xs mb-3">
            {game.emoji} {game.name} · Round #{room.roundNumber} Complete
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold mb-2">
            {results.headline}
          </h1>
          {winner && (
            <div className="mt-4 inline-flex items-center gap-3 neo-card-sm px-5 py-3 bg-white">
              <Avatar
                color={winner.color}
                accessory={winner.accessory}
                size={54}
                isBot={winner.isBot}
              />
              <div className="text-left">
                <div className="flex items-center gap-1.5 font-display text-2xl font-bold">
                  <Crown className="w-5 h-5 text-amber-500 fill-amber-400" />
                  {winner.name}
                </div>
                <div className="text-xs font-extrabold text-neutral-600">
                  +{winner.roundPoints} pts this round
                  {winner.badge ? ` · ${winner.badge}` : ''}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Round Standings + Session Leaderboard */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="neo-card p-5 bg-white">
            <h2 className="font-display text-2xl font-bold mb-3">
              Round Results
            </h2>
            <div className="space-y-2.5">
              {results.entries.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className="rounded-xl border-2 border-[#0F172A] px-3 py-2 flex items-center justify-between gap-2 bg-[#F8FBFF]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-display text-lg font-bold w-6 text-center">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </span>
                    <Avatar
                      color={entry.color}
                      accessory={entry.accessory}
                      size={36}
                      isBot={entry.isBot}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{entry.name}</div>
                      {entry.badge && (
                        <div className="text-[11px] font-bold text-neutral-500">
                          {entry.badge}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="neo-pill px-2.5 py-0.5 bg-[#FF7A1A] text-xs shrink-0">
                    +{entry.roundPoints}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="neo-card p-5 bg-white">
            <h2 className="font-display text-2xl font-bold mb-3 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              Session Leaderboard
            </h2>
            <div className="space-y-2.5">
              {sessionBoard.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className={`rounded-xl border-2 border-[#0F172A] px-3 py-2 flex items-center justify-between gap-2 ${
                    idx === 0 ? 'bg-[#FFC83D]/40' : 'bg-[#EEF6FF]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-display text-base font-bold w-6 text-center">
                      #{idx + 1}
                    </span>
                    <Avatar
                      color={entry.color}
                      accessory={entry.accessory}
                      size={34}
                      isBot={entry.isBot}
                    />
                    <span className="font-bold text-sm truncate">{entry.name}</span>
                  </div>
                  <span className="font-display text-lg font-bold shrink-0">
                    {entry.totalScore} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              sfx.pop();
              onPlayAgain();
            }}
            className="neo-btn px-7 py-3.5 text-lg bg-[#FF7A1A] hover:bg-[#ff6a00]"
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
              className="neo-btn px-6 py-3.5 text-lg bg-[#00D4FF]"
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
            className="neo-btn px-6 py-3.5 text-lg bg-white"
          >
            <Home className="w-5 h-5" />
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
