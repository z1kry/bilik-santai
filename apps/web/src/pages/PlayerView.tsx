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
import { BingoCardController } from '../controllers/BingoCardController';
import { BluffHandController } from '../controllers/BluffHandController';
import { BrawlPadController } from '../controllers/BrawlPadController';
import { CardHandController } from '../controllers/CardHandController';
import { ChessBoardController } from '../controllers/ChessBoardController';
import { DonkeyHandController } from '../controllers/DonkeyHandController';
import { DualTapController } from '../controllers/DualTapController';
import { FamilyHandController } from '../controllers/FamilyHandController';
import { FightPadController } from '../controllers/FightPadController';
import { JoystickDashController } from '../controllers/JoystickDashController';
import { JutariaController } from '../controllers/JutariaController';
import { KembaraPadController } from '../controllers/KembaraPadController';
import { PianoTilesController } from '../controllers/PianoTilesController';
import { PlayerPickerController } from '../controllers/PlayerPickerController';
import { PoolCueController } from '../controllers/PoolCueController';
import { QuestPadController } from '../controllers/QuestPadController';
import { QuizPadController } from '../controllers/QuizPadController';
import { RacerCockpitController } from '../controllers/RacerCockpitController';
import { ReactionButtonController } from '../controllers/ReactionButtonController';
import { RoyaleDeckController } from '../controllers/RoyaleDeckController';
import { SenjaPadController } from '../controllers/SenjaPadController';
import { SlingshotController } from '../controllers/SlingshotController';
import { TableSoccerController } from '../controllers/TableSoccerController';
import { WordRackController } from '../controllers/WordRackController';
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

  const isFightActivePlayer =
    room.selectedGameId === 'santai-fight' &&
    room.players.findIndex((p) => p.id === playerId) < 2;

  const isKembaraActivePlayer =
    room.selectedGameId === 'masa-kembara' &&
    room.players.findIndex((p) => p.id === playerId) < 3;

  const isRoyaleActivePlayer =
    room.selectedGameId === 'lagenda-royale' &&
    ((phoneState?.gameId === 'lagenda-royale' && phoneState.role !== 'spectator') ||
      (phoneState?.gameId !== 'lagenda-royale' &&
        room.players.findIndex((p) => p.id === playerId) < 2));

  const isJoystickGame =
    room.phase === 'playing' &&
    (room.selectedGameId === 'hexa-fall' ||
      room.selectedGameId === 'bump-island' ||
      room.selectedGameId === 'coin-frenzy' ||
      room.selectedGameId === 'paint-riot' ||
      room.selectedGameId === 'santai-brawl' ||
      room.selectedGameId === 'santai-quest' ||
      room.selectedGameId === 'senja' ||
      room.selectedGameId === 'lumba-santai' ||
      isFightActivePlayer ||
      isKembaraActivePlayer ||
      isRoyaleActivePlayer);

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
      <div className="min-h-screen bg-[#EEF6FF] flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <p className="font-display text-xl font-bold">Connecting to room...</p>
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
        } bg-[#EEF6FF] bg-dots flex flex-col overflow-hidden relative`}
      >
        {/* Compact Controller Header */}
        <header className="px-3 py-1.5 bg-white border-b-[3px] border-[#0F172A] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Avatar color={me.color} accessory={me.accessory} size={28} />
            <span className="font-bold text-sm truncate">{me.name}</span>
            <span className="text-neutral-400">·</span>
            <span className="font-display text-sm font-bold truncate">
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
                className="neo-pill px-2.5 py-1 bg-[#FFC83D] text-xs cursor-pointer"
                title="Flip landscape orientation"
              >
                <RotateCw className="w-3.5 h-3.5" />
                Flip
              </button>
            )}
            <button
              type="button"
              onClick={onLeave}
              className="neo-pill px-2.5 py-1 bg-[#EEF6FF] text-xs cursor-pointer"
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

        {room.selectedGameId === 'santai-brawl' && (
          <BrawlPadController
            phoneState={
              phoneState?.gameId === 'santai-brawl' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
            rotationDeg={rotationDeg}
            onFirstInteract={requestNativeLandscape}
          />
        )}

        {room.selectedGameId === 'santai-fight' && (
          <FightPadController
            phoneState={
              phoneState?.gameId === 'santai-fight' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
            onRequestLandscape={requestNativeLandscape}
          />
        )}

        {room.selectedGameId === 'santai-jutaria' && (
          <JutariaController
            phoneState={
              phoneState?.gameId === 'santai-jutaria' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
          />
        )}

        {room.selectedGameId === 'santai-words' && (
          <WordRackController
            phoneState={
              phoneState?.gameId === 'santai-words' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
          />
        )}

        {room.selectedGameId === 'santai-quest' && (
          <QuestPadController
            phoneState={
              phoneState?.gameId === 'santai-quest' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
            rotationDeg={rotationDeg}
            onFirstInteract={requestNativeLandscape}
          />
        )}

        {room.selectedGameId === 'masa-kembara' && (
          <KembaraPadController
            phoneState={
              phoneState?.gameId === 'masa-kembara' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
            rotationDeg={rotationDeg}
            onFirstInteract={requestNativeLandscape}
          />
        )}

        {room.selectedGameId === 'senja' && (
          <SenjaPadController
            phoneState={phoneState?.gameId === 'senja' ? phoneState : null}
            onInput={onInput}
            onReact={onReact}
            rotationDeg={rotationDeg}
            onFirstInteract={requestNativeLandscape}
          />
        )}

        {room.selectedGameId === 'santai-bingo' && (
          <BingoCardController
            phoneState={
              phoneState?.gameId === 'santai-bingo' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
          />
        )}

        {room.selectedGameId === 'santai-donkey' && (
          <DonkeyHandController
            phoneState={
              phoneState?.gameId === 'santai-donkey' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
          />
        )}

        {room.selectedGameId === 'santai-piano' && (
          <PianoTilesController
            phoneState={
              phoneState?.gameId === 'santai-piano' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
          />
        )}

        {room.selectedGameId === 'lagenda-royale' && (
          <RoyaleDeckController
            phoneState={
              phoneState?.gameId === 'lagenda-royale' ? phoneState : null
            }
            onInput={onInput}
            rotationDeg={rotationDeg}
            onFirstInteract={requestNativeLandscape}
          />
        )}

        {room.selectedGameId === 'lumba-santai' && (
          <RacerCockpitController
            phoneState={
              phoneState?.gameId === 'lumba-santai' ? phoneState : null
            }
            onInput={onInput}
            onReact={onReact}
            rotationDeg={rotationDeg}
            onFirstInteract={requestNativeLandscape}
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
          <div className="absolute inset-0 z-30 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-6">
            <div className="neo-card p-6 bg-[#FFC83D] text-center max-w-xs w-full">
              <Pause className="w-10 h-10 mx-auto mb-2" />
              <h2 className="font-display text-2xl font-bold">Game Paused</h2>
              <p className="text-sm font-bold mt-1">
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
      <div className="min-h-[100dvh] bg-[#EEF6FF] bg-dots flex flex-col p-4 max-w-md mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Avatar color={me.color} accessory={me.accessory} size={36} />
            <span className="font-bold">{me.name}</span>
          </div>
          <span className="neo-pill px-3 py-1 bg-[#FFC83D] text-xs">
            <Vote className="w-3.5 h-3.5" />
            Vote!
          </span>
        </div>

        <h1 className="font-display text-3xl font-bold mb-1">
          Pick the Next Game
        </h1>
        <p className="text-sm font-semibold text-neutral-600 mb-4">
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
                className={`w-full text-left neo-card p-4 flex items-center justify-between gap-3 cursor-pointer transition ${
                  chosen ? 'bg-[#FF7A1A]' : 'bg-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{g.emoji}</span>
                  <div>
                    <div className="font-display text-xl font-bold">
                      {g.name}
                    </div>
                    <div className="text-xs font-semibold text-neutral-600">
                      {g.controllerLabel} · {g.durationLabel}
                    </div>
                  </div>
                </div>
                <span className="neo-pill px-2.5 py-1 bg-white text-xs shrink-0">
                  {chosen ? 'Voted ✓' : `${room.voting?.tallies[g.id] ?? 0}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Lobby or Results Phone Screen
  const myResult = room.lastResults?.entries.find(
    (e) => e.playerId === playerId,
  );

  return (
    <div className="min-h-[100dvh] bg-[#EEF6FF] bg-dots flex flex-col">
      {/* Top Bar */}
      <header className="px-4 py-3 bg-white border-b-[3px] border-[#0F172A] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Avatar color={me.color} accessory={me.accessory} size={38} />
          <div>
            <div className="font-display text-lg font-bold leading-none">
              {me.name}
            </div>
            <div className="text-xs font-bold text-neutral-500">
              Room {room.code} · {me.score} pts
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onLeave}
          className="neo-pill px-3 py-1.5 bg-[#EEF6FF] text-xs cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Leave
        </button>
      </header>

      <main className="flex-1 max-w-md w-full mx-auto p-4 space-y-4">
        {/* Results summary banner if in results phase */}
        {room.phase === 'results' && myResult && (
          <div className="neo-card p-4 bg-[#FF7A1A] text-center animate-pop">
            <div className="text-xs font-extrabold uppercase tracking-wider">
              Round Complete
            </div>
            <div className="font-display text-3xl font-bold mt-0.5">
              Finished #{myResult.rank}!
            </div>
            <div className="text-sm font-extrabold mt-0.5">
              +{myResult.roundPoints} pts · Total: {myResult.totalScore} pts
            </div>
          </div>
        )}

        {/* Up Next Card */}
        <div className="neo-card-sm p-4 bg-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="w-11 h-11 rounded-xl border-2 border-[#0F172A] flex items-center justify-center text-2xl shrink-0"
              style={{ backgroundColor: selectedGame.accentColor }}
            >
              {selectedGame.emoji}
            </span>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500">
                Up Next on Host Screen
              </div>
              <div className="font-display text-xl font-bold leading-tight">
                {selectedGame.name}
              </div>
            </div>
          </div>
          <span className="neo-pill px-2.5 py-1 bg-[#EEF6FF] text-[11px] shrink-0">
            {selectedGame.controllerLabel}
          </span>
        </div>

        {/* Customize Style */}
        <div className="neo-card p-4 bg-white space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Style Your Avatar</h2>
            <Avatar color={me.color} accessory={me.accessory} size={52} />
          </div>

          {/* Color Swatches */}
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
              Color
            </div>
            <div className="flex flex-wrap gap-2">
              {AVATAR_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    triggerHaptic(15);
                    onUpdateProfile({ color: c });
                  }}
                  style={{ backgroundColor: c }}
                  className={`w-9 h-9 rounded-full border-[2.5px] border-[#0F172A] cursor-pointer transition ${
                    me.color === c
                      ? 'scale-110 ring-2 ring-offset-2 ring-[#0F172A]'
                      : 'opacity-85 hover:opacity-100'
                  }`}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
          </div>

          {/* Accessories */}
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-neutral-500 mb-2">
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
                    className={`rounded-xl border-2 border-[#0F172A] py-2 px-1 flex flex-col items-center gap-0.5 text-xs font-bold cursor-pointer transition ${
                      active
                        ? 'bg-[#FF7A1A] shadow-[2px_2px_0_#0F172A]'
                        : 'bg-[#F8FBFF]'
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

        {/* Live Emoji Reactions */}
        <div className="neo-card p-4 bg-[#F8FBFF]">
          <div className="text-xs font-extrabold uppercase tracking-wider text-neutral-600 mb-2.5">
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
                className="h-12 rounded-xl border-2 border-[#0F172A] bg-white shadow-[2px_2px_0_#0F172A] active:translate-y-0.5 text-2xl flex items-center justify-center cursor-pointer"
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
