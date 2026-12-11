import { useCallback, useEffect, useRef, useState } from 'react';
import {
  EMOJI_REACTIONS,
  type EmojiReaction,
  type KembaraConsumableId,
  type KembaraHeroId,
  type MasaKembaraInput,
  type MasaKembaraPhoneState,
} from '@bilik-santai/shared';
import { triggerHaptic } from '../lib/sfx';
import type { LandscapeRotation } from '../lib/useLandscapeMode';

interface KembaraPadControllerProps {
  phoneState: MasaKembaraPhoneState | null;
  onInput: (input: MasaKembaraInput) => void;
  onReact: (emoji: EmojiReaction) => void;
  rotationDeg?: LandscapeRotation;
  onFirstInteract?: () => void;
}

interface HeroCardSpec {
  id: KembaraHeroId;
  name: string;
  roleLabel: string;
  weapon: string;
  accent: string;
  perk: string;
}

const HERO_OPTIONS_BY_SLOT: Record<'p1' | 'p2' | 'p3', HeroCardSpec[]> = {
  p1: [
    {
      id: 'hang_tuah',
      name: 'Hang Tuah',
      roleLabel: 'Swordsman',
      weapon: 'Divine Keris',
      accent: '#F59E0B',
      perk: 'Balanced Silat slash & Naga Finisher',
    },
    {
      id: 'merong',
      name: 'Merong Mahawangsa',
      roleLabel: 'Swordsman',
      weapon: 'Divine Keris',
      accent: '#EF4444',
      perk: 'High royal strike damage & Naga Finisher',
    },
  ],
  p2: [
    {
      id: 'ledang',
      name: 'Puteri Gunung Ledang',
      roleLabel: 'Mage',
      weapon: 'Grimoire',
      accent: '#A855F7',
      perk: 'Mystic burst bolts & arcane fan',
    },
    {
      id: 'ulek_mayang',
      name: 'Ulek Mayang',
      roleLabel: 'Mage',
      weapon: 'Grimoire',
      accent: '#06B6D4',
      perk: 'Swift sea spirit spells & high agility',
    },
  ],
  p3: [
    {
      id: 'hang_lekir',
      name: 'Hang Lekir',
      roleLabel: 'Tank',
      weapon: 'Bless Shield',
      accent: '#22C55E',
      perk: 'High HP + 20% Shield Auto-Dodge',
    },
    {
      id: 'hang_lekiu',
      name: 'Hang Lekiu',
      roleLabel: 'Tank',
      weapon: 'Bless Shield',
      accent: '#10B981',
      perk: 'Heavy vanguard stun & party barrier',
    },
    {
      id: 'mahsuri',
      name: 'Mahsuri',
      roleLabel: 'Support',
      weapon: 'Holy Staff',
      accent: '#EC4899',
      perk: 'Team Rapid Heal & Holy Sanctuary',
    },
    {
      id: 'hang_kasturi',
      name: 'Hang Kasturi',
      roleLabel: 'Support',
      weapon: 'Holy Staff',
      accent: '#84CC16',
      perk: 'Herbalist protector & steady healing',
    },
  ],
};

const MERCHANT_CATALOG: {
  id: KembaraConsumableId;
  name: string;
  emoji: string;
  cost: number;
  desc: string;
}[] = [
  {
    id: 'enchanted_fruit',
    name: 'Enchanted Fruit',
    emoji: '🍎',
    cost: 80,
    desc: '+65 HP heal',
  },
  {
    id: 'geliga',
    name: 'Geliga Stone',
    emoji: '🔮',
    cost: 100,
    desc: 'Reset Skill CDs + Full MP',
  },
  {
    id: 'elves_mushroom',
    name: 'Elves Mushroom',
    emoji: '🍄',
    cost: 100,
    desc: 'Team Shield + 30 HP',
  },
  {
    id: 'dragon_heart',
    name: 'Dragon Heart',
    emoji: '❤️‍🔥',
    cost: 250,
    desc: '+1 Extra Life',
  },
];

const DUNGEON_WINGS: {
  id: 'buragas' | 'pontianak' | 'bunian';
  name: string;
  emoji: string;
  bonus: string;
}[] = [
  {
    id: 'buragas',
    name: 'Buragas Wing',
    emoji: '👹',
    bonus: 'Swordsman ATK+',
  },
  {
    id: 'pontianak',
    name: 'Pontianak Wing',
    emoji: '👻',
    bonus: 'Tank/Support HP+',
  },
  {
    id: 'bunian',
    name: 'Orang Bunian Wing',
    emoji: '🧚',
    bonus: 'Mage Spell+',
  },
];

const STICK_MAX_RADIUS = 50;

export function KembaraPadController({
  phoneState,
  onInput,
  onReact,
  rotationDeg = 0,
  onFirstInteract,
}: KembaraPadControllerProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);
  const vectorRef = useRef({ mx: 0, my: 0 });
  const lastMoveEmitRef = useRef(0);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const [dungeonDiff, setDungeonDiff] = useState<'easy' | 'medium' | 'hard'>('easy');

  const sendAction = useCallback(
    (payload: MasaKembaraInput) => {
      onFirstInteract?.();
      onInput(payload);
    },
    [onFirstInteract, onInput],
  );

  const emitMove = useCallback(
    (force = false) => {
      const now = performance.now();
      if (!force && now - lastMoveEmitRef.current < 36) return;
      lastMoveEmitRef.current = now;
      onInput({
        gameId: 'masa-kembara',
        action: 'move',
        moveX: Number(vectorRef.current.mx.toFixed(3)),
        moveY: Number(vectorRef.current.my.toFixed(3)),
      });
    },
    [onInput],
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      if (
        Math.abs(vectorRef.current.mx) > 0.04 ||
        Math.abs(vectorRef.current.my) > 0.04
      ) {
        emitMove(false);
      }
    }, 55);
    return () => window.clearInterval(id);
  }, [emitMove]);

  useEffect(() => {
    const reset = () => {
      activePointerId.current = null;
      vectorRef.current = { mx: 0, my: 0 };
      setKnob({ x: 0, y: 0 });
      emitMove(true);
    };
    window.addEventListener('blur', reset);
    return () => window.removeEventListener('blur', reset);
  }, [emitMove]);

  const updateStickFromClientPoint = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const rawDx = clientX - cx;
    const rawDy = clientY - cy;

    let lx = rawDx;
    let ly = rawDy;
    if (rotationDeg === 90) {
      lx = rawDy;
      ly = -rawDx;
    } else if (rotationDeg === -90) {
      lx = -rawDy;
      ly = rawDx;
    }

    const dist = Math.hypot(lx, ly);
    const clamped = Math.min(dist, STICK_MAX_RADIUS);
    const angle = Math.atan2(ly, lx);
    const kx = dist > 0.01 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.01 ? Math.sin(angle) * clamped : 0;

    setKnob({ x: kx, y: ky });
    vectorRef.current = {
      mx: kx / STICK_MAX_RADIUS,
      my: ky / STICK_MAX_RADIUS,
    };
    emitMove(false);
  };

  // Loading state before Godot sends first sync
  if (!phoneState) {
    return (
      <div className="flex-1 flex items-center justify-center p-4 bg-[#FEF3C7]">
        <div className="neo-card bg-[#FFFBEB] border-[#451A03] text-[#451A03] p-5 max-w-sm w-full text-center">
          <div className="text-4xl mb-2">🧭</div>
          <div className="font-display text-xl font-extrabold">
            Entering Masa Kembara...
          </div>
          <p className="text-xs font-bold text-[#78350F] mt-1">
            Look at the Host TV while Godot 4.3 loads Kampung Town Hub!
          </p>
        </div>
      </div>
    );
  }

  // Spectator Cheer Lounge (Players 4–8)
  if (phoneState.slotRole === 'spectator') {
    return (
      <div className="flex-1 flex flex-col p-3 gap-2.5 bg-[#FEF3C7] text-[#451A03] overflow-y-auto">
        <div className="neo-card-sm bg-[#FFFBEB] border-[#451A03] px-3 py-2 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-black uppercase tracking-wider text-[#B45309]">
              👀 Spectator Lounge · {phoneState.chapterTitle}
            </div>
            <div className="font-display text-sm font-extrabold">
              {phoneState.locationName}
            </div>
          </div>
          <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2.5 py-0.5 text-xs font-black">
            LV {phoneState.level} · {phoneState.gold}G
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {phoneState.partySummary.map((m, idx) => (
            <div
              key={`${m.name}-${idx}`}
              className="neo-card-sm bg-white border-[#451A03] p-2 text-center"
            >
              <div className="text-xs font-extrabold truncate">{m.heroName}</div>
              <div className="text-[10px] font-bold text-slate-500">
                {m.isNpc ? 'NPC Companion' : m.name}
              </div>
              <div className="mt-1 text-xs font-black text-[#15803D]">
                HP {m.hp}/{m.maxHp} · ❤️{m.lives}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-auto neo-card-sm bg-[#FFFBEB] border-[#451A03] p-2.5 text-center">
          <div className="text-xs font-extrabold mb-2">
            Cheer the Heroes on TV!
          </div>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {EMOJI_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  triggerHaptic(18);
                  onReact(emoji);
                }}
                className="neo-btn bg-white text-2xl w-12 h-11 flex items-center justify-center cursor-pointer"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Chapter 1 Hero Selection Screen (Role-Gated per Excel Spec)
  if (phoneState.uiMode === 'hero-select') {
    const slotKey = phoneState.slotRole;
    const options = HERO_OPTIONS_BY_SLOT[slotKey] || HERO_OPTIONS_BY_SLOT.p1;
    const slotTitle =
      slotKey === 'p1'
        ? 'Player 1 · Compulsory Swordsman'
        : slotKey === 'p2'
          ? 'Player 2 · Arcane Mage'
          : 'Player 3 · Tank or Support';

    return (
      <div className="flex-1 flex flex-col p-3 gap-2 bg-[#FEF3C7] text-[#451A03] overflow-hidden">
        <div className="neo-card-sm bg-[#FFFBEB] border-[#451A03] px-3 py-1.5 flex items-center justify-between shrink-0">
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-[#B45309]">
              Chapter 1 · Hero Selection
            </div>
            <div className="font-display text-sm font-extrabold">{slotTitle}</div>
          </div>
          <span className="text-xs font-bold text-[#78350F] hidden sm:inline">
            {phoneState.heroId ? 'Hero Locked!' : 'Tap a hero card to deploy'}
          </span>
        </div>

        {phoneState.heroId ? (
          <div className="flex-1 neo-card bg-[#FFFBEB] border-[#451A03] flex flex-col items-center justify-center p-4 text-center gap-2">
            <img
              src={`/kembara-portraits/${phoneState.heroId}.png`}
              alt={phoneState.heroName}
              className="w-20 h-20 rounded-xl border-[3px] border-[#451A03] bg-[#FDE68A]"
              style={{ imageRendering: 'pixelated' }}
            />
            <div className="font-display text-xl font-extrabold">
              {phoneState.heroName} Ready!
            </div>
            <p className="text-xs font-bold text-[#78350F]">
              Waiting for the other heroes to choose on their phones...
            </p>
          </div>
        ) : (
          <div
            className={`flex-1 grid gap-2.5 min-h-0 overflow-y-auto ${
              options.length <= 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {options.map((hero) => (
              <button
                key={hero.id}
                type="button"
                onClick={() => {
                  triggerHaptic(24);
                  sendAction({
                    gameId: 'masa-kembara',
                    action: 'select-hero',
                    heroId: hero.id,
                  });
                }}
                className="neo-card-sm bg-[#FFFBEB] hover:bg-white border-[#451A03] p-2.5 flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer active:translate-y-0.5 transition-transform"
              >
                <img
                  src={`/kembara-portraits/${hero.id}.png`}
                  alt={hero.name}
                  className="w-16 h-16 rounded-lg border-[3px] border-[#451A03] bg-[#FDE68A]"
                  style={{ imageRendering: 'pixelated' }}
                />
                <div className="font-display text-sm font-extrabold leading-tight">
                  {hero.name}
                </div>
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-black text-white border border-[#0F172A]"
                  style={{ backgroundColor: hero.accent }}
                >
                  {hero.roleLabel} · {hero.weapon}
                </span>
                <div className="text-[10px] font-semibold text-[#78350F] leading-tight">
                  {hero.perk}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Interactive Town / Dungeon / Quiz Overlays
  if (phoneState.uiMode === 'guild') {
    const canAcceptQuest =
      phoneState.chapter === 4 ||
      phoneState.chapter === 6 ||
      phoneState.chapter === 7;
    return (
      <div className="flex-1 flex flex-col p-3 gap-2.5 bg-[#FEF3C7] text-[#451A03] overflow-y-auto">
        <div className="neo-card-sm bg-[#FFFBEB] border-[#451A03] px-3 py-2 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-black uppercase text-[#B45309]">
              🏰 Guild Hall · {phoneState.dialogueSpeaker || 'Che Siti Wan Kembang'}
            </div>
            <div className="text-xs font-bold leading-snug mt-0.5">
              {phoneState.dialogueText}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(14);
              sendAction({ gameId: 'masa-kembara', action: 'close-menu' });
            }}
            className="neo-pill bg-white text-[#0F172A] px-3 py-1 text-xs font-extrabold cursor-pointer shrink-0 ml-2"
          >
            ✕ Close
          </button>
        </div>

        {phoneState.needCompanionChoice && (
          <div className="grid grid-cols-2 gap-2.5 flex-1">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(22);
                sendAction({
                  gameId: 'masa-kembara',
                  action: 'hire-companion',
                  heroId: 'hang_jebat',
                });
              }}
              className="neo-card-sm bg-[#FFFBEB] border-[#451A03] p-3 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-white"
            >
              <img
                src="/kembara-portraits/hang_jebat.png"
                alt="Hang Jebat"
                className="w-14 h-14 rounded-lg border-2 border-[#451A03]"
                style={{ imageRendering: 'pixelated' }}
              />
              <div className="font-display text-sm font-extrabold">
                Recruit Hang Jebat
              </div>
              <span className="neo-pill bg-[#22C55E] text-white px-2 py-0.5 text-[10px] font-black">
                Tank · Bless Shield
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic(22);
                sendAction({
                  gameId: 'masa-kembara',
                  action: 'hire-companion',
                  heroId: 'hang_nadim',
                });
              }}
              className="neo-card-sm bg-[#FFFBEB] border-[#451A03] p-3 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:bg-white"
            >
              <img
                src="/kembara-portraits/hang_nadim.png"
                alt="Hang Nadim"
                className="w-14 h-14 rounded-lg border-2 border-[#451A03]"
                style={{ imageRendering: 'pixelated' }}
              />
              <div className="font-display text-sm font-extrabold">
                Recruit Hang Nadim
              </div>
              <span className="neo-pill bg-[#EC4899] text-white px-2 py-0.5 text-[10px] font-black">
                Support · Holy Staff
              </span>
            </button>
          </div>
        )}

        {canAcceptQuest && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(28);
              sendAction({ gameId: 'masa-kembara', action: 'accept-quest' });
            }}
            className="neo-btn bg-[#FFC83D] text-[#0F172A] py-3 px-4 font-display text-base font-extrabold cursor-pointer"
          >
            📜 Accept Chapter {phoneState.chapter} Quest & Depart!
          </button>
        )}
      </div>
    );
  }

  if (phoneState.uiMode === 'merchant') {
    return (
      <div className="flex-1 flex flex-col p-3 gap-2 bg-[#FEF3C7] text-[#451A03] overflow-y-auto">
        <div className="neo-card-sm bg-[#FFFBEB] border-[#451A03] px-3 py-1.5 flex items-center justify-between">
          <div className="font-display text-sm font-extrabold">
            🛍️ Merchant Stall · 🪙 {phoneState.gold} G
          </div>
          <div className="flex items-center gap-1.5">
            {phoneState.chapter === 5 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(26);
                  sendAction({ gameId: 'masa-kembara', action: 'accept-quest' });
                }}
                className="neo-pill bg-[#FF7A1A] text-white px-3 py-1 text-xs font-extrabold cursor-pointer"
              >
                🔥 Accept Ch.5 Quest
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(14);
                sendAction({ gameId: 'masa-kembara', action: 'close-menu' });
              }}
              className="neo-pill bg-white text-[#0F172A] px-3 py-1 text-xs font-extrabold cursor-pointer"
            >
              Skip / Close
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 flex-1">
          {MERCHANT_CATALOG.map((item) => {
            const affordable = phoneState.gold >= item.cost;
            const owned = phoneState.items[item.id] ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                disabled={!affordable}
                onClick={() => {
                  triggerHaptic(20);
                  sendAction({
                    gameId: 'masa-kembara',
                    action: 'buy-item',
                    itemId: item.id,
                  });
                }}
                className={`neo-card-sm border-[#451A03] p-2.5 flex flex-col items-center justify-center text-center gap-1 ${
                  affordable
                    ? 'bg-[#FFFBEB] hover:bg-white cursor-pointer'
                    : 'bg-amber-100/60 opacity-55 cursor-not-allowed'
                }`}
              >
                <div className="text-2xl">{item.emoji}</div>
                <div className="font-display text-xs font-extrabold">
                  {item.name}
                </div>
                <div className="text-[10px] font-semibold text-[#78350F]">
                  {item.desc}
                </div>
                <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2 py-0.5 text-[10px] font-black mt-0.5">
                  Buy {item.cost} G {item.id !== 'dragon_heart' ? `(Own ${owned})` : ''}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (phoneState.uiMode === 'blacksmith') {
    const nextLv = phoneState.weaponLevel + 1;
    const isMax = phoneState.weaponLevel >= 5;
    const gemCost = phoneState.weaponLevel;
    const goldCost = phoneState.weaponLevel * 90;
    const canForge =
      !isMax && phoneState.gems >= gemCost && phoneState.gold >= goldCost;

    return (
      <div className="flex-1 flex flex-col p-3 gap-2.5 bg-[#FEF3C7] text-[#451A03]">
        <div className="neo-card-sm bg-[#FFFBEB] border-[#451A03] px-3 py-1.5 flex items-center justify-between">
          <div className="font-display text-sm font-extrabold">
            ⚒️ Awang Sulung Blacksmith Forge
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic(14);
              sendAction({ gameId: 'masa-kembara', action: 'close-menu' });
            }}
            className="neo-pill bg-white text-[#0F172A] px-3 py-1 text-xs font-extrabold cursor-pointer"
          >
            Skip / Close
          </button>
        </div>

        <div className="flex-1 neo-card bg-[#FFFBEB] border-[#451A03] p-4 flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-black uppercase text-[#B45309]">
              Equipped Weapon
            </div>
            <div className="font-display text-2xl font-extrabold">
              {phoneState.weaponName} Lv.{phoneState.weaponLevel}
            </div>
            <div className="text-xs font-bold text-[#78350F] mt-1">
              Your Wallet: 🪙 {phoneState.gold} G · 💎 {phoneState.gems} Dungeon Gems
            </div>
          </div>

          <button
            type="button"
            disabled={!canForge}
            onClick={() => {
              triggerHaptic(30);
              sendAction({ gameId: 'masa-kembara', action: 'upgrade-weapon' });
            }}
            className={`neo-btn px-5 py-3 font-display text-sm font-extrabold ${
              canForge
                ? 'bg-[#FF7A1A] text-white cursor-pointer'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            {isMax
              ? '✨ MAX LEVEL (Lv.5)'
              : `🔨 Forge Lv.${nextLv} (${gemCost}💎 + ${goldCost}G)`}
          </button>
        </div>
      </div>
    );
  }

  if (phoneState.uiMode === 'dungeon-select') {
    const clears = phoneState.dungeonClears || {
      buragas: 0,
      pontianak: 0,
      bunian: 0,
    };
    return (
      <div className="flex-1 flex flex-col p-3 gap-2 bg-[#FEF3C7] text-[#451A03] overflow-y-auto">
        <div className="neo-card-sm bg-[#FFFBEB] border-[#451A03] px-3 py-1.5 flex items-center justify-between gap-2">
          <div className="font-display text-sm font-extrabold">
            🌀 Batu Belah Training Dungeon (Max 2 clears/wing)
          </div>
          <div className="flex items-center gap-1">
            {(['easy', 'medium', 'hard'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDungeonDiff(d)}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-extrabold border-2 border-[#0F172A] capitalize cursor-pointer ${
                  dungeonDiff === d ? 'bg-[#FFC83D]' : 'bg-white'
                }`}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(14);
                sendAction({ gameId: 'masa-kembara', action: 'close-menu' });
              }}
              className="neo-pill bg-white text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold cursor-pointer ml-1"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 flex-1">
          {DUNGEON_WINGS.map((w) => {
            const c = clears[w.id] ?? 0;
            const maxed = c >= 2;
            return (
              <button
                key={w.id}
                type="button"
                disabled={maxed}
                onClick={() => {
                  triggerHaptic(24);
                  sendAction({
                    gameId: 'masa-kembara',
                    action: 'enter-dungeon',
                    wing: w.id,
                    difficulty: dungeonDiff,
                  });
                }}
                className={`neo-card-sm border-[#451A03] p-2.5 flex flex-col items-center justify-center text-center gap-1 ${
                  maxed
                    ? 'bg-slate-200 opacity-55 cursor-not-allowed'
                    : 'bg-[#FFFBEB] hover:bg-white cursor-pointer'
                }`}
              >
                <div className="text-2xl">{w.emoji}</div>
                <div className="font-display text-xs font-extrabold">{w.name}</div>
                <div className="text-[10px] font-bold text-[#B45309]">
                  {w.bonus}
                </div>
                <span className="neo-pill bg-[#00D4FF] text-[#0F172A] px-2 py-0.5 text-[10px] font-black">
                  {maxed ? 'CLEARED 2/2' : `Enter (${c}/2)`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (phoneState.uiMode === 'quiz' && phoneState.quiz) {
    const q = phoneState.quiz;
    return (
      <div className="flex-1 flex flex-col p-3 gap-2 bg-[#FEF3C7] text-[#451A03]">
        <div className="neo-card-sm bg-[#FFFBEB] border-[#451A03] px-3 py-2">
          <div className="text-[10px] font-black uppercase text-[#B45309]">
            🧩 Chapter 7 · Pak Pandir Quiz Stage {q.stage}/3 ({q.category})
          </div>
          <div className="font-display text-sm sm:text-base font-extrabold mt-0.5">
            {q.question}
          </div>
        </div>

        <div className="flex-1 grid grid-cols-2 gap-2">
          {q.choices.map((choice, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                triggerHaptic(20);
                sendAction({
                  gameId: 'masa-kembara',
                  action: 'quiz-answer',
                  choiceIndex: idx,
                });
              }}
              className="neo-btn bg-[#FFFBEB] hover:bg-[#FFC83D] text-[#0F172A] p-2.5 font-display text-xs sm:text-sm font-extrabold cursor-pointer"
            >
              {String.fromCharCode(65 + idx)}. {choice}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Main Landscape 2.5D Exploration & Combat Controller
  const hpPct = Math.max(
    0,
    Math.round((phoneState.hp / Math.max(1, phoneState.maxHp)) * 100),
  );
  const s2Ready = phoneState.skillsUnlocked && phoneState.skill2CdRatio >= 0.99;
  const s3Ready = phoneState.skillsUnlocked && phoneState.skill3CdRatio >= 0.99;
  const isNagaFinisher =
    Boolean(phoneState.nagaFinisherReady) && phoneState.heroRole === 'swordsman';

  return (
    <div className="flex-1 flex flex-col p-2 gap-1.5 select-none controller-surface overflow-hidden bg-[#FEF3C7] text-[#451A03]">
      {/* Compact Stardew Top RPG Status Bar */}
      <div className="neo-card-sm bg-[#FFFBEB] border-[#451A03] px-2.5 py-1 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {phoneState.heroId && (
            <img
              src={`/kembara-portraits/${phoneState.heroId}.png`}
              alt={phoneState.heroName}
              className="w-7 h-7 rounded border-2 border-[#451A03] shrink-0"
              style={{ imageRendering: 'pixelated' }}
            />
          )}
          <div className="min-w-0">
            <div className="text-[11px] font-black leading-none truncate">
              {phoneState.heroName} · {phoneState.weaponName} Lv.{phoneState.weaponLevel}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <div className="w-20 h-2.5 rounded-full border border-[#451A03] bg-amber-100 overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${hpPct}%`,
                    backgroundColor: hpPct > 35 ? '#22C55E' : '#EF4444',
                  }}
                />
              </div>
              <span className="text-[10px] font-extrabold">
                {phoneState.hp}/{phoneState.maxHp}
              </span>
              <span className="text-[10px] font-extrabold text-rose-600">
                ❤️×{phoneState.lives}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 text-[11px] font-black">
          {phoneState.nagaTimerSec ? (
            <span className="neo-pill bg-rose-500 text-white px-2 py-0.5">
              🐉 Survive {phoneState.nagaTimerSec}s
            </span>
          ) : phoneState.bossName ? (
            <span className="neo-pill bg-rose-600 text-white px-2 py-0.5">
              👹 {phoneState.bossName} {phoneState.bossHpPct}%
            </span>
          ) : (
            <span className="neo-pill bg-[#FDE68A] text-[#451A03] px-2 py-0.5 hidden sm:inline">
              Ch.{phoneState.chapter} · {phoneState.locationName}
            </span>
          )}
          <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2 py-0.5">
            🪙 {phoneState.gold}G
          </span>
          <span className="neo-pill bg-[#00D4FF] text-[#0F172A] px-2 py-0.5">
            💎 {phoneState.gems}
          </span>
        </div>
      </div>

      {/* Main Landscape Split: Left Stardew Stick + Right Combat/Interact Deck */}
      <div className="flex-1 grid grid-cols-12 gap-2 min-h-0 items-center">
        {/* Left Thumb: 360° Stardew Movement Stick */}
        <div className="col-span-5 h-full flex flex-col items-center justify-center gap-1.5">
          <div
            ref={padRef}
            onPointerDown={(e) => {
              e.preventDefault();
              onFirstInteract?.();
              e.currentTarget.setPointerCapture(e.pointerId);
              activePointerId.current = e.pointerId;
              updateStickFromClientPoint(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (activePointerId.current !== e.pointerId) return;
              updateStickFromClientPoint(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (activePointerId.current !== e.pointerId) return;
              activePointerId.current = null;
              vectorRef.current = { mx: 0, my: 0 };
              setKnob({ x: 0, y: 0 });
              emitMove(true);
            }}
            onPointerCancel={() => {
              activePointerId.current = null;
              vectorRef.current = { mx: 0, my: 0 };
              setKnob({ x: 0, y: 0 });
              emitMove(true);
            }}
            className="relative w-36 h-36 rounded-full border-[3.5px] border-[#451A03] bg-[#FFFBEB] shadow-[4px_4px_0_#451A03] flex items-center justify-center touch-none"
          >
            <div className="w-16 h-16 rounded-full border-2 border-dashed border-amber-400" />
            <div
              style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
              className="absolute w-14 h-14 rounded-full border-[3px] border-[#451A03] bg-[#D97706] shadow-[2px_2px_0_#451A03] flex items-center justify-center text-lg font-black text-white"
            >
              🧭
            </div>
          </div>

          {/* Quick-Use Consumables Row */}
          <div className="flex items-center gap-1.5">
            {(
              [
                ['enchanted_fruit', '🍎'],
                ['geliga', '🔮'],
                ['elves_mushroom', '🍄'],
              ] as [KembaraConsumableId, string][]
            ).map(([iid, emoji]) => {
              const qty = phoneState.items[iid] ?? 0;
              return (
                <button
                  key={iid}
                  type="button"
                  disabled={qty <= 0}
                  onClick={() => {
                    triggerHaptic(18);
                    sendAction({
                      gameId: 'masa-kembara',
                      action: 'use-item',
                      itemId: iid,
                    });
                  }}
                  className={`px-2 py-0.5 rounded-lg border-2 border-[#451A03] text-[11px] font-black ${
                    qty > 0
                      ? 'bg-[#FFFBEB] cursor-pointer active:scale-95'
                      : 'bg-amber-100/50 opacity-45 cursor-not-allowed'
                  }`}
                >
                  {emoji}×{qty}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Thumb: Contextual Interact + Attack / Skills / Dodge */}
        <div className="col-span-7 h-full flex flex-col justify-center gap-2 pr-1">
          {/* Contextual Kampung NPC / Portal Interact Button */}
          {(phoneState.interactLabel || phoneState.uiMode === 'dialogue') && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(22);
                sendAction({
                  gameId: 'masa-kembara',
                  action:
                    phoneState.uiMode === 'dialogue'
                      ? 'advance-dialogue'
                      : 'interact',
                });
              }}
              className="neo-btn bg-[#FFC83D] text-[#0F172A] py-2 px-3 font-display text-sm font-extrabold cursor-pointer animate-pulse"
            >
              💬 {phoneState.interactLabel || 'Continue Dialogue'}
            </button>
          )}

          {/* Primary Attack & Dodge Row */}
          <div className="grid grid-cols-5 gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                triggerHaptic(24);
                sendAction({ gameId: 'masa-kembara', action: 'attack' });
              }}
              className={`col-span-3 neo-btn py-4 font-display text-lg font-extrabold cursor-pointer ${
                isNagaFinisher
                  ? 'bg-[#FFC83D] text-[#0F172A] animate-pulse'
                  : 'bg-[#EF4444] text-white'
              }`}
            >
              {isNagaFinisher ? '⚔️ FINISH NAGA!' : '⚔️ ATTACK'}
            </button>

            <button
              type="button"
              disabled={!phoneState.dodgeReady}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerHaptic(18);
                sendAction({ gameId: 'masa-kembara', action: 'dodge' });
              }}
              className={`col-span-2 neo-btn py-4 font-display text-sm font-extrabold ${
                phoneState.dodgeReady
                  ? 'bg-[#00D4FF] text-[#0F172A] cursor-pointer'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              💨 DODGE
            </button>
          </div>

          {/* Skills 2 & 3 Row (Unlock in Chapter 3 Batu Belah Dungeon!) */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!s2Ready}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerHaptic(26);
                sendAction({ gameId: 'masa-kembara', action: 'skill2' });
              }}
              className={`neo-btn py-2.5 font-display text-xs sm:text-sm font-extrabold ${
                s2Ready
                  ? 'bg-[#A855F7] text-white cursor-pointer'
                  : 'bg-amber-100 text-[#78350F]/70 cursor-not-allowed'
              }`}
            >
              {!phoneState.skillsUnlocked
                ? '🔒 SKILL 2 (Ch.3)'
                : s2Ready
                  ? '✨ SKILL 2'
                  : `⏳ ${Math.round(phoneState.skill2CdRatio * 100)}%`}
            </button>

            <button
              type="button"
              disabled={!s3Ready}
              onPointerDown={(e) => {
                e.preventDefault();
                triggerHaptic(32);
                sendAction({ gameId: 'masa-kembara', action: 'skill3' });
              }}
              className={`neo-btn py-2.5 font-display text-xs sm:text-sm font-extrabold ${
                s3Ready
                  ? 'bg-[#FF7A1A] text-white cursor-pointer'
                  : 'bg-amber-100 text-[#78350F]/70 cursor-not-allowed'
              }`}
            >
              {!phoneState.skillsUnlocked
                ? '🔒 SKILL 3 (Ch.3)'
                : s3Ready
                  ? '🔥 SKILL 3'
                  : `⏳ ${Math.round(phoneState.skill3CdRatio * 100)}%`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
