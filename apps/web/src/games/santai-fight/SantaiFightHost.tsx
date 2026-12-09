import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import type { SantaiFightInput } from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface GodotFightState {
  p1Hp: number;
  p2Hp: number;
  p1Super: number;
  p2Super: number;
  p1Wins: number;
  p2Wins: number;
  roundNum: number;
  timer: number;
  phase: 'intro' | 'fighting' | 'round_over' | 'match_over';
  banner: string;
}

export function SantaiFightHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const readyRef = useRef(false);
  const finishedRef = useRef(false);
  const prevHpRef = useRef({ p1: 100, p2: 100 });

  const p1 = room.players[0];
  const p2 = room.players[1] ?? room.players[0];
  const spectators = room.players.slice(2);

  const [engineReady, setEngineReady] = useState(false);
  const [fight, setFight] = useState<GodotFightState>({
    p1Hp: 100,
    p2Hp: 100,
    p1Super: 0,
    p2Super: 0,
    p1Wins: 0,
    p2Wins: 0,
    roundNum: 1,
    timer: 60,
    phase: 'intro',
    banner: 'Loading Godot 3D Dojo...',
  });

  const postToGodot = (msg: Record<string, unknown>) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(JSON.stringify(msg), '*');
  };

  // Sync pause state into Godot engine
  useEffect(() => {
    if (!readyRef.current) return;
    postToGodot({ type: 'pause', paused: room.paused });
  }, [room.paused]);

  // Listen to Godot WebBridge postMessage events + relay phone inputs
  useEffect(() => {
    if (!p1 || !p2) return;
    readyRef.current = false;
    finishedRef.current = false;

    const sendStateToAllPhones = (
      st: GodotFightState,
      hapticSlot?: number,
      hapticMs?: number,
    ) => {
      for (const player of room.players) {
        if (player.isBot) continue;
        const role: 'p1' | 'p2' | 'spectator' =
          player.id === p1.id ? 'p1' : player.id === p2.id ? 'p2' : 'spectator';
        const vibrate =
          hapticMs &&
          ((hapticSlot === 1 && role === 'p1') ||
            (hapticSlot === 2 && role === 'p2'))
            ? hapticMs
            : undefined;
        onSendPhoneState(
          {
            gameId: 'santai-fight',
            role,
            p1Name: p1.name,
            p2Name: p2.name,
            p1Color: p1.color,
            p2Color: p2.color,
            p1Hp: st.p1Hp,
            p2Hp: st.p2Hp,
            p1Super: st.p1Super,
            p2Super: st.p2Super,
            p1Wins: st.p1Wins,
            p2Wins: st.p2Wins,
            roundNum: st.roundNum,
            timer: st.timer,
            phase: st.phase,
            banner: st.banner,
            vibrate,
          },
          player.id,
        );
      }
    };

    const onWindowMessage = (ev: MessageEvent) => {
      const data =
        typeof ev.data === 'string'
          ? (() => {
              try {
                return JSON.parse(ev.data) as Record<string, unknown>;
              } catch {
                return null;
              }
            })()
          : (ev.data as Record<string, unknown> | null);
      if (!data || typeof data !== 'object') return;

      if (data.type === 'ready') {
        readyRef.current = true;
        setEngineReady(true);
        sfx.goSignal();
        postToGodot({
          type: 'init',
          p1Name: p1.name,
          p1Color: p1.color,
          p1IsBot: p1.isBot,
          p2Name: p2.name,
          p2Color: p2.color,
          p2IsBot: p2.isBot,
        });
      } else if (data.type === 'state') {
        const next: GodotFightState = {
          p1Hp: Number(data.p1Hp ?? 100),
          p2Hp: Number(data.p2Hp ?? 100),
          p1Super: Number(data.p1Super ?? 0),
          p2Super: Number(data.p2Super ?? 0),
          p1Wins: Number(data.p1Wins ?? 0),
          p2Wins: Number(data.p2Wins ?? 0),
          roundNum: Number(data.roundNum ?? 1),
          timer: Number(data.timer ?? 60),
          phase:
            (data.phase as GodotFightState['phase']) ?? 'fighting',
          banner: String(data.banner ?? ''),
        };

        if (
          next.p1Hp < prevHpRef.current.p1 ||
          next.p2Hp < prevHpRef.current.p2
        ) {
          sfx.bump();
        }
        prevHpRef.current = { p1: next.p1Hp, p2: next.p2Hp };

        setFight(next);
        sendStateToAllPhones(next);
      } else if (data.type === 'haptic') {
        const slot = Number(data.slot ?? 0);
        const ms = Number(data.ms ?? 25);
        if (ms >= 60) sfx.powerup();
        setFight((curr) => {
          sendStateToAllPhones(curr, slot, ms);
          return curr;
        });
      } else if (data.type === 'match_over' && !finishedRef.current) {
        finishedRef.current = true;
        sfx.victory();
        const winnerSlot = Number(data.winner ?? 1) === 2 ? 2 : 1;
        const w1 = Number(data.p1Wins ?? 0);
        const w2 = Number(data.p2Wins ?? 0);
        const dmg1 = Number(data.p1DamageDealt ?? 0);
        const dmg2 = Number(data.p2DamageDealt ?? 0);
        const winnerPlayer = winnerSlot === 1 ? p1 : p2;

        const scores: Record<string, { points: number; badge?: string }> = {};
        scores[p1.id] = {
          points: winnerSlot === 1 ? 1000 + w1 * 150 + dmg1 : 350 + w1 * 120 + dmg1,
          badge: winnerSlot === 1 ? `🥊 K.O. Champ (${w1}–${w2})` : `${dmg1} DMG`,
        };
        if (p2.id !== p1.id) {
          scores[p2.id] = {
            points: winnerSlot === 2 ? 1000 + w2 * 150 + dmg2 : 350 + w2 * 120 + dmg2,
            badge: winnerSlot === 2 ? `🥊 K.O. Champ (${w2}–${w1})` : `${dmg2} DMG`,
          };
        }
        for (const spec of spectators) {
          scores[spec.id] = { points: 250, badge: '🎉 Ringside Fan' };
        }

        onFinishRound({
          gameId: 'santai-fight',
          headline: `🥊 ${winnerPlayer.name} wins ${w1}–${w2} in Santai Fight!`,
          scores,
        });
      }
    };

    window.addEventListener('message', onWindowMessage);

    const unsubInputs = subscribeInputs((playerId, rawInput) => {
      if (!readyRef.current || room.paused || finishedRef.current) return;
      if (rawInput.gameId !== 'santai-fight') return;
      const slot = playerId === p1.id ? 1 : playerId === p2.id ? 2 : 0;
      if (slot === 0) return;

      const inp = rawInput as SantaiFightInput;
      if (inp.punch || inp.kick || inp.special) {
        sfx.dash();
      }
      postToGodot({
        type: 'input',
        slot,
        moveX: inp.moveX,
        block: inp.block,
        jump: Boolean(inp.jump),
        punch: Boolean(inp.punch),
        kick: Boolean(inp.kick),
        special: Boolean(inp.special),
      });
    });

    return () => {
      window.removeEventListener('message', onWindowMessage);
      unsubInputs();
    };
  }, [room.code, p1?.id, p2?.id, subscribeInputs, onSendPhoneState, onFinishRound]);

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // ignore unsupported fullscreen
    }
  };

  const activeReactions = reactions.slice(-6);

  return (
    <div className="h-screen w-screen bg-[#090E24] text-white flex flex-col overflow-hidden select-none">
      {/* Arcade Fighter Top HUD */}
      <div className="px-4 py-2.5 bg-[#0F172A]/95 border-b-[3px] border-[#00D4FF]/35 z-20 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="neo-pill bg-[#FF7A1A] text-[#0F172A] px-3 py-0.5 text-xs font-display font-bold">
              🥊 Santai Fight · Godot 3D · Best of 3
            </span>
            {spectators.length > 0 && (
              <span className="neo-pill bg-white/15 text-white border-white/25 px-2.5 py-0.5 text-xs">
                👀 {spectators.length} cheering
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleFullscreen}
              className="neo-btn bg-white/15 text-white border-white/25 px-3 py-1 text-xs"
            >
              <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
            </button>
            <button
              type="button"
              onClick={onExitToLobby}
              className="neo-btn bg-white text-[#0F172A] px-3 py-1 text-xs"
            >
              <Home className="w-3.5 h-3.5" /> End Early
            </button>
          </div>
        </div>

        {/* Classic Fighting Game HP + Super Bars + Central Timer */}
        <div className="grid grid-cols-11 items-center gap-2 sm:gap-3">
          {/* Fighter 1 Bars */}
          <div className="col-span-5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Avatar
                  color={p1?.color ?? '#FF7A1A'}
                  accessory={p1?.accessory ?? 'none'}
                  size={26}
                  isBot={p1?.isBot}
                />
                <span className="font-display font-bold text-sm sm:text-base truncate">
                  {p1?.name}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {[0, 1].map((idx) => (
                  <span
                    key={idx}
                    className={`w-3.5 h-3.5 rounded-full border-2 border-white ${
                      fight.p1Wins > idx ? 'bg-[#FFC83D]' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
            <div className="h-5 rounded-full border-2 border-white bg-slate-900 overflow-hidden flex justify-end">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${fight.p1Hp}%`,
                  backgroundColor:
                    fight.p1Hp > 30 ? (p1?.color ?? '#FF7A1A') : '#EF4444',
                }}
              />
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden flex justify-end">
              <div
                className={`h-full transition-all duration-100 ${
                  fight.p1Super >= 100
                    ? 'bg-[#FFC83D] animate-pulse'
                    : 'bg-[#00D4FF]'
                }`}
                style={{ width: `${fight.p1Super}%` }}
              />
            </div>
          </div>

          {/* Center Round Clock */}
          <div className="col-span-1 flex flex-col items-center justify-center">
            <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#00D4FF]">
              R{fight.roundNum}
            </div>
            <div className="neo-card-sm bg-[#FFC83D] text-[#0F172A] px-2.5 py-0.5 font-display text-2xl font-extrabold leading-none">
              {fight.timer}
            </div>
          </div>

          {/* Fighter 2 Bars */}
          <div className="col-span-5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {[0, 1].map((idx) => (
                  <span
                    key={idx}
                    className={`w-3.5 h-3.5 rounded-full border-2 border-white ${
                      fight.p2Wins > idx ? 'bg-[#FFC83D]' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display font-bold text-sm sm:text-base truncate">
                  {p2?.name}
                </span>
                <Avatar
                  color={p2?.color ?? '#00D4FF'}
                  accessory={p2?.accessory ?? 'none'}
                  size={26}
                  isBot={p2?.isBot}
                />
              </div>
            </div>
            <div className="h-5 rounded-full border-2 border-white bg-slate-900 overflow-hidden">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${fight.p2Hp}%`,
                  backgroundColor:
                    fight.p2Hp > 30 ? (p2?.color ?? '#00D4FF') : '#EF4444',
                }}
              />
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-100 ${
                  fight.p2Super >= 100
                    ? 'bg-[#FFC83D] animate-pulse'
                    : 'bg-[#00D4FF]'
                }`}
                style={{ width: `${fight.p2Super}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Godot 4.3 WebAssembly 3D Stage Viewport */}
      <div className="flex-1 relative overflow-hidden bg-[#090E24]">
        <iframe
          ref={iframeRef}
          src="/games/santai-fight/index.html"
          title="Santai Fight Godot 3D Arena"
          className="w-full h-full border-0 block"
          allow="autoplay; fullscreen"
        />

        {/* Godot Loading Splash until WebBridge emits ready */}
        {!engineReady && (
          <div className="absolute inset-0 bg-[#090E24] flex items-center justify-center z-20 p-6">
            <div className="neo-card bg-white text-[#0F172A] px-8 py-6 text-center max-w-sm">
              <div className="text-4xl mb-2 animate-bounce">🥊</div>
              <div className="font-display text-2xl font-extrabold">
                Starting Godot 3D Engine...
              </div>
              <p className="text-xs font-bold text-slate-600 mt-1.5">
                Loading WebAssembly 3D rooftop dojo (cached after first play!)
              </p>
            </div>
          </div>
        )}

        {/* Center Arcade Callout (ROUND 1 · FIGHT! / K.O.!) */}
        {engineReady && fight.banner && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <div className="neo-card bg-[#FFC83D] text-[#0F172A] px-8 py-4 text-center animate-pop">
              <div className="font-display text-4xl sm:text-5xl font-extrabold tracking-wide">
                {fight.banner}
              </div>
            </div>
          </div>
        )}

        {/* Floating Spectator Cheer Reactions */}
        <div className="absolute bottom-4 right-4 flex flex-col items-end gap-1.5 pointer-events-none z-20">
          {activeReactions.map((r) => (
            <div
              key={r.id}
              className="neo-pill bg-white text-[#0F172A] px-3 py-1 text-sm font-bold animate-bounce"
            >
              <span className="text-lg mr-1">{r.emoji}</span>
              <span>{r.playerName}</span>
            </div>
          ))}
        </div>

        {/* Pause Overlay */}
        {room.paused && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center z-30">
            <div className="neo-card bg-white text-[#0F172A] p-6 text-center max-w-sm">
              <Pause className="w-10 h-10 mx-auto mb-2" />
              <div className="font-display text-2xl font-bold">Fight Paused</div>
              <p className="text-sm font-semibold text-slate-600 mt-1">
                Waiting for host or disconnected fighter...
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
