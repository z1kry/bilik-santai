import { useEffect, useRef, useState } from 'react';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import type { HostGameProps } from '../types';
import { Avatar } from '../../components/Avatar';
import { DonkeyTable3D, type SeatScreenAnchor } from './DonkeyTable3D';
import { getDonkeyCardDataUrl } from './donkeyCardArt';
import {
  DonkeyEngine,
  getActiveSeats,
  type DonkeyEngineState,
  type DonkeyVisualEvent,
} from './donkeyEngine';
import {
  playCardPull,
  playHeeHaw,
  playHoverTick,
  playNoPair,
  playNudgeBoing,
  playPairSlam,
  playPlayerSafe,
  playShuffleRiffle,
} from './donkeySfx';

export function SantaiDonkeyHost({
  room,
  reactions,
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const tableRef = useRef<DonkeyTable3D | null>(null);
  const engineRef = useRef<DonkeyEngine | null>(null);
  const mutedRef = useRef(false);

  const [muted, setMuted] = useState(false);
  const [snap, setSnap] = useState<DonkeyEngineState | null>(null);
  const [anchors, setAnchors] = useState<SeatScreenAnchor[]>([]);
  const [slamToast, setSlamToast] = useState<{
    id: number;
    playerName: string;
    animalName: string;
    cardUrl: string;
  } | null>(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    if (!mountRef.current) return;

    const table = new DonkeyTable3D(mountRef.current, (nextAnchors) => {
      setAnchors(nextAnchors);
    });
    tableRef.current = table;

    const handleVisualEvent = (ev: DonkeyVisualEvent) => {
      const m = mutedRef.current;
      switch (ev.type) {
        case 'deal-complete':
          if (!m) playShuffleRiffle();
          break;
        case 'opening-pair':
          table.triggerPairSlamAnim(ev.playerId, ev.animalId, false);
          if (!m) playHoverTick();
          break;
        case 'hover':
          if (!m) playHoverTick();
          break;
        case 'shuffle':
          table.triggerShuffleAnim(ev.playerId);
          if (!m) playShuffleRiffle();
          break;
        case 'nudge':
          if (ev.cardIndex !== null && !m) playNudgeBoing();
          break;
        case 'card-pull':
          table.triggerCardPullAnim(ev.victimId, ev.pickerId);
          if (!m) playCardPull();
          break;
        case 'pair-slam': {
          table.triggerPairSlamAnim(ev.pickerId, ev.animalId, true);
          if (!m) playPairSlam();
          const seat = engineRef.current?.state.seats.find(
            (s) => s.playerId === ev.pickerId,
          );
          setSlamToast({
            id: Date.now(),
            playerName: seat?.name ?? 'Player',
            animalName: ev.name,
            cardUrl: getDonkeyCardDataUrl(ev.animalId),
          });
          window.setTimeout(() => {
            setSlamToast((curr) =>
              curr && Date.now() - curr.id >= 2000 ? null : curr,
            );
          }, 2200);
          break;
        }
        case 'no-pair':
          if (!m) playNoPair();
          break;
        case 'player-safe':
          table.triggerSafeBurst(ev.playerId);
          if (!m) playPlayerSafe();
          break;
        case 'donkey-reveal':
          table.triggerDonkeyRevealAnim(ev.loserId);
          if (!m) playHeeHaw();
          break;
      }
    };

    const engine = new DonkeyEngine(
      room.players,
      handleVisualEvent,
      (payload) => onFinishRound(payload),
    );
    engineRef.current = engine;
    table.syncState(engine.state);
    setSnap({ ...engine.state });

    // Subscribe to player inputs from phones
    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'santai-donkey') return;
      engine.handleInput(playerId, input);
      table.syncState(engine.state);
      setSnap({ ...engine.state });
      syncAllPhones(engine, Date.now());
    });

    const syncAllPhones = (eng: DonkeyEngine, now: number) => {
      for (const p of room.players) {
        if (p.isBot) continue;
        onSendPhoneState(eng.buildPhoneState(p.id, now), p.id);
      }
    };

    syncAllPhones(engine, Date.now());

    // 150ms engine tick + phone sync
    let lastPhoneSync = 0;
    const timer = window.setInterval(() => {
      const now = Date.now();
      engine.tick(now);
      table.syncState(engine.state);
      setSnap({ ...engine.state });

      if (now - lastPhoneSync >= 220) {
        lastPhoneSync = now;
        syncAllPhones(engine, now);
      }
    }, 140);

    return () => {
      window.clearInterval(timer);
      unsub();
      table.dispose();
      tableRef.current = null;
      engineRef.current = null;
    };
  }, [room.players, onFinishRound, onSendPhoneState, subscribeInputs]);

  const activeCount = snap ? getActiveSeats(snap).length : room.players.length;
  const recentPair =
    snap && snap.discardPairs.length > 0
      ? snap.discardPairs[snap.discardPairs.length - 1]
      : null;
  const turnSecondsLeft = snap
    ? Math.max(0, Math.ceil((snap.phaseEndsAt - Date.now()) / 1000))
    : 0;
  const loserSeat =
    snap?.donkeyLoserId
      ? snap.seats.find((s) => s.playerId === snap.donkeyLoserId) ?? null
      : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0E1614] select-none text-white">
      {/* Three.js 3D Parlor Card Table */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Parlor HUD Bar */}
      <header className="absolute top-0 left-0 right-0 z-20 px-5 py-3 flex items-center justify-between gap-4 pointer-events-none">
        {/* Left: Game Brand + Deck Status */}
        <div className="pointer-events-auto flex items-center gap-3 bg-[#1C1917]/90 border-[3px] border-[#F59E0B] rounded-2xl px-4 py-2 shadow-xl backdrop-blur">
          <span className="text-2xl">🫏</span>
          <div>
            <div className="font-display text-lg font-extrabold tracking-tight text-[#FEF3C7] leading-tight">
              Santai Donkey
            </div>
            <div className="text-xs font-bold text-[#FBBF24]">
              {activeCount} still in · {snap?.discardPairs.length ?? 0} pairs cleared
            </div>
          </div>
        </div>

        {/* Center: Live Action Banner */}
        <div className="flex flex-col items-center text-center bg-[#1C1917]/90 border-[3px] border-[#FACC15] rounded-2xl px-6 py-2 shadow-2xl backdrop-blur max-w-xl">
          <div className="font-display text-xl md:text-2xl font-extrabold text-[#FEF08A] leading-tight">
            {snap?.bannerText ?? 'Setting up the table...'}
          </div>
          <div className="text-xs md:text-sm font-semibold text-amber-100/85 mt-0.5 flex items-center gap-2">
            <span>{snap?.subBannerText ?? ''}</span>
            {snap?.phase === 'picking' && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-400/60 text-amber-200 font-extrabold text-xs">
                ⏱ {turnSecondsLeft}s
              </span>
            )}
          </div>
        </div>

        {/* Right: Audio & Exit */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMuted((v) => !v)}
            className="neo-pill px-3 py-2 bg-[#1C1917]/90 text-[#FEF3C7] border-[#F59E0B] cursor-pointer"
            title={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            className="neo-pill px-3.5 py-2 bg-[#FFFBEB] text-[#0F172A] text-sm cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Lobby
          </button>
        </div>
      </header>

      {/* Projected 3D Seat Badges */}
      <div className="absolute inset-0 z-10 pointer-events-none">
        {snap?.seats.map((seat) => {
          const anchor = anchors.find((a) => a.playerId === seat.playerId);
          if (!anchor) return null;
          const isPicker =
            (snap.phase === 'picking' || snap.phase === 'slam-pair') &&
            snap.pickerId === seat.playerId;
          const isVictim =
            snap.phase === 'picking' && snap.victimId === seat.playerId;
          const isSafe = seat.escapedRank !== null;
          const isDonkey = snap.donkeyLoserId === seat.playerId;

          return (
            <div
              key={seat.playerId}
              style={{
                left: `${anchor.x * 100}%`,
                top: `${anchor.y * 100}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className={`absolute transition-all duration-150 ${
                isPicker || isVictim || isDonkey ? 'scale-105 z-20' : 'scale-95 opacity-95'
              }`}
            >
              {/* Animated Donkey Ears drop on the loser! */}
              {isDonkey && (
                <div className="flex justify-center gap-2 -mb-2 animate-bounce text-3xl drop-shadow">
                  <span>🫏</span>
                  <span>👑</span>
                </div>
              )}

              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border-[2.5px] shadow-xl backdrop-blur-md whitespace-nowrap ${
                  isDonkey
                    ? 'bg-red-900/95 border-amber-400 text-amber-100'
                    : isSafe
                      ? 'bg-emerald-900/90 border-emerald-400 text-emerald-100'
                      : isPicker
                        ? 'bg-amber-950/95 border-[#FACC15] text-amber-100'
                        : isVictim
                          ? 'bg-orange-950/95 border-orange-400 text-orange-100'
                          : 'bg-[#1C1917]/85 border-white/25 text-white'
                }`}
              >
                <Avatar color={seat.color} accessory={seat.accessory} size={30} />
                <div className="leading-tight">
                  <div className="font-display font-extrabold text-sm flex items-center gap-1.5">
                    <span>{seat.name}</span>
                    {seat.isBot && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/15 font-bold">
                        BOT
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-bold opacity-90">
                    {isDonkey
                      ? '🫏 THE DONKEY!'
                      : isSafe
                        ? `✅ SAFE #${seat.escapedRank}`
                        : isPicker
                          ? `🎯 PICKING · ${seat.hand.length} cards`
                          : isVictim
                            ? `😰 BEING PICKED · ${seat.hand.length} cards`
                            : `🃏 ${seat.hand.length} card${seat.hand.length === 1 ? '' : 's'}`}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom-Left: Latest Discarded Pair Preview */}
      {recentPair && snap?.phase !== 'reveal-donkey' && (
        <div className="absolute bottom-4 left-5 z-20 flex items-center gap-3 bg-[#1C1917]/90 border-2 border-amber-400/70 rounded-2xl px-3.5 py-2 shadow-xl backdrop-blur">
          <img
            src={getDonkeyCardDataUrl(recentPair.animalId)}
            alt={recentPair.name}
            className="w-11 h-16 rounded-lg shadow border border-amber-300/60 object-cover"
          />
          <div className="leading-tight">
            <div className="text-[10px] uppercase tracking-wider font-extrabold text-amber-300">
              Latest Pair Cleared
            </div>
            <div className="font-display font-bold text-base text-white">
              {recentPair.name}
            </div>
            <div className="text-xs text-amber-100/80">
              by {recentPair.playerName}
            </div>
          </div>
        </div>
      )}

      {/* Celebratory Pair Slam Toast */}
      {slamToast && snap?.phase !== 'reveal-donkey' && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-[#1C1917] border-[3px] border-[#1C1917] rounded-2xl px-5 py-2.5 shadow-2xl animate-bounce">
          <img
            src={slamToast.cardUrl}
            alt={slamToast.animalName}
            className="w-10 h-14 rounded-md border-2 border-[#1C1917] shadow"
          />
          <div>
            <div className="font-display text-lg font-black leading-tight">
              💥 PAIR SLAM! {slamToast.animalName}
            </div>
            <div className="text-xs font-extrabold">
              {slamToast.playerName} tossed a matching pair!
            </div>
          </div>
        </div>
      )}

      {/* Hilarious Donkey Finale Spotlight Overlay */}
      {snap?.phase === 'reveal-donkey' && loserSeat && (
        <div className="absolute inset-x-0 bottom-8 z-30 flex justify-center pointer-events-none px-4">
          <div className="bg-gradient-to-b from-[#991B1B] to-[#450A0A] border-4 border-[#FACC15] rounded-3xl px-8 py-5 shadow-2xl text-center max-w-xl animate-pulse">
            <div className="text-4xl mb-1">🫏 HEE-HAW!! 🫏</div>
            <div className="font-display text-3xl md:text-4xl font-black text-[#FEF08A]">
              {loserSeat.name} IS THE DONKEY!
            </div>
            <div className="text-sm font-bold text-amber-100 mt-1">
              Everyone else escaped SAFE — crowning the Donkey Ears...
            </div>
          </div>
        </div>
      )}

      {/* Live Floating Emoji Reactions */}
      <div className="absolute top-20 right-5 z-30 flex flex-col gap-2 pointer-events-none">
        {(reactions ?? []).slice(-5).map((r) => (
          <div
            key={r.id}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1C1917]/90 border-2 border-white/30 shadow-lg text-sm font-bold"
          >
            <span className="text-xl">{r.emoji}</span>
            <span style={{ color: r.color }}>{r.playerName}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
