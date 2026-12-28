import { useEffect, useState } from 'react';
import {
  Gamepad2,
  Monitor,
  Smartphone,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  GAME_CATALOG,
  GAME_CATEGORIES,
  type GameCategory,
  type GameId,
} from '@bilik-santai/shared';
import { HeroPreview } from '../components/HeroPreview';
import { sfx } from '../lib/sfx';

interface LandingPageProps {
  initialRoomCode: string;
  onCreateRoom: (initialGameId?: GameId) => void;
  onJoinRoom: (code: string, name: string) => Promise<string | null>;
  creatingRoom: boolean;
  bannerMessage?: string | null;
  onDismissBanner?: () => void;
}

const FEATURED_POSTERS: Partial<Record<GameId, string>> = {
  'santai-soccer': '/previews/santai-soccer.jpg',
  'lagenda-royale': '/previews/lagenda-royale.jpg',
  'santai-fleet': '/previews/santai-fleet.jpg',
  'santai-jutaria': '/previews/santai-jutaria.jpg',
};

export function LandingPage({
  initialRoomCode,
  onCreateRoom,
  onJoinRoom,
  creatingRoom,
  bannerMessage,
  onDismissBanner,
}: LandingPageProps) {
  const [joinOpen, setJoinOpen] = useState(Boolean(initialRoomCode));
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [playerName, setPlayerName] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [sfxOn, setSfxOn] = useState(sfx.isEnabled());
  const [category, setCategory] = useState<'all' | GameCategory>('all');

  const filteredGames =
    category === 'all'
      ? GAME_CATALOG
      : GAME_CATALOG.filter((g) => g.category === category);

  const prefilledFromLink = Boolean(initialRoomCode);

  useEffect(() => {
    if (!joinOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setJoinOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [joinOpen]);

  const handleToggleSfx = () => {
    setSfxOn(sfx.toggle());
  };

  const handleSubmitJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setJoinError(null);
    const cleanCode = roomCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setJoinError('Enter a valid 6-digit room code.');
      return;
    }
    if (!playerName.trim()) {
      setJoinError('Pick a nickname so your friends recognize you.');
      return;
    }

    setJoining(true);
    const err = await onJoinRoom(cleanCode, playerName.trim());
    setJoining(false);
    if (err) {
      setJoinError(err);
    }
  };

  return (
    <div className="min-h-screen bg-[#EEF6FF] bg-dots flex flex-col text-[#0F172A]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#EEF6FF]/95 border-b-2 border-[#0F172A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <a
            href="#top"
            className="flex items-center gap-2.5 rounded-lg"
            aria-label="BilikSantai home"
          >
            <div className="w-10 h-10 rounded-xl bg-[#FF7A1A] border-2 border-[#0F172A] flex items-center justify-center shrink-0">
              <Gamepad2 className="w-5 h-5 text-[#0F172A]" aria-hidden="true" />
            </div>
            <div>
              <span className="font-display text-2xl font-bold tracking-tight block leading-none">
                BilikSantai
              </span>
              <span className="text-xs font-semibold text-[#334155] hidden sm:block">
                Phones become controllers
              </span>
            </div>
          </a>

          <nav aria-label="Primary actions" className="flex items-center gap-2.5">
            <a
              href="#games"
              className="hidden md:inline-flex items-center px-3 min-h-[40px] rounded-lg text-sm font-bold text-[#0F172A] hover:bg-white border border-transparent hover:border-[#0F172A] transition"
            >
              Games ({GAME_CATALOG.length})
            </a>
            <button
              type="button"
              onClick={handleToggleSfx}
              aria-pressed={sfxOn}
              aria-label={sfxOn ? 'Mute sound effects' : 'Enable sound effects'}
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-lg border-2 border-[#0F172A] bg-white hover:bg-[#F8FBFF] text-xs font-bold text-[#0F172A] transition"
            >
              {sfxOn ? (
                <Volume2 className="w-4 h-4 text-[#FF7A1A]" aria-hidden="true" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#334155]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {sfxOn ? 'SFX On' : 'SFX Off'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.pop();
                setJoinOpen(true);
              }}
              className="neo-btn bg-[#00D4FF] hover:bg-[#00c4ec] text-[#0F172A] px-4 py-2 text-sm min-h-[40px]"
            >
              <Smartphone className="w-4 h-4" aria-hidden="true" />
              Join Room
            </button>
          </nav>
        </div>
      </header>

      {/* Optional status banner (e.g., room closed or kicked) */}
      {bannerMessage && (
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div
            role="status"
            className="neo-card-sm bg-[#FFC83D] px-4 py-3 flex items-center justify-between gap-3"
          >
            <span className="font-bold text-sm text-[#0F172A]">{bannerMessage}</span>
            {onDismissBanner && (
              <button
                type="button"
                onClick={onDismissBanner}
                className="w-9 h-9 rounded-lg hover:bg-[#EEF6FF] flex items-center justify-center shrink-0"
                aria-label="Dismiss notice"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-14 space-y-14">
        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <h1 className="font-display text-4xl sm:text-6xl font-bold leading-[1.04] tracking-tight text-[#0F172A]">
              Play together.{' '}
              <span className="inline-block bg-[#00D4FF] text-[#0F172A] px-2.5 py-0.5 rounded-2xl border-[3px] border-[#0F172A] shadow-[4px_4px_0_#0F172A] -rotate-1">
                Phones
              </span>{' '}
              become controllers.
            </h1>

            <p className="text-base sm:text-lg text-[#334155] font-medium max-w-xl leading-relaxed">
              Open <strong>BilikSantai</strong> on a TV or laptop, scan the QR
              code from any phone browser, and jump straight into local party
              rounds, from 3D stadium soccer to Malaysian folklore duels.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={creatingRoom}
                onClick={() => {
                  sfx.pop();
                  onCreateRoom();
                }}
                className="neo-btn neo-btn-primary px-7 py-3.5 text-lg"
              >
                <Monitor className="w-5 h-5" aria-hidden="true" />
                {creatingRoom ? 'Creating Room...' : 'Create Room (Host)'}
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.pop();
                  setJoinOpen(true);
                }}
                className="neo-btn neo-btn-secondary px-7 py-3.5 text-lg"
              >
                <Smartphone className="w-5 h-5" aria-hidden="true" />
                Join with Code
              </button>
            </div>

            <p className="text-sm font-semibold text-[#334155]">
              No app download. No sign-up. Built for 2 to 8 players on one screen.
            </p>
          </div>

          <div className="lg:col-span-6">
            <HeroPreview />
          </div>
        </section>

        {/* Unified TV-to-Phone Pairing Strip (replaces 3 boxed template step cards) */}
        <section
          aria-label="How TV and phones connect"
          className="neo-card bg-white px-6 py-5"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y-2 md:divide-y-0 md:divide-x-2 divide-[#0F172A]/15">
            <div className="pb-4 md:pb-0 md:pr-6">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A] mb-1">
                Host on TV or laptop
              </h2>
              <p className="text-sm text-[#334155] font-medium">
                Create a room to display your shared game screen with a 6-digit
                code and live QR invite.
              </p>
            </div>
            <div className="py-4 md:py-0 md:px-6">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A] mb-1">
                Join from any browser
              </h2>
              <p className="text-sm text-[#334155] font-medium">
                Friends scan the QR or enter the room code straight from their
                phone with zero installs.
              </p>
            </div>
            <div className="pt-4 md:pt-0 md:pl-6">
              <h2 className="font-display text-lg font-extrabold text-[#0F172A] mb-1">
                Controllers adapt automatically
              </h2>
              <p className="text-sm text-[#334155] font-medium">
                Every phone switches into the right controller for each game:
                flick pads, card decks, naval grids, or dice wallets.
              </p>
            </div>
          </div>
        </section>

        {/* 27-Game Catalog */}
        <section id="games" className="space-y-6 scroll-mt-20">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#0F172A]/15 pb-4">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0F172A]">
                {GAME_CATALOG.length} Built-In Party Games
              </h2>
              <p className="text-sm sm:text-base text-[#334155] font-medium mt-1">
                Pick any game to open a room directly into it, or let connected
                phones vote inside the lobby.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 text-xs font-bold text-[#334155]">
              <Users className="w-4 h-4 text-[#0F172A]" aria-hidden="true" />
              <span>Playing solo? Add bots inside the lobby.</span>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div
            role="tablist"
            aria-label="Filter games by category"
            className="flex flex-wrap gap-2"
          >
            {GAME_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              const count =
                cat.id === 'all'
                  ? GAME_CATALOG.length
                  : GAME_CATALOG.filter((g) => g.category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    sfx.pop();
                    setCategory(cat.id);
                  }}
                  className={`px-4 min-h-[44px] rounded-lg border-2 border-[#0F172A] text-sm font-bold inline-flex items-center gap-2 transition ${
                    active
                      ? 'bg-[#FF7A1A] text-[#0F172A]'
                      : 'bg-white text-[#0F172A] hover:bg-[#F8FBFF]'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-xs font-bold ${
                      active
                        ? 'bg-[#0F172A] text-white'
                        : 'bg-[#EEF6FF] text-[#0F172A]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 3-Column Flattened Grid with Real Gameplay Thumbnails on Featured Games */}
          {filteredGames.length === 0 ? (
            <div className="neo-card bg-white p-8 text-center space-y-3">
              <p className="font-display text-xl font-bold text-[#0F172A]">
                No games match this category yet.
              </p>
              <button
                type="button"
                onClick={() => setCategory('all')}
                className="neo-btn neo-btn-secondary px-5 py-2 text-sm"
              >
                Show all {GAME_CATALOG.length} games
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredGames.map((game) => {
                const poster = FEATURED_POSTERS[game.id];
                return (
                  <article
                    key={game.id}
                    className="group neo-card bg-white overflow-hidden flex flex-col justify-between transition-colors hover:bg-[#F8FBFF]"
                  >
                    <div>
                      {poster && (
                        <div className="border-b-2 border-[#0F172A] bg-[#0B1120] aspect-video overflow-hidden">
                          <img
                            src={poster}
                            alt={`${game.name} real gameplay preview`}
                            width={480}
                            height={270}
                            loading="lazy"
                            className="w-full h-full object-cover block"
                          />
                        </div>
                      )}

                      <div className="p-5 pb-3">
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <h3 className="font-display text-2xl font-bold text-[#0F172A] leading-tight">
                            {game.name}
                          </h3>
                          <span className="neo-pill px-2 py-0.5 bg-[#EEF6FF] text-[#0F172A] text-[11px] shrink-0">
                            {game.controllerLabel}
                          </span>
                        </div>
                        <p className="text-sm text-[#334155] font-medium leading-relaxed">
                          {game.description}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 space-y-3">
                      <div className="flex items-center justify-between text-xs font-bold text-[#334155] border-t border-[#0F172A]/15 pt-3">
                        <span>
                          {game.minPlayers}–{game.maxPlayers} players
                        </span>
                        <span>{game.durationLabel}</span>
                      </div>
                      <button
                        type="button"
                        disabled={creatingRoom}
                        onClick={() => {
                          sfx.pop();
                          onCreateRoom(game.id);
                        }}
                        className="neo-btn w-full py-2.5 text-sm bg-[#EEF6FF] group-hover:bg-[#00D4FF] hover:bg-[#FF7A1A] text-[#0F172A]"
                      >
                        Host {game.name}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t-2 border-[#0F172A] bg-white py-5 px-4">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-semibold text-[#334155]">
          <span>© 2026 Muhammad Zikry. All rights reserved.</span>
          <a
            href="#top"
            className="font-bold text-[#0F172A] underline underline-offset-4 hover:text-[#0369A1]"
          >
            Back to top
          </a>
        </div>
      </footer>

      {/* Join Room Modal */}
      {joinOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/60 flex items-center justify-center p-4"
          onClick={() => setJoinOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="join-modal-title"
            className="neo-stage w-full max-w-md p-6 bg-[#F8FBFF] animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-5">
              <div>
                <h2
                  id="join-modal-title"
                  className="font-display text-2xl font-bold text-[#0F172A]"
                >
                  {prefilledFromLink
                    ? `Join Room ${roomCode}`
                    : 'Join a BilikSantai Room'}
                </h2>
                <p className="text-sm font-medium text-[#334155] mt-0.5">
                  {prefilledFromLink
                    ? 'Enter your nickname to connect your phone.'
                    : 'Enter the 6-digit code shown on the host screen.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJoinOpen(false)}
                className="w-11 h-11 rounded-lg border-2 border-[#0F172A] bg-white hover:bg-[#EEF6FF] flex items-center justify-center shrink-0"
                aria-label="Close join dialog"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSubmitJoin} className="space-y-4">
              {!prefilledFromLink && (
                <div>
                  <label
                    htmlFor="join-room-code"
                    className="block text-xs font-extrabold uppercase tracking-wider text-[#0F172A] mb-1.5"
                  >
                    6-Digit Room Code
                  </label>
                  <input
                    id="join-room-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="482910"
                    value={roomCode}
                    onChange={(e) =>
                      setRoomCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    className="neo-input w-full px-4 py-3 font-display text-2xl tracking-[0.25em] text-center text-[#0F172A]"
                    autoFocus={!prefilledFromLink}
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="join-player-name"
                  className="block text-xs font-extrabold uppercase tracking-wider text-[#0F172A] mb-1.5"
                >
                  Your Nickname
                </label>
                <input
                  id="join-player-name"
                  type="text"
                  maxLength={16}
                  placeholder="Your Name"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="neo-input w-full px-4 py-3 font-bold text-base text-[#0F172A]"
                  autoFocus={prefilledFromLink}
                />
              </div>

              {joinError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg border-2 border-[#0F172A] bg-[#FF4D6D]/20 text-sm font-bold text-[#991B1B]"
                >
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                disabled={joining}
                className="neo-btn neo-btn-primary w-full py-3.5 text-lg"
              >
                {joining ? 'Joining...' : 'Join Room'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
