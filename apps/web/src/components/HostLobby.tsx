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
  const [pickerCategory, setPickerCategory] = useState<'all' | GameCategory>(
    'all',
  );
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
    <div className="min-h-screen bg-lounge text-slate-50 flex flex-col relative overflow-hidden">
      {/* Floating Lobby Reactions */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {reactions.map((r, idx) => (
          <div
            key={r.id}
            className="animate-reaction absolute bottom-16 flex items-center gap-1.5 lounge-pill px-3.5 py-1.5 bg-[#192044]/95 border-white/25 text-white shadow-xl"
            style={{
              left: `${12 + ((idx * 19 + r.playerName.length * 11) % 76)}%`,
            }}
          >
            <span className="text-2xl">{r.emoji}</span>
            <span className="text-xs font-extrabold">{r.playerName}</span>
          </div>
        ))}
      </div>

      {/* Host Frosted Top Bar */}
      <header className="bg-[#0C0F22]/85 backdrop-blur-xl border-b border-white/10 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#34D399] to-[#38BDF8] shadow-[0_0_16px_rgba(52,211,153,0.4)] flex items-center justify-center">
              <Gamepad2 className="w-5 h-5 text-[#06281E]" />
            </div>
            <span className="font-display text-xl sm:text-2xl font-bold text-white">
              BilikSantai
            </span>
            <span className="lounge-pill px-3 py-0.5 bg-[#34D399]/15 border-[#34D399]/35 text-[#34D399] text-xs hidden sm:inline-flex">
              HOST ROOM #{room.code}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSfxOn(sfx.toggle())}
              className="lounge-pill px-3 py-1.5 bg-white/8 hover:bg-white/15 text-slate-200 text-xs cursor-pointer transition"
            >
              {sfxOn ? (
                <Volume2 className="w-4 h-4 text-[#34D399]" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
              <span className="hidden sm:inline">{sfxOn ? 'SFX' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="lounge-pill px-3 py-1.5 bg-white/8 hover:bg-white/15 text-slate-200 text-xs cursor-pointer transition"
            >
              <Maximize2 className="w-4 h-4" />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>
            <button
              type="button"
              onClick={onCloseRoom}
              className="lounge-btn lounge-btn-danger px-3.5 py-1.5 text-xs"
            >
              <X className="w-4 h-4" />
              Close Room
            </button>
          </div>
        </div>
      </header>

      {/* Main Lobby Console Grid */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Selected Game Stage & Start CTA */}
        <section className="lg:col-span-7 space-y-5">
          <div className="lounge-card p-6 relative overflow-hidden">
            {/* Ambient game glow */}
            <div
              className="absolute -top-16 -left-12 w-56 h-56 rounded-full blur-3xl opacity-20 pointer-events-none"
              style={{ backgroundColor: selectedGame.accentColor }}
            />

            <div className="relative flex flex-wrap items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-4">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center text-4xl shrink-0 shadow-lg"
                  style={{
                    backgroundColor: selectedGame.accentColor,
                    boxShadow: `0 10px 24px -6px ${selectedGame.accentColor}`,
                  }}
                >
                  {selectedGame.emoji}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span className="lounge-pill px-2.5 py-0.5 bg-white/10 text-xs text-[#34D399]">
                      {selectedGame.controllerLabel}
                    </span>
                    <span className="lounge-pill px-2.5 py-0.5 bg-white/6 text-xs text-slate-300">
                      {selectedGame.minPlayers}–{selectedGame.maxPlayers} players ·{' '}
                      {selectedGame.durationLabel}
                    </span>
                  </div>
                  <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-white">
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
                  className="lounge-btn lounge-btn-glass px-4 py-2 text-sm"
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
                  className="lounge-btn lounge-btn-sky px-4 py-2 text-sm"
                >
                  <Vote className="w-4 h-4" />
                  Phone Vote
                </button>
              </div>
            </div>

            <p className="relative text-base font-medium text-slate-300 mb-5">
              {selectedGame.tagline}
            </p>

            {/* Quick Rules */}
            <div className="relative grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="lounge-card-sm p-3.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#34D399] mb-1">
                  Goal
                </div>
                <p className="text-xs font-semibold text-slate-200 leading-relaxed">
                  {selectedGame.rules.goal}
                </p>
              </div>
              <div className="lounge-card-sm p-3.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#38BDF8] mb-1">
                  Controls
                </div>
                <p className="text-xs font-semibold text-slate-200 leading-relaxed">
                  {selectedGame.rules.howToPlay}
                </p>
              </div>
              <div className="lounge-card-sm p-3.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15] mb-1">
                  How to Win
                </div>
                <p className="text-xs font-semibold text-slate-200 leading-relaxed">
                  {selectedGame.rules.howToWin}
                </p>
              </div>
            </div>
          </div>

          {/* Phone Voting Live Panel */}
          {room.phase === 'voting' && room.voting && (
            <div className="lounge-card p-5 border-[#FACC15]/40 bg-[#FACC15]/10 animate-pop">
              <div className="flex items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#FACC15] flex items-center gap-2">
                    <Vote className="w-6 h-6" />
                    Phone Voting Open!
                  </h2>
                  <p className="text-xs font-bold text-slate-200">
                    Tap your favorite game on your phone · {voteSecondsLeft}s left
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCancelVoting}
                  className="lounge-btn lounge-btn-glass px-3.5 py-1.5 text-xs"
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
                      className="lounge-card-sm p-3.5 bg-[#0F1532]/80 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-2xl">{g.emoji}</span>
                        <span className="font-display font-bold text-base text-white truncate">
                          {g.name}
                        </span>
                      </div>
                      <span className="lounge-pill px-2.5 py-0.5 bg-[#34D399] text-[#052E1E] border-[#34D399] text-sm">
                        {votes}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Start Round Command Deck */}
          <div className="lounge-card p-5 border-[#34D399]/30 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <div className="font-display text-2xl font-bold text-white">
                {canStart
                  ? `Ready with ${room.players.length} players!`
                  : `Need at least ${selectedGame.minPlayers} players`}
              </div>
              <p className="text-xs text-slate-400 font-semibold mt-0.5">
                {canStart
                  ? 'Hit Start Round whenever everyone has picked their avatar.'
                  : 'Scan the QR code on phones, or click “+ Add Bot” to play right away.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!canStart || room.phase === 'voting'}
              onClick={() => {
                sfx.pop();
                onStartGame();
              }}
              className="lounge-btn lounge-btn-mint px-8 py-3.5 text-xl shrink-0 w-full sm:w-auto"
            >
              <Play className="w-5 h-5 fill-current" />
              Start Round
            </button>
          </div>
        </section>

        {/* Right: QR Pod + Player Lounge Roster */}
        <section className="lg:col-span-5 space-y-5">
          <QrCard code={room.code} />

          <div className="lounge-card p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#34D399]" />
                <h2 className="font-display text-2xl font-bold text-white">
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
                className="lounge-btn lounge-btn-glass px-3.5 py-1.5 text-xs"
              >
                <Bot className="w-4 h-4 text-[#38BDF8]" />
                + Add Bot
              </button>
            </div>

            {room.players.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-white/3 p-8 text-center">
                <p className="font-display text-lg font-bold text-slate-200 mb-1">
                  Waiting for players...
                </p>
                <p className="text-xs font-semibold text-slate-400">
                  Scan the QR code above with a phone, open another browser tab,
                  or add a Bot!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className={`lounge-card-sm p-2.5 flex items-center justify-between gap-2 transition ${
                      p.connected ? 'bg-white/7' : 'bg-white/3 opacity-55'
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
                          <span className="font-bold text-sm text-white truncate">
                            {p.name}
                          </span>
                          {topScorerId === p.id && (
                            <Crown className="w-3.5 h-3.5 text-[#FACC15] shrink-0 fill-[#FACC15]" />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                          <span
                            className={`inline-block w-2 h-2 rounded-full ${
                              p.connected
                                ? 'bg-[#34D399] shadow-[0_0_8px_#34D399]'
                                : 'bg-amber-400'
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
                            <span className="text-[#FACC15]">
                              · {p.score} pts
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemovePlayer(p.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition cursor-pointer"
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
          className="fixed inset-0 z-50 bg-[#050714]/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="lounge-card w-full max-w-3xl p-6 animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-2xl font-bold text-white">
                Choose a Game ({GAME_CATALOG.length})
              </h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              {GAME_CATEGORIES.map((cat) => {
                const active = pickerCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setPickerCategory(cat.id)}
                    className={`lounge-pill px-3.5 py-1 text-xs cursor-pointer transition ${
                      active
                        ? 'bg-[#34D399] text-[#052E1E] border-[#34D399]'
                        : 'bg-white/8 text-slate-300 hover:bg-white/14'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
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
                    className={`text-left rounded-2xl border p-4 transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#34D399]/18 border-[#34D399] shadow-[0_0_20px_rgba(52,211,153,0.22)]'
                        : 'bg-white/6 border-white/10 hover:bg-white/12 hover:border-white/25'
                    }`}
                  >
                    <div className="text-3xl mb-2">{g.emoji}</div>
                    <div className="font-display text-xl font-bold text-white mb-1">
                      {g.name}
                    </div>
                    <p className="text-xs font-medium text-slate-300 mb-3">
                      {g.tagline}
                    </p>
                    <span className="lounge-pill px-2.5 py-0.5 bg-white/10 text-slate-200 text-[11px]">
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
