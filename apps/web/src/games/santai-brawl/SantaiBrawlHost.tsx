import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import type {
  AccessoryId,
  BrawlWeapon,
  SantaiBrawlInput,
} from '@bilik-santai/shared';
import { drawCanvasAvatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';

interface Platform {
  x1: number;
  x2: number;
  y: number;
  solid: boolean;
  bottomY?: number;
}

interface Brawler {
  id: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  wallSlideDir: -1 | 0 | 1;
  jumpsLeft: number;
  stocks: number;
  damagePct: number;
  weapon: BrawlWeapon;
  weaponUses: number;
  koCount: number;
  damageDealt: number;
  eliminatedAt: number | null;
  lastHitBy: string | null;
  lastHitTimer: number;
  invulnTimer: number;
  respawnTimer: number;
  dropThroughTimer: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  hitstunTimer: number;
  attackType: 'none' | 'light' | 'heavy' | 'recovery' | 'groundpound';
  attackTimer: number;
  attackDuration: number;
  attackHitIds: Set<string>;
  recoveryUsed: boolean;
  moveX: number;
  moveY: number;
  aiThinkTimer: number;
  aiMoveX: number;
  aiMoveY: number;
}

interface WeaponDrop {
  id: string;
  weapon: Exclude<BrawlWeapon, 'unarmed'>;
  x: number;
  y: number;
  vy: number;
  grounded: boolean;
  life: number;
}

interface ThrownBomb {
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface KoBeam {
  edge: 'left' | 'right' | 'top' | 'bottom';
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
}

interface HudFighterCard {
  id: string;
  name: string;
  color: string;
  stocks: number;
  damagePct: number;
  weapon: BrawlWeapon;
  koCount: number;
  alive: boolean;
}

const MAX_STOCKS = 3;
const MATCH_DURATION = 120;
const GRAVITY = 1380;
const MAX_FALL = 760;
const WALK_SPEED = 365;
const AIR_ACCEL = 1500;
const GROUND_ACCEL = 2600;
const JUMP_VEL = -575;
const AIR_JUMP_VEL = -525;
const FIGHTER_R = 25;

// Blast zones
const BLAST_X = 960;
const BLAST_TOP = -620;
const BLAST_BOTTOM = 540;

// Classic Brawlhalla floating sky sanctuary layout
const MAIN_ISLAND: Platform = {
  x1: -440,
  x2: 440,
  y: 120,
  solid: true,
  bottomY: 270,
};

const PLATFORMS: Platform[] = [
  MAIN_ISLAND,
  { x1: -365, x2: -165, y: -15, solid: false },
  { x1: 165, x2: 365, y: -15, solid: false },
  { x1: -125, x2: 125, y: -150, solid: false },
];

const WEAPON_ICON: Record<BrawlWeapon, string> = {
  unarmed: '👊',
  sword: '⚔️',
  hammer: '🔨',
  lance: '🚀',
  bomb: '💣',
};

const WEAPON_COLOR: Record<BrawlWeapon, string> = {
  unarmed: '#F8FAFC',
  sword: '#38BDF8',
  hammer: '#FB923C',
  lance: '#C084FC',
  bomb: '#F43F5E',
};

function dmgColor(pct: number): string {
  if (pct >= 140) return '#EF4444';
  if (pct >= 90) return '#FB923C';
  if (pct >= 45) return '#FACC15';
  return '#FFFFFF';
}

export function SantaiBrawlHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(room.paused);
  pausedRef.current = room.paused;

  const [hud, setHud] = useState<{
    timeLeft: number;
    banner: string;
    cards: HudFighterCard[];
  }>({
    timeLeft: MATCH_DURATION,
    banner: 'BRAWL!!',
    cards: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      stocks: MAX_STOCKS,
      damagePct: 0,
      weapon: 'unarmed',
      koCount: 0,
      alive: true,
    })),
  });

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

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const totalPlayers = room.players.length;
    const brawlers: Brawler[] = room.players.map((p, idx) => {
      const spread = totalPlayers > 1 ? idx / (totalPlayers - 1) - 0.5 : 0;
      const spawnX = spread * Math.min(680, totalPlayers * 120);
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        x: spawnX,
        y: -40 - (idx % 2) * 50,
        vx: 0,
        vy: 0,
        facing: spawnX <= 0 ? 1 : -1,
        onGround: false,
        wallSlideDir: 0,
        jumpsLeft: 3,
        stocks: MAX_STOCKS,
        damagePct: 0,
        weapon: 'unarmed',
        weaponUses: 0,
        koCount: 0,
        damageDealt: 0,
        eliminatedAt: null,
        lastHitBy: null,
        lastHitTimer: 0,
        invulnTimer: 1.6,
        respawnTimer: 0,
        dropThroughTimer: 0,
        dodgeTimer: 0,
        dodgeCooldown: 0,
        hitstunTimer: 0,
        attackType: 'none',
        attackTimer: 0,
        attackDuration: 0,
        attackHitIds: new Set(),
        recoveryUsed: false,
        moveX: 0,
        moveY: 0,
        aiThinkTimer: 0.1 + Math.random() * 0.25,
        aiMoveX: 0,
        aiMoveY: 0,
      };
    });

    const drops: WeaponDrop[] = [];
    const bombs: ThrownBomb[] = [];
    const particles: Particle[] = [];
    const koBeams: KoBeam[] = [];

    let dropSpawnTimer = 3.2;
    let timeLeft = MATCH_DURATION;
    let hitstopTimer = 0;
    let shakeAmt = 0;
    let bannerText = 'BRAWL!!';
    let bannerTimer = 1.4;
    let finished = false;
    let elapsed = 0;
    let dropCounter = 0;

    // Dynamic Smash Camera
    let camX = 0;
    let camY = -10;
    let camZoom = 0.88;

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      speed = 260,
      size = 6,
    ) => {
      for (let i = 0; i < count; i += 1) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          size: size * (0.65 + Math.random() * 0.7),
          color,
          life: 0.32 + Math.random() * 0.25,
          maxLife: 0.55,
        });
      }
    };

    const showBanner = (text: string, duration = 1.45) => {
      bannerText = text;
      bannerTimer = duration;
    };

    const syncPhones = (hapticTargetId?: string, hapticMs?: number) => {
      const aliveCount = brawlers.filter((b) => b.stocks > 0).length;
      for (const b of brawlers) {
        if (b.isBot) continue;
        onSendPhoneState(
          {
            gameId: 'santai-brawl',
            alive: b.stocks > 0,
            stocks: b.stocks,
            maxStocks: MAX_STOCKS,
            damagePct: Math.round(b.damagePct),
            weapon: b.weapon,
            koCount: b.koCount,
            aliveCount,
            totalCount: brawlers.length,
            dodgeReady: b.dodgeCooldown <= 0,
            respawning: b.respawnTimer > 0,
            banner: bannerTimer > 0 ? bannerText : undefined,
            vibrate: hapticTargetId === b.id ? hapticMs : undefined,
          },
          b.id,
        );
      }
    };

    const triggerJump = (b: Brawler) => {
      if (b.stocks <= 0 || b.respawnTimer > 0 || b.hitstunTimer > 0) return;

      // Drop through soft platform if pushing Down + Jump
      if (b.onGround && b.moveY > 0.55 && b.y < MAIN_ISLAND.y - 10) {
        b.dropThroughTimer = 0.22;
        b.onGround = false;
        b.y += 8;
        b.vy = 140;
        return;
      }

      // Wall-Jump off main island cliff!
      if (!b.onGround && b.wallSlideDir !== 0) {
        b.vy = JUMP_VEL * 0.96;
        b.vx = -b.wallSlideDir * 420;
        b.facing = b.wallSlideDir === 1 ? -1 : 1;
        b.jumpsLeft = Math.max(b.jumpsLeft, 2);
        b.recoveryUsed = false;
        sfx.pop();
        spawnParticles(b.x + b.wallSlideDir * FIGHTER_R, b.y, '#FFFFFF', 7, 160, 5);
        return;
      }

      if (b.jumpsLeft > 0) {
        const isGround = b.onGround;
        b.vy = isGround ? JUMP_VEL : AIR_JUMP_VEL;
        b.onGround = false;
        b.jumpsLeft -= 1;
        sfx.pop();
        spawnParticles(b.x, b.y + FIGHTER_R, '#E0F2FE', isGround ? 6 : 9, 130, 5.5);
      }
    };

    const triggerDodgeOrGrab = (b: Brawler) => {
      if (b.stocks <= 0 || b.respawnTimer > 0 || b.hitstunTimer > 0) return;

      // Priority 1: Pick up nearby weapon drop!
      let closestIdx = -1;
      let closestDist = 92;
      for (let i = 0; i < drops.length; i += 1) {
        const d = Math.hypot(drops[i].x - b.x, drops[i].y - b.y);
        if (d < closestDist) {
          closestDist = d;
          closestIdx = i;
        }
      }
      if (closestIdx >= 0) {
        const picked = drops.splice(closestIdx, 1)[0];
        b.weapon = picked.weapon;
        b.weaponUses = picked.weapon === 'bomb' ? 1 : 10;
        sfx.powerup();
        spawnParticles(b.x, b.y, WEAPON_COLOR[picked.weapon], 12, 220, 6);
        syncPhones(b.id, 26);
        return;
      }

      // Priority 2: Invincible Air/Spot Dodge!
      if (b.dodgeCooldown > 0 || b.dodgeTimer > 0) return;
      b.dodgeTimer = 0.24;
      b.dodgeCooldown = 1.3;
      b.attackType = 'none';
      b.attackTimer = 0;
      const dirLen = Math.hypot(b.moveX, b.moveY);
      if (dirLen > 0.2) {
        b.vx = (b.moveX / dirLen) * 560;
        b.vy = (b.moveY / dirLen) * 420;
      } else {
        b.vx = b.facing * 420;
        b.vy *= 0.2;
      }
      sfx.dash();
      spawnParticles(b.x, b.y, '#00D4FF', 10, 170, 5);
    };

    const throwBomb = (b: Brawler, power = 1.0) => {
      const aimX = Math.abs(b.moveX) > 0.25 ? b.moveX : b.facing * 0.9;
      const aimY = Math.abs(b.moveY) > 0.25 ? b.moveY : -0.35;
      const len = Math.max(0.01, Math.hypot(aimX, aimY));
      bombs.push({
        ownerId: b.id,
        x: b.x + b.facing * 24,
        y: b.y - 10,
        vx: (aimX / len) * 680 * power,
        vy: (aimY / len) * 620 * power - 120,
        life: 2.1,
      });
      b.weapon = 'unarmed';
      b.weaponUses = 0;
      sfx.dash();
    };

    const triggerAttack = (b: Brawler, kind: 'light' | 'heavy') => {
      if (
        b.stocks <= 0 ||
        b.respawnTimer > 0 ||
        b.hitstunTimer > 0 ||
        b.attackTimer > 0
      ) {
        return;
      }

      // Bomb toss!
      if (b.weapon === 'bomb') {
        throwBomb(b, kind === 'heavy' ? 1.25 : 0.95);
        return;
      }

      // Up + Heavy = Recovery Boost!
      if (kind === 'heavy' && b.moveY < -0.45 && !b.recoveryUsed) {
        b.attackType = 'recovery';
        b.attackDuration = 0.42;
        b.attackTimer = 0.42;
        b.attackHitIds.clear();
        b.recoveryUsed = true;
        b.onGround = false;
        b.vy = -660;
        b.vx = b.moveX * 320 || b.facing * 150;
        sfx.dash();
        spawnParticles(b.x, b.y + 18, '#FFC83D', 12, 220, 6);
        return;
      }

      // Down + Heavy in mid-air = Ground Pound!
      if (kind === 'heavy' && !b.onGround && b.moveY > 0.45) {
        b.attackType = 'groundpound';
        b.attackDuration = 0.48;
        b.attackTimer = 0.48;
        b.attackHitIds.clear();
        b.vx *= 0.25;
        b.vy = 690;
        sfx.dash();
        return;
      }

      b.attackType = kind;
      b.attackHitIds.clear();
      if (kind === 'light') {
        b.attackDuration = b.weapon === 'hammer' ? 0.3 : 0.23;
        b.vx += b.facing * (b.weapon === 'lance' ? 240 : 120);
      } else {
        b.attackDuration = b.weapon === 'hammer' ? 0.46 : 0.38;
        if (b.weapon === 'lance') {
          // Rocket Lance signature horizontal jet charge!
          b.vx = b.facing * 690;
          b.vy = Math.min(b.vy, -60);
          spawnParticles(b.x - b.facing * 26, b.y, '#C084FC', 12, 200, 6);
        } else {
          b.vx += b.facing * 180;
        }
      }
      b.attackTimer = b.attackDuration;
      sfx.dash();
    };

    const applyKnockbackHit = (
      attacker: Brawler | null,
      target: Brawler,
      dmg: number,
      baseKb: number,
      dirX: number,
      dirY: number,
      heavy: boolean,
    ) => {
      if (target.invulnTimer > 0 || target.dodgeTimer > 0 || target.stocks <= 0) {
        return;
      }
      target.damagePct = Math.min(350, target.damagePct + dmg);
      if (attacker && attacker.id !== target.id) {
        attacker.damageDealt += dmg;
        target.lastHitBy = attacker.id;
        target.lastHitTimer = 6.5;
      }

      // Classic Brawlhalla/Smash exponential launch scaling with Damage %
      const scale = 1 + (target.damagePct * 0.0155) * (1 + target.damagePct / 210);
      const launch = baseKb * scale;
      const len = Math.max(0.01, Math.hypot(dirX, dirY));
      target.vx = (dirX / len) * launch;
      target.vy = (dirY / len) * launch;
      target.onGround = false;
      target.attackType = 'none';
      target.attackTimer = 0;
      target.hitstunTimer = Math.min(0.75, 0.16 + target.damagePct * 0.0024);

      hitstopTimer = heavy ? 0.075 : 0.032;
      shakeAmt = Math.min(18, heavy ? 8 + target.damagePct * 0.06 : 4);
      sfx.bump();
      spawnParticles(
        target.x,
        target.y,
        heavy ? '#FFC83D' : '#FF7A1A',
        heavy ? 16 : 9,
        heavy ? 380 : 240,
        heavy ? 7.5 : 5.5,
      );
      syncPhones(target.id, heavy ? 52 : 24);
    };

    const explodeBomb = (bomb: ThrownBomb) => {
      const owner = brawlers.find((b) => b.id === bomb.ownerId) ?? null;
      sfx.eliminated();
      shakeAmt = 14;
      hitstopTimer = 0.065;
      spawnParticles(bomb.x, bomb.y, '#FF7A1A', 24, 440, 9);
      spawnParticles(bomb.x, bomb.y, '#FFC83D', 16, 320, 7);
      for (const target of brawlers) {
        if (target.stocks <= 0 || target.respawnTimer > 0) continue;
        const dx = target.x - bomb.x;
        const dy = target.y - bomb.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 145) {
          applyKnockbackHit(
            owner,
            target,
            24,
            510,
            dx || (Math.random() < 0.5 ? -1 : 1),
            dy - 75,
            true,
          );
        }
      }
    };

    const handleKo = (b: Brawler, edge: KoBeam['edge']) => {
      b.stocks = Math.max(0, b.stocks - 1);
      sfx.eliminated();
      shakeAmt = 18;
      hitstopTimer = 0.1;

      koBeams.push({
        edge,
        x: Math.max(-720, Math.min(720, b.x)),
        y: Math.max(-420, Math.min(380, b.y)),
        color: b.color,
        life: 0.65,
        maxLife: 0.65,
      });

      if (b.lastHitBy && b.lastHitTimer > 0) {
        const killer = brawlers.find((x) => x.id === b.lastHitBy);
        if (killer && killer.id !== b.id) {
          killer.koCount += 1;
          showBanner(`💥 ${killer.name} K.O.'d ${b.name}!`, 1.4);
        }
      } else {
        showBanner(`💀 ${b.name} fell into the void!`, 1.2);
      }

      if (b.stocks > 0) {
        b.damagePct = 0;
        b.weapon = 'unarmed';
        b.weaponUses = 0;
        b.vx = 0;
        b.vy = 0;
        b.x = (Math.random() - 0.5) * 320;
        b.y = -320;
        b.jumpsLeft = 3;
        b.recoveryUsed = false;
        b.hitstunTimer = 0;
        b.attackType = 'none';
        b.attackTimer = 0;
        b.respawnTimer = 1.05;
        b.invulnTimer = 2.6;
        b.lastHitBy = null;
      } else {
        b.eliminatedAt = elapsed;
        b.vx = 0;
        b.vy = 0;
      }

      syncPhones(b.id, 80);
    };

    // ─── Bot AI ───────────────────────────────────────────────────
    const updateBotAI = (b: Brawler, dt: number) => {
      b.aiThinkTimer -= dt;
      if (b.aiThinkTimer > 0) {
        b.moveX = b.aiMoveX;
        b.moveY = b.aiMoveY;
        return;
      }
      b.aiThinkTimer = 0.14 + Math.random() * 0.14;

      // Priority 1: Offstage Recovery!
      const offStage = b.x < MAIN_ISLAND.x1 + 35 || b.x > MAIN_ISLAND.x2 - 35;
      if (offStage || b.y > MAIN_ISLAND.y + 30) {
        b.aiMoveX = b.x < 0 ? 1 : -1;
        b.aiMoveY = -0.8;
        b.moveX = b.aiMoveX;
        b.moveY = b.aiMoveY;
        if (b.vy > 60 || b.y > MAIN_ISLAND.y + 10) {
          if (b.jumpsLeft > 0 || b.wallSlideDir !== 0) {
            triggerJump(b);
          } else if (!b.recoveryUsed) {
            triggerAttack(b, 'heavy');
          }
        }
        return;
      }

      // Priority 2: Grab nearby weapon drop if unarmed
      if (b.weapon === 'unarmed' && drops.length > 0) {
        let nearDrop: WeaponDrop | null = null;
        let nearD = 360;
        for (const d of drops) {
          const dist = Math.hypot(d.x - b.x, d.y - b.y);
          if (dist < nearD) {
            nearD = dist;
            nearDrop = d;
          }
        }
        if (nearDrop) {
          b.aiMoveX = nearDrop.x > b.x + 15 ? 1 : nearDrop.x < b.x - 15 ? -1 : 0;
          b.aiMoveY = 0;
          b.moveX = b.aiMoveX;
          b.moveY = 0;
          if (nearDrop.y < b.y - 45 && b.jumpsLeft > 0 && Math.random() < 0.45) {
            triggerJump(b);
          }
          if (nearD < 82) {
            triggerDodgeOrGrab(b);
          }
          return;
        }
      }

      // Priority 3: Fight nearest rival
      let target: Brawler | null = null;
      let bestDist = Infinity;
      for (const other of brawlers) {
        if (other.id === b.id || other.stocks <= 0 || other.respawnTimer > 0) continue;
        const d = Math.hypot(other.x - b.x, other.y - b.y);
        if (d < bestDist) {
          bestDist = d;
          target = other;
        }
      }
      if (!target) {
        b.aiMoveX = 0;
        b.aiMoveY = 0;
        return;
      }

      const dx = target.x - b.x;
      const dy = target.y - b.y;
      b.aiMoveX = Math.abs(dx) > 48 ? (dx > 0 ? 1 : -1) : 0;
      b.aiMoveY = dy < -70 ? -0.7 : dy > 70 ? 0.7 : 0;
      b.moveX = b.aiMoveX;
      b.moveY = b.aiMoveY;
      if (dx > 12) b.facing = 1;
      else if (dx < -12) b.facing = -1;

      if (dy < -75 && b.jumpsLeft > 0 && Math.random() < 0.42) {
        triggerJump(b);
      }

      if (b.weapon === 'bomb' && bestDist < 340) {
        triggerAttack(b, 'heavy');
        return;
      }

      if (bestDist < 105) {
        const roll = Math.random();
        if (target.damagePct >= 80 && roll < 0.58) {
          b.moveY = 0;
          triggerAttack(b, 'heavy');
        } else if (roll < 0.78) {
          triggerAttack(b, 'light');
        } else if (b.dodgeCooldown <= 0) {
          triggerDodgeOrGrab(b);
        }
      }
    };

    // ─── Phone Input Subscription ─────────────────────────────────
    const unsubInputs = subscribeInputs((playerId, rawInput) => {
      if (pausedRef.current || finished || rawInput.gameId !== 'santai-brawl') {
        return;
      }
      const b = brawlers.find((x) => x.id === playerId);
      if (!b || b.isBot) return;

      const inp = rawInput as SantaiBrawlInput;
      b.moveX = Math.max(-1, Math.min(1, inp.moveX));
      b.moveY = Math.max(-1, Math.min(1, inp.moveY));
      if (inp.jump) triggerJump(b);
      if (inp.dodge) triggerDodgeOrGrab(b);
      if (inp.light) triggerAttack(b, 'light');
      if (inp.heavy) triggerAttack(b, 'heavy');
    });

    const finishMatch = () => {
      if (finished) return;
      finished = true;
      sfx.victory();

      const ranked = [...brawlers].sort((a, b) => {
        if (b.stocks !== a.stocks) return b.stocks - a.stocks;
        if (a.stocks === 0 && b.stocks === 0) {
          return (b.eliminatedAt ?? 0) - (a.eliminatedAt ?? 0);
        }
        if (b.koCount !== a.koCount) return b.koCount - a.koCount;
        return a.damagePct - b.damagePct;
      });

      const champion = ranked[0];
      const scores: Record<string, { points: number; badge?: string }> = {};
      ranked.forEach((f, idx) => {
        const placePts = Math.max(200, 1000 - idx * 170);
        scores[f.id] = {
          points: placePts + f.koCount * 140 + Math.round(f.damageDealt * 0.5),
          badge:
            idx === 0
              ? `🏆 Champion · ${f.koCount} KOs`
              : `${f.koCount} KOs · ${Math.round(f.damageDealt)} DMG`,
        };
      });

      onFinishRound({
        gameId: 'santai-brawl',
        headline: `⚔️ ${champion?.name ?? 'Champion'} rules the Sky Arena!`,
        scores,
      });
    };

    // ─── Rendering Helpers ────────────────────────────────────────
    const drawSkyBackground = (w: number, h: number) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0F1B3D');
      grad.addColorStop(0.55, '#1D4ED8');
      grad.addColorStop(0.85, '#38BDF8');
      grad.addColorStop(1, '#FDE68A');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Glowing sunset sun orb
      const sunGrad = ctx.createRadialGradient(w * 0.5, h * 0.78, 12, w * 0.5, h * 0.78, 220);
      sunGrad.addColorStop(0, 'rgba(255, 232, 130, 0.75)');
      sunGrad.addColorStop(1, 'rgba(255, 232, 130, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, w, h);

      // Parallax floating clouds
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      for (let i = 0; i < 6; i += 1) {
        const cx = ((elapsed * (10 + i * 3) + i * 240) % (w + 260)) - 130;
        const cy = 70 + (i % 3) * 115;
        ctx.beginPath();
        ctx.ellipse(cx, cy, 80 + (i % 2) * 35, 22, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 35, cy - 12, 46, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawStage = () => {
      // Main Floating Sky Island (Rocky cliff body + emerald stone top)
      const mi = MAIN_ISLAND;
      const bottomY = mi.bottomY ?? 270;
      ctx.save();

      // Rocky tapered stone belly
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(mi.x1, mi.y);
      ctx.lineTo(mi.x2, mi.y);
      ctx.lineTo(mi.x2, bottomY - 25);
      ctx.lineTo(mi.x2 - 90, bottomY + 75);
      ctx.lineTo(0, bottomY + 115);
      ctx.lineTo(mi.x1 + 90, bottomY + 75);
      ctx.lineTo(mi.x1, bottomY - 25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Stone cliff facets
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(0, mi.y + 34);
      ctx.lineTo(mi.x2, mi.y + 34);
      ctx.lineTo(mi.x2, bottomY - 25);
      ctx.lineTo(mi.x2 - 90, bottomY + 75);
      ctx.lineTo(0, bottomY + 115);
      ctx.closePath();
      ctx.fill();

      // Glowing rune sigil on island center
      ctx.strokeStyle = 'rgba(0, 212, 255, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, mi.y + 92, 34, 0, Math.PI * 2);
      ctx.stroke();

      // Top lush turf + Neo-Brutalist stone lip
      ctx.fillStyle = '#22C55E';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(mi.x1 - 8, mi.y - 6, mi.x2 - mi.x1 + 16, 32, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#86EFAC';
      ctx.fillRect(mi.x1 + 6, mi.y - 1, mi.x2 - mi.x1 - 12, 7);

      // Soft Pass-Through Sky Platforms
      for (const p of PLATFORMS) {
        if (p.solid) continue;
        const pw = p.x2 - p.x1;
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(p.x1, p.y, pw, 18, 9);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#00D4FF';
        ctx.fillRect(p.x1 + 10, p.y + 3, pw - 20, 5);
      }

      ctx.restore();
    };

    const drawWeaponVisual = (b: Brawler) => {
      const attacking = b.attackTimer > 0;
      const swingProg = attacking
        ? 1 - b.attackTimer / Math.max(0.01, b.attackDuration)
        : 0;

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(b.facing, 1);

      if (b.weapon === 'sword') {
        ctx.save();
        ctx.translate(16, -2);
        ctx.rotate(attacking ? -1.4 + swingProg * 3.1 : -0.45);
        // Blade
        ctx.fillStyle = '#E0F2FE';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(6, -6, 46, 12, 4);
        ctx.fill();
        ctx.stroke();
        // Hilt
        ctx.fillStyle = '#FFC83D';
        ctx.fillRect(0, -11, 8, 22);
        ctx.strokeRect(0, -11, 8, 22);
        ctx.restore();

        if (attacking) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
          ctx.lineWidth = b.attackType === 'heavy' ? 14 : 8;
          ctx.beginPath();
          ctx.arc(10, 0, b.attackType === 'heavy' ? 68 : 54, -1.2, 1.1);
          ctx.stroke();
        }
      } else if (b.weapon === 'hammer') {
        ctx.save();
        ctx.translate(14, -4);
        ctx.rotate(attacking ? -1.8 + swingProg * 3.5 : -0.75);
        ctx.fillStyle = '#78350F';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.fillRect(0, -4, 42, 8);
        ctx.strokeRect(0, -4, 42, 8);
        ctx.fillStyle = '#FB923C';
        ctx.beginPath();
        ctx.roundRect(34, -18, 24, 36, 6);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (attacking) {
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.lineWidth = 14;
          ctx.beginPath();
          ctx.arc(14, 0, 70, -1.3, 1.3);
          ctx.stroke();
        }
      } else if (b.weapon === 'lance') {
        ctx.save();
        ctx.translate(12, 2);
        ctx.fillStyle = '#C084FC';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-16, -12);
        ctx.lineTo(54, 0);
        ctx.lineTo(-16, 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (attacking) {
          ctx.fillStyle = '#FFC83D';
          ctx.beginPath();
          ctx.moveTo(-16, -9);
          ctx.lineTo(-46 - Math.random() * 14, 0);
          ctx.lineTo(-16, 9);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      } else if (b.weapon === 'bomb') {
        ctx.fillStyle = '#1E293B';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(8, -32, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.arc(12, -44, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (attacking) {
        // Unarmed glowing punch/recovery burst
        ctx.fillStyle =
          b.attackType === 'recovery'
            ? 'rgba(255, 200, 61, 0.78)'
            : 'rgba(255, 122, 26, 0.78)';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          b.attackType === 'recovery' ? 0 : 34,
          b.attackType === 'recovery' ? -18 : 0,
          b.attackType === 'heavy' || b.attackType === 'recovery' ? 28 : 18,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    };

    // ─── Main Simulation & Render Loop ────────────────────────────
    let rafId = 0;
    let lastNow = performance.now();
    let hudSyncAccum = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;
      elapsed += dt;

      if (!pausedRef.current && !finished) {
        if (bannerTimer > 0) {
          bannerTimer = Math.max(0, bannerTimer - dt);
        }

        if (hitstopTimer > 0) {
          hitstopTimer = Math.max(0, hitstopTimer - dt);
        } else {
          timeLeft = Math.max(0, timeLeft - dt);

          // Spawn falling Weapon Drops
          dropSpawnTimer -= dt;
          if (dropSpawnTimer <= 0 && drops.length < 3) {
            dropSpawnTimer = 6.2 + Math.random() * 2.5;
            const pool: Exclude<BrawlWeapon, 'unarmed'>[] = [
              'sword',
              'hammer',
              'lance',
              'bomb',
            ];
            const w = pool[Math.floor(Math.random() * pool.length)];
            dropCounter += 1;
            drops.push({
              id: `drop-${dropCounter}`,
              weapon: w,
              x: (Math.random() - 0.5) * 660,
              y: -360,
              vy: 95,
              grounded: false,
              life: 16,
            });
          }

          // Update Weapon Drops
          for (let i = drops.length - 1; i >= 0; i -= 1) {
            const d = drops[i];
            d.life -= dt;
            if (d.life <= 0) {
              drops.splice(i, 1);
              continue;
            }
            if (!d.grounded) {
              const prevY = d.y;
              d.y += d.vy * dt;
              for (const p of PLATFORMS) {
                if (
                  d.x >= p.x1 + 12 &&
                  d.x <= p.x2 - 12 &&
                  prevY + 18 <= p.y &&
                  d.y + 18 >= p.y
                ) {
                  d.y = p.y - 18;
                  d.vy = 0;
                  d.grounded = true;
                  break;
                }
              }
            }
          }

          // Update Thrown Bombs
          for (let i = bombs.length - 1; i >= 0; i -= 1) {
            const bm = bombs[i];
            bm.life -= dt;
            bm.vy += GRAVITY * 0.72 * dt;
            bm.x += bm.vx * dt;
            bm.y += bm.vy * dt;

            let hit = bm.life <= 0 || bm.y > BLAST_BOTTOM;
            // Hit island
            if (
              !hit &&
              bm.x >= MAIN_ISLAND.x1 &&
              bm.x <= MAIN_ISLAND.x2 &&
              bm.y + 12 >= MAIN_ISLAND.y &&
              bm.y <= (MAIN_ISLAND.bottomY ?? 270)
            ) {
              hit = true;
            }
            // Hit fighter
            if (!hit) {
              for (const t of brawlers) {
                if (
                  t.id === bm.ownerId ||
                  t.stocks <= 0 ||
                  t.respawnTimer > 0
                ) {
                  continue;
                }
                if (Math.hypot(t.x - bm.x, t.y - bm.y) < FIGHTER_R + 18) {
                  hit = true;
                  break;
                }
              }
            }
            if (hit) {
              explodeBomb(bm);
              bombs.splice(i, 1);
            }
          }

          // Update Brawlers
          for (const b of brawlers) {
            if (b.stocks <= 0) continue;

            if (b.lastHitTimer > 0) b.lastHitTimer = Math.max(0, b.lastHitTimer - dt);
            if (b.invulnTimer > 0) b.invulnTimer = Math.max(0, b.invulnTimer - dt);
            if (b.dodgeCooldown > 0) b.dodgeCooldown = Math.max(0, b.dodgeCooldown - dt);
            if (b.dropThroughTimer > 0) b.dropThroughTimer = Math.max(0, b.dropThroughTimer - dt);

            // Respawn cloud descent
            if (b.respawnTimer > 0) {
              b.respawnTimer = Math.max(0, b.respawnTimer - dt);
              b.y = Math.min(-45, b.y + 240 * dt);
              b.vx = b.moveX * 180;
              b.x += b.vx * dt;
              continue;
            }

            if (b.isBot) {
              updateBotAI(b, dt);
            }

            if (b.dodgeTimer > 0) {
              b.dodgeTimer = Math.max(0, b.dodgeTimer - dt);
              b.vx *= Math.pow(0.92, dt * 60);
              b.vy *= Math.pow(0.92, dt * 60);
            } else {
              if (b.hitstunTimer > 0) {
                b.hitstunTimer = Math.max(0, b.hitstunTimer - dt);
                // Knockback smoke trail when flying fast!
                if (Math.hypot(b.vx, b.vy) > 460 && Math.random() < 0.55) {
                  spawnParticles(
                    b.x,
                    b.y,
                    b.damagePct >= 120 ? '#FCA5A5' : '#F8FAFC',
                    1,
                    40,
                    6,
                  );
                }
              } else {
                // Horizontal control
                const targetVx = b.moveX * WALK_SPEED;
                const accel = b.onGround ? GROUND_ACCEL : AIR_ACCEL;
                if (b.attackType !== 'heavy' || b.weapon !== 'lance') {
                  if (b.vx < targetVx) b.vx = Math.min(targetVx, b.vx + accel * dt);
                  else if (b.vx > targetVx) b.vx = Math.max(targetVx, b.vx - accel * dt);
                }
                if (Math.abs(b.moveX) > 0.15 && b.attackTimer <= 0) {
                  b.facing = b.moveX > 0 ? 1 : -1;
                }
                // Fast-fall
                if (!b.onGround && b.moveY > 0.72 && b.vy > 0) {
                  b.vy = Math.min(MAX_FALL * 1.25, b.vy + GRAVITY * 0.9 * dt);
                }
              }

              // Gravity
              b.vy = Math.min(MAX_FALL, b.vy + GRAVITY * dt);
            }

            const prevY = b.y;
            const prevX = b.x;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.onGround = false;
            b.wallSlideDir = 0;

            // Platform collisions
            for (const p of PLATFORMS) {
              const withinX = b.x + FIGHTER_R * 0.7 > p.x1 && b.x - FIGHTER_R * 0.7 < p.x2;
              const skipSoft = !p.solid && b.dropThroughTimer > 0;
              if (
                withinX &&
                !skipSoft &&
                b.vy >= 0 &&
                prevY + FIGHTER_R <= p.y + 12 &&
                b.y + FIGHTER_R >= p.y
              ) {
                b.y = p.y - FIGHTER_R;
                if (b.attackType === 'groundpound') {
                  // Shockwave on ground pound impact!
                  shakeAmt = 8;
                  sfx.bump();
                  spawnParticles(b.x, p.y, '#FFC83D', 14, 280, 6);
                  b.attackType = 'none';
                  b.attackTimer = 0;
                }
                b.vy = 0;
                b.onGround = true;
                b.jumpsLeft = 3;
                b.recoveryUsed = false;
                break;
              }
            }

            // Solid cliff side walls of main island (Wall-Slide & Wall-Jump!)
            const miBottom = MAIN_ISLAND.bottomY ?? 270;
            if (b.y + FIGHTER_R > MAIN_ISLAND.y + 14 && b.y - FIGHTER_R < miBottom) {
              if (
                prevX + FIGHTER_R <= MAIN_ISLAND.x1 + 10 &&
                b.x + FIGHTER_R > MAIN_ISLAND.x1
              ) {
                b.x = MAIN_ISLAND.x1 - FIGHTER_R;
                b.vx = Math.min(0, b.vx);
                b.wallSlideDir = 1;
                if (b.vy > 130) b.vy = 130;
              } else if (
                prevX - FIGHTER_R >= MAIN_ISLAND.x2 - 10 &&
                b.x - FIGHTER_R < MAIN_ISLAND.x2
              ) {
                b.x = MAIN_ISLAND.x2 + FIGHTER_R;
                b.vx = Math.max(0, b.vx);
                b.wallSlideDir = -1;
                if (b.vy > 130) b.vy = 130;
              }
            }

            // Active Attack Hitboxes
            if (b.attackTimer > 0) {
              b.attackTimer = Math.max(0, b.attackTimer - dt);
              const prog = 1 - b.attackTimer / Math.max(0.01, b.attackDuration);
              if (prog >= 0.18 && prog <= 0.8) {
                const isHeavy =
                  b.attackType === 'heavy' ||
                  b.attackType === 'recovery' ||
                  b.attackType === 'groundpound';
                let reach = 64;
                let dmg = 9;
                let baseKb = 270;
                let dirX = b.facing * 0.9;
                let dirY = -0.45;

                if (b.attackType === 'recovery') {
                  reach = 66;
                  dmg = 12;
                  baseKb = 360;
                  dirX = b.facing * 0.35;
                  dirY = -0.95;
                } else if (b.attackType === 'groundpound') {
                  reach = 68;
                  dmg = 16;
                  baseKb = 430;
                  dirX = b.facing * 0.25;
                  dirY = 0.95; // Spike downward!
                } else if (b.weapon === 'sword') {
                  reach = isHeavy ? 88 : 74;
                  dmg = isHeavy ? 18 : 11;
                  baseKb = isHeavy ? 440 : 280;
                } else if (b.weapon === 'hammer') {
                  reach = isHeavy ? 92 : 76;
                  dmg = isHeavy ? 24 : 14;
                  baseKb = isHeavy ? 540 : 340;
                  dirY = isHeavy ? -0.68 : -0.42;
                } else if (b.weapon === 'lance') {
                  reach = isHeavy ? 96 : 82;
                  dmg = isHeavy ? 20 : 12;
                  baseKb = isHeavy ? 480 : 310;
                  dirX = b.facing;
                  dirY = -0.32;
                } else if (isHeavy) {
                  reach = 74;
                  dmg = 16;
                  baseKb = 420;
                }

                const hitCx =
                  b.attackType === 'recovery' || b.attackType === 'groundpound'
                    ? b.x
                    : b.x + b.facing * (reach * 0.55);
                const hitCy =
                  b.attackType === 'recovery'
                    ? b.y - 16
                    : b.attackType === 'groundpound'
                      ? b.y + 18
                      : b.y;

                for (const other of brawlers) {
                  if (
                    other.id === b.id ||
                    other.stocks <= 0 ||
                    other.respawnTimer > 0 ||
                    b.attackHitIds.has(other.id)
                  ) {
                    continue;
                  }
                  const d = Math.hypot(other.x - hitCx, other.y - hitCy);
                  if (d < reach * 0.58 + FIGHTER_R) {
                    b.attackHitIds.add(other.id);
                    applyKnockbackHit(b, other, dmg, baseKb, dirX, dirY, isHeavy);
                    if (b.weapon !== 'unarmed' && b.weaponUses > 0) {
                      b.weaponUses -= 1;
                      if (b.weaponUses <= 0) b.weapon = 'unarmed';
                    }
                  }
                }
              }

              if (b.attackTimer === 0) {
                b.attackType = 'none';
              }
            }

            // Blast Zone KO Checks
            if (b.x < -BLAST_X) handleKo(b, 'left');
            else if (b.x > BLAST_X) handleKo(b, 'right');
            else if (b.y < BLAST_TOP) handleKo(b, 'top');
            else if (b.y > BLAST_BOTTOM) handleKo(b, 'bottom');
          }

          // Update Particles & KO Beams
          for (let i = particles.length - 1; i >= 0; i -= 1) {
            const pt = particles[i];
            pt.life -= dt;
            if (pt.life <= 0) {
              particles.splice(i, 1);
            } else {
              pt.vy += 420 * dt;
              pt.x += pt.vx * dt;
              pt.y += pt.vy * dt;
            }
          }
          for (let i = koBeams.length - 1; i >= 0; i -= 1) {
            koBeams[i].life -= dt;
            if (koBeams[i].life <= 0) koBeams.splice(i, 1);
          }

          // Check Match End (Last brawler standing or timer 0)
          const aliveList = brawlers.filter((b) => b.stocks > 0);
          if (
            (brawlers.length > 1 && aliveList.length <= 1) ||
            timeLeft <= 0
          ) {
            finishMatch();
          }
        }
      }

      // Dynamic Smash Camera framing all active on-stage fighters
      const activePos = brawlers.filter((b) => b.stocks > 0);
      if (activePos.length > 0) {
        let minX = -300;
        let maxX = 300;
        let minY = -170;
        let maxY = 170;
        for (const b of activePos) {
          const cx = Math.max(-720, Math.min(720, b.x));
          const cy = Math.max(-420, Math.min(340, b.y));
          minX = Math.min(minX, cx - 150);
          maxX = Math.max(maxX, cx + 150);
          minY = Math.min(minY, cy - 130);
          maxY = Math.max(maxY, cy + 130);
        }
        const targetX = (minX + maxX) * 0.5;
        const targetY = (minY + maxY) * 0.5;
        const spanW = Math.max(660, maxX - minX);
        const spanH = Math.max(400, maxY - minY);
        const zX = canvas.width / (spanW + 180);
        const zY = canvas.height / (spanH + 170);
        const targetZoom = Math.max(0.56, Math.min(1.08, Math.min(zX, zY)));

        camX += (targetX - camX) * Math.min(1, dt * 6);
        camY += (targetY - camY) * Math.min(1, dt * 6);
        camZoom += (targetZoom - camZoom) * Math.min(1, dt * 5);
      }

      const sx = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
      const sy = shakeAmt > 0 ? (Math.random() - 0.5) * shakeAmt : 0;
      if (shakeAmt > 0) shakeAmt = Math.max(0, shakeAmt - dt * 36);

      // ─── Draw Frame ─────────────────────────────────────────────
      const w = canvas.width;
      const h = canvas.height;
      drawSkyBackground(w, h);

      ctx.save();
      ctx.translate(w / 2 + sx, h / 2 + sy);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-camX, -camY);

      drawStage();

      // Draw Weapon Drops
      for (const d of drops) {
        const bob = d.grounded ? Math.sin(elapsed * 5 + d.x) * 4 : 0;
        ctx.save();
        ctx.translate(d.x, d.y + bob);
        // Parachute if still falling
        if (!d.grounded) {
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-12, -14);
          ctx.lineTo(-22, -38);
          ctx.moveTo(12, -14);
          ctx.lineTo(22, -38);
          ctx.stroke();
          ctx.fillStyle = '#FF7A1A';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, -38, 22, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        // Glowing Weapon Orb
        ctx.fillStyle = WEAPON_COLOR[d.weapon];
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.font = '20px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(WEAPON_ICON[d.weapon], 0, 1);
        ctx.restore();
      }

      // Draw Thrown Bombs
      for (const bm of bombs) {
        ctx.save();
        ctx.translate(bm.x, bm.y);
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFC83D';
        ctx.beginPath();
        ctx.arc(5, -13, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Brawlers
      for (const b of brawlers) {
        if (b.stocks <= 0) continue;

        ctx.save();
        if (b.dodgeTimer > 0) {
          ctx.globalAlpha = 0.48;
        } else if (b.invulnTimer > 0 && Math.floor(elapsed * 16) % 2 === 0) {
          ctx.globalAlpha = 0.65;
        }

        // Respawn cloud platform under feet
        if (b.respawnTimer > 0) {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y + FIGHTER_R + 6, 30, 11, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Draw expressive BilikSantai fighter avatar
        drawCanvasAvatar(
          ctx,
          b.x,
          b.y,
          FIGHTER_R,
          b.hitstunTimer > 0.1 ? '#FFFFFF' : b.color,
          b.accessory,
          b.facing === 1 ? 0 : Math.PI,
          b.attackTimer > 0 ? 0.6 : 0,
        );

        drawWeaponVisual(b);
        ctx.restore();

        // Floating Name + Damage % Pill above fighter
        ctx.save();
        ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#0F172A';
        ctx.fillText(b.name, b.x + 1, b.y - FIGHTER_R - 17);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(b.name, b.x, b.y - FIGHTER_R - 18);

        ctx.font = '800 14px Fredoka, sans-serif';
        ctx.fillStyle = dmgColor(b.damagePct);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 3.5;
        const pctTxt = `${Math.round(b.damagePct)}%`;
        ctx.strokeText(pctTxt, b.x, b.y - FIGHTER_R - 34);
        ctx.fillText(pctTxt, b.x, b.y - FIGHTER_R - 34);
        ctx.restore();
      }

      // Draw Hit Sparks & Smoke Particles
      for (const pt of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Draw Dramatic KO Blast Beams!
      for (const beam of koBeams) {
        const ratio = Math.max(0, beam.life / beam.maxLife);
        ctx.save();
        ctx.globalAlpha = ratio * 0.92;
        ctx.fillStyle = beam.color;
        ctx.translate(beam.x, beam.y);
        const angle =
          beam.edge === 'left'
            ? 0
            : beam.edge === 'right'
              ? Math.PI
              : beam.edge === 'top'
                ? Math.PI / 2
                : -Math.PI / 2;
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(0, -18 * ratio);
        ctx.lineTo(420, -110 * ratio);
        ctx.lineTo(420, 110 * ratio);
        ctx.lineTo(0, 18 * ratio);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(0, -8 * ratio);
        ctx.lineTo(360, -45 * ratio);
        ctx.lineTo(360, 45 * ratio);
        ctx.lineTo(0, 8 * ratio);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();

      // Sync React HUD + Phones at ~10 Hz
      hudSyncAccum += dt;
      if (hudSyncAccum >= 0.1) {
        hudSyncAccum = 0;
        syncPhones();
        setHud({
          timeLeft: Math.ceil(timeLeft),
          banner: bannerTimer > 0 ? bannerText : '',
          cards: brawlers.map((b) => ({
            id: b.id,
            name: b.name,
            color: b.color,
            stocks: b.stocks,
            damagePct: Math.round(b.damagePct),
            weapon: b.weapon,
            koCount: b.koCount,
            alive: b.stocks > 0,
          })),
        });
      }
    };

    syncPhones();
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      unsubInputs();
    };
  }, [room.code, subscribeInputs, onSendPhoneState, onFinishRound]);

  const activeReactions = reactions.slice(-6);

  return (
    <div className="h-screen w-screen bg-[#0F1B3D] text-white flex flex-col overflow-hidden select-none">
      {/* Top Bar */}
      <div className="px-4 py-2 bg-[#0F172A]/95 border-b-[3px] border-[#00D4FF]/40 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="neo-pill bg-[#00D4FF] text-[#0F172A] px-3 py-0.5 text-xs font-display font-bold">
            ⚔️ Santai Brawl · 3 Stocks · Sky Sanctuary
          </span>
          <span
            className={`neo-pill px-3 py-0.5 text-xs font-extrabold ${
              hud.timeLeft <= 15
                ? 'bg-[#FF4D6D] text-white animate-pulse'
                : 'bg-[#FFC83D] text-[#0F172A]'
            }`}
          >
            ⏱ {hud.timeLeft}s
          </span>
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

      {/* Main Sky Arena Canvas */}
      <div className="flex-1 relative overflow-hidden">
        <canvas
          ref={canvasRef}
          width={1280}
          height={680}
          className="w-full h-full object-cover block"
        />

        {/* Center KO / Brawl Callout */}
        {hud.banner && (
          <div className="absolute top-6 left-1/2 -translate-x-1/2 pointer-events-none z-20 animate-pop">
            <div className="neo-card bg-[#FFC83D] text-[#0F172A] px-6 py-2 text-center">
              <div className="font-display text-2xl sm:text-3xl font-extrabold">
                {hud.banner}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Brawlhalla Fighter Stock & Damage % Cards (2–8 Players!) */}
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-center gap-2 flex-wrap pointer-events-none z-20">
          {hud.cards.map((c) => (
            <div
              key={c.id}
              className={`neo-card-sm px-3 py-1.5 min-w-[128px] transition-opacity ${
                c.alive
                  ? 'bg-[#0F172A]/92 text-white border-white/80'
                  : 'bg-[#0F172A]/55 text-slate-400 opacity-55'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-extrabold truncate max-w-[85px]">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="truncate">{c.name}</span>
                </span>
                <span className="text-sm leading-none">
                  {WEAPON_ICON[c.weapon]}
                </span>
              </div>

              <div className="flex items-baseline justify-between gap-2 mt-0.5">
                <span
                  className="font-display text-2xl font-extrabold leading-none"
                  style={{ color: c.alive ? dmgColor(c.damagePct) : '#64748B' }}
                >
                  {c.alive ? `${c.damagePct}%` : 'OUT'}
                </span>
                <div className="flex items-center gap-0.5 text-xs">
                  {Array.from({ length: MAX_STOCKS }).map((_, idx) => (
                    <span
                      key={idx}
                      className={idx < c.stocks ? 'opacity-100' : 'opacity-20 grayscale'}
                    >
                      ❤️
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Floating Reactions */}
        <div className="absolute top-4 right-4 flex flex-col items-end gap-1.5 pointer-events-none z-20">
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
              <div className="font-display text-2xl font-bold">Brawl Paused</div>
              <p className="text-sm font-semibold text-slate-600 mt-1">
                Waiting for host or disconnected brawler...
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
