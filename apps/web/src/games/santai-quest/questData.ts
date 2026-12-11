import type { QuestHeroClass } from '@bilik-santai/shared';

export interface HeroClassSpec {
  id: QuestHeroClass;
  name: string;
  title: string;
  emoji: string;
  weapon: string;
  specialName: string;
  specialDesc: string;
  accent: string;
  maxHp: number;
  speed: number;
  attackDmg: number;
  attackCooldown: number;
  specialCooldown: number;
  range: number;
  isRanged: boolean;
}

export const HERO_CLASSES: Record<QuestHeroClass, HeroClassSpec> = {
  keris: {
    id: 'keris',
    name: 'Pendekar',
    title: 'Silat Keris Master',
    emoji: '🗡️',
    weapon: 'Keris',
    specialName: 'Taming Sari Spin',
    specialDesc: '360° golden whirlwind slash + knockback',
    accent: '#FF7A1A',
    maxHp: 115,
    speed: 7.4,
    attackDmg: 24,
    attackCooldown: 0.34,
    specialCooldown: 6.5,
    range: 3.1,
    isRanged: false,
  },
  sumpit: {
    id: 'sumpit',
    name: 'Sumpit Ranger',
    title: 'Borneo Blowpipe Hunter',
    emoji: '🏹',
    weapon: 'Sumpit',
    specialName: '5-Dart Volley',
    specialDesc: 'Piercing 5-dart poison fan spread',
    accent: '#22C55E',
    maxHp: 95,
    speed: 8.1,
    attackDmg: 19,
    attackCooldown: 0.36,
    specialCooldown: 6.0,
    range: 13.5,
    isRanged: true,
  },
  perisai: {
    id: 'perisai',
    name: 'Panglima',
    title: 'Melaka Shield Guardian',
    emoji: '🛡️',
    weapon: 'Perisai',
    specialName: 'Perisai Aura',
    specialDesc: 'Team 60% shield aura (5s) + heavy stun slam',
    accent: '#00D4FF',
    maxHp: 150,
    speed: 6.6,
    attackDmg: 28,
    attackCooldown: 0.46,
    specialCooldown: 8.5,
    range: 3.4,
    isRanged: false,
  },
  wau: {
    id: 'wau',
    name: 'Pawang Wau',
    title: 'Wau Bulan Mystic',
    emoji: '🪁',
    weapon: 'Wau Bulan',
    specialName: 'Teh Tarik Feast',
    specialDesc: 'Golden healing circle (+45 HP & speed to allies)',
    accent: '#FFC83D',
    maxHp: 105,
    speed: 7.5,
    attackDmg: 17,
    attackCooldown: 0.48,
    specialCooldown: 8.0,
    range: 11.0,
    isRanged: true,
  },
};

export const HERO_CLASS_ORDER: QuestHeroClass[] = ['keris', 'sumpit', 'perisai', 'wau'];

export type MobArchetype =
  | 'toyol'
  | 'boar'
  | 'monkey'
  | 'python'
  | 'pirate'
  | 'wisp'
  | 'shadow'
  | 'spirit';

export interface ChapterConfig {
  index: number;
  name: string;
  subtitle: string;
  lore: string;
  skyColor: string;
  fogColor: string;
  groundColor: string;
  pathColor: string;
  accentColor: string;
  relicName: string;
  relicEmoji: string;
  relicTarget: number;
  shrineName: string;
  shrineDurationSec: number;
  mobs: [MobArchetype, MobArchetype];
  bossName: string;
  bossTitle: string;
  bossBaseHp: number;
  bossColor: string;
}

export const WORLD_HALF_X = 18.5;
export const WORLD_HALF_Z = 12.5;
export const MAX_TEAM_CONTINUES = 3;
export const REVIVE_DURATION_SEC = 2.2;
export const CAMPFIRE_DURATION_SEC = 9.0;

export const CHAPTERS: ChapterConfig[] = [
  {
    index: 0,
    name: 'Kampung Santai',
    subtitle: 'Chapter 1 · Golden Sunset Village',
    lore: 'Mischievous Toyols stole the village’s Golden Gasings! Recover all 4 relics and defend the kampung well!',
    skyColor: '#2A1B3D',
    fogColor: '#2A1B3D',
    groundColor: '#3D6B35',
    pathColor: '#C29563',
    accentColor: '#FF7A1A',
    relicName: 'Golden Gasing',
    relicEmoji: '🌀',
    relicTarget: 4,
    shrineName: 'Kampung Pelita Shrine',
    shrineDurationSec: 36,
    mobs: ['toyol', 'boar'],
    bossName: 'Raja Toyol & Giant Boar',
    bossTitle: 'Terror of the Sunset Kampung',
    bossBaseHp: 560,
    bossColor: '#22C55E',
  },
  {
    index: 1,
    name: 'Taman Negara',
    subtitle: 'Chapter 2 · Ancient Emerald Rainforest',
    lore: 'Deep inside Malaysia’s 130-million-year-old jungle, the legendary Harimau Jadian guards the ancient stone trail!',
    skyColor: '#0A251D',
    fogColor: '#0A251D',
    groundColor: '#1E4D32',
    pathColor: '#6D543B',
    accentColor: '#10B981',
    relicName: 'Rafflesia Spore',
    relicEmoji: '🌺',
    relicTarget: 4,
    shrineName: 'Batu Bersurat Jungle Altar',
    shrineDurationSec: 40,
    mobs: ['monkey', 'python'],
    bossName: 'Harimau Jadian',
    bossTitle: 'Were-Tiger of Taman Negara',
    bossBaseHp: 740,
    bossColor: '#F97316',
  },
  {
    index: 2,
    name: 'Kota Melaka',
    subtitle: 'Chapter 3 · Torch-Lit A Famosa Fort',
    lore: 'Phantom Lanun pirates and Pontianak wisps have seized the historic red fortress of Melaka! Reclaim the Royal Seals!',
    skyColor: '#1E152A',
    fogColor: '#1E152A',
    groundColor: '#7C4D3B',
    pathColor: '#B57B5A',
    accentColor: '#EF4444',
    relicName: 'Melaka Royal Seal',
    relicEmoji: '👑',
    relicTarget: 4,
    shrineName: 'Keris Taming Sari Pedestal',
    shrineDurationSec: 44,
    mobs: ['pirate', 'wisp'],
    bossName: 'Laksamana Lanun & Pontianak',
    bossTitle: 'Cursed Commander of A Famosa',
    bossBaseHp: 900,
    bossColor: '#EC4899',
  },
  {
    index: 3,
    name: 'Tasik Chini',
    subtitle: 'Chapter 4 · Moonlit Dragon Lake',
    lore: 'Beneath the peaks of Gunung Kinabalu, awaken the 4 Dragon Lanterns and face the mythical Naga Tasik Chini!',
    skyColor: '#09152B',
    fogColor: '#09152B',
    groundColor: '#114B5F',
    pathColor: '#8B6240',
    accentColor: '#00D4FF',
    relicName: 'Dragon Lantern',
    relicEmoji: '🏮',
    relicTarget: 4,
    shrineName: 'Lotus Dragon Gate',
    shrineDurationSec: 46,
    mobs: ['shadow', 'spirit'],
    bossName: 'Naga Tasik Chini',
    bossTitle: 'Ancient Guardian Dragon of the Lake',
    bossBaseHp: 1180,
    bossColor: '#00D4FF',
  },
];
