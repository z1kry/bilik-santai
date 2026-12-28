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
    if (!pickerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pickerOpen]);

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
    <div className="min-h-screen bg-[#EEF6FF] bg-dots flex flex-col relative overflow-x-hidden text-[#0F172A]">
      {/* Floating lobby reactions sent by connected players */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
        {reactions.map((r, idx) => (
          <div
            key={r.id}
            className="animate-reaction absolute bottom-16 flex items-center gap-1.5 rounded-lg border-2 border-[#0F172A] px-3 py-1 bg-white shadow-[3px_3px_0_#0F172A]"
            style={{
              left: `${12 + ((idx * 19 + r.playerName.length * 11) % 76)}%`,
            }}
          >
            <span className="text-2xl">{r.emoji}</span>
            <span className="text-xs font-extrabold text-[#0F172A]">{r.playerName}</span>
          </div>
        ))}
      </div>

      {/* Host Top Bar */}
      <header className="bg-[#EEF6FF]/95 border-b-2 border-[#0F172A] sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#FF7A1A] border-2 border-[#0F172A] flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5 text-[#0F172A]" aria-hidden="true" />
            </div>
            <span className="font-display text-xl sm:text-2xl font-bold truncate">
              BilikSantai
            </span>
            <span className="neo-pill px-2.5 py-0.5 bg-[#FFC83D] text-xs font-extrabold uppercase tracking-wider text-[#0F172A] hidden sm:inline-flex shrink-0">
              HOST ROOM #{room.code}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSfxOn(sfx.toggle())}
              aria-pressed={sfxOn}
              aria-label={sfxOn ? 'Mute sound effects' : 'Enable sound effects'}
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border-2 border-[#0F172A] bg-white hover:bg-[#F8FBFF] text-xs font-bold text-[#0F172A] transition"
            >
              {sfxOn ? (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#334155]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{sfxOn ? 'SFX' : 'Muted'}</span>
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label="Toggle fullscreen"
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border-2 border-[#0F172A] bg-white hover:bg-[#F8FBFF] text-xs font-bold text-[#0F172A] transition"
            >
              <Maximize2 className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>
            <button
              type="button"
              onClick={onCloseRoom}
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border-2 border-[#0F172A] bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold transition"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Close Room</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Lobby Grid */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Selected Game, Rules & Start Action */}
        <section className="lg:col-span-7 space-y-5">
          <div className="neo-card p-6 bg-white space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="neo-pill px-2.5 py-0.5 bg-[#EEF6FF] text-xs text-[#0F172A]">
                    {selectedGame.controllerLabel}
                  </span>
                  <span className="text-xs font-bold text-[#334155]">
                    {selectedGame.minPlayers}–{selectedGame.maxPlayers} players ·{' '}
                    {selectedGame.durationLabel}
                  </span>
                </div>
                <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight text-[#0F172A]">
                  {selectedGame.name}
                </h1>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    sfx.pop();
                    setPickerOpen(true);
                  }}
                  className="neo-btn neo-btn-secondary px-4 py-2 text-sm"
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
                  className="neo-btn bg-[#00D4FF] hover:bg-[#00c4ec] text-[#0F172A] px-4 py-2 text-sm"
                >
                  <Vote className="w-4 h-4" aria-hidden="true" />
                  Phone Vote
                </button>
              </div>
            </div>

            <p className="text-base font-medium text-[#334155]">
              {selectedGame.tagline}
            </p>

            {/* Flat Divided Rules Strip (no nested inner boxes) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 border-t-2 border-[#0F172A]/15 pt-5">
              <div>
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#334155] mb-1">
                  Goal
                </h2>
                <p className="text-sm font-medium text-[#334155] leading-relaxed">
                  {selectedGame.rules.goal}
                </p>
              </div>
              <div>
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#334155] mb-1">
                  Controls
                </h2>
                <p className="text-sm font-medium text-[#334155] leading-relaxed">
                  {selectedGame.rules.howToPlay}
                </p>
              </div>
              <div>
                <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-[#334155] mb-1">
                  How to win
                </h2>
                <p className="text-sm font-medium text-[#334155] leading-relaxed">
                  {selectedGame.rules.howToWin}
                </p>
              </div>
            </div>
          </div>

          {/* Phone Voting Live Panel (when active) */}
          {room.phase === 'voting' && room.voting && (
            <div className="neo-stage p-5 bg-[#FFC83D] animate-pop space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold flex items-center gap-2 text-[#0F172A]">
                    <Vote className="w-5 h-5 text-[#0F172A]" aria-hidden="true" />
                    Phone Voting Open
                  </h2>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    Tap a game on your phone · {voteSecondsLeft}s remaining
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onCancelVoting}
                  className="neo-btn neo-btn-secondary px-4 py-2 text-xs"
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
                      className="neo-card-sm p-3.5 bg-[#F8FBFF] flex items-center justify-between gap-2"
                    >
                      <span className="font-display font-bold text-base text-[#0F172A] truncate">
                        {g.name}
                      </span>
                      <span className="neo-pill px-2.5 py-0.5 bg-[#FF7A1A] text-[#0F172A] text-sm shrink-0">
                        {votes}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Start Round Focal Bar */}
          <div className="neo-stage p-5 bg-[#0F172A] text-white flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <div className="font-display text-2xl font-bold">
                {canStart
                  ? `Ready with ${room.players.length} ${room.players.length === 1 ? 'player' : 'players'}`
                  : `Need at least ${selectedGame.minPlayers} players`}
              </div>
              <p className="text-sm text-slate-300 font-medium">
                {canStart
                  ? 'Start the round once everyone has picked their avatar.'
                  : 'Scan the QR code from phones, or add a bot to play solo.'}
              </p>
            </div>
            <button
              type="button"
              disabled={!canStart || room.phase === 'voting'}
              onClick={() => {
                sfx.pop();
                onStartGame();
              }}
              className="neo-btn neo-btn-primary px-8 py-3.5 text-xl shrink-0 w-full sm:w-auto"
            >
              <Play className="w-5 h-5 fill-current" aria-hidden="true" />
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
                <Users className="w-5 h-5 text-[#0F172A]" aria-hidden="true" />
                <h2 className="font-display text-2xl font-bold text-[#0F172A]">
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
                className="neo-btn neo-btn-secondary px-3.5 py-1.5 text-xs"
              >
                <Bot className="w-4 h-4" aria-hidden="true" />
                Add Bot
              </button>
            </div>

            {room.players.length === 0 ? (
              <div className="rounded-lg border-2 border-dashed border-[#0F172A]/25 bg-[#F8FBFF] p-6 text-center">
                <p className="font-display text-lg font-bold text-[#0F172A] mb-1">
                  Waiting for players to join
                </p>
                <p className="text-sm font-medium text-[#334155]">
                  Scan the QR code above from a phone browser, or use Add Bot to
                  start right away.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {room.players.map((p) => (
                  <div
                    key={p.id}
                    className={`rounded-lg border-2 border-[#0F172A] p-2.5 flex items-center justify-between gap-2 ${
                      p.connected ? 'bg-[#F8FBFF]' : 'bg-slate-100 opacity-70'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        color={p.color}
                        accessory={p.accessory}
                        size={40}
                        isBot={p.isBot}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1">
                          <span className="font-bold text-sm text-[#0F172A] truncate">
                            {p.name}
                          </span>
                          {topScorerId === p.id && (
                            <Crown
                              className="w-3.5 h-3.5 text-[#FF7A1A] shrink-0 fill-[#FF7A1A]"
                              aria-label="Current leader"
                            />
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#334155]">
                          <span
                            aria-hidden="true"
                            className={`inline-block w-2 h-2 rounded-full ${
                              p.connected ? 'bg-emerald-600' : 'bg-amber-600'
                            }`}
                          />
                          <span>
                            {p.isBot
                              ? 'Bot'
                              : p.connected
                                ? 'Ready'
                                : 'Reconnecting'}
                          </span>
                          {p.score > 0 && (
                            <span className="text-[#0F172A] font-bold">
                              · {p.score} pts
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemovePlayer(p.id)}
                      className="w-9 h-9 rounded-lg hover:bg-red-100 text-[#334155] hover:text-red-700 flex items-center justify-center transition shrink-0"
                      aria-label={`Remove ${p.name}`}
                      title={`Remove ${p.name}`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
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
          className="fixed inset-0 z-50 bg-[#0F172A]/60 flex items-center justify-center p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="switch-game-title"
            className="neo-stage w-full max-w-3xl p-6 bg-[#F8FBFF] animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 mb-4">
              <h2
                id="switch-game-title"
                className="font-display text-2xl font-bold text-[#0F172A]"
              >
                Choose a Game ({GAME_CATALOG.length})
              </h2>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="w-11 h-11 rounded-lg border-2 border-[#0F172A] bg-white hover:bg-[#EEF6FF] flex items-center justify-center"
                aria-label="Close game picker"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div
              role="tablist"
              aria-label="Filter lobby games"
              className="flex flex-wrap gap-2 mb-4"
            >
              {GAME_CATEGORIES.map((cat) => {
                const active = pickerCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPickerCategory(cat.id)}
                    className={`px-3.5 min-h-[40px] rounded-lg border-2 border-[#0F172A] text-xs font-bold transition ${
                      active
                        ? 'bg-[#FF7A1A] text-[#0F172A]'
                        : 'bg-white text-[#0F172A] hover:bg-[#EEF6FF]'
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
                    className={`text-left rounded-xl border-2 border-[#0F172A] p-4 transition flex flex-col justify-between gap-3 ${
                      isSelected
                        ? 'bg-[#FF7A1A] text-[#0F172A]'
                        : 'bg-white hover:bg-[#EEF6FF] text-[#0F172A]'
                    }`}
                  >
                    <div>
                      <div className="font-display text-lg font-bold leading-snug mb-1">
                        {g.name}
                      </div>
                      <p
                        className={`text-xs font-medium leading-relaxed ${
                          isSelected ? 'text-[#0F172A]' : 'text-[#334155]'
                        }`}
                      >
                        {g.tagline}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span className="neo-pill px-2 py-0.5 bg-white text-[#0F172A]">
                        {g.controllerLabel}
                      </span>
                      <span>{g.durationLabel}</span>
                    </div>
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
