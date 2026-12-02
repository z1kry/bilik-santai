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
    <div className="min-h-screen bg-[#EEF6FF] bg-dots flex flex-col text-[#0F172A]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#EEF6FF]/95 backdrop-blur border-b-[3px] border-[#0F172A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#FF7A1A] border-[2.5px] border-[#0F172A] shadow-[2px_2px_0_#0F172A] flex items-center justify-center">
              <Gamepad2 className="w-6 h-6 text-[#0F172A]" />
            </div>
            <div>
              <span className="font-display text-2xl font-bold tracking-tight block leading-none">
                BilikSantai
              </span>
              <span className="text-[11px] font-bold text-slate-600 hidden sm:block">
                Phones become controllers
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleSfx}
              className="neo-pill px-3 py-1.5 bg-white text-xs cursor-pointer hover:bg-[#F8FBFF]"
              title="Toggle Sound Effects"
            >
              {sfxOn ? (
                <Volume2 className="w-4 h-4 text-[#FF7A1A]" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-400" />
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
              className="neo-btn px-4 py-1.5 text-sm bg-[#00D4FF] hover:bg-[#00c4ec] text-[#0F172A]"
            >
              <Smartphone className="w-4 h-4" />
              Join Room
            </button>
          </div>
        </div>
      </header>

      {/* Optional status banner (e.g., room closed or kicked) */}
      {bannerMessage && (
        <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 pt-4">
          <div className="neo-card-sm bg-[#FFC83D] px-4 py-3 flex items-center justify-between gap-3">
            <span className="font-bold text-sm">{bannerMessage}</span>
            {onDismissBanner && (
              <button
                type="button"
                onClick={onDismissBanner}
                className="p-1 rounded-lg hover:bg-black/10 cursor-pointer"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hero Section */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12 space-y-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="neo-pill px-3.5 py-1.5 bg-[#FFC83D] text-xs uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              No app download · No sign-up · 2–8 players
            </div>

            <h1 className="font-display text-4xl sm:text-6xl font-bold leading-[1.04] tracking-tight">
              Play together.{' '}
              <span className="inline-block bg-[#00D4FF] px-2.5 py-0.5 rounded-2xl border-[3px] border-[#0F172A] shadow-[4px_4px_0_#0F172A] -rotate-1">
                Phones
              </span>{' '}
              become controllers.
            </h1>

            <p className="text-base sm:text-lg text-slate-700 font-medium max-w-xl">
              Put <strong>BilikSantai</strong> on a laptop or TV, scan the QR
              code from any phone, and jump straight into frantic party
              rounds—from 3D stadium soccer to lightning-fast reaction duels.
            </p>

            <div className="flex flex-col sm:flex-row gap-3.5 pt-2">
              <button
                type="button"
                disabled={creatingRoom}
                onClick={() => {
                  sfx.pop();
                  onCreateRoom();
                }}
                className="neo-btn px-7 py-4 text-lg bg-[#FF7A1A] hover:bg-[#ff6a00] text-[#0F172A]"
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
                className="neo-btn px-7 py-4 text-lg bg-white hover:bg-[#F8FBFF] text-[#0F172A]"
              >
                <Smartphone className="w-5 h-5" />
                Join with Code
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroPreview />
          </div>
        </section>

        {/* How it works 3-step strip */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              step: '01',
              badgeBg: 'bg-[#FF7A1A]',
              title: 'Open on TV or Laptop',
              desc: 'Hit Create Room to launch your shared screen with a 6-digit code & QR.',
              bg: 'bg-white',
            },
            {
              step: '02',
              badgeBg: 'bg-[#00D4FF]',
              title: 'Join from Any Phone',
              desc: 'Friends scan the QR or enter the code—no installs, no accounts.',
              bg: 'bg-[#F8FBFF]',
            },
            {
              step: '03',
              badgeBg: 'bg-[#FFC83D]',
              title: 'Play & Talk Trash',
              desc: 'Phones switch automatically into flick pads, joysticks, or card hands.',
              bg: 'bg-white',
            },
          ].map((item) => (
            <div key={item.step} className={`neo-card-sm p-5 ${item.bg}`}>
              <div
                className={`neo-pill px-2.5 py-0.5 ${item.badgeBg} text-xs mb-2.5`}
              >
                STEP {item.step}
              </div>
              <h3 className="font-display text-xl font-bold mb-1">
                {item.title}
              </h3>
              <p className="text-sm text-slate-600 font-medium">{item.desc}</p>
            </div>
          ))}
        </section>

        {/* Interactive 15-Game Catalog */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-3xl font-bold">
                {GAME_CATALOG.length} Built-In Party Games
              </h2>
              <p className="text-sm text-slate-600 font-semibold">
                Pick any game to launch a room straight into it—or let phones
                vote inside the lobby!
              </p>
            </div>
            <div className="neo-pill px-3 py-1 bg-white text-xs">
              <Users className="w-3.5 h-3.5 text-[#FF7A1A]" />
              Solo? Use “Add Bot” in the lobby!
            </div>
          </div>

          {/* Interactive Category Pills with Live Game Counts */}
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
                  className={`neo-pill px-4 py-1.5 text-xs cursor-pointer transition ${
                    active
                      ? 'bg-[#FF7A1A] text-[#0F172A] shadow-[2px_2px_0_#0F172A]'
                      : 'bg-white hover:bg-[#F8FBFF]'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                      active ? 'bg-black/15' : 'bg-[#EEF6FF]'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredGames.map((game) => (
              <div
                key={game.id}
                className="group neo-card p-5 flex flex-col justify-between bg-white transition-transform duration-150 hover:-translate-y-1"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className="w-12 h-12 rounded-2xl border-[2.5px] border-[#0F172A] shadow-[2px_2px_0_#0F172A] flex items-center justify-center text-2xl transition-transform duration-150 group-hover:scale-110 group-hover:-rotate-3"
                      style={{ backgroundColor: game.accentColor }}
                    >
                      {game.emoji}
                    </span>
                    <span className="neo-pill px-2.5 py-1 bg-[#EEF6FF] text-xs">
                      {game.controllerLabel}
                    </span>
                  </div>

                  <h3 className="font-display text-2xl font-bold mb-1">
                    {game.name}
                  </h3>
                  <p className="text-sm text-slate-600 font-medium mb-4">
                    {game.description}
                  </p>
                </div>

                <div className="space-y-3 pt-2 border-t-2 border-dashed border-slate-200">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-500">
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
                    className="neo-btn w-full py-2.5 text-sm bg-[#EEF6FF] group-hover:bg-[#00D4FF] hover:bg-[#FF7A1A]"
                  >
                    Host {game.name}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t-[3px] border-[#0F172A] bg-white py-5 px-4 text-center text-xs font-bold text-slate-600">
        © 2026 Muhammad Zikry. All rights reserved.
      </footer>

      {/* Join Room Modal */}
      {joinOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setJoinOpen(false)}
        >
          <div
            className="neo-card w-full max-w-md p-6 bg-[#F8FBFF] animate-pop"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-2xl font-bold">
                  {prefilledFromLink
                    ? `Room ${roomCode}`
                    : 'Join a BilikSantai Room'}
                </h2>
                <p className="text-xs font-semibold text-slate-600">
                  {prefilledFromLink
                    ? 'You scanned the invite! Just enter your nickname.'
                    : 'Enter the 6-digit code shown on the host screen.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setJoinOpen(false)}
                className="w-9 h-9 rounded-full border-2 border-[#0F172A] bg-white flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitJoin} className="space-y-4">
              {!prefilledFromLink && (
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider mb-1.5">
                    6-Digit Room Code
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="e.g. 482910"
                    value={roomCode}
                    onChange={(e) =>
                      setRoomCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    className="neo-input w-full px-4 py-3 font-display text-2xl tracking-[0.25em] text-center"
                    autoFocus={!prefilledFromLink}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-extrabold uppercase tracking-wider mb-1.5">
                  Your Nickname
                </label>
                <input
                  type="text"
                  maxLength={16}
                  placeholder="e.g. Zikry"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  className="neo-input w-full px-4 py-3 font-bold text-lg"
                  autoFocus={prefilledFromLink}
                />
              </div>

              {joinError && (
                <div className="p-3 rounded-xl border-2 border-[#0F172A] bg-[#FF4D6D]/20 text-sm font-bold text-[#991B1B]">
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                disabled={joining}
                className="neo-btn w-full py-3.5 text-lg bg-[#FF7A1A] hover:bg-[#ff6a00] text-[#0F172A]"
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
