import { Suspense, useEffect } from 'react';
import type {
  FinishRoundPayload,
  GameId,
  PhoneStateUpdate,
  ReactionEvent,
  RoomState,
} from '@bilik-santai/shared';
import { CountdownOverlay } from '../components/CountdownOverlay';
import { HostLobby } from '../components/HostLobby';
import { RoundResults } from '../components/RoundResults';
import { HOST_GAME_COMPONENTS } from '../games/registry';
import type { InputHandler } from '../games/types';

interface HostViewProps {
  room: RoomState;
  reactions: ReactionEvent[];
  onSelectGame: (gameId: GameId) => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartVoting: () => void;
  onCancelVoting: () => void;
  onStartGame: () => void;
  onSendPhoneState: (state: PhoneStateUpdate, targetPlayerId?: string) => void;
  onFinishRound: (payload: FinishRoundPayload) => void;
  onReturnLobby: () => void;
  onSetPaused: (paused: boolean, reason?: string) => void;
  onCloseRoom: () => void;
  subscribeInputs: (handler: InputHandler) => () => void;
}

export function HostView({
  room,
  reactions,
  onSelectGame,
  onAddBot,
  onRemovePlayer,
  onStartVoting,
  onCancelVoting,
  onStartGame,
  onSendPhoneState,
  onFinishRound,
  onReturnLobby,
  onSetPaused,
  onCloseRoom,
  subscribeInputs,
}: HostViewProps) {
  // Auto-pause active round if host switches browser tabs
  useEffect(() => {
    if (room.phase !== 'playing') return;
    const handleVisibility = () => {
      if (document.hidden) {
        onSetPaused(true, 'Host switched tabs');
      } else {
        onSetPaused(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [room.phase, onSetPaused]);

  if (room.phase === 'countdown') {
    return (
      <CountdownOverlay
        gameId={room.selectedGameId}
        endsAt={room.countdownEndsAt}
        isHost={true}
      />
    );
  }

  if (room.phase === 'playing') {
    const ActiveGameHost = HOST_GAME_COMPONENTS[room.selectedGameId];
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#0F172A] text-white flex flex-col items-center justify-center p-6 text-center">
            <div className="neo-card p-6 bg-[#38BDF8] text-[#141413]">
              <div className="font-display text-3xl font-bold">
                Loading 3D Arena...
              </div>
            </div>
          </div>
        }
      >
        <ActiveGameHost
          room={room}
          reactions={reactions}
          onSendPhoneState={onSendPhoneState}
          onFinishRound={onFinishRound}
          onExitToLobby={onReturnLobby}
          subscribeInputs={subscribeInputs}
        />
      </Suspense>
    );
  }

  if (room.phase === 'results') {
    return (
      <RoundResults
        room={room}
        onPlayAgain={onStartGame}
        onVoteNext={onStartVoting}
        onReturnLobby={onReturnLobby}
      />
    );
  }

  return (
    <HostLobby
      room={room}
      reactions={reactions}
      onSelectGame={onSelectGame}
      onAddBot={onAddBot}
      onRemovePlayer={onRemovePlayer}
      onStartVoting={onStartVoting}
      onCancelVoting={onCancelVoting}
      onStartGame={onStartGame}
      onCloseRoom={onCloseRoom}
    />
  );
}
