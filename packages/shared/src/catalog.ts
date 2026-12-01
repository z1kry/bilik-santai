import type { AccessoryId, EmojiReaction, GameId, GameMeta } from './types.js';

export const AVATAR_COLORS = [
  '#FF5D5D', // Coral Red
  '#3B82F6', // Electric Blue
  '#22C55E', // Vivid Green
  '#F59E0B', // Sunny Amber
  '#A855F7', // Pop Purple
  '#EC4899', // Hot Pink
  '#06B6D4', // Bright Cyan
  '#F97316', // Tangy Orange
] as const;

export interface AccessoryOption {
  id: AccessoryId;
  label: string;
  emoji: string;
}

export const ACCESSORY_OPTIONS: AccessoryOption[] = [
  { id: 'none', label: 'Plain', emoji: '🙂' },
  { id: 'cap', label: 'Cap', emoji: '🧢' },
  { id: 'crown', label: 'Crown', emoji: '👑' },
  { id: 'glasses', label: 'Shades', emoji: '🕶️' },
  { id: 'headband', label: 'Band', emoji: '🥋' },
  { id: 'peci', label: 'Peci', emoji: '🎩' },
  { id: 'helmet', label: 'Helmet', emoji: '🪖' },
];

export const EMOJI_REACTIONS: EmojiReaction[] = ['😂', '🔥', '😱', '👏', '❤️', '💀'];

export const BOT_NAMES = [
  'RoboRico',
  'PixelPip',
  'TurboTia',
  'MochiBot',
  'ZappyZoe',
  'BouncyBen',
  'KopiKai',
  'NoodleMax',
];

export const GAME_CATALOG: GameMeta[] = [
  {
    id: 'bump-island',
    name: 'Bump Island',
    tagline: 'Shove your friends off a shrinking floating island!',
    description:
      'Steer around a crumbling sky island, charge up your dash, grab power-ups, and send rivals flying into the clouds.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '75s',
    controllerType: 'joystick-dash',
    controllerLabel: 'Joystick + Dash',
    accentColor: '#B8F83B',
    emoji: '🏝️',
    rules: {
      goal: 'Stay on the floating island while knocking everyone else off the edge.',
      howToPlay: 'Move with the virtual joystick. Tap DASH for a quick shove, or HOLD and release for a mega ram!',
      howToWin: 'Last player standing takes the crown. Watch out—the outer ring crumbles every 15 seconds!',
    },
  },
  {
    id: 'dont-flinch',
    name: "Don't Flinch!",
    tagline: 'Hold your nerve, ignore fake-outs, tap fastest on GO!',
    description:
      'Five tense standoff rounds where the TV tries to bait you with fake cues. Tap fastest on the real signal—tap early and you are out!',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '5 rounds',
    controllerType: 'reaction-button',
    controllerLabel: 'Tap Button',
    accentColor: '#FF5D5D',
    emoji: '⚡',
    rules: {
      goal: 'Be the quickest draw when the real GO! signal lights up.',
      howToPlay: 'Watch the big screen closely and hover your thumb over the button. Ignore decoy flashes and fake words!',
      howToWin: 'Fastest clean reactions earn the most points across 5 rounds. False starts score zero for that round.',
    },
  },
  {
    id: 'speed-quiz',
    name: 'Speed Quiz',
    tagline: 'Trivia + rapid mental math with speed & streak bonuses!',
    description:
      'Ten rapid-fire rounds mixing bite-sized trivia and auto-generated brain teasers. Faster answers and hot streaks multiply your score.',
    minPlayers: 2,
    maxPlayers: 8,
    durationLabel: '10 questions',
    controllerType: 'quiz-pad',
    controllerLabel: '4-Choice Pad',
    accentColor: '#38BDF8',
    emoji: '🧠',
    rules: {
      goal: 'Rack up the highest score across 10 mixed trivia and quick-math questions.',
      howToPlay: 'Read the question on the TV and tap one of the 4 colored answer buttons on your phone before time runs out.',
      howToWin: 'Every right answer earns base points + a speed bonus + streak multipliers for consecutive hits!',
    },
  },
];

export const GAMES_BY_ID: Record<GameId, GameMeta> = {
  'bump-island': GAME_CATALOG[0],
  'dont-flinch': GAME_CATALOG[1],
  'speed-quiz': GAME_CATALOG[2],
};

export const MAX_PLAYERS_PER_ROOM = 8;
export const COUNTDOWN_MS = 3200;
export const VOTING_DURATION_MS = 15000;
export const HOST_GRACE_MS = 25000;
export const ROOM_IDLE_TTL_MS = 1000 * 60 * 30;
