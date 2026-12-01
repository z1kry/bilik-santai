import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AccessoryId,
  EmojiReaction,
  FinishRoundPayload,
  GameId,
  PhoneStateUpdate,
  PlayerInputPayload,
  ReactionEvent,
  RoomState,
} from '@bilik-santai/shared';
import type { InputHandler } from './games/types';
import { sfx } from './lib/sfx';
import { getSocket } from './lib/socket';
import {
  clearHostSession,
  clearPlayerSession,
  loadHostSession,
  loadPlayerSession,
  saveHostSession,
  savePlayerSession,
} from './lib/storage';
import { HostView } from './pages/HostView';
import { LandingPage } from './pages/LandingPage';
import { PlayerView } from './pages/PlayerView';

type AppMode = 'landing' | 'host' | 'player';

export function App() {
  const socket = useMemo(() => getSocket(), []);

  const initialRoomParam = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').replace(/\D/g, '').slice(0, 6);
  }, []);

  const [mode, setMode] = useState<AppMode>('landing');
  const [room, setRoom] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [phoneState, setPhoneState] = useState<PhoneStateUpdate | null>(null);
  const [reactions, setReactions] = useState<ReactionEvent[]>([]);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const inputHandlersRef = useRef<Set<InputHandler>>(new Set());
  const prevPlayerCountRef = useRef(0);

  const subscribeInputs = useCallback((handler: InputHandler) => {
    inputHandlersRef.current.add(handler);
    return () => {
      inputHandlersRef.current.delete(handler);
    };
  }, []);

  // Wire global socket events + automatic session recovery on reconnect
  useEffect(() => {
    const handleConnect = () => {
      // Auto-recover saved player session (phone sleep/refresh)
      const savedPlayer = loadPlayerSession();
      if (
        savedPlayer &&
        (!initialRoomParam || initialRoomParam === savedPlayer.code)
      ) {
        socket.emit(
          'player:join-room',
          {
            code: savedPlayer.code,
            name: savedPlayer.name,
            playerToken: savedPlayer.playerToken,
          },
          (res) => {
            if (res.ok) {
              setRoom(res.room);
              setPlayerId(res.playerId);
              setMode('player');
              savePlayerSession({
                code: res.room.code,
                playerId: res.playerId,
                playerToken: res.playerToken,
                name: savedPlayer.name,
              });
            } else {
              clearPlayerSession();
            }
          },
        );
        return;
      }

      // Auto-recover saved host session (25s refresh grace period)
      if (!initialRoomParam) {
        const savedHost = loadHostSession();
        if (savedHost) {
          socket.emit(
            'host:rejoin-room',
            { code: savedHost.code, hostToken: savedHost.hostToken },
            (res) => {
              if (res.ok) {
                setRoom(res.room);
                setMode('host');
              } else {
                clearHostSession();
              }
            },
          );
        }
      }
    };

    const handleRoomState = (nextRoom: RoomState) => {
      setRoom((prev) => {
        if (prev && nextRoom.players.length > prev.players.length) {
          sfx.join();
        }
        prevPlayerCountRef.current = nextRoom.players.length;
        return nextRoom;
      });
      if (nextRoom.phase !== 'playing') {
        setPhoneState(null);
      }
    };

    const handleReaction = (ev: ReactionEvent) => {
      sfx.pop();
      setReactions((prev) => [...prev.slice(-10), ev]);
      setTimeout(() => {
        setReactions((prev) => prev.filter((x) => x.id !== ev.id));
      }, 2300);
    };

    const handleHostInput = ({
      playerId: pid,
      input,
      serverTs,
    }: {
      playerId: string;
      input: PlayerInputPayload;
      serverTs: number;
    }) => {
      inputHandlersRef.current.forEach((fn) => fn(pid, input, serverTs));
    };

    const handlePhoneState = (state: PhoneStateUpdate) => {
      setPhoneState(state);
    };

    const handleRoomClosed = ({ reason }: { reason: string }) => {
      clearHostSession();
      clearPlayerSession();
      setRoom(null);
      setPlayerId(null);
      setPhoneState(null);
      setMode('landing');
      setBanner(reason);
    };

    const handleKicked = ({ reason }: { reason: string }) => {
      clearPlayerSession();
      setRoom(null);
      setPlayerId(null);
      setPhoneState(null);
      setMode('landing');
      setBanner(reason);
    };

    socket.on('connect', handleConnect);
    socket.on('room:state', handleRoomState);
    socket.on('room:reaction', handleReaction);
    socket.on('host:player-input', handleHostInput);
    socket.on('player:game-state', handlePhoneState);
    socket.on('room:closed', handleRoomClosed);
    socket.on('player:kicked', handleKicked);

    if (socket.connected) {
      handleConnect();
    }

    return () => {
      socket.off('connect', handleConnect);
      socket.off('room:state', handleRoomState);
      socket.off('room:reaction', handleReaction);
      socket.off('host:player-input', handleHostInput);
      socket.off('player:game-state', handlePhoneState);
      socket.off('room:closed', handleRoomClosed);
      socket.off('player:kicked', handleKicked);
    };
  }, [socket, initialRoomParam]);

  const handleCreateRoom = useCallback(
    (initialGameId?: GameId) => {
      setCreatingRoom(true);
      setBanner(null);
      clearPlayerSession();

      socket.emit('host:create-room', (res) => {
        setCreatingRoom(false);
        if (!res.ok) {
          setBanner(res.error);
          return;
        }
        saveHostSession({ code: res.code, hostToken: res.hostToken });
        setRoom(res.room);
        setMode('host');
        if (initialGameId && initialGameId !== res.room.selectedGameId) {
          socket.emit('host:select-game', { gameId: initialGameId });
        }
      });
    },
    [socket],
  );

  const handleJoinRoom = useCallback(
    (code: string, name: string): Promise<string | null> => {
      return new Promise((resolve) => {
        clearHostSession();
        const existing = loadPlayerSession();
        const playerToken =
          existing && existing.code === code ? existing.playerToken : undefined;

        socket.emit(
          'player:join-room',
          { code, name, playerToken },
          (res) => {
            if (!res.ok) {
              resolve(res.error);
              return;
            }
            savePlayerSession({
              code: res.room.code,
              playerId: res.playerId,
              playerToken: res.playerToken,
              name,
            });
            // Strip ?room= query cleanly after joining
            if (window.location.search) {
              window.history.replaceState({}, '', window.location.pathname);
            }
            setRoom(res.room);
            setPlayerId(res.playerId);
            setMode('player');
            setBanner(null);
            resolve(null);
          },
        );
      });
    },
    [socket],
  );

  const handleSendPhoneState = useCallback(
    (state: PhoneStateUpdate, targetPlayerId?: string) => {
      socket.emit('host:phone-state', { targetPlayerId, state });
    },
    [socket],
  );

  const handleFinishRound = useCallback(
    (payload: FinishRoundPayload) => {
      socket.emit('host:finish-round', payload);
    },
    [socket],
  );

  const handleSetPaused = useCallback(
    (paused: boolean, reason?: string) => {
      socket.emit('host:set-paused', { paused, reason });
    },
    [socket],
  );

  const handleCloseRoom = useCallback(() => {
    socket.emit('host:close-room');
    clearHostSession();
    setRoom(null);
    setMode('landing');
  }, [socket]);

  const handleLeavePlayer = useCallback(() => {
    socket.emit('player:leave-room');
    clearPlayerSession();
    setRoom(null);
    setPlayerId(null);
    setPhoneState(null);
    setMode('landing');
  }, [socket]);

  if (mode === 'host' && room) {
    return (
      <HostView
        room={room}
        reactions={reactions}
        onSelectGame={(gameId) => socket.emit('host:select-game', { gameId })}
        onAddBot={() => socket.emit('host:add-bot')}
        onRemovePlayer={(pid) =>
          socket.emit('host:remove-player', { playerId: pid })
        }
        onStartVoting={() => socket.emit('host:start-voting')}
        onCancelVoting={() => socket.emit('host:cancel-voting')}
        onStartGame={() => socket.emit('host:start-game')}
        onSendPhoneState={handleSendPhoneState}
        onFinishRound={handleFinishRound}
        onReturnLobby={() => socket.emit('host:return-lobby')}
        onSetPaused={handleSetPaused}
        onCloseRoom={handleCloseRoom}
        subscribeInputs={subscribeInputs}
      />
    );
  }

  if (mode === 'player' && room && playerId) {
    return (
      <PlayerView
        room={room}
        playerId={playerId}
        phoneState={phoneState}
        onUpdateProfile={(patch: { accessory?: AccessoryId; color?: string }) =>
          socket.emit('player:update-profile', patch)
        }
        onReact={(emoji: EmojiReaction) =>
          socket.emit('player:react', { emoji })
        }
        onVote={(gameId: GameId) => socket.emit('player:vote-game', { gameId })}
        onInput={(input: PlayerInputPayload) =>
          socket.emit('player:input', input)
        }
        onLeave={handleLeavePlayer}
      />
    );
  }

  return (
    <LandingPage
      initialRoomCode={initialRoomParam}
      onCreateRoom={handleCreateRoom}
      onJoinRoom={handleJoinRoom}
      creatingRoom={creatingRoom}
      bannerMessage={banner}
      onDismissBanner={() => setBanner(null)}
    />
  );
}

export default App;
