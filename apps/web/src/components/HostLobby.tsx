import { useEffect, useState } from 'react';
import {
  Bot,
  Crown,
  Gamepad2,
  Maximize2,
  Play,
  Trash2,
  Users,
  Vote,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_CATEGORIES,
  GAMES_BY_ID,
  MAX_PLAYERS_PER_ROOM,
  type GameCategory,
  type GameId,
  type ReactionEvent,
  type RoomState,
} from '@bilik-santai/shared';
import { Avatar } from './Avatar';
import { QrCard } from './QrCard';
import { sfx } from '../lib/sfx';

interface HostLobbyProps {
  room: RoomState;
  reactions: ReactionEvent[];
  onSelectGame: (gameId: GameId) => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartVoting: () => void;
  onCancelVoting: () => void;
  onStartGame: () => void;
  onCloseRoom: () => void;
}

export function HostLobby({
  room,
  reactions,
  onSelectGame,
  onAddBot,
  onRemovePlayer,
  onStartVoting,
  onCancelVoting,
  onStartGame,
  onCloseRoom,
}: HostLobbyProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerCategory, setPickerCategory] = useState<'all' | GameCategory>('all');
  const [sfxOn, setSfxOn] = useState(sfx.isEnabled());
  const [voteSecondsLeft, setVoteSecondsLeft] = useState(0);

  const pickerGames =
    pickerCategory === 'all'
      ? GAME_CATALOG
      : GAME_CATALOG.filter((g) => g.category === pickerCategory);

  const selectedGame = GAMES_BY_ID[room.selectedGameId];
  const canStart = room.players.length >= selectedGame.minPlayers;
  const hasHumanPlayers = room.players.some((p) => !p.isBot && p.connected);

  useEffect(() => {
    if (!room.voting?.active) {
      setVoteSecondsLeft(0);
      return;
    }
    const update = () => {
      const rem = Math.max(
        0,
        Math.ceil(((room.voting?.endsAt ?? 0) - Date.now()) / 1000),
      );
      setVoteSecondsLeft(rem);
    };
    update();
    const timer = setInterval(update, 250);
    return () => clearInterval(timer);
  }, [room.voting?.active, room.voting?.endsAt]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const sortedByScore = [...room.players].sort((a, b) => b.score - a.score);
  const topScorerId =
    sortedByScore[0] && sortedByScore[0].score > 0 ? sortedByScore[0].id : null;

  return (
    <div className="min-h-screen bg-[#EEF6FF] bg-dots flex flex-col relative overflow-hidden">
      {/* Floating lobby reactions */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {reactions.map((r, idx) => (
          <div
            key={r.id}
            className="animate-reaction absolute bottom-16 flex items-center gap-1.5 neo-pill px-3 py-1 bg-white shadow-[3px_3px_0_#0F172A]"
            style={{
              left: `${12 + ((idx * 19 + r.playerName.length * 11) % 76)}%`,
            }}
          >
            <span className="text-2xl">{r.emoji}</span>
            <span className="text-xs font-extrabold">{r.playerName}</span>
          </div>
        ))}
      </div>

      {/* Host Top Bar */}
      <header className="bg-[#EEF6FF]/95 border-b-[3px] border-[#0F172A] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FF7A1A] border-[2.5px] border-[#0F172A] flex items-center justify-center">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <span className="font-display text-xl sm:text-2xl font-bold">
              BilikSantai
            </span>
            <span className="neo-pill px-2.5 py-0.5 bg-[#FFC83D] text-xs hidden sm:inline-flex">
              HOST ROOM #{room.code}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSfxOn(sfx.toggle())}
              className="neo-pill px-3 py-1.5 bg-white text-xs cursor-pointer hover:bg-neutral-50"
            >
              {sfxOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-neutral-400" />}
              <span className="hidden sm:inline">{sfxOn ? 'SFX' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="neo-pill px-3 py-1.5 bg-white text-xs cursor-pointer hover:bg-neutral-50"
            >
              <Maximize2 className="w-4 h-4" />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>
            <button
              type="button"
              onClick={onCloseRoom}
              className="neo-pill px-3 py-1.5 bg-[#FF5D5D] text-white text-xs cursor-pointer hover:brightness-95"
            >
              <X className="w-4 h-4" />
              Close Room
            </button>
          </div>
        </div>
      </header>

      {/* Main Lobby Grid */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Selected Game & Rules */}
        <section className="lg:col-span-7 space-y-5">
          <div className="neo-card p-6 bg-white">
            <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3.5">
                <div
                  className="w-16 h-16 rounded-2xl border-[3px] border-[#0F172A] shadow-[3px_3px_0_#0F172A] flex items-center justify-center text-4xl shrink-0"
                  style={{ backgroundColor: selectedGame.accentColor }}
                >
                  {selectedGame.emoji}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="neo-pill px-2.5 py-0.5 bg-[#EEF6FF] text-xs">
                      {selectedGame.controllerLabel}
                    </span>
                    <span className="neo-pill px-2.5 py-0.5 bg-white text-xs">
                      {selectedGame.minPlayers}–{selectedGame.maxPlayers} players ·{' '}
                      {selectedGame.durationLabel}
                    </span>
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
                    {selectedGame.name}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sfx.pop();
                    setPickerOpen(true);
                  }}
                  className="neo-btn px-4 py-2 text-sm bg-white"
                >
                  Switch Game
                </button>
                <button
                  type="button"
                  disabled={!hasHumanPlayers}
                  onClick={() => {
                    sfx.pop();
                    onStartVoting();
                  }}
                  title={
                    hasHumanPlayers
                      ? 'Let connected phones vote for the next game'
                      : 'Need at least 1 phone player to vote'
                  }
                  className="neo-btn px-4 py-2 text-sm bg-[#00D4FF] text-[#0F172A]"
                >
                  <Vote className="w-4 h-4" />
                  Phone Vote
                </button>
              </div>
            </div>

            <p className="text-base font-semibold text-neutral-700 mb-5">
              {selectedGame.tagline}
            </p>

            {/* Quick Rules */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border-2 border-[#0F172A] bg-[#EEF6FF] p-3.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 mb-1">
                  Goal
                </div>
                <p className="text-xs font-bold leading-relaxed">
                  {selectedGame.rules.goal}
                </p>
              </div>
              <div className="rounded-xl border-2 border-[#0F172A] bg-[#F8FBFF] p-3.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 mb-1">
                  Controls
                </div>
                <p className="text-xs font-bold leading-relaxed">
                  {selectedGame.rules.howToPlay}
                </p>
              </div>
              <div className="rounded-xl border-2 border-[#0F172A] bg-[#EEF6FF] p-3.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 mb-1">
                  How to Win
                </div>
                <p className="text-xs font-bold leading-relaxed">
                  {selectedGame.rules.howToWin}
                </p>
              </div>
            </div>
          </div>

          {/* Phone Voting Live Panel (when active) */}
          {room.phase === 'voting' && room.voting && (
            <div className="neo-card p-5 bg-[#FFC83D] animate-pop">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                    <Vote className="w-6 h-6" />
                    Phone Voting Open!
                  </h2>
                  <p className="text-xs font-bold">
                    Tap your favorite game on your phone · {voteSecondsLeft}s left
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCancelVoting}
                  className="neo-btn px-3.5 py-1.5 text-xs bg-white"
                >
                  Cancel Vote
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {(room.voting.nominees?.length
                  ? room.voting.nominees.map((id) => GAMES_BY_ID[id])
                  : GAME_CATALOG.slice(0, 3)
                ).map((g) => {
                  const votes = room.voting?.tallies[g.id] ?? 0;
                  return (
                    <div
                      key={g.id}
                      className="neo-card-sm p-3.5 bg-white flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{g.emoji}</span>
                        <span className="font-display font-bold text-base">
                          {g.name}
                        </span>
                      </div>
                      <span className="neo-pill px-2.5 py-0.5 bg-[#FF7A1A] text-sm">
                        {votes}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Start Round CTA */}
          <div className="neo-card p-5 bg-[#0F172A] text-white flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <div className="font-display text-2xl font-bold">
                {canStart
                  ? `Ready with ${room.players.length} players!`
                  : `Need at least ${selectedGame.minPlayers} players`}
              </div>
              <p className="text-xs text-white/75 font-semibold">
                {canStart
                  ? 'Hit Start Round whenever everyone has picked their avatar.'
                  : 'Scan the QR code on phones, or click “Add Bot” to test right away.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!canStart || room.phase === 'voting'}
              onClick={() => {
                sfx.pop();
                onStartGame();
              }}
              className="neo-btn px-8 py-3.5 text-xl bg-[#FF7A1A] hover:bg-[#ff6a00] text-[#0F172A] shrink-0 w-full sm:w-auto"
            >
              <Play className="w-5 h-5 fill-current" />
              Start Round
            </button>
          </div>
        </section>

        {/* Right: QR Join Card + Player Roster */}
        <section className="lg:col-span-5 space-y-5">
          <QrCard code={room.code} />

          <div className="neo-card p-5 bg-white">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5" />
                <h2 className="font-display text-2xl font-bold">
                  Players ({room.players.length} / {MAX_PLAYERS_PER_ROOM})
                </h2>
              </div>

              <button
                type="button"
                disabled={room.players.length >= MAX_PLAYERS_PER_ROOM}
                onClick={() => {
                  sfx.join();
                  onAddBot();
                }}
                className="neo-btn px-3.5 py-1.5 text-xs bg-[#EEF6FF] hover:bg-[#FF7A1A]"
              >
                <Bot className="w-4 h-4" />
                + Add Bot
              </button>
            </div>

            {room.players.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-neutral-300 p-8 text-center">
                <p className="font-display text-lg font-bold text-neutral-700 mb-1">
                  Waiting for players...
                </p>
                <p className="text-xs font-semibold text-neutral-500">
                  Scan the QR code above with a phone, open another browser tab, or add a Bot!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className={`rounded-2xl border-[2.5px] border-[#0F172A] p-2.5 flex items-center justify-between gap-2 transition ${
                      p.connected ? 'bg-[#F8FBFF]' : 'bg-neutral-100 opacity-65'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        color={p.color}
                        accessory={p.accessory}
                        size={42}
                        isBot={p.isBot}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-bold text-sm truncate">
                            {p.name}
                          </span>
                          {topScorerId === p.id && (
                            <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0 fill-amber-400" />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-500">
                          <span
                            className={`inline-block w-2 h-2 rounded-full ${
                              p.connected ? 'bg-green-500' : 'bg-amber-400'
                            }`}
                          />
                          <span>
                            {p.isBot
                              ? 'BOT'
                              : p.connected
                                ? 'READY'
                                : 'RECONNECTING'}
                          </span>
                          {p.score > 0 && (
                            <span className="text-[#0F172A]">
                              · {p.score} pts
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemovePlayer(p.id)}
                      className="p-1.5 rounded-lg hover:bg-red-100 text-neutral-400 hover:text-red-600 transition cursor-pointer"
                      title={`Remove ${p.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Switch Game Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="neo-card w-full max-w-2xl p-6 bg-[#F8FBFF] animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-2xl font-bold">
                Choose a Game ({GAME_CATALOG.length})
              </h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="w-9 h-9 rounded-full border-2 border-[#0F172A] bg-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              {GAME_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setPickerCategory(cat.id)}
                  className={`neo-pill px-3 py-1 text-xs cursor-pointer ${
                    pickerCategory === cat.id ? 'bg-[#FF7A1A]' : 'bg-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[60vh] overflow-y-auto pr-1">
              {pickerGames.map((g) => {
                const isSelected = g.id === room.selectedGameId;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      sfx.pop();
                      onSelectGame(g.id);
                      setPickerOpen(false);
                    }}
                    className={`text-left rounded-2xl border-[3px] border-[#0F172A] p-4 transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#FF7A1A] shadow-[4px_4px_0_#0F172A]'
                        : 'bg-white hover:bg-[#EEF6FF] shadow-[3px_3px_0_#0F172A]'
                    }`}
                  >
                    <div className="text-3xl mb-2">{g.emoji}</div>
                    <div className="font-display text-xl font-bold mb-1">
                      {g.name}
                    </div>
                    <p className="text-xs font-semibold text-neutral-700 mb-3">
                      {g.tagline}
                    </p>
                    <span className="neo-pill px-2 py-0.5 bg-white text-[11px]">
                      {g.controllerLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
