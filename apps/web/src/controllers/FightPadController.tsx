import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type SantaiFightInput,
  type SantaiFightPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';

interface FightPadControllerProps {
  phoneState: SantaiFightPhoneState | null;
  onInput: (input: SantaiFightInput) => void;
  onReact: (emoji: EmojiReaction) => void;
  onRequestLandscape?: () => void;
}

export function FightPadController({
  phoneState,
  onInput,
  onReact,
  onRequestLandscape,
}: FightPadControllerProps) {
  const moveRef = useRef(0);
  const blockRef = useRef(false);
  const [holdingDir, setHoldingDir] = useState<-1 | 0 | 1>(0);
  const [holdingBlock, setHoldingBlock] = useState(false);

  const sendState = useCallback(
    (burst?: Partial<SantaiFightInput>) => {
      onInput({
        gameId: 'santai-fight',
        moveX: moveRef.current,
        block: blockRef.current,
        ...burst,
      });
    },
    [onInput],
  );

  // Release held buttons cleanly on unmount or blur
  useEffect(() => {
    const reset = () => {
      moveRef.current = 0;
      blockRef.current = false;
      setHoldingDir(0);
      setHoldingBlock(false);
      sendState();
    };
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('blur', reset);
    };
  }, [sendState]);

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-center">
        <div className="neo-card p-6 bg-white">
          <div className="text-4xl mb-2">🥊</div>
          <div className="font-display text-2xl font-bold">
            Entering 3D Rooftop Dojo...
          </div>
          <p className="text-sm font-semibold text-slate-600 mt-1">
            Look up at the Host screen — your arcade fightpad will light up in a second!
          </p>
        </div>
      </div>
    );
  }

  // ─── Spectator Pure Cheer Pad ────────────────────────────────────
  if (phoneState.role === 'spectator') {
    return (
      <div className="flex-1 flex flex-col justify-between p-4 gap-4 select-none">
        <div className="neo-card bg-white p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider">
            <span className="neo-pill bg-[#FFC83D] px-2.5 py-0.5 text-[#0F172A]">
              👀 SPECTATOR · ROUND {phoneState.roundNum}
            </span>
            <span className="neo-pill bg-[#0F172A] text-white px-2.5 py-0.5">
              ⏱ {phoneState.timer}s
            </span>
          </div>

          {/* Live Fighter HP Bars */}
          <div className="space-y-2.5">
            <div>
              <div className="flex justify-between text-xs font-extrabold mb-1">
                <span>
                  {phoneState.p1Name} ({phoneState.p1Wins}W)
                </span>
                <span>{phoneState.p1Hp} HP</span>
              </div>
              <div className="h-3.5 rounded-full border-2 border-[#0F172A] bg-slate-200 overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${phoneState.p1Hp}%`,
                    backgroundColor: phoneState.p1Color,
                  }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-extrabold mb-1">
                <span>
                  {phoneState.p2Name} ({phoneState.p2Wins}W)
                </span>
                <span>{phoneState.p2Hp} HP</span>
              </div>
              <div className="h-3.5 rounded-full border-2 border-[#0F172A] bg-slate-200 overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{
                    width: `${phoneState.p2Hp}%`,
                    backgroundColor: phoneState.p2Color,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="neo-card bg-[#F8FBFF] p-4 flex-1 flex flex-col justify-center">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 text-center mb-3">
            Tap to Cheer on the 3D Dojo Screen
          </div>
          <div className="grid grid-cols-3 gap-3">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(18);
                  onReact(emoji);
                }}
                className="neo-btn bg-white py-5 text-4xl active:scale-95"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── Active Fighter Landscape Arcade Fightpad ────────────────────
  const isP1 = phoneState.role === 'p1';
  const myHp = isP1 ? phoneState.p1Hp : phoneState.p2Hp;
  const mySuper = isP1 ? phoneState.p1Super : phoneState.p2Super;
  const myColor = isP1 ? phoneState.p1Color : phoneState.p2Color;
  const superReady = mySuper >= 100;

  const setDir = (dir: -1 | 0 | 1) => {
    onRequestLandscape?.();
    moveRef.current = dir;
    setHoldingDir(dir);
    sendState();
  };

  const setBlock = (active: boolean) => {
    onRequestLandscape?.();
    blockRef.current = active;
    setHoldingBlock(active);
    if (active) triggerHaptic(12);
    sendState();
  };

  const fireAction = (action: 'jump' | 'punch' | 'kick' | 'special') => {
    onRequestLandscape?.();
    triggerHaptic(action === 'special' ? 40 : action === 'kick' ? 24 : 16);
    sendState({ [action]: true });
  };

  return (
    <div className="flex-1 flex flex-col p-2.5 gap-2.5 select-none controller-surface overflow-hidden">
      {/* Compact Top Fighter Status Strip */}
      <div className="neo-card-sm bg-white px-3 py-1.5 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span
            className="w-3 h-3 rounded-full border border-[#0F172A] shrink-0"
            style={{ backgroundColor: myColor }}
          />
          <span className="font-display font-bold text-xs shrink-0">
            {isP1 ? 'P1' : 'P2'} HP
          </span>
          <div className="flex-1 h-3 rounded-full border-2 border-[#0F172A] bg-slate-200 overflow-hidden max-w-[140px]">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${myHp}%`,
                backgroundColor: myHp > 30 ? '#22C55E' : '#EF4444',
              }}
            />
          </div>
          <span className="text-[11px] font-extrabold">{myHp}%</span>
        </div>

        <div className="neo-pill bg-[#0F172A] text-white px-2.5 py-0.5 text-[11px] shrink-0">
          R{phoneState.roundNum} · {phoneState.p1Wins}–{phoneState.p2Wins} ·{' '}
          {phoneState.timer}s
        </div>

        <div className="flex items-center gap-1.5 flex-1 justify-end min-w-0">
          <span className="text-[11px] font-extrabold text-[#FF7A1A] shrink-0">
            ⚡{mySuper}%
          </span>
          <div className="w-20 h-3 rounded-full border-2 border-[#0F172A] bg-slate-200 overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${
                superReady ? 'bg-[#FFC83D] animate-pulse' : 'bg-[#00D4FF]'
              }`}
              style={{ width: `${mySuper}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Split Landscape Fightpad */}
      <div className="flex-1 grid grid-cols-12 gap-3 min-h-0">
        {/* Left Hand: Movement + Jump */}
        <div className="col-span-5 flex flex-col gap-2 min-h-0">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              fireAction('jump');
            }}
            className="neo-btn bg-[#FFC83D] text-[#0F172A] py-2.5 text-sm font-extrabold rounded-2xl shrink-0"
          >
            ▲ JUMP
          </button>

          <div className="flex-1 grid grid-cols-2 gap-2 min-h-0">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDir(-1);
              }}
              onPointerUp={() => setDir(0)}
              onPointerCancel={() => setDir(0)}
              className={`neo-btn rounded-2xl text-2xl font-extrabold flex flex-col items-center justify-center ${
                holdingDir === -1
                  ? 'bg-[#00D4FF] text-[#0F172A] translate-y-0.5'
                  : 'bg-white text-[#0F172A]'
              }`}
            >
              <span>◀</span>
              <span className="text-[10px] uppercase tracking-wider">Left</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.currentTarget.setPointerCapture(e.pointerId);
                setDir(1);
              }}
              onPointerUp={() => setDir(0)}
              onPointerCancel={() => setDir(0)}
              className={`neo-btn rounded-2xl text-2xl font-extrabold flex flex-col items-center justify-center ${
                holdingDir === 1
                  ? 'bg-[#00D4FF] text-[#0F172A] translate-y-0.5'
                  : 'bg-white text-[#0F172A]'
              }`}
            >
              <span>▶</span>
              <span className="text-[10px] uppercase tracking-wider">Right</span>
            </button>
          </div>
        </div>

        {/* Right Hand: Punch, Kick, Block, Super */}
        <div className="col-span-7 grid grid-cols-2 grid-rows-2 gap-2.5 min-h-0">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              fireAction('punch');
            }}
            className="neo-btn bg-[#FF7A1A] text-[#0F172A] rounded-2xl text-lg font-extrabold flex flex-col items-center justify-center"
          >
            <span className="text-2xl leading-none">👊</span>
            <span>PUNCH</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              fireAction('kick');
            }}
            className="neo-btn bg-[#00D4FF] text-[#0F172A] rounded-2xl text-lg font-extrabold flex flex-col items-center justify-center"
          >
            <span className="text-2xl leading-none">🦵</span>
            <span>KICK</span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setBlock(true);
            }}
            onPointerUp={() => setBlock(false)}
            onPointerCancel={() => setBlock(false)}
            className={`neo-btn rounded-2xl text-base font-extrabold flex flex-col items-center justify-center ${
              holdingBlock
                ? 'bg-[#0F172A] text-[#00D4FF] translate-y-0.5'
                : 'bg-white text-[#0F172A]'
            }`}
          >
            <span className="text-xl leading-none">🛡️</span>
            <span>{holdingBlock ? 'BLOCKING' : 'HOLD BLOCK'}</span>
          </button>

          <button
            type="button"
            disabled={!superReady}
            onPointerDown={(e) => {
              e.preventDefault();
              if (superReady) fireAction('special');
            }}
            className={`neo-btn rounded-2xl text-base font-extrabold flex flex-col items-center justify-center ${
              superReady
                ? 'bg-[#FFC83D] text-[#0F172A] animate-pulse'
                : 'bg-slate-200 text-slate-500'
            }`}
          >
            <span className="text-xl leading-none">⚡</span>
            <span>{superReady ? 'SUPER READY!' : `SUPER ${mySuper}%`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
