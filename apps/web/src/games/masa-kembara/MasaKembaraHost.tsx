import { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, LogOut, Maximize2, Minimize2 } from 'lucide-react';
import type {
  FinishRoundPayload,
  PhoneStateUpdate,
} from '@bilik-santai/shared';
import type { HostGameProps } from '../types';

interface GodotWindow extends Window {
  __kembaraReceive?: (raw: string) => void;
}

export function MasaKembaraHost({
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const initializedRef = useRef(false);

  const sendToGodot = useCallback((msg: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow as GodotWindow | null;
    if (win && typeof win.__kembaraReceive === 'function') {
      try {
        win.__kembaraReceive(JSON.stringify(msg));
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

  // Listen to Godot WebBridge postMessage events
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object' || data.source !== 'masa-kembara-godot') {
        return;
      }

      if (data.type === 'ready') {
        initGodotRoom();
        return;
      }

      if (data.type === 'state' && data.payload?.states) {
        const states = data.payload.states as Record<string, PhoneStateUpdate>;
        for (const [playerId, st] of Object.entries(states)) {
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
          gameId: 'masa-kembara',
          headline: payload.headline || 'Masa Kembara Expedition Complete!',
          scores: payload.scores || {},
        });
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [initGodotRoom, onFinishRound, onSendPhoneState]);

  // Safety fallback poll in case Godot became ready before listener attached
  useEffect(() => {
    if (godotReady) return;
    const id = window.setInterval(() => {
      initGodotRoom();
    }, 350);
    return () => window.clearInterval(id);
  }, [godotReady, initGodotRoom]);

  // Forward BilikSantai phone inputs directly into Godot 4.3
  useEffect(() => {
    return subscribeInputs((playerId, input) => {
      if (input.gameId !== 'masa-kembara') return;
      sendToGodot({
        type: 'input',
        playerId,
        input,
      });
    });
  }, [subscribeInputs, sendToGodot]);

  // Track fullscreen toggle state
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

  const handleEndAndTally = () => {
    const sent = sendToGodot({ type: 'host-finish' });
    if (!sent) {
      const scores: FinishRoundPayload['scores'] = {};
      for (const p of room.players) {
        scores[p.id] = { points: 100, badge: '🧭 Kembara Adventurer' };
      }
      onFinishRound({
        gameId: 'masa-kembara',
        headline: 'Masa Kembara Expedition Tallied!',
        scores,
      });
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[100dvh] bg-[#0F172A] overflow-hidden select-none"
    >
      {/* Godot 4.3 2.5D HTML5 WebAssembly Canvas */}
      <iframe
        ref={iframeRef}
        src="/games/masa-kembara/index.html?v=2"
        title="Masa Kembara — Godot 4.3 2.5D RPG"
        className="w-full h-full border-0 block bg-[#0F172A]"
        allow="autoplay; fullscreen"
      />

      {/* Sleek Loading Overlay until Godot 4.3 posts ready */}
      {!godotReady && (
        <div className="absolute inset-0 bg-[#131926] flex flex-col items-center justify-center p-6 text-center z-20">
          <div className="neo-card bg-[#FEF3C7] border-[#451A03] text-[#451A03] px-8 py-6 max-w-md w-full">
            <div className="text-5xl mb-3">🧭</div>
            <h2 className="font-display text-3xl font-extrabold tracking-tight">
              Masa Kembara
            </h2>
            <p className="text-sm font-bold text-[#78350F] mt-1.5">
              Loading Godot 4.3 2.5D Engine & Kampung Town Hub...
            </p>
            <div className="mt-4 h-3 w-full rounded-full bg-[#FDE68A] border-2 border-[#451A03] overflow-hidden">
              <div className="h-full w-2/3 bg-[#D97706] animate-pulse rounded-full" />
            </div>
            <p className="text-xs font-semibold text-[#92400E] mt-3">
              Room <span className="font-black">{room.code}</span> ·{' '}
              {room.players.length}{' '}
              {room.players.length === 1 ? 'Adventurer' : 'Adventurers'} Ready
            </p>
          </div>
        </div>
      )}

      {/* Floating Spectator & Player Emoji Cheers */}
      {reactions.length > 0 && (
        <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20">
          {reactions.slice(-5).map((r) => (
            <div
              key={r.id}
              className="neo-pill bg-white/95 text-[#0F172A] px-3 py-1 text-sm font-extrabold shadow-md animate-bounce"
            >
              <span className="text-lg mr-1">{r.emoji}</span>
              <span>{r.playerName}</span>
            </div>
          ))}
        </div>
      )}

      {/* Compact Host Control Dock (Bottom-Right — stays clear of Godot HUD & Dialogue) */}
      <div className="absolute bottom-3 right-3 z-30 flex items-center gap-1.5 bg-[#0F172A]/85 backdrop-blur-sm border-2 border-[#FFC83D]/70 rounded-xl px-2.5 py-1.5 shadow-lg">
        <span className="text-[11px] font-extrabold text-[#FDE68A] px-1.5 hidden sm:inline">
          ROOM {room.code}
        </span>
        <button
          type="button"
          onClick={handleEndAndTally}
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFC83D] text-[#0F172A] text-xs font-extrabold border-2 border-[#0F172A] cursor-pointer hover:brightness-105"
          title="Finish expedition and tally leaderboard scores"
        >
          <Flag className="w-3.5 h-3.5" />
          End & Tally
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="flex items-center justify-center p-1.5 rounded-lg bg-white/90 text-[#0F172A] border-2 border-[#0F172A] cursor-pointer hover:bg-white"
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
          className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-200 text-[#0F172A] text-xs font-extrabold border-2 border-[#0F172A] cursor-pointer hover:bg-white"
          title="Return to Room Lobby"
        >
          <LogOut className="w-3.5 h-3.5" />
          Lobby
        </button>
      </div>
    </div>
  );
}
