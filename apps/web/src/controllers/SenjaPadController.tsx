import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type SenjaInput,
  type SenjaPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import type { LandscapeRotation } from '../lib/useLandscapeMode';

interface SenjaPadControllerProps {
  phoneState: SenjaPhoneState | null;
  onInput: (input: SenjaInput) => void;
  onReact: (emoji: EmojiReaction) => void;
  rotationDeg?: LandscapeRotation;
  onFirstInteract?: () => void;
}

export function SenjaPadController({
  phoneState,
  onInput,
  onReact,
  rotationDeg = 0,
  onFirstInteract,
}: SenjaPadControllerProps) {
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const stateRef = useRef({
    moveX: 0,
    jump: false,
    crouch: false,
    interact: false,
  });

  const [moveXUi, setMoveXUi] = useState(0);
  const [crouchUi, setCrouchUi] = useState(false);
  const [interactUi, setInteractUi] = useState(false);

  const emitState = useCallback(
    (burst?: Partial<SenjaInput>) => {
      onInput({
        gameId: 'senja',
        moveX: Number(stateRef.current.moveX.toFixed(3)),
        jump: stateRef.current.jump,
        crouch: stateRef.current.crouch,
        interact: stateRef.current.interact,
        ...burst,
      });
    },
    [onInput],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        Math.abs(stateRef.current.moveX) > 0.05 ||
        stateRef.current.crouch ||
        stateRef.current.interact ||
        stateRef.current.jump
      ) {
        emitState();
      }
    }, 55);
    return () => window.clearInterval(id);
  }, [emitState]);

  useEffect(() => {
    const resetAll = () => {
      pointerIdRef.current = null;
      stateRef.current = { moveX: 0, jump: false, crouch: false, interact: false };
      setMoveXUi(0);
      setCrouchUi(false);
      setInteractUi(false);
      emitState();
    };
    window.addEventListener('blur', resetAll);
    return () => window.removeEventListener('blur', resetAll);
  }, [emitState]);

  const updateSlideFromClient = (clientX: number, clientY: number) => {
    const el = sliderRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;

    let lx = rawDx;
    let halfSpan = rect.width * 0.42;
    if (rotationDeg === 90) {
      lx = rawDy;
      halfSpan = rect.height * 0.42;
    } else if (rotationDeg === -90) {
      lx = -rawDy;
      halfSpan = rect.height * 0.42;
    }

    const norm = Math.max(-1, Math.min(1, lx / Math.max(24, halfSpan)));
    const deadzoned = Math.abs(norm) < 0.14 ? 0 : norm;
    stateRef.current.moveX = deadzoned;
    setMoveXUi(deadzoned);
    emitState();
  };

  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-4 bg-[#070707] text-[#E5E5E5]">
        <div className="border border-neutral-700 bg-[#111111] rounded-xl p-6 max-w-xs w-full text-center">
          <div className="tracking-[0.35em] text-2xl font-light">SENJA</div>
          <p className="text-xs text-neutral-400 mt-2">
            Lighting the pelita on the Host TV...
          </p>
        </div>
      </div>
    );
  }

  // Waiting in the Mist (Party Pass-the-Torch Spectator View)
  if (!phoneState.isActiveHolder) {
    return (
      <div className="flex-1 flex flex-col justify-between p-4 bg-[#070707] text-[#E5E5E5]">
        <div className="border border-neutral-800 bg-[#101010] rounded-xl p-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] tracking-[0.25em] uppercase text-neutral-400">
              {phoneState.actTitle}
            </div>
            <div className="text-xs text-neutral-300 mt-0.5">
              {phoneState.actSubtitle}
            </div>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded bg-neutral-900 border border-neutral-700 text-neutral-300">
            Falls: {phoneState.deaths}
          </span>
        </div>

        <div className="text-center my-auto px-4">
          <div className="text-3xl mb-2 grayscale">🏮</div>
          <div className="text-lg font-semibold tracking-wide text-[#E5E5E5]">
            {phoneState.holderName} holds the Pelita
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            Watching from the mist — if they fall, the torch passes to{' '}
            <span className="text-neutral-200 font-semibold">
              {phoneState.nextHolderName}
            </span>
            .
          </p>
        </div>

        <div className="border border-neutral-800 bg-[#101010] rounded-xl p-2.5 text-center">
          <div className="text-[10px] tracking-widest uppercase text-neutral-500 mb-2">
            Whisper to the TV
          </div>
          <div className="flex items-center justify-center gap-2">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(14);
                  onReact(emoji);
                }}
                className="w-11 h-10 rounded-lg bg-neutral-900 border border-neutral-700 text-xl flex items-center justify-center grayscale cursor-pointer active:scale-95"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Active Torch Holder — Minimalist Monochrome Landscape Shadow Pad
  return (
    <div className="flex-1 flex flex-col p-2.5 gap-2 select-none controller-surface overflow-hidden bg-[#070707] text-[#E5E5E5]">
      {/* Minimalist Top Dusk Status Bar */}
      <div className="border border-neutral-800 bg-[#111111] rounded-lg px-3 py-1.5 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="text-xs font-semibold tracking-wider text-[#E5E5E5] truncate">
            {phoneState.actTitle}
          </div>
          <div className="text-[10px] text-neutral-400 truncate">
            {phoneState.interactHint || phoneState.actSubtitle}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[10px] tracking-wider uppercase">
          {phoneState.inWater && (
            <div className="flex items-center gap-1.5 bg-neutral-900 border border-neutral-700 px-2 py-0.5 rounded">
              <span className="text-neutral-300">AIR</span>
              <div className="w-14 h-2 bg-neutral-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#E5E5E5] transition-all duration-100"
                  style={{ width: `${Math.round(phoneState.breathRatio * 100)}%` }}
                />
              </div>
            </div>
          )}
          {phoneState.isHiding && (
            <span className="px-2 py-0.5 rounded bg-neutral-800 border border-neutral-600 text-neutral-300">
              HIDDEN
            </span>
          )}
          <span className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-700 text-neutral-300">
            {phoneState.pelitaCarried ? 'PELITA HELD' : 'PELITA DROPPED'}
          </span>
        </div>
      </div>

      {/* Landscape Split Controls */}
      <div className="flex-1 grid grid-cols-12 gap-3 min-h-0 items-center">
        {/* Left Thumb: Smooth Horizontal Slide Track + Crouch/Hide */}
        <div className="col-span-6 h-full flex flex-col justify-center gap-2.5">
          <div
            ref={sliderRef}
            onPointerDown={(e) => {
              e.preventDefault();
              onFirstInteract?.();
              e.currentTarget.setPointerCapture(e.pointerId);
              pointerIdRef.current = e.pointerId;
              updateSlideFromClient(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (pointerIdRef.current !== e.pointerId) return;
              updateSlideFromClient(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (pointerIdRef.current !== e.pointerId) return;
              pointerIdRef.current = null;
              stateRef.current.moveX = 0;
              setMoveXUi(0);
              emitState();
            }}
            onPointerCancel={() => {
              pointerIdRef.current = null;
              stateRef.current.moveX = 0;
              setMoveXUi(0);
              emitState();
            }}
            className="relative h-24 rounded-2xl border-2 border-neutral-600 bg-[#121212] flex items-center justify-between px-6 touch-none"
          >
            <span className="text-xl text-neutral-500 font-bold">◀</span>
            <div
              style={{ transform: `translateX(${moveXUi * 62}px)` }}
              className="w-16 h-16 rounded-full border-2 border-[#E5E5E5] bg-[#1D1D1D] flex items-center justify-center text-xs font-bold tracking-widest text-[#E5E5E5] shadow-lg"
            >
              MOVE
            </div>
            <span className="text-xl text-neutral-500 font-bold">▶</span>
          </div>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onFirstInteract?.();
              triggerHaptic(14);
              stateRef.current.crouch = true;
              setCrouchUi(true);
              emitState();
            }}
            onPointerUp={() => {
              stateRef.current.crouch = false;
              setCrouchUi(false);
              emitState();
            }}
            onPointerCancel={() => {
              stateRef.current.crouch = false;
              setCrouchUi(false);
              emitState();
            }}
            onPointerLeave={() => {
              if (stateRef.current.crouch) {
                stateRef.current.crouch = false;
                setCrouchUi(false);
                emitState();
              }
            }}
            className={`py-3.5 rounded-xl border-2 text-xs font-bold tracking-[0.2em] uppercase touch-none cursor-pointer transition-colors ${
              crouchUi
                ? 'bg-[#E5E5E5] text-black border-[#E5E5E5]'
                : 'bg-[#121212] text-neutral-200 border-neutral-600'
            }`}
          >
            ▼ CROUCH / HIDE / DIVE
          </button>
        </div>

        {/* Right Thumb: Jump, Grab/Interact, Pelita (F) */}
        <div className="col-span-6 h-full flex flex-col justify-center gap-2.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onFirstInteract?.();
              triggerHaptic(20);
              stateRef.current.jump = true;
              emitState({ jumpPressed: true });
            }}
            onPointerUp={() => {
              stateRef.current.jump = false;
              emitState();
            }}
            onPointerCancel={() => {
              stateRef.current.jump = false;
              emitState();
            }}
            className="py-5 rounded-2xl border-2 border-[#E5E5E5] bg-[#E5E5E5] text-black text-base font-extrabold tracking-[0.25em] uppercase touch-none cursor-pointer active:scale-[0.98]"
          >
            ▲ JUMP
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onFirstInteract?.();
                triggerHaptic(18);
                stateRef.current.interact = true;
                setInteractUi(true);
                emitState();
              }}
              onPointerUp={() => {
                stateRef.current.interact = false;
                setInteractUi(false);
                emitState();
              }}
              onPointerCancel={() => {
                stateRef.current.interact = false;
                setInteractUi(false);
                emitState();
              }}
              onPointerLeave={() => {
                if (stateRef.current.interact) {
                  stateRef.current.interact = false;
                  setInteractUi(false);
                  emitState();
                }
              }}
              className={`py-4 rounded-xl border-2 text-xs font-bold tracking-[0.15em] uppercase touch-none cursor-pointer ${
                interactUi
                  ? 'bg-[#E5E5E5] text-black border-[#E5E5E5]'
                  : 'bg-[#151515] text-neutral-100 border-neutral-500'
              }`}
            >
              GRAB / USE
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onFirstInteract?.();
                triggerHaptic(22);
                emitState({ pelitaToggle: true });
              }}
              className={`py-4 rounded-xl border-2 text-xs font-bold tracking-[0.15em] uppercase touch-none cursor-pointer ${
                phoneState.pelitaCarried
                  ? 'bg-[#1A1A1A] text-[#E5E5E5] border-neutral-400'
                  : 'bg-neutral-300 text-black border-[#E5E5E5]'
              }`}
            >
              {phoneState.pelitaCarried ? 'DROP PELITA' : 'PICK PELITA'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
