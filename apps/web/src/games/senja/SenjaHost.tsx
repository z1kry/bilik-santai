import { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, LogOut, Maximize2, Minimize2 } from 'lucide-react';
import type {
  FinishRoundPayload,
  PhoneStateUpdate,
} from '@bilik-santai/shared';
import type { HostGameProps } from '../types';

interface SenjaGodotWindow extends Window {
  __senjaReceive?: (raw: string) => void;
}

const ACT_BUTTONS = [
  { act: 1, label: 'I' },
  { act: 2, label: 'II' },
  { act: 3, label: 'III' },
  { act: 4, label: 'IV' },
  { act: 5, label: 'V' },
  { act: 6, label: 'Subuh' },
];

export function SenjaHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const roomRef = useRef(room);
  roomRef.current = room;

  const [godotReady, setGodotReady] = useState(false);
  const [currentAct, setCurrentAct] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const initializedRef = useRef(false);

  const sendToGodot = useCallback((msg: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow as SenjaGodotWindow | null;
    if (win && typeof win.__senjaReceive === 'function') {
      try {
        win.__senjaReceive(JSON.stringify(msg));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }, []);

  const initGodotRoom = useCallback(() => {
    if (initializedRef.current) return;
    const ok = sendToGodot({
      type: 'init',
      players: roomRef.current.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
      })),
    });
    if (ok) {
      initializedRef.current = true;
      setGodotReady(true);
    }
  }, [sendToGodot]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object' || data.source !== 'senja-godot') {
        return;
      }

      if (data.type === 'ready') {
        initGodotRoom();
        return;
      }

      if (data.type === 'state' && data.payload?.states) {
        const states = data.payload.states as Record<string, PhoneStateUpdate>;
        for (const [playerId, st] of Object.entries(states)) {
          if (st.gameId === 'senja') {
            setCurrentAct(st.actNumber);
          }
          onSendPhoneState(st, playerId);
        }
        return;
      }

      if (data.type === 'finish' && data.payload) {
        const payload = data.payload as {
          headline?: string;
          scores?: FinishRoundPayload['scores'];
        };
        onFinishRound({
          gameId: 'senja',
          headline: payload.headline || 'SENJA — Beyond Waktu Senja',
          scores: payload.scores || {},
        });
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [initGodotRoom, onFinishRound, onSendPhoneState]);

  useEffect(() => {
    if (godotReady) return;
    const id = window.setInterval(() => {
      initGodotRoom();
    }, 350);
    return () => window.clearInterval(id);
  }, [godotReady, initGodotRoom]);

  useEffect(() => {
    return subscribeInputs((playerId, input) => {
      if (input.gameId !== 'senja') return;
      sendToGodot({
        type: 'input',
        playerId,
        input,
      });
    });
  }, [subscribeInputs, sendToGodot]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  const handleJumpAct = (act: number) => {
    setCurrentAct(act);
    sendToGodot({ type: 'jump-act', act });
  };

  const handleEndAndTally = () => {
    const sent = sendToGodot({ type: 'host-finish' });
    if (!sent) {
      const scores: FinishRoundPayload['scores'] = {};
      for (const p of room.players) {
        scores[p.id] = { points: 120, badge: '🏮 Senja Traveler' };
      }
      onFinishRound({
        gameId: 'senja',
        headline: 'SENJA Journey Tallied',
        scores,
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[100dvh] bg-[#050505] overflow-hidden select-none"
    >
      <iframe
        ref={iframeRef}
        src="/games/senja/index.html?v=1"
        title="SENJA — Monochrome Malaysian Folklore Platformer"
        className="w-full h-full border-0 block bg-[#050505]"
        allow="autoplay; fullscreen"
      />

      {/* Minimalist Monochrome Loading Veil */}
      {!godotReady && (
        <div className="absolute inset-0 bg-[#050505] flex flex-col items-center justify-center p-6 text-center z-20 text-[#E5E5E5]">
          <div className="border border-neutral-700 bg-[#0C0C0C] px-10 py-8 max-w-md w-full rounded-xl shadow-2xl">
            <div className="tracking-[0.45em] text-4xl font-light text-[#E5E5E5]">
              SENJA
            </div>
            <p className="text-xs tracking-widest uppercase text-neutral-400 mt-3">
              Entering waktu senja...
            </p>
            <div className="mt-5 h-1.5 w-full bg-neutral-800 rounded-full overflow-hidden">
              <div className="h-full w-2/3 bg-neutral-300 animate-pulse" />
            </div>
            <p className="text-[11px] text-neutral-500 mt-4">
              Room {room.code} · {room.players.length}{' '}
              {room.players.length === 1 ? 'Traveler' : 'Travelers'}
            </p>
          </div>
        </div>
      )}

      {/* Subtle Monochrome Spectator Reactions */}
      {reactions.length > 0 && (
        <div className="pointer-events-none absolute top-5 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20">
          {reactions.slice(-4).map((r) => (
            <div
              key={r.id}
              className="px-3 py-1 rounded-full bg-black/80 border border-neutral-600 text-neutral-200 text-xs font-semibold grayscale"
            >
              <span className="mr-1">{r.emoji}</span>
              <span>{r.playerName}</span>
            </div>
          ))}
        </div>
      )}

      {/* Discreet Monochrome Host Dock (Act 1-5 Jump + Controls) */}
      <div className="absolute bottom-3 right-3 z-30 flex items-center gap-1.5 bg-black/80 backdrop-blur-sm border border-neutral-700 rounded-lg px-2 py-1.5 text-[#E5E5E5]">
        <span className="text-[10px] tracking-wider uppercase text-neutral-400 px-1 hidden md:inline">
          ACT
        </span>
        {ACT_BUTTONS.map((b) => (
          <button
            key={b.act}
            type="button"
            onClick={() => handleJumpAct(b.act)}
            className={`px-2 py-0.5 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
              currentAct === b.act
                ? 'bg-[#E5E5E5] text-black border-[#E5E5E5]'
                : 'bg-neutral-900 text-neutral-300 border-neutral-700 hover:border-neutral-400'
            }`}
            title={`Jump to Act ${b.label}`}
          >
            {b.label}
          </button>
        ))}

        <div className="w-px h-4 bg-neutral-700 mx-0.5" />

        <button
          type="button"
          onClick={handleEndAndTally}
          className="flex items-center gap-1 px-2 py-1 rounded bg-neutral-200 text-black text-[11px] font-bold cursor-pointer hover:bg-white"
          title="Finish & Tally"
        >
          <Flag className="w-3 h-3" />
          Tally
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="p-1 rounded bg-neutral-900 text-neutral-200 border border-neutral-700 cursor-pointer hover:border-neutral-400"
          title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen TV'}
        >
          {isFullscreen ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
        </button>
        <button
          type="button"
          onClick={onExitToLobby}
          className="flex items-center gap-1 px-2 py-1 rounded bg-neutral-900 text-neutral-300 border border-neutral-700 text-[11px] font-bold cursor-pointer hover:border-neutral-400"
          title="Return to Lobby"
        >
          <LogOut className="w-3 h-3" />
          Lobby
        </button>
      </div>
    </div>
  );
}
