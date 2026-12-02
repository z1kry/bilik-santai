import { useEffect } from 'react';
import { LogOut, Pause, RotateCw, Vote } from 'lucide-react';
import {
  ACCESSORY_OPTIONS,
  AVATAR_COLORS,
  EMOJI_REACTIONS,
  GAME_CATALOG,
  GAMES_BY_ID,
  type AccessoryId,
  type EmojiReaction,
  type GameId,
  type PhoneStateUpdate,
  type PlayerInputPayload,
  type RoomState,
} from '@bilik-santai/shared';
import { Avatar } from '../components/Avatar';
import { CountdownOverlay } from '../components/CountdownOverlay';
import { BluffHandController } from '../controllers/BluffHandController';
import { CardHandController } from '../controllers/CardHandController';
import { ChessBoardController } from '../controllers/ChessBoardController';
import { DualTapController } from '../controllers/DualTapController';
import { FamilyHandController } from '../controllers/FamilyHandController';
import { JoystickDashController } from '../controllers/JoystickDashController';
import { PlayerPickerController } from '../controllers/PlayerPickerController';
import { PoolCueController } from '../controllers/PoolCueController';
import { QuizPadController } from '../controllers/QuizPadController';
import { ReactionButtonController } from '../controllers/ReactionButtonController';
import { SlingshotController } from '../controllers/SlingshotController';
import { TableSoccerController } from '../controllers/TableSoccerController';
import { triggerHaptic } from '../lib/sfx';
import { useLandscapeMode } from '../lib/useLandscapeMode';

interface PlayerViewProps {
  room: RoomState;
  playerId: string;
  phoneState: PhoneStateUpdate | null;
  onUpdateProfile: (patch: { accessory?: AccessoryId; color?: string }) => void;
  onReact: (emoji: EmojiReaction) => void;
  onVote: (gameId: GameId) => void;
  onInput: (input: PlayerInputPayload) => void;
  onLeave: () => void;
}

export function PlayerView({
  room,
  playerId,
  phoneState,
  onUpdateProfile,
  onReact,
  onVote,
  onInput,
  onLeave,
}: PlayerViewProps) {
  const me = room.players.find((p) => p.id === playerId);
  const selectedGame = GAMES_BY_ID[room.selectedGameId];

  const isJoystickGame =
    room.phase === 'playing' &&
    (room.selectedGameId === 'hexa-fall' ||
      room.selectedGameId === 'bump-island' ||
      room.selectedGameId === 'coin-frenzy' ||
      room.selectedGameId === 'paint-riot');

  const {
    isCssRotated,
    rotationDeg,
    flipRotation,
    requestNativeLandscape,
  } = useLandscapeMode(isJoystickGame);

  useEffect(() => {
    if (phoneState && 'vibrate' in phoneState && phoneState.vibrate) {
      triggerHaptic(phoneState.vibrate);
    }
  }, [phoneState]);

  if (!me) {
    return (
      <div className="min-h-screen bg-lounge text-slate-50 flex items-center justify-center p-6 text-center">
        <div className="lounge-card p-6">
          <p className="font-display text-xl font-bold text-white">
            Connecting to room...
          </p>
        </div>
      </div>
    );
  }

  if (room.phase === 'countdown') {
    return (
      <CountdownOverlay
        gameId={room.selectedGameId}
        endsAt={room.countdownEndsAt}
        isHost={false}
      />
    );
  }

  // Active Game Controller Screen
  if (room.phase === 'playing') {
    const wrapperStyle: React.CSSProperties | undefined = isCssRotated
      ? {
          position: 'fixed',
          top: '50%',
          left: '50%',
          width: '100dvh',
          height: '100dvw',
          transform: `translate(-50%, -50%) rotate(${rotationDeg}deg)`,
          transformOrigin: 'center center',
        }
      : undefined;

    return (
      <div
        style={wrapperStyle}
        className={`${
          isCssRotated ? '' : 'h-[100dvh]'
        } bg-lounge text-slate-50 flex flex-col overflow-hidden relative`}
      >
        {/* Compact Frosted Controller Header */}
        <header className="px-3 py-2 bg-[#0C0F22]/90 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Avatar color={me.color} accessory={me.accessory} size={28} />
            <span className="font-bold text-sm text-white truncate">
              {me.name}
            </span>
            <span className="text-slate-500">·</span>
            <span className="font-display text-sm font-bold text-[#34D399] truncate">
              {selectedGame.name}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isCssRotated && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(18);
                  flipRotation();
                }}
                className="lounge-pill px-2.5 py-1 bg-[#FACC15] text-[#0C0F22] border-[#FACC15] text-xs cursor-pointer"
                title="Flip landscape orientation"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Flip
              </button>
            )}
            <button
              type="button"
              onClick={onLeave}
              className="lounge-pill px-2.5 py-1 bg-white/10 hover:bg-white/15 text-slate-200 text-xs cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Leave
            </button>
          </div>
        </header>

        {/* Active Controller Body */}
        {(room.selectedGameId === 'hexa-fall' ||
          room.selectedGameId === 'bump-island' ||
          room.selectedGameId === 'coin-frenzy' ||
          room.selectedGameId === 'paint-riot') && (
          <JoystickDashController
            gameId={room.selectedGameId}
            actionLabel={room.selectedGameId === 'hexa-fall' ? 'JUMP' : 'DASH'}
            rotationDeg={rotationDeg}
            onFirstInteract={requestNativeLandscape}
            phoneState={
              phoneState && phoneState.gameId === room.selectedGameId
                ? phoneState
                : null
            }
            onInput={onInput}
          />
        )}

        {room.selectedGameId === 'cup-pong' && (
          <SlingshotController
            phoneState={phoneState?.gameId === 'cup-pong' ? phoneState : null}
            onInput={onInput}
          />
        )}

        {room.selectedGameId === 'tap-sprint' && (
          <DualTapController
            phoneState={phoneState?.gameId === 'tap-sprint' ? phoneState : null}
            onInput={onInput}
          />
        )}

        {room.selectedGameId === 'dont-flinch' && (
          <ReactionButtonController
            phoneState={
              phoneState?.gameId === 'dont-flinch' ? phoneState : null
            }
            onInput={onInput}
          />
        )}

        {room.selectedGameId === 'speed-quiz' && (
          <QuizPadController
            phoneState={phoneState?.gameId === 'speed-quiz' ? phoneState : null}
            onInput={onInput}
          />
        )}

        {room.selectedGameId === 'santai-soccer' && (
          <TableSoccerController
            phoneState={
              phoneState?.gameId === 'santai-soccer' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
          />
        )}

        {room.selectedGameId === 'santai-pool' && (
          <PoolCueController
            phoneState={
              phoneState?.gameId === 'santai-pool' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
          />
        )}

        {room.selectedGameId === 'happy-family' && (
          <FamilyHandController
            phoneState={
              phoneState?.gameId === 'happy-family' ? phoneState : null
            }
            onInput={onInput}
          />
        )}

        {room.selectedGameId === 'santai-bs' && (
          <BluffHandController
            phoneState={phoneState?.gameId === 'santai-bs' ? phoneState : null}
            onInput={onInput}
          />
        )}

        {room.selectedGameId === 'santai-chess' && (
          <ChessBoardController
            phoneState={
              phoneState?.gameId === 'santai-chess' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
          />
        )}

        {room.selectedGameId === 'santai-uno' && (
          <CardHandController
            phoneState={phoneState?.gameId === 'santai-uno' ? phoneState : null}
            onInput={onInput}
          />
        )}

        {room.selectedGameId === 'most-likely' && (
          <PlayerPickerController
            phoneState={phoneState?.gameId === 'most-likely' ? phoneState : null}
            onInput={onInput}
          />
        )}

        {/* Host Paused Overlay */}
        {room.paused && (
          <div className="absolute inset-0 z-30 bg-[#050714]/75 backdrop-blur-md flex items-center justify-center p-6">
            <div className="lounge-card p-6 border-[#FACC15]/40 text-center max-w-xs w-full">
              <Pause className="w-10 h-10 mx-auto mb-2 text-[#FACC15]" />
              <h2 className="font-display text-2xl font-bold text-white">
                Game Paused
              </h2>
              <p className="text-sm font-semibold text-slate-300 mt-1">
                {room.pauseReason || 'Waiting for the host screen...'}
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Voting Screen on Phone
  if (room.phase === 'voting' && room.voting) {
    const myVote = room.voting.voterChoices[playerId];
    return (
      <div className="min-h-[100dvh] bg-lounge text-slate-50 flex flex-col p-4">
        <div className="max-w-md w-full mx-auto flex-1 flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <Avatar color={me.color} accessory={me.accessory} size={36} />
              <span className="font-bold text-white">{me.name}</span>
            </div>
            <span className="lounge-pill px-3 py-1 bg-[#FACC15]/20 border-[#FACC15]/40 text-[#FACC15] text-xs">
              <Vote className="w-3.5 h-3.5" />
              Vote Now!
            </span>
          </div>

          <h1 className="font-display text-3xl font-bold text-white mb-1">
            Pick the Next Game
          </h1>
          <p className="text-sm font-semibold text-slate-400 mb-5">
            {myVote
              ? 'Vote locked in! Waiting for other players...'
              : 'Tap your favorite game below:'}
          </p>

          <div className="space-y-3 flex-1">
            {(room.voting.nominees?.length
              ? room.voting.nominees.map((id) => GAMES_BY_ID[id])
              : GAME_CATALOG.slice(0, 3)
            ).map((g) => {
              const chosen = myVote === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic(22);
                    onVote(g.id);
                  }}
                  className={`w-full text-left lounge-card p-4 flex items-center justify-between gap-3 cursor-pointer transition-all ${
                    chosen
                      ? 'border-[#34D399] bg-[#34D399]/18 shadow-[0_0_24px_rgba(52,211,153,0.28)]'
                      : 'hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">{g.emoji}</span>
                    <div>
                      <div className="font-display text-xl font-bold text-white">
                        {g.name}
                      </div>
                      <div className="text-xs font-semibold text-slate-400">
                        {g.controllerLabel} · {g.durationLabel}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`lounge-pill px-3 py-1 text-xs shrink-0 ${
                      chosen
                        ? 'bg-[#34D399] text-[#052E1E] border-[#34D399]'
                        : 'bg-white/10 text-slate-200'
                    }`}
                  >
                    {chosen ? 'Voted ✓' : `${room.voting?.tallies[g.id] ?? 0}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // Lobby or Results Phone Screen
  const myResult = room.lastResults?.entries.find(
    (e) => e.playerId === playerId,
  );

  return (
    <div className="min-h-[100dvh] bg-lounge text-slate-50 flex flex-col">
      {/* Frosted Top Bar */}
      <header className="px-4 py-3 bg-[#0C0F22]/85 backdrop-blur-xl border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Avatar color={me.color} accessory={me.accessory} size={38} />
          <div>
            <div className="font-display text-lg font-bold leading-none text-white">
              {me.name}
            </div>
            <div className="text-xs font-bold text-slate-400 mt-0.5">
              Room {room.code} ·{' '}
              <span className="text-[#FACC15]">{me.score} pts</span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onLeave}
          className="lounge-pill px-3 py-1.5 bg-white/8 hover:bg-white/15 text-slate-200 text-xs cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Leave
        </button>
      </header>

      <main className="flex-1 max-w-md w-full mx-auto p-4 space-y-4">
        {/* Results summary banner if in results phase */}
        {room.phase === 'results' && myResult && (
          <div className="lounge-card p-4 border-[#34D399]/40 bg-[#34D399]/14 text-center animate-pop">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#34D399]">
              Round Complete
            </div>
            <div className="font-display text-3xl font-bold text-white mt-0.5">
              Finished #{myResult.rank}!
            </div>
            <div className="text-sm font-bold text-slate-200 mt-0.5">
              +{myResult.roundPoints} pts · Total: {myResult.totalScore} pts
            </div>
          </div>
        )}

        {/* Up Next Card */}
        <div className="lounge-card p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl shrink-0 shadow-md"
              style={{ backgroundColor: selectedGame.accentColor }}
            >
              {selectedGame.emoji}
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#38BDF8]">
                Up Next on Host Screen
              </div>
              <div className="font-display text-xl font-bold text-white leading-tight truncate">
                {selectedGame.name}
              </div>
            </div>
          </div>
          <span className="lounge-pill px-2.5 py-1 bg-white/10 text-slate-200 text-[11px] shrink-0">
            {selectedGame.controllerLabel}
          </span>
        </div>

        {/* Customize Style */}
        <div className="lounge-card p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-white">
              Style Your Avatar
            </h2>
            <Avatar color={me.color} accessory={me.accessory} size={52} />
          </div>

          {/* Color Swatches */}
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
              Color
            </div>
            <div className="flex flex-wrap gap-2.5">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    triggerHaptic(15);
                    onUpdateProfile({ color: c });
                  }}
                  style={{ backgroundColor: c }}
                  className={`w-9 h-9 rounded-full border-2 border-white/25 cursor-pointer transition-transform ${
                    me.color === c
                      ? 'scale-115 ring-2 ring-offset-2 ring-offset-[#171D3A] ring-white shadow-lg'
                      : 'opacity-80 hover:opacity-100 hover:scale-105'
                  }`}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>

          {/* Accessories */}
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
              Accessory
            </div>
            <div className="grid grid-cols-4 gap-2">
              {ACCESSORY_OPTIONS.map((opt) => {
                const active = me.accessory === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic(15);
                      onUpdateProfile({ accessory: opt.id });
                    }}
                    className={`rounded-xl border py-2 px-1 flex flex-col items-center gap-0.5 text-xs font-bold cursor-pointer transition ${
                      active
                        ? 'bg-[#34D399]/20 border-[#34D399] text-white shadow-[0_0_14px_rgba(52,211,153,0.28)]'
                        : 'bg-white/6 border-white/10 text-slate-300 hover:bg-white/12'
                    }`}
                  >
                    <span className="text-lg">{opt.emoji}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Emoji Reactions Dock */}
        <div className="lounge-card p-4">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-2.5">
            Send Live Reaction to TV
          </div>
          <div className="grid grid-cols-6 gap-2">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(18);
                  onReact(emoji);
                }}
                className="lounge-btn lounge-btn-glass h-12 text-2xl p-0"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
