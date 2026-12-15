import type {
  LagendaArenaId,
  LagendaMusimId,
} from '@bilik-santai/shared';
import {
  LAGENDA_CARDS,
  LAGENDA_CARDS_BY_ID,
  QUICK_DECK_P1,
  QUICK_DECK_P2,
  type LagendaCardDef,
} from './lagendaData';

export const ARENA_W = 1920;
export const ARENA_H = 1080;
export const RIVER_X = 960;
export const TOP_LANE_Y = 330;
export const BOT_LANE_Y = 750;
export const MATCH_REGULATION_FRAMES = 180 * 60; // 3:00 classic Clash Royale match
export const MATCH_OVERTIME_FRAMES = 60 * 60; // 1:00 Sudden Death

export type TeamSide = 'p1' | 'p2';

export interface TowerEntity {
  id: string;
  team: TeamSide;
  kind: 'istana' | 'balai-top' | 'balai-bot';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  range: number;
  dmg: number;
  cycle: number;
  cd: number;
  active: boolean;
  alive: boolean;
  hitFlash: number;
}

export interface UnitEntity {
  uid: number;
  cardId: string;
  team: TeamSide;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  radius: number;
  layer: 'ground' | 'air' | 'building';
  facing: number; // +1 right (p1), -1 left (p2)
  lockFrames: number;
  atkTimer: number;
  atkState: 'idle' | 'startup' | 'recovery';
  targetKey: string | null;
  // Signature mechanics & statuses
  kebalUsed: boolean;
  kebalFrames: number;
  parryReady: boolean;
  stealthed: boolean;
  ambushReady: boolean;
  jumpFrames: number;
  jumpDir: number;
  jumpDone: boolean;
  tauntCd: number;
  tauntLockFrames: number;
  tauntSourceUid: number | null;
  trampleCd: number;
  spawnToyolCd: number;
  hexCd: number;
  healCd: number;
  frogFrames: number;
  basahFrames: number;
  stunFrames: number;
  bisaStacks: number;
  bisaFrames: number;
  bisaTickCd: number;
  lifetimeFrames: number; // for Meriam Melaka
  hitFlash: number;
  animPhase: number;
  attackSwing: number;
  alive: boolean;
}

export interface SpellZoneEntity {
  id: number;
  cardId: 'C13' | 'C14' | 'C15' | 'MUSIM_DURIAN';
  team: TeamSide | 'neutral';
  x: number;
  y: number;
  radius: number;
  timer: number;
  maxTimer: number;
  triggered: boolean;
}

export interface ProjectileEntity {
  id: number;
  team: TeamSide;
  kind: 'arrow' | 'dart' | 'cannon' | 'water' | 'magic' | 'orb';
  x: number;
  y: number;
  tx: number;
  ty: number;
  speed: number;
  color: number;
  alive: boolean;
}

export interface VfxEvent {
  id: number;
  kind:
    | 'deploy'
    | 'slash'
    | 'durian-slam'
    | 'lightning'
    | 'water-jet'
    | 'death-mist'
    | 'taunt-ring'
    | 'heal-ring'
    | 'parry-flash'
    | 'frog-poof'
    | 'tower-boom'
    | 'trample'
    | 'text';
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  radius?: number;
  color?: string;
  label?: string;
  ttl: number;
  maxTtl: number;
}

export interface PreviewCursor {
  slotIndex: number;
  cardId: string;
  x: number;
  y: number;
  valid: boolean;
  updatedAt: number;
}

export interface PlayerBattleDeck {
  semangat: number;
  hand: string[]; // 4 cardIds
  queue: string[]; // 4 upcoming cardIds
  cardsPlayed: Record<string, number>;
  damageDealt: number;
}

export interface AudioTrigger {
  type:
    | 'deploy'
    | 'deploy-heavy'
    | 'durian-slam'
    | 'lightning'
    | 'water'
    | 'parry'
    | 'frog'
    | 'steal'
    | 'frenzy'
    | 'tower-boom'
    | 'victory';
}

export interface LagendaMatchState {
  arenaId: LagendaArenaId;
  frame: number;
  regulationFramesLeft: number;
  overtimeFramesLeft: number;
  isOvertime: boolean;
  frenzyTriggered: boolean;
  musim: LagendaMusimId;
  musimFramesLeft: number;
  musimWarning: string | null;
  musimDurianSpawnCd: number;
  nextMusimIndex: number;
  towers: TowerEntity[];
  units: UnitEntity[];
  spells: SpellZoneEntity[];
  projectiles: ProjectileEntity[];
  vfx: VfxEvent[];
  decks: Record<TeamSide, PlayerBattleDeck>;
  previews: Record<TeamSide, PreviewCursor | null>;
  p1Crowns: number;
  p2Crowns: number;
  winner: TeamSide | 'draw' | null;
  winReason: string | null;
  screenShake: number;
  lightningFlash: number;
  botCooldown: number;
  nextUid: number;
  audioQueue: AudioTrigger[];
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createTowers(): TowerEntity[] {
  return [
    {
      id: 'p1-istana',
      team: 'p1',
      kind: 'istana',
      x: 220,
      y: 540,
      hp: 4000,
      maxHp: 4000,
      radius: 44,
      range: 340,
      dmg: 130,
      cycle: 60,
      cd: 0,
      active: false,
      alive: true,
      hitFlash: 0,
    },
    {
      id: 'p1-balai-top',
      team: 'p1',
      kind: 'balai-top',
      x: 430,
      y: TOP_LANE_Y,
      hp: 2400,
      maxHp: 2400,
      radius: 34,
      range: 320,
      dmg: 110,
      cycle: 50,
      cd: 0,
      active: true,
      alive: true,
      hitFlash: 0,
    },
    {
      id: 'p1-balai-bot',
      team: 'p1',
      kind: 'balai-bot',
      x: 430,
      y: BOT_LANE_Y,
      hp: 2400,
      maxHp: 2400,
      radius: 34,
      range: 320,
      dmg: 110,
      cycle: 50,
      cd: 0,
      active: true,
      alive: true,
      hitFlash: 0,
    },
    {
      id: 'p2-istana',
      team: 'p2',
      kind: 'istana',
      x: 1700,
      y: 540,
      hp: 4000,
      maxHp: 4000,
      radius: 44,
      range: 340,
      dmg: 130,
      cycle: 60,
      cd: 0,
      active: false,
      alive: true,
      hitFlash: 0,
    },
    {
      id: 'p2-balai-top',
      team: 'p2',
      kind: 'balai-top',
      x: 1490,
      y: TOP_LANE_Y,
      hp: 2400,
      maxHp: 2400,
      radius: 34,
      range: 320,
      dmg: 110,
      cycle: 50,
      cd: 0,
      active: true,
      alive: true,
      hitFlash: 0,
    },
    {
      id: 'p2-balai-bot',
      team: 'p2',
      kind: 'balai-bot',
      x: 1490,
      y: BOT_LANE_Y,
      hp: 2400,
      maxHp: 2400,
      radius: 34,
      range: 320,
      dmg: 110,
      cycle: 50,
      cd: 0,
      active: true,
      alive: true,
      hitFlash: 0,
    },
  ];
}

function makeDeckState(cardIds: string[]): PlayerBattleDeck {
  const valid = cardIds.filter((id) => Boolean(LAGENDA_CARDS_BY_ID[id]));
  const deck = shuffle(valid.length === 8 ? valid : QUICK_DECK_P1);
  return {
    semangat: 5.0,
    hand: deck.slice(0, 4),
    queue: deck.slice(4, 8),
    cardsPlayed: {},
    damageDealt: 0,
  };
}

export function createMatchState(
  arenaId: LagendaArenaId,
  p1Deck: string[] = QUICK_DECK_P1,
  p2Deck: string[] = QUICK_DECK_P2,
): LagendaMatchState {
  return {
    arenaId,
    frame: 0,
    regulationFramesLeft: MATCH_REGULATION_FRAMES,
    overtimeFramesLeft: MATCH_OVERTIME_FRAMES,
    isOvertime: false,
    frenzyTriggered: false,
    musim: 'none',
    musimFramesLeft: 0,
    musimWarning: null,
    musimDurianSpawnCd: 0,
    nextMusimIndex: 0,
    towers: createTowers(),
    units: [],
    spells: [],
    projectiles: [],
    vfx: [],
    decks: {
      p1: makeDeckState(p1Deck),
      p2: makeDeckState(p2Deck),
    },
    previews: { p1: null, p2: null },
    p1Crowns: 0,
    p2Crowns: 0,
    winner: null,
    winReason: null,
    screenShake: 0,
    lightningFlash: 0,
    botCooldown: 90,
    nextUid: 1,
    audioQueue: [],
  };
}

export function getUnlockedEnemyLanes(
  state: LagendaMatchState,
  team: TeamSide,
): { top: boolean; bot: boolean } {
  const opp: TeamSide = team === 'p1' ? 'p2' : 'p1';
  const oppTop = state.towers.find((t) => t.team === opp && t.kind === 'balai-top');
  const oppBot = state.towers.find((t) => t.team === opp && t.kind === 'balai-bot');
  return {
    top: oppTop ? !oppTop.alive : false,
    bot: oppBot ? !oppBot.alive : false,
  };
}

export function clampDeployPosition(
  state: LagendaMatchState,
  team: TeamSide,
  card: LagendaCardDef,
  rawX: number,
  rawY: number,
): { x: number; y: number; valid: boolean } {
  let x = Math.max(150, Math.min(ARENA_W - 150, rawX));
  const y = Math.max(155, Math.min(ARENA_H - 155, rawY));

  if (card.layer === 'spell') {
    return { x, y, valid: true };
  }

  const unlocked = getUnlockedEnemyLanes(state, team);
  const inTopHalf = y <= ARENA_H / 2;

  if (team === 'p1') {
    const maxAllowedX =
      (inTopHalf && unlocked.top) || (!inTopHalf && unlocked.bot) ? 1280 : 875;
    if (x > maxAllowedX) x = maxAllowedX;
    // Avoid spawning right inside river strip if unlocked
    if (x > 875 && x < 1035) x = 875;
  } else {
    const minAllowedX =
      (inTopHalf && unlocked.top) || (!inTopHalf && unlocked.bot) ? 640 : 1045;
    if (x < minAllowedX) x = minAllowedX;
    if (x < 1045 && x > 885) x = 1045;
  }

  return { x, y, valid: true };
}

export function normalizedToArena(nx: number, ny: number): { x: number; y: number } {
  const cx = Math.max(0, Math.min(1, nx));
  const cy = Math.max(0, Math.min(1, ny));
  return {
    x: 140 + cx * (ARENA_W - 280),
    y: 140 + cy * (ARENA_H - 280),
  };
}

export function setPreviewCursor(
  state: LagendaMatchState,
  team: TeamSide,
  slotIndex: number,
  nx: number,
  ny: number,
) {
  const deck = state.decks[team];
  const cardId = deck.hand[slotIndex];
  if (!cardId) return;
  const card = LAGENDA_CARDS_BY_ID[cardId];
  if (!card) return;
  const raw = normalizedToArena(nx, ny);
  const pos = clampDeployPosition(state, team, card, raw.x, raw.y);
  state.previews[team] = {
    slotIndex,
    cardId,
    x: pos.x,
    y: pos.y,
    valid: pos.valid && deck.semangat >= card.cost,
    updatedAt: state.frame,
  };
}

export function clearPreviewCursor(state: LagendaMatchState, team: TeamSide) {
  state.previews[team] = null;
}

function pushVfx(state: LagendaMatchState, ev: Omit<VfxEvent, 'id'>) {
  state.vfx.push({ ...ev, id: state.nextUid++ });
  if (state.vfx.length > 90) {
    state.vfx.splice(0, state.vfx.length - 90);
  }
}

function spawnUnit(
  state: LagendaMatchState,
  card: LagendaCardDef,
  team: TeamSide,
  x: number,
  y: number,
) {
  const u: UnitEntity = {
    uid: state.nextUid++,
    cardId: card.id,
    team,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: card.hp,
    maxHp: card.hp,
    radius: card.radius,
    layer: card.layer === 'spell' ? 'ground' : card.layer,
    facing: team === 'p1' ? 1 : -1,
    lockFrames: card.lock,
    atkTimer: 0,
    atkState: 'idle',
    targetKey: null,
    kebalUsed: false,
    kebalFrames: 0,
    parryReady: card.id === 'C05',
    stealthed: card.id === 'C07',
    ambushReady: card.id === 'C07',
    jumpFrames: 0,
    jumpDir: team === 'p1' ? 1 : -1,
    jumpDone: false,
    tauntCd: card.id === 'C06' ? 5 : 0,
    tauntLockFrames: 0,
    tauntSourceUid: null,
    trampleCd: 20,
    spawnToyolCd: 300,
    hexCd: 45,
    healCd: 120,
    frogFrames: 0,
    basahFrames: 0,
    stunFrames: 0,
    bisaStacks: 0,
    bisaFrames: 0,
    bisaTickCd: 30,
    lifetimeFrames: card.id === 'C16' ? 1800 : 0,
    hitFlash: 0,
    animPhase: Math.random() * Math.PI * 2,
    attackSwing: 0,
    alive: true,
  };
  state.units.push(u);
}

export function deployCard(
  state: LagendaMatchState,
  team: TeamSide,
  slotIndex: number,
  nx: number,
  ny: number,
): boolean {
  if (state.winner) return false;
  const deck = state.decks[team];
  if (slotIndex < 0 || slotIndex >= deck.hand.length) return false;
  const cardId = deck.hand[slotIndex];
  const card = LAGENDA_CARDS_BY_ID[cardId];
  if (!card) return false;
  if (deck.semangat < card.cost) return false;

  const raw = normalizedToArena(nx, ny);
  const pos = clampDeployPosition(state, team, card, raw.x, raw.y);

  deck.semangat = Math.max(0, deck.semangat - card.cost);
  deck.cardsPlayed[cardId] = (deck.cardsPlayed[cardId] ?? 0) + 1;

  // Cycle card from queue
  const nextCard = deck.queue.shift();
  if (nextCard) {
    deck.hand[slotIndex] = nextCard;
    deck.queue.push(cardId);
  }
  state.previews[team] = null;

  if (card.layer === 'spell') {
    state.spells.push({
      id: state.nextUid++,
      cardId: card.id as 'C13' | 'C14' | 'C15',
      team,
      x: pos.x,
      y: pos.y,
      radius: card.radius,
      timer: card.id === 'C13' ? card.a : card.s,
      maxTimer: card.id === 'C13' ? card.a : card.s,
      triggered: false,
    });
    pushVfx(state, {
      kind: 'deploy',
      x: pos.x,
      y: pos.y,
      radius: card.radius,
      color: card.accent,
      ttl: 28,
      maxTtl: 28,
    });
    state.audioQueue.push({ type: 'deploy' });
    return true;
  }

  // Spawn squad formation
  const offsets: Array<[number, number]> =
    card.count === 1
      ? [[0, 0]]
      : card.count === 2
        ? [
            [0, -24],
            [0, 24],
          ]
        : card.count === 3
          ? [
              [18, 0],
              [-16, -24],
              [-16, 24],
            ]
          : [
              [18, -22],
              [18, 22],
              [-18, -22],
              [-18, 22],
            ];

  const dir = team === 'p1' ? 1 : -1;
  for (const [ox, oy] of offsets) {
    spawnUnit(state, card, team, pos.x + ox * dir, pos.y + oy);
  }

  pushVfx(state, {
    kind: 'deploy',
    x: pos.x,
    y: pos.y,
    radius: card.radius + 26,
    color: team === 'p1' ? '#38BDF8' : '#F87171',
    ttl: 24,
    maxTtl: 24,
  });
  state.audioQueue.push({ type: card.heavy ? 'deploy-heavy' : 'deploy' });
  return true;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

function applyDamageToUnit(
  state: LagendaMatchState,
  target: UnitEntity,
  dmg: number,
  attackerTeam: TeamSide | 'neutral',
  opts: { isMelee?: boolean; isAoE?: boolean; bypassKebal?: boolean } = {},
): boolean {
  if (!target.alive) return false;
  if (target.jumpFrames > 4) return false; // Mat Rempit airborne immunity

  // C05 Pendekar Silat Tangkis Parry negates 100% of first melee hit!
  if (opts.isMelee && target.parryReady && target.frogFrames <= 0) {
    target.parryReady = false;
    target.atkTimer = Math.min(target.atkTimer, 10);
    pushVfx(state, {
      kind: 'parry-flash',
      x: target.x,
      y: target.y,
      radius: 44,
      color: '#38BDF8',
      label: 'TANGKIS! 0',
      ttl: 34,
      maxTtl: 34,
    });
    state.audioQueue.push({ type: 'parry' });
    return false;
  }

  // C07 Orang Minyak stealth broken by AoE
  if (opts.isAoE && target.stealthed) {
    target.stealthed = false;
    pushVfx(state, {
      kind: 'text',
      x: target.x,
      y: target.y - 26,
      color: '#FACC15',
      label: 'TERBONGKAR!',
      ttl: 30,
      maxTtl: 30,
    });
  }

  // C01 Hang Tuah Kebal immunity (bypassed by Bisa poison)
  if (target.kebalFrames > 0 && !opts.bypassKebal) {
    pushVfx(state, {
      kind: 'text',
      x: target.x,
      y: target.y - 22,
      color: '#FDE047',
      label: 'KEBAL!',
      ttl: 20,
      maxTtl: 20,
    });
    return false;
  }

  // C12 Bomoh Frog hex = 1 HP instant squish
  if (target.frogFrames > 0) {
    target.hp = 0;
  } else {
    target.hp -= dmg;
  }

  target.hitFlash = 8;
  if (attackerTeam !== 'neutral') {
    state.decks[attackerTeam].damageDealt += dmg;
  }

  // Trigger Hang Tuah Kebal at <= 30% HP (660 HP)
  if (
    target.cardId === 'C01' &&
    !target.kebalUsed &&
    target.hp > 0 &&
    target.hp <= target.maxHp * 0.3
  ) {
    target.kebalUsed = true;
    target.kebalFrames = 150; // 2.5s
    pushVfx(state, {
      kind: 'text',
      x: target.x,
      y: target.y - 34,
      color: '#F59E0B',
      label: '🛡️ KEBAL 2.5s!',
      ttl: 45,
      maxTtl: 45,
    });
  }

  if (target.hp <= 0) {
    target.alive = false;
    // C03 Hantu Raya Death Mist explosion
    if (target.cardId === 'C03') {
      pushVfx(state, {
        kind: 'death-mist',
        x: target.x,
        y: target.y,
        radius: 140,
        color: '#A855F7',
        label: 'KABUS MAUT!',
        ttl: 40,
        maxTtl: 40,
      });
      state.screenShake = Math.max(state.screenShake, 10);
      for (const other of state.units) {
        if (!other.alive || other.team === target.team) continue;
        const d = dist(target.x, target.y, other.x, other.y);
        if (d <= 140) {
          applyDamageToUnit(state, other, 180, target.team, { isAoE: true });
          const ang = Math.atan2(other.y - target.y, other.x - target.x);
          const kb = LAGENDA_CARDS_BY_ID[other.cardId]?.heavy ? 30 : 60;
          other.x = Math.max(150, Math.min(ARENA_W - 150, other.x + Math.cos(ang) * kb));
          other.y = Math.max(155, Math.min(ARENA_H - 155, other.y + Math.sin(ang) * kb));
        }
      }
    }
    return true;
  }
  return false;
}

function applyDamageToTower(
  state: LagendaMatchState,
  tower: TowerEntity,
  dmg: number,
  attackerTeam: TeamSide,
) {
  if (!tower.alive) return;
  tower.hp = Math.max(0, tower.hp - dmg);
  tower.hitFlash = 10;
  state.decks[attackerTeam].damageDealt += dmg;

  // Activate Istana if damaged directly
  if (tower.kind === 'istana') {
    tower.active = true;
  }

  if (tower.hp <= 0) {
    tower.alive = false;
    state.screenShake = 18;
    state.audioQueue.push({ type: 'tower-boom' });
    pushVfx(state, {
      kind: 'tower-boom',
      x: tower.x,
      y: tower.y,
      radius: 120,
      color: '#F59E0B',
      label: tower.kind === 'istana' ? '👑 ISTANA TUMBANG!' : '🏰 BALAI RUNTUH!',
      ttl: 65,
      maxTtl: 65,
    });

    // Wake up owner's Istana when either Balai falls
    const ownerIstana = state.towers.find(
      (t) => t.team === tower.team && t.kind === 'istana',
    );
    if (ownerIstana) ownerIstana.active = true;

    if (tower.kind === 'istana') {
      // Instant 3-Crown victory!
      if (attackerTeam === 'p1') state.p1Crowns = 3;
      else state.p2Crowns = 3;
      state.winner = attackerTeam;
      state.winReason = '3-CROWN ISTANA KNOCKOUT!';
      state.audioQueue.push({ type: 'victory' });
    } else {
      if (attackerTeam === 'p1') state.p1Crowns = Math.min(3, state.p1Crowns + 1);
      else state.p2Crowns = Math.min(3, state.p2Crowns + 1);
      // Sudden Death instant finish on first tower down
      if (state.isOvertime) {
        state.winner = attackerTeam;
        state.winReason = 'SUDDEN DEATH CROWN!';
        state.audioQueue.push({ type: 'victory' });
      }
    }
  }
}

function resolveSpellZones(state: LagendaMatchState) {
  for (const sp of state.spells) {
    sp.timer--;

    if (sp.cardId === 'C13') {
      // Teh Tarik is a continuous aura handled in unit tick
      continue;
    }

    if (sp.timer <= 0 && !sp.triggered) {
      sp.triggered = true;
      if (sp.cardId === 'C14' || sp.cardId === 'MUSIM_DURIAN') {
        const isMusim = sp.cardId === 'MUSIM_DURIAN';
        const dmg = isMusim ? 240 : 340;
        const stunF = isMusim ? 45 : 60;
        state.screenShake = Math.max(state.screenShake, 14);
        state.audioQueue.push({ type: 'durian-slam' });
        pushVfx(state, {
          kind: 'durian-slam',
          x: sp.x,
          y: sp.y,
          radius: sp.radius,
          color: '#84CC16',
          label: isMusim ? '🍈 DURIAN MUSIM!' : '🍈 DURIAN RUNTUH!',
          ttl: 44,
          maxTtl: 44,
        });

        for (const u of state.units) {
          if (!u.alive) continue;
          if (!isMusim && u.team === sp.team) continue;
          if (dist(sp.x, sp.y, u.x, u.y) <= sp.radius + u.radius) {
            applyDamageToUnit(state, u, dmg, sp.team, { isAoE: true });
            u.stunFrames = Math.max(u.stunFrames, stunF);
            const ang = Math.atan2(u.y - sp.y, u.x - sp.x);
            const kb = LAGENDA_CARDS_BY_ID[u.cardId]?.heavy ? 24 : 48;
            u.x = Math.max(150, Math.min(ARENA_W - 150, u.x + Math.cos(ang) * kb));
            u.y = Math.max(155, Math.min(ARENA_H - 155, u.y + Math.sin(ang) * kb));
          }
        }
        if (!isMusim && sp.team !== 'neutral') {
          for (const t of state.towers) {
            if (!t.alive || t.team === sp.team) continue;
            if (dist(sp.x, sp.y, t.x, t.y) <= sp.radius + t.radius) {
              applyDamageToTower(state, t, Math.round(dmg * 0.4), sp.team);
            }
          }
        }
      } else if (sp.cardId === 'C15' && sp.team !== 'neutral') {
        // Ribut Petir: top 3 HP enemies in radius (640 dmg, or 800 dmg +25% if Basah!)
        state.screenShake = Math.max(state.screenShake, 16);
        state.lightningFlash = 14;
        state.audioQueue.push({ type: 'lightning' });

        type Candidate =
          | { kind: 'unit'; hp: number; u: UnitEntity }
          | { kind: 'tower'; hp: number; t: TowerEntity };
        const candidates: Candidate[] = [];
        for (const u of state.units) {
          if (!u.alive || u.team === sp.team || u.stealthed) continue;
          if (dist(sp.x, sp.y, u.x, u.y) <= sp.radius + u.radius) {
            candidates.push({ kind: 'unit', hp: u.hp, u });
          }
        }
        for (const t of state.towers) {
          if (!t.alive || t.team === sp.team) continue;
          if (dist(sp.x, sp.y, t.x, t.y) <= sp.radius + t.radius) {
            candidates.push({ kind: 'tower', hp: t.hp, t });
          }
        }
        candidates.sort((a, b) => b.hp - a.hp);
        const struck = candidates.slice(0, 3);
        if (struck.length === 0) {
          pushVfx(state, {
            kind: 'lightning',
            x: sp.x,
            y: sp.y,
            radius: 40,
            color: '#38BDF8',
            ttl: 28,
            maxTtl: 28,
          });
        }
        for (const c of struck) {
          if (c.kind === 'unit') {
            const isWet = c.u.basahFrames > 0 || state.musim === 'hujan-lebat';
            const dmg = isWet ? 800 : 640;
            applyDamageToUnit(state, c.u, dmg, sp.team, { isAoE: true });
            c.u.stunFrames = Math.max(c.u.stunFrames, 30);
            pushVfx(state, {
              kind: 'lightning',
              x: c.u.x,
              y: c.u.y,
              radius: 52,
              color: isWet ? '#22D3EE' : '#38BDF8',
              label: isWet ? '⚡ BASAH 800!' : '⚡ 640!',
              ttl: 34,
              maxTtl: 34,
            });
          } else {
            const dmg = Math.round(640 * 0.4);
            applyDamageToTower(state, c.t, dmg, sp.team);
            pushVfx(state, {
              kind: 'lightning',
              x: c.t.x,
              y: c.t.y,
              radius: 60,
              color: '#38BDF8',
              label: `⚡ ${dmg}`,
              ttl: 34,
              maxTtl: 34,
            });
          }
        }
      }
    }
  }

  state.spells = state.spells.filter((sp) => sp.timer > 0);
}

function isInTehTarik(state: LagendaMatchState, u: UnitEntity): boolean {
  for (const sp of state.spells) {
    if (sp.cardId === 'C13' && sp.team === u.team) {
      if (dist(sp.x, sp.y, u.x, u.y) <= sp.radius) return true;
    }
  }
  return false;
}

function findUnitTarget(
  state: LagendaMatchState,
  u: UnitEntity,
  card: LagendaCardDef,
): { kind: 'unit'; u: UnitEntity; d: number } | { kind: 'tower'; t: TowerEntity; d: number } | null {
  // Check forced Makcik Bawang taunt lock
  if (u.tauntLockFrames > 0 && u.tauntSourceUid !== null && card.targets !== 'buildings') {
    const taunter = state.units.find(
      (o) => o.uid === u.tauntSourceUid && o.alive && o.team !== u.team,
    );
    if (taunter) {
      return { kind: 'unit', u: taunter, d: dist(u.x, u.y, taunter.x, taunter.y) };
    }
  }

  let bestUnit: { u: UnitEntity; d: number } | null = null;
  const aggroRange = card.layer === 'building' ? card.range : Math.max(card.range + 90, 260);

  if (card.targets === 'buildings') {
    // Building targeters check enemy Meriam Melaka (C16) within 220px first!
    for (const o of state.units) {
      if (!o.alive || o.team === u.team || o.layer !== 'building') continue;
      const d = dist(u.x, u.y, o.x, o.y);
      if (d <= 220 + o.radius && (!bestUnit || d < bestUnit.d)) {
        bestUnit = { u: o, d };
      }
    }
  } else {
    for (const o of state.units) {
      if (!o.alive || o.team === u.team) continue;
      if (o.stealthed) continue;
      if (o.layer === 'air' && card.targets === 'ground') continue;
      const d = dist(u.x, u.y, o.x, o.y);
      if (d <= aggroRange + o.radius && (!bestUnit || d < bestUnit.d)) {
        bestUnit = { u: o, d };
      }
    }
  }

  if (bestUnit) {
    return { kind: 'unit', u: bestUnit.u, d: bestUnit.d };
  }

  // Otherwise march toward nearest enemy alive tower (prefer same lane Balai)
  let bestTower: { t: TowerEntity; d: number } | null = null;
  for (const t of state.towers) {
    if (!t.alive || t.team === u.team) continue;
    const d = dist(u.x, u.y, t.x, t.y);
    if (!bestTower || d < bestTower.d) {
      bestTower = { t, d };
    }
  }
  return bestTower ? { kind: 'tower', t: bestTower.t, d: bestTower.d } : null;
}

function tickMusimDirector(state: LagendaMatchState) {
  // Schedule 2 Musim events during 3:00 regulation: at 125s remaining and 52s remaining
  const triggerPoints = [125 * 60, 52 * 60];
  const nextPoint = triggerPoints[state.nextMusimIndex];

  if (
    !state.isOvertime &&
    nextPoint !== undefined &&
    state.musim === 'none'
  ) {
    const diff = state.regulationFramesLeft - nextPoint;
    if (diff <= 4 * 60 && diff > 0) {
      const upcoming: LagendaMusimId =
        state.nextMusimIndex % 2 === 0 ? 'hujan-lebat' : 'musim-durian';
      state.musimWarning =
        upcoming === 'hujan-lebat'
          ? '⚠️ HUJAN LEBAT MENDEKATI! (+25% Ribut Petir)'
          : '⚠️ MUSIM DURIAN! Awas jambatan!';
    } else if (diff <= 0) {
      const nextMusim: LagendaMusimId =
        state.nextMusimIndex % 2 === 0 ? 'hujan-lebat' : 'musim-durian';
      state.musim = nextMusim;
      state.musimFramesLeft = 18 * 60; // 18 seconds
      state.musimWarning = null;
      state.musimDurianSpawnCd = 45;
      state.nextMusimIndex++;
    }
  }

  if (state.musim !== 'none') {
    state.musimFramesLeft--;
    if (state.musim === 'hujan-lebat') {
      // Wet status applied across arena (conducts +25% Ribut Petir!)
      if (state.frame % 30 === 0) {
        for (const u of state.units) {
          if (u.alive && u.layer !== 'building') {
            u.basahFrames = Math.max(u.basahFrames, 60);
          }
        }
      }
    } else if (state.musim === 'musim-durian') {
      state.musimDurianSpawnCd--;
      if (state.musimDurianSpawnCd <= 0) {
        state.musimDurianSpawnCd = 165; // every ~2.75s
        const laneY = Math.random() < 0.5 ? TOP_LANE_Y : BOT_LANE_Y;
        const dropX = RIVER_X + (Math.random() - 0.5) * 420;
        const dropY = laneY + (Math.random() - 0.5) * 140;
        state.spells.push({
          id: state.nextUid++,
          cardId: 'MUSIM_DURIAN',
          team: 'neutral',
          x: dropX,
          y: dropY,
          radius: 95,
          timer: 45,
          maxTimer: 45,
          triggered: false,
        });
      }
    }
    if (state.musimFramesLeft <= 0) {
      state.musim = 'none';
    }
  }
}

export function pickBotDraftCard(poolIds: string[], botDeck: string[]): string {
  // Prefer balanced archetypes: 1 win-con tank, 1 anti-air, 1 spell, 1 cheap cycle
  const priority = [
    'C01',
    'C11',
    'C15',
    'C09',
    'C10',
    'C02',
    'C14',
    'C04',
    'C05',
    'C12',
    'C03',
    'C06',
    'C16',
    'C08',
    'C07',
    'C13',
  ];
  // Avoid taking too many spells early
  const spellCount = botDeck.filter(
    (id) => LAGENDA_CARDS_BY_ID[id]?.layer === 'spell',
  ).length;
  for (const id of priority) {
    if (!poolIds.includes(id)) continue;
    if (spellCount >= 2 && LAGENDA_CARDS_BY_ID[id]?.layer === 'spell') continue;
    return id;
  }
  return poolIds[0];
}

function tickBotAI(state: LagendaMatchState, team: TeamSide) {
  state.botCooldown--;
  if (state.botCooldown > 0) return;

  const deck = state.decks[team];
  if (deck.semangat < 3.5) {
    state.botCooldown = 25;
    return;
  }

  const opp: TeamSide = team === 'p1' ? 'p2' : 'p1';
  const threats = state.units.filter((u) => {
    if (!u.alive || u.team !== opp || u.stealthed) return false;
    return team === 'p2' ? u.x > 820 : u.x < 1100;
  });

  // Reactive defense first
  if (threats.length > 0) {
    // Look for swarm -> Durian Runtuh (C14) or Gajah (C04) or Bomba (C11)
    if (threats.length >= 2) {
      const durianSlot = deck.hand.indexOf('C14');
      if (durianSlot !== -1 && deck.semangat >= 4) {
        const target = threats[0];
        deployCard(
          state,
          team,
          durianSlot,
          (target.x - 140) / (ARENA_W - 280),
          (target.y - 140) / (ARENA_H - 280),
        );
        state.botCooldown = 75;
        return;
      }
    }

    // Look for air threat -> Pemanah Sumpit (C09) or Ribut Petir (C15) or Bomba (C11)
    const airThreat = threats.find((u) => u.layer === 'air');
    if (airThreat) {
      for (const cid of ['C09', 'C15', 'C11', 'C12']) {
        const slot = deck.hand.indexOf(cid);
        const card = LAGENDA_CARDS_BY_ID[cid];
        if (slot !== -1 && card && deck.semangat >= card.cost) {
          const tx =
            card.layer === 'spell'
              ? airThreat.x
              : team === 'p2'
                ? 1350
                : 570;
          deployCard(
            state,
            team,
            slot,
            (tx - 140) / (ARENA_W - 280),
            (airThreat.y - 140) / (ARENA_H - 280),
          );
          state.botCooldown = 80;
          return;
        }
      }
    }

    // Defensive troop or Meriam Melaka
    const primary = threats[0];
    const defOptions = deck.hand
      .map((id, idx) => ({ idx, card: LAGENDA_CARDS_BY_ID[id] }))
      .filter((x) => x.card && x.card.layer !== 'spell' && deck.semangat >= x.card.cost);
    if (defOptions.length > 0) {
      const chosen = defOptions[Math.floor(Math.random() * defOptions.length)];
      const placeX = team === 'p2' ? 1260 : 660;
      const laneY = primary.y < ARENA_H / 2 ? TOP_LANE_Y : BOT_LANE_Y;
      deployCard(
        state,
        team,
        chosen.idx,
        (placeX - 140) / (ARENA_W - 280),
        (laneY - 140) / (ARENA_H - 280),
      );
      state.botCooldown = 85;
      return;
    }
  }

  // Proactive push when Semangat >= 6.8 (or >= 5.5 in 2x/3x)
  const threshold = state.isOvertime || state.regulationFramesLeft <= 60 * 60 ? 5.2 : 6.8;
  if (deck.semangat >= threshold) {
    const playable = deck.hand
      .map((id, idx) => ({ idx, card: LAGENDA_CARDS_BY_ID[id] }))
      .filter((x) => x.card && x.card.layer !== 'spell' && deck.semangat >= x.card.cost);
    if (playable.length > 0) {
      const pick = playable[Math.floor(Math.random() * playable.length)];
      const laneY = Math.random() < 0.5 ? TOP_LANE_Y : BOT_LANE_Y;
      const isHeavy = pick.card.heavy;
      const placeX =
        team === 'p2' ? (isHeavy ? 1420 : 1120) : isHeavy ? 500 : 800;
      deployCard(
        state,
        team,
        pick.idx,
        (placeX - 140) / (ARENA_W - 280),
        (laneY - 140) / (ARENA_H - 280),
      );
      state.botCooldown = 95;
      return;
    }
  }

  state.botCooldown = 25;
}

export function stepMatchFrame(
  state: LagendaMatchState,
  botTeam: TeamSide | null,
) {
  if (state.winner) return;

  state.frame++;
  state.audioQueue.length = 0;
  if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - 0.85);
  if (state.lightningFlash > 0) state.lightningFlash--;

  // Timer & Semangat rate
  let rateMult = 1;
  if (!state.isOvertime) {
    state.regulationFramesLeft--;
    if (state.regulationFramesLeft <= 60 * 60) {
      rateMult = 2;
      if (!state.frenzyTriggered) {
        state.frenzyTriggered = true;
        state.audioQueue.push({ type: 'frenzy' });
      }
    }
    if (state.regulationFramesLeft <= 0) {
      if (state.p1Crowns !== state.p2Crowns) {
        state.winner = state.p1Crowns > state.p2Crowns ? 'p1' : 'p2';
        state.winReason = 'CROWN VICTORY!';
        state.audioQueue.push({ type: 'victory' });
        return;
      }
      // Tied -> Enter 60s Sudden Death (3x Semangat!)
      state.isOvertime = true;
      state.audioQueue.push({ type: 'frenzy' });
    }
  } else {
    rateMult = 3;
    state.overtimeFramesLeft--;
    if (state.overtimeFramesLeft <= 0) {
      // Tiebreak: lowest alive tower HP% loses
      const minPct = (team: TeamSide) =>
        Math.min(
          ...state.towers
            .filter((t) => t.team === team && t.alive)
            .map((t) => t.hp / t.maxHp),
        );
      const p1Min = minPct('p1');
      const p2Min = minPct('p2');
      if (Math.abs(p1Min - p2Min) < 0.001) {
        state.winner = 'draw';
        state.winReason = 'EPIC DRAW!';
      } else {
        state.winner = p1Min > p2Min ? 'p1' : 'p2';
        state.winReason = 'TIEBREAKER VICTORY!';
      }
      state.audioQueue.push({ type: 'victory' });
      return;
    }
  }

  // Semangat regeneration
  const baseRegen = 1 / (2.8 * 60);
  state.decks.p1.semangat = Math.min(10, state.decks.p1.semangat + baseRegen * rateMult);
  state.decks.p2.semangat = Math.min(10, state.decks.p2.semangat + baseRegen * rateMult);

  // Musim weather director
  tickMusimDirector(state);

  // Bot AI
  if (botTeam) {
    tickBotAI(state, botTeam);
  }

  // Spell zones
  resolveSpellZones(state);

  // Units update
  for (const u of state.units) {
    if (!u.alive) continue;
    const card = LAGENDA_CARDS_BY_ID[u.cardId];
    if (!card) continue;

    if (u.hitFlash > 0) u.hitFlash--;
    if (u.kebalFrames > 0) u.kebalFrames--;
    if (u.tauntLockFrames > 0) u.tauntLockFrames--;
    if (u.frogFrames > 0) u.frogFrames--;
    if (u.basahFrames > 0) u.basahFrames--;
    if (u.stunFrames > 0) u.stunFrames--;
    if (u.attackSwing > 0) u.attackSwing = Math.max(0, u.attackSwing - 0.09);

    // Building lifetime decay (C16 Meriam Melaka)
    if (u.layer === 'building') {
      u.lifetimeFrames--;
      u.hp -= card.hp / 1800;
      if (u.lifetimeFrames <= 0 || u.hp <= 0) {
        u.alive = false;
        continue;
      }
    }

    // Bisa Poison DoT (bypasses Kebal!)
    if (u.bisaFrames > 0 && u.bisaStacks > 0) {
      u.bisaFrames--;
      u.bisaTickCd--;
      if (u.bisaTickCd <= 0) {
        u.bisaTickCd = 30;
        applyDamageToUnit(
          state,
          u,
          35 * u.bisaStacks,
          u.team === 'p1' ? 'p2' : 'p1',
          { bypassKebal: true },
        );
        if (!u.alive) continue;
      }
    }

    // Deploy lockout
    if (u.lockFrames > 0) {
      u.lockFrames--;
      continue;
    }

    // Stunned or Frog hexed -> cannot attack; Frog hops harmlessly
    if (u.stunFrames > 0) continue;
    if (u.frogFrames > 0) {
      u.animPhase += 0.28;
      continue;
    }

    // C06 Makcik Bawang Mulut Laser taunt pulse every 4s (240f)
    if (card.id === 'C06') {
      u.tauntCd--;
      if (u.tauntCd <= 0) {
        u.tauntCd = 240;
        pushVfx(state, {
          kind: 'taunt-ring',
          x: u.x,
          y: u.y,
          radius: 130,
          color: '#EC4899',
          ttl: 24,
          maxTtl: 24,
        });
        for (const e of state.units) {
          if (!e.alive || e.team === u.team || e.layer === 'building') continue;
          if (dist(u.x, u.y, e.x, e.y) <= 130) {
            e.tauntLockFrames = 120;
            e.tauntSourceUid = u.uid;
          }
        }
      }
    }

    // C10 Pontianak spawns 1 Toyol every 5s (300f)
    if (card.id === 'C10') {
      u.spawnToyolCd--;
      if (u.spawnToyolCd <= 0) {
        u.spawnToyolCd = 300;
        const toyolCard = LAGENDA_CARDS_BY_ID['C08'];
        if (toyolCard) {
          spawnUnit(
            state,
            toyolCard,
            u.team,
            u.x + u.facing * 26,
            u.y + (Math.random() - 0.5) * 32,
          );
        }
      }
    }

    // C12 Bomoh Heal Aura (+45 HP every 3s) & Sumpahan Katak cooldown
    if (card.id === 'C12') {
      if (u.hexCd > 0) u.hexCd--;
      u.healCd--;
      if (u.healCd <= 0) {
        u.healCd = 180;
        pushVfx(state, {
          kind: 'heal-ring',
          x: u.x,
          y: u.y,
          radius: 135,
          color: '#4ADE80',
          ttl: 24,
          maxTtl: 24,
        });
        for (const a of state.units) {
          if (a.alive && a.team === u.team && a.layer !== 'building') {
            if (dist(u.x, u.y, a.x, a.y) <= 135) {
              a.hp = Math.min(a.maxHp, a.hp + 45);
            }
          }
        }
      }
    }

    // C02 Mat Rempit River Jump arc!
    if (u.jumpFrames > 0) {
      u.jumpFrames--;
      u.x += u.jumpDir * (125 / 24);
      u.animPhase += 0.35;
      continue;
    }

    const tehBuff = isInTehTarik(state, u) ? 1.3 : 1.0;
    const basahSlow = u.basahFrames > 0 ? 0.7 : 1.0;
    const speedMult = tehBuff * basahSlow;

    const target = findUnitTarget(state, u, card);
    if (!target) continue;

    const tx = target.kind === 'unit' ? target.u.x : target.t.x;
    const ty = target.kind === 'unit' ? target.u.y : target.t.y;
    const tr = target.kind === 'unit' ? target.u.radius : target.t.radius;
    u.facing = tx >= u.x ? 1 : -1;

    // C07 Orang Minyak 140px Ambush Dash!
    if (
      card.id === 'C07' &&
      u.ambushReady &&
      target.d <= 140 + tr &&
      target.d > card.range
    ) {
      u.ambushReady = false;
      u.stealthed = false;
      u.x = tx - Math.sign(tx - u.x || 1) * (tr + 26);
      u.y = ty;
      u.attackSwing = 1;
      pushVfx(state, {
        kind: 'slash',
        x: tx,
        y: ty,
        radius: 46,
        color: '#A855F7',
        label: 'SERGAP 420!',
        ttl: 30,
        maxTtl: 30,
      });
      if (target.kind === 'unit') {
        applyDamageToUnit(state, target.u, 420, u.team, { isMelee: true });
      } else {
        applyDamageToTower(state, target.t, 420, u.team);
      }
      u.atkState = 'recovery';
      u.atkTimer = card.r;
      continue;
    }

    const inRange = target.d <= card.range + tr;

    if (inRange) {
      // Attack cycle
      const stepAmt = tehBuff;
      if (u.atkState === 'idle') {
        u.atkState = 'startup';
        u.atkTimer = card.s;
      } else if (u.atkState === 'startup') {
        u.atkTimer -= stepAmt;
        if (u.atkTimer <= 0) {
          // Execute hit!
          u.attackSwing = 1;
          if (u.stealthed) u.stealthed = false;
          performUnitAttack(state, u, card, target);
          u.atkState = 'recovery';
          u.atkTimer = card.r;
        }
      } else {
        u.atkTimer -= stepAmt;
        if (u.atkTimer <= 0) {
          u.atkState = 'idle';
        }
      }
    } else if (card.spd > 0) {
      u.atkState = 'idle';
      // Navigate via bridges if ground unit needs to cross river
      let goalX = tx;
      let goalY = ty;
      const crossingRiver =
        u.layer === 'ground' &&
        ((u.x < RIVER_X - 55 && tx > RIVER_X + 55) ||
          (u.x > RIVER_X + 55 && tx < RIVER_X - 55));

      if (crossingRiver) {
        // C02 Mat Rempit jumps straight over the river!
        if (
          card.id === 'C02' &&
          !u.jumpDone &&
          Math.abs(u.x - RIVER_X) <= 78
        ) {
          u.jumpDone = true;
          u.jumpFrames = 24;
          u.jumpDir = tx > u.x ? 1 : -1;
          pushVfx(state, {
            kind: 'text',
            x: u.x,
            y: u.y - 34,
            color: '#F97316',
            label: '🏍️ WHEELIE JUMP!',
            ttl: 28,
            maxTtl: 28,
          });
          continue;
        }
        const bridgeY =
          Math.abs(u.y - TOP_LANE_Y) <= Math.abs(u.y - BOT_LANE_Y)
            ? TOP_LANE_Y
            : BOT_LANE_Y;
        if (Math.abs(u.y - bridgeY) > 48) {
          goalX = u.x < RIVER_X ? RIVER_X - 85 : RIVER_X + 85;
          goalY = bridgeY;
        }
      }

      const ang = Math.atan2(goalY - u.y, goalX - u.x);
      const step = card.spd * speedMult;
      u.vx = Math.cos(ang) * step;
      u.vy = Math.sin(ang) * step;
      u.x = Math.max(140, Math.min(ARENA_W - 140, u.x + u.vx));
      u.y = Math.max(145, Math.min(ARENA_H - 145, u.y + u.vy));
      u.animPhase += 0.16 * speedMult;

      // C04 Gajah Perang Trample every 30f while moving
      if (card.id === 'C04') {
        u.trampleCd--;
        if (u.trampleCd <= 0) {
          u.trampleCd = 30;
          let hitAny = false;
          for (const e of state.units) {
            if (!e.alive || e.team === u.team || e.layer === 'air') continue;
            if (dist(u.x, u.y, e.x, e.y) <= 58 + e.radius) {
              applyDamageToUnit(state, e, 120, u.team, { isAoE: true });
              hitAny = true;
            }
          }
          if (hitAny) {
            pushVfx(state, {
              kind: 'trample',
              x: u.x,
              y: u.y,
              radius: 58,
              color: '#D97706',
              ttl: 18,
              maxTtl: 18,
            });
          }
        }
      }
    }
  }

  // Soft unit-unit separation (same layer, non-buildings)
  for (let i = 0; i < state.units.length; i++) {
    const a = state.units[i];
    if (!a.alive || a.layer === 'building') continue;
    for (let j = i + 1; j < state.units.length; j++) {
      const b = state.units[j];
      if (!b.alive || b.layer !== a.layer) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.radius + b.radius;
      if (d > 0.01 && d < minD) {
        const push = (minD - d) * 0.25;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }

  // Towers attack nearest enemy in range
  for (const t of state.towers) {
    if (!t.alive) continue;
    if (t.hitFlash > 0) t.hitFlash--;
    if (!t.active) continue;
    if (t.cd > 0) {
      t.cd--;
      continue;
    }
    let nearest: { u: UnitEntity; d: number } | null = null;
    for (const u of state.units) {
      if (!u.alive || u.team === t.team || u.stealthed) continue;
      const d = dist(t.x, t.y, u.x, u.y);
      if (d <= t.range + u.radius && (!nearest || d < nearest.d)) {
        nearest = { u, d };
      }
    }
    if (nearest) {
      t.cd = t.cycle;
      state.projectiles.push({
        id: state.nextUid++,
        team: t.team,
        kind: 'arrow',
        x: t.x,
        y: t.y,
        tx: nearest.u.x,
        ty: nearest.u.y,
        speed: 22,
        color: t.team === 'p1' ? 0x38bdf8 : 0xf87171,
        alive: true,
      });
      applyDamageToUnit(state, nearest.u, t.dmg, t.team);
    }
  }

  // Projectiles motion
  for (const p of state.projectiles) {
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d <= p.speed) {
      p.alive = false;
    } else {
      p.x += (dx / d) * p.speed;
      p.y += (dy / d) * p.speed;
    }
  }
  state.projectiles = state.projectiles.filter((p) => p.alive);

  // Cleanup dead units & expired VFX
  state.units = state.units.filter((u) => u.alive);
  for (const v of state.vfx) v.ttl--;
  state.vfx = state.vfx.filter((v) => v.ttl > 0);
}

function performUnitAttack(
  state: LagendaMatchState,
  u: UnitEntity,
  card: LagendaCardDef,
  target:
    | { kind: 'unit'; u: UnitEntity; d: number }
    | { kind: 'tower'; t: TowerEntity; d: number },
) {
  const isMelee = card.range <= 80;
  const tx = target.kind === 'unit' ? target.u.x : target.t.x;
  const ty = target.kind === 'unit' ? target.u.y : target.t.y;

  // C12 Bomoh Sumpahan Katak Hex (turns highest-HP enemy unit into 1 HP Frog for 2s)
  if (card.id === 'C12' && u.hexCd <= 0 && target.kind === 'unit' && target.u.layer !== 'building') {
    u.hexCd = 600; // 10s CD
    target.u.frogFrames = 120;
    pushVfx(state, {
      kind: 'frog-poof',
      x: target.u.x,
      y: target.u.y,
      radius: 42,
      color: '#4ADE80',
      label: '🐸 SUMPAHAN KATAK!',
      ttl: 38,
      maxTtl: 38,
    });
    state.audioQueue.push({ type: 'frog' });
    return;
  }

  // C11 Bomba Piercing Water Jet + Basah + AUD-01 10px knockback (50% heavy resist)
  if (card.id === 'C11') {
    state.audioQueue.push({ type: 'water' });
    pushVfx(state, {
      kind: 'water-jet',
      x: u.x,
      y: u.y,
      tx,
      ty,
      color: '#38BDF8',
      ttl: 12,
      maxTtl: 12,
    });
    const ang = Math.atan2(ty - u.y, tx - u.x);
    for (const e of state.units) {
      if (!e.alive || e.team === u.team || e.stealthed) continue;
      if (dist(u.x, u.y, e.x, e.y) <= card.range + 24) {
        const eAng = Math.atan2(e.y - u.y, e.x - u.x);
        const diff = Math.abs(Math.atan2(Math.sin(eAng - ang), Math.cos(eAng - ang)));
        if (diff <= 0.42) {
          applyDamageToUnit(state, e, card.dmg, u.team, { isAoE: true });
          e.basahFrames = Math.max(e.basahFrames, 240);
          if (e.layer !== 'building') {
            const kb = LAGENDA_CARDS_BY_ID[e.cardId]?.heavy ? 5 : 10; // AUD-01 tuned!
            e.x = Math.max(150, Math.min(ARENA_W - 150, e.x + Math.cos(ang) * kb));
            e.y = Math.max(155, Math.min(ARENA_H - 155, e.y + Math.sin(ang) * kb));
          }
        }
      }
    }
    if (target.kind === 'tower') {
      applyDamageToTower(state, target.t, card.dmg, u.team);
    }
    return;
  }

  // C01 Hang Tuah 120° Keris Cleave
  if (card.id === 'C01') {
    const ang = Math.atan2(ty - u.y, tx - u.x);
    pushVfx(state, {
      kind: 'slash',
      x: u.x + Math.cos(ang) * 38,
      y: u.y + Math.sin(ang) * 38,
      radius: 56,
      color: '#F59E0B',
      ttl: 14,
      maxTtl: 14,
    });
    for (const e of state.units) {
      if (!e.alive || e.team === u.team || e.layer === 'air') continue;
      if (dist(u.x, u.y, e.x, e.y) <= card.range + e.radius + 14) {
        applyDamageToUnit(state, e, card.dmg, u.team, { isMelee: true });
      }
    }
    if (target.kind === 'tower') {
      applyDamageToTower(state, target.t, card.dmg, u.team);
    }
    return;
  }

  // C10 Pontianak 64px AoE orb
  if (card.id === 'C10') {
    state.projectiles.push({
      id: state.nextUid++,
      team: u.team,
      kind: 'orb',
      x: u.x,
      y: u.y,
      tx,
      ty,
      speed: 18,
      color: 0xe2e8f0,
      alive: true,
    });
    for (const e of state.units) {
      if (!e.alive || e.team === u.team) continue;
      if (dist(tx, ty, e.x, e.y) <= 64 + e.radius) {
        applyDamageToUnit(state, e, card.dmg, u.team, { isAoE: true });
      }
    }
    if (target.kind === 'tower') {
      applyDamageToTower(state, target.t, card.dmg, u.team);
    }
    return;
  }

  // Ranged projectile visual
  if (!isMelee) {
    state.projectiles.push({
      id: state.nextUid++,
      team: u.team,
      kind:
        card.id === 'C09'
          ? 'dart'
          : card.id === 'C16'
            ? 'cannon'
            : 'magic',
      x: u.x,
      y: u.y,
      tx,
      ty,
      speed: card.id === 'C16' ? 20 : 24,
      color: card.id === 'C09' ? 0x4ade80 : card.id === 'C16' ? 0xf59e0b : 0xc084fc,
      alive: true,
    });
  }

  if (target.kind === 'unit') {
    applyDamageToUnit(state, target.u, card.dmg, u.team, { isMelee });
    // C09 Pemanah Sumpit stacking Bisa poison
    if (card.id === 'C09' && target.u.alive) {
      target.u.bisaStacks = Math.min(3, target.u.bisaStacks + 1);
      target.u.bisaFrames = 180;
    }
  } else {
    applyDamageToTower(state, target.t, card.dmg, u.team);
    // C08 Toyol steals 0.5 Semangat on enemy tower hit!
    if (card.id === 'C08') {
      const opp: TeamSide = u.team === 'p1' ? 'p2' : 'p1';
      state.decks[u.team].semangat = Math.min(10, state.decks[u.team].semangat + 0.5);
      state.decks[opp].semangat = Math.max(0, state.decks[opp].semangat - 0.5);
      state.audioQueue.push({ type: 'steal' });
      pushVfx(state, {
        kind: 'text',
        x: target.t.x,
        y: target.t.y - 38,
        color: '#4ADE80',
        label: '+0.5 SEMANGAT!',
        ttl: 30,
        maxTtl: 30,
      });
    }
  }
}

export function getMvpCard(state: LagendaMatchState, team: TeamSide): LagendaCardDef {
  const counts = state.decks[team].cardsPlayed;
  let bestId = state.decks[team].hand[0] ?? 'C01';
  let bestCount = -1;
  for (const [id, cnt] of Object.entries(counts)) {
    if (cnt > bestCount) {
      bestCount = cnt;
      bestId = id;
    }
  }
  return LAGENDA_CARDS_BY_ID[bestId] ?? LAGENDA_CARDS[0];
}
