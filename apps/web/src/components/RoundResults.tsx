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
    <div className="min-h-screen bg-[#EEF6FF] bg-dots flex flex-col items-center justify-center p-4 sm:p-8 text-[#0F172A]">
      <div className="w-full max-w-4xl space-y-6 animate-pop">
        {/* Winner Headline */}
        <div className="neo-stage p-6 sm:p-8 bg-[#FF7A1A] text-[#0F172A] text-center">
          <div className="neo-pill px-3 py-1 bg-white text-[#0F172A] text-xs font-extrabold uppercase tracking-wider mb-3">
            {game.name} · Round {room.roundNumber} Complete
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold mb-4">
            {results.headline}
          </h1>
          {winner && (
            <div className="inline-flex items-center gap-3.5 rounded-xl border-2 border-[#0F172A] px-5 py-3 bg-white text-[#0F172A]">
              <Avatar
                color={winner.color}
                accessory={winner.accessory}
                size={52}
                isBot={winner.isBot}
              />
              <div className="text-left">
                <div className="flex items-center gap-1.5 font-display text-2xl font-bold">
                  <Crown
                    className="w-5 h-5 text-[#FF7A1A] fill-[#FF7A1A]"
                    aria-hidden="true"
                  />
                  <span>{winner.name}</span>
                </div>
                <div className="text-xs font-bold text-[#334155]">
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
            <h2 className="font-display text-2xl font-bold mb-3 text-[#0F172A]">
              Round Results
            </h2>
            <div className="divide-y divide-[#0F172A]/15">
              {results.entries.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-display text-sm font-bold w-7 h-7 rounded-md border border-[#0F172A] flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-[#FF7A1A] text-[#0F172A]'
                          : 'bg-[#EEF6FF] text-[#0F172A]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <Avatar
                      color={entry.color}
                      accessory={entry.accessory}
                      size={36}
                      isBot={entry.isBot}
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate text-[#0F172A]">
                        {entry.name}
                      </div>
                      {entry.badge && (
                        <div className="text-xs font-semibold text-[#334155]">
                          {entry.badge}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="neo-pill px-2.5 py-0.5 bg-[#EEF6FF] text-[#0F172A] text-xs shrink-0">
                    +{entry.roundPoints}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="neo-card p-5 bg-white">
            <h2 className="font-display text-2xl font-bold mb-3 flex items-center gap-2 text-[#0F172A]">
              <Trophy className="w-5 h-5 text-[#FF7A1A]" aria-hidden="true" />
              Session Leaderboard
            </h2>
            <div className="divide-y divide-[#0F172A]/15">
              {sessionBoard.map((entry, idx) => (
                <div
                  key={entry.playerId}
                  className={`py-2.5 px-2.5 first:pt-2.5 last:pb-2.5 flex items-center justify-between gap-2 ${
                    idx === 0 ? 'bg-[#FFC83D]/40 rounded-lg' : ''
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`font-display text-sm font-bold w-7 h-7 rounded-md border border-[#0F172A] flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-[#FF7A1A] text-[#0F172A]'
                          : 'bg-[#F8FBFF] text-[#0F172A]'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <Avatar
                      color={entry.color}
                      accessory={entry.accessory}
                      size={34}
                      isBot={entry.isBot}
                    />
                    <span className="font-bold text-sm truncate text-[#0F172A]">
                      {entry.name}
                    </span>
                  </div>
                  <span className="font-display text-lg font-bold shrink-0 text-[#0F172A]">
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
            className="neo-btn neo-btn-primary px-7 py-3.5 text-lg"
          >
            <RotateCcw className="w-5 h-5" aria-hidden="true" />
            Play Again
          </button>

          {hasHumans && (
            <button
              type="button"
              onClick={() => {
                sfx.pop();
                onVoteNext();
              }}
              className="neo-btn bg-[#00D4FF] hover:bg-[#00c4ec] text-[#0F172A] px-6 py-3.5 text-lg"
            >
              <Vote className="w-5 h-5" aria-hidden="true" />
              Vote Next Game
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              sfx.pop();
              onReturnLobby();
            }}
            className="neo-btn neo-btn-secondary px-6 py-3.5 text-lg"
          >
            <Home className="w-5 h-5" aria-hidden="true" />
            Back to Lobby
          </button>
        </div>
      </div>
    </div>
  );
}
