import { useState } from 'react';
import {
  Gamepad2,
  Monitor,
  Smartphone,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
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
      setJoinError('Pick a nickname so your friends recognize you!');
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
    <div className="min-h-screen bg-lounge text-slate-50 flex flex-col">
      {/* Floating Frosted Navbar */}
      <header className="sticky top-0 z-30 bg-[#0C0F22]/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#34D399] to-[#38BDF8] shadow-[0_0_20px_rgba(52,211,153,0.4)] flex items-center justify-center">
              <Gamepad2 className="w-6 h-6 text-[#06281E]" />
            </div>
            <div>
              <span className="font-display text-2xl font-bold tracking-tight block leading-none text-white">
                BilikSantai
              </span>
              <span className="text-[11px] font-semibold text-slate-400 hidden sm:block">
                Living Room Game Night
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleSfx}
              className="lounge-pill px-3 py-1.5 bg-white/8 hover:bg-white/14 text-slate-200 text-xs cursor-pointer transition"
              title="Toggle Sound Effects"
            >
              {sfxOn ? (
                <Volume2 className="w-4 h-4 text-[#34D399]" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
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
              className="lounge-btn lounge-btn-glass px-4 py-2 text-sm"
            >
              <Smartphone className="w-4 h-4 text-[#38BDF8]" />
              Join Room
            </button>
          </div>
        </div>
      </header>

      {/* Optional status banner */}
      {bannerMessage && (
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div className="lounge-card-sm bg-[#FACC15]/15 border-[#FACC15]/40 text-[#FEF08A] px-4 py-3 flex items-center justify-between gap-3">
            <span className="font-bold text-sm">{bannerMessage}</span>
            {onDismissBanner && (
              <button
                type="button"
                onClick={onDismissBanner}
                className="p-1 rounded-lg hover:bg-white/10 cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-14 space-y-16">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 lounge-pill px-3.5 py-1.5 bg-white/8 text-xs uppercase tracking-wider text-[#34D399]">
              <Sparkles className="w-3.5 h-3.5" />
              No Downloads · No Sign-Up · 2–8 Players
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-bold leading-[1.06] tracking-tight text-white">
              Play together.{' '}
              <span className="bg-gradient-to-r from-[#34D399] via-[#38BDF8] to-[#C084FC] bg-clip-text text-transparent">
                Phones become controllers.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 font-medium max-w-xl leading-relaxed">
              Launch <strong className="text-white">BilikSantai</strong> on your
              TV or laptop, scan the QR code from any phone, and jump straight
              into 3D stadium duels, card bluffs, and chaotic party rounds.
            </p>

            <div className="flex flex-col sm:flex-row gap-3.5 pt-1">
              <button
                type="button"
                disabled={creatingRoom}
                onClick={() => {
                  sfx.pop();
                  onCreateRoom();
                }}
                className="lounge-btn lounge-btn-mint px-7 py-4 text-lg"
              >
                <Monitor className="w-5 h-5" />
                {creatingRoom ? 'Creating Room...' : 'Create Room (Host)'}
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.pop();
                  setJoinOpen(true);
                }}
                className="lounge-btn lounge-btn-glass px-7 py-4 text-lg"
              >
                <Smartphone className="w-5 h-5 text-[#38BDF8]" />
                Join with Code
              </button>
            </div>

            {/* Interactive Quick Feature Pills */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1 text-xs font-bold text-slate-400">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10">
                <Zap className="w-3.5 h-3.5 text-[#FACC15]" />
                {GAME_CATALOG.length} Built-In Games
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10">
                <Users className="w-3.5 h-3.5 text-[#38BDF8]" />
                Solo? Add Bots Anytime
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroPreview />
          </div>
        </section>

        {/* Interactive 15-Game Arcade Shelf */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                {GAME_CATALOG.length} Built-In Party Games
              </h2>
              <p className="text-sm text-slate-400 font-semibold mt-1">
                Pick any game to host immediately — or let connected phones vote
                in the lounge!
              </p>
            </div>

            {/* Category Filter Pills with Live Counts */}
            <div className="flex flex-wrap gap-2">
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
                    onClick={() => {
                      sfx.pop();
                      setCategory(cat.id);
                    }}
                    className={`lounge-pill px-4 py-1.5 text-xs cursor-pointer transition-all ${
                      active
                        ? 'bg-[#34D399] text-[#052E1E] border-[#34D399] shadow-[0_0_18px_rgba(52,211,153,0.4)]'
                        : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                        active ? 'bg-black/15' : 'bg-white/10'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredGames.map((game) => (
              <div
                key={game.id}
                className="group relative lounge-card p-5 flex flex-col justify-between overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:border-white/25"
              >
                {/* Soft per-game ambient corner glow */}
                <div
                  className="absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl opacity-20 group-hover:opacity-35 transition-opacity pointer-events-none"
                  style={{ backgroundColor: game.accentColor }}
                />

                <div className="relative">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span
                      className="w-13 h-13 rounded-2xl flex items-center justify-center text-2xl shadow-lg transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-3"
                      style={{
                        backgroundColor: game.accentColor,
                        boxShadow: `0 8px 20px -6px ${game.accentColor}`,
                      }}
                    >
                      {game.emoji}
                    </span>
                    <span className="lounge-pill px-3 py-1 bg-white/8 text-[11px] text-slate-200">
                      {game.controllerLabel}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl font-bold text-white mb-1.5">
                    {game.name}
                  </h3>
                  <p className="text-sm text-slate-300/90 font-medium mb-5 leading-relaxed">
                    {game.description}
                  </p>
                </div>

                <div className="relative space-y-3 pt-3.5 border-t border-white/10">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                    <span>
                      {game.minPlayers}–{game.maxPlayers} players
                    </span>
                    <span className="text-slate-300">{game.durationLabel}</span>
                  </div>
                  <button
                    type="button"
                    disabled={creatingRoom}
                    onClick={() => {
                      sfx.pop();
                      onCreateRoom(game.id);
                    }}
                    className="lounge-btn lounge-btn-glass group-hover:bg-[#34D399] group-hover:text-[#052E1E] group-hover:border-[#34D399] w-full py-2.5 text-sm transition-colors"
                  >
                    Host {game.name}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* How it works 3-step lounge strip */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              step: '01',
              accent: '#34D399',
              title: 'Put on TV or Laptop',
              desc: 'Create a room to light up your shared screen with a 6-digit code & instant QR.',
            },
            {
              step: '02',
              accent: '#38BDF8',
              title: 'Scan from Any Phone',
              desc: 'Friends join right from their mobile browser—zero installs, zero accounts.',
            },
            {
              step: '03',
              accent: '#FB923C',
              title: 'Play & Cheer Live',
              desc: 'Phones transform automatically into flick pads, joysticks, card hands, or cheer boards.',
            },
          ].map((item) => (
            <div key={item.step} className="lounge-card-sm p-5">
              <div
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tracking-wider mb-3 text-[#06281E]"
                style={{ backgroundColor: item.accent }}
              >
                STEP {item.step}
              </div>
              <h3 className="font-display text-xl font-bold text-white mb-1">
                {item.title}
              </h3>
              <p className="text-sm text-slate-400 font-medium leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#090C1C]/80 py-5 px-4 text-center text-xs font-semibold text-slate-400">
        © 2026 Muhammad Zikry. All rights reserved.
      </footer>

      {/* Frosted Join Room Modal */}
      {joinOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#050714]/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setJoinOpen(false)}
        >
          <div
            className="lounge-card w-full max-w-md p-6 animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  {prefilledFromLink
                    ? `Room ${roomCode}`
                    : 'Join a BilikSantai Room'}
                </h2>
                <p className="text-xs font-semibold text-slate-400 mt-0.5">
                  {prefilledFromLink
                    ? 'Invite detected! Enter your nickname to jump in.'
                    : 'Enter the 6-digit code shown on the host screen.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJoinOpen(false)}
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer transition"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitJoin} className="space-y-4">
              {!prefilledFromLink && (
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                    6-Digit Room Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="482910"
                    value={roomCode}
                    onChange={(e) =>
                      setRoomCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    className="lounge-input w-full px-4 py-3 font-display text-2xl tracking-[0.28em] text-center"
                    autoFocus={!prefilledFromLink}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-300 mb-1.5">
                  Your Nickname
                </label>
                <input
                  type="text"
                  maxLength={16}
                  placeholder="e.g. Zikry"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="lounge-input w-full px-4 py-3 font-bold text-lg"
                  autoFocus={prefilledFromLink}
                />
              </div>

              {joinError && (
                <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/15 text-sm font-bold text-rose-200">
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                disabled={joining}
                className="lounge-btn lounge-btn-mint w-full py-3.5 text-lg"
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
