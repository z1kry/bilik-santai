export type GameId =
  | 'lumba-santai'
  | 'lagenda-royale'
  | 'santai-piano'
  | 'santai-donkey'
  | 'santai-bingo'
  | 'senja'
  | 'masa-kembara'
  | 'santai-quest'
  | 'santai-words'
  | 'santai-jutaria'
  | 'santai-brawl'
  | 'santai-fight'
  | 'santai-soccer'
  | 'santai-pool'
  | 'happy-family'
  | 'santai-bs'
  | 'santai-chess'
  | 'santai-uno'
  | 'hexa-fall'
  | 'bump-island'
  | 'coin-frenzy'
  | 'paint-riot'
  | 'cup-pong'
  | 'tap-sprint'
  | 'dont-flinch'
  | 'speed-quiz'
  | 'most-likely';

export type GameCategory = 'arena' | 'sports' | 'party';

export type ControllerType =
  | 'joystick-dash'
  | 'reaction-button'
  | 'quiz-pad'
  | 'slingshot'
  | 'dual-tap'
  | 'player-picker'
  | 'card-hand'
  | 'chess-board'
  | 'bluff-hand'
  | 'family-hand'
  | 'pool-cue'
  | 'soccer-flick'
  | 'fight-pad'
  | 'brawl-pad'
  | 'jutaria-pad'
  | 'word-rack'
  | 'quest-pad'
  | 'kembara-pad'
  | 'senja-pad'
  | 'bingo-card'
  | 'donkey-hand'
  | 'piano-tiles'
  | 'royale-deck'
  | 'racer-cockpit';

export type AccessoryId =
  | 'none'
  | 'cap'
  | 'crown'
  | 'glasses'
  | 'headband'
  | 'peci'
  | 'helmet';

export type EmojiReaction = '😂' | '🔥' | '😱' | '👏' | '❤️' | '💀';

export type RoomPhase = 'lobby' | 'voting' | 'countdown' | 'playing' | 'results';

export interface GameRules {
  goal: string;
  howToPlay: string;
  howToWin: string;
}

export interface GameMeta {
  id: GameId;
  category: GameCategory;
  name: string;
  tagline: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  durationLabel: string;
  controllerType: ControllerType;
  controllerLabel: string;
  accentColor: string;
  emoji: string;
  rules: GameRules;
}

export interface Player {
  id: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  connected: boolean;
  score: number;
  lastRoundScore: number;
  joinedAt: number;
}

export interface VoteState {
  active: boolean;
  endsAt: number;
  nominees: GameId[];
  tallies: Record<GameId, number>;
  voterChoices: Record<string, GameId>;
}

export interface RoundResultEntry {
  playerId: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  roundPoints: number;
  totalScore: number;
  rank: number;
  badge?: string;
}

export interface LastRoundResults {
  gameId: GameId;
  headline: string;
  entries: RoundResultEntry[];
}

export interface RoomState {
  code: string;
  phase: RoomPhase;
  selectedGameId: GameId;
  players: Player[];
  hostConnected: boolean;
  paused: boolean;
  pauseReason?: string;
  roundNumber: number;
  countdownEndsAt?: number;
  voting?: VoteState;
  lastResults?: LastRoundResults;
}

export type JoystickGameId =
  | 'hexa-fall'
  | 'bump-island'
  | 'coin-frenzy'
  | 'paint-riot';

export interface JoystickDashInput {
  gameId: JoystickGameId;
  dx: number;
  dy: number;
  charging: boolean;
  dashReleased?: boolean;
}

export type BumpIslandInput = JoystickDashInput;

export interface DontFlinchInput {
  gameId: 'dont-flinch';
  action: 'tap';
  clientTs: number;
}

export interface SpeedQuizInput {
  gameId: 'speed-quiz';
  action: 'answer';
  choiceIndex: number;
}

export interface CupPongInput {
  gameId: 'cup-pong';
  action: 'shoot';
  aimX: number;
  power: number;
}

export interface TapSprintInput {
  gameId: 'tap-sprint';
  action: 'step';
  foot: 'L' | 'R';
}

export interface MostLikelyInput {
  gameId: 'most-likely';
  action: 'vote';
  targetPlayerId: string;
}

export type UnoColor = 'red' | 'blue' | 'green' | 'yellow';
export type UnoCardColor = UnoColor | 'wild';
export type UnoCardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  value: UnoCardValue;
}

export type SantaiUnoInput =
  | {
      gameId: 'santai-uno';
      action: 'play';
      cardId: string;
      chosenColor?: UnoColor;
    }
  | { gameId: 'santai-uno'; action: 'draw' }
  | { gameId: 'santai-uno'; action: 'call-uno' }
  | { gameId: 'santai-uno'; action: 'catch-uno'; targetPlayerId: string };

export type ChessSide = 'w' | 'b';
export type ChessPromotion = 'q' | 'r' | 'b' | 'n';

export type SantaiChessInput =
  | {
      gameId: 'santai-chess';
      action: 'move';
      from: string;
      to: string;
      promotion?: ChessPromotion;
    }
  | { gameId: 'santai-chess'; action: 'resign' }
  | { gameId: 'santai-chess'; action: 'offer-draw' }
  | { gameId: 'santai-chess'; action: 'accept-draw' };

export type PlayingSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type PlayingRank =
  | 'A'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | 'J'
  | 'Q'
  | 'K';

export interface PlayingCard {
  id: string;
  suit: PlayingSuit;
  rank: PlayingRank;
}

export type SantaiBsInput =
  | { gameId: 'santai-bs'; action: 'play'; cardIds: string[] }
  | { gameId: 'santai-bs'; action: 'call-bs' };

export type FamilyMemberRole = 'mr' | 'mrs' | 'master' | 'miss';

export interface FamilyCard {
  id: string;
  familyId: string;
  surname: string;
  job: string;
  emoji: string;
  color: string;
  role: FamilyMemberRole;
  label: string;
}

export interface HappyFamilyInput {
  gameId: 'happy-family';
  action: 'ask';
  targetPlayerId: string;
  familyId: string;
  role: FamilyMemberRole;
}

export type PoolGroup = 'solids' | 'stripes' | null;

export type SantaiPoolInput =
  | { gameId: 'santai-pool'; action: 'aim'; angle: number; pull: number }
  | { gameId: 'santai-pool'; action: 'shoot'; angle: number; power: number }
  | { gameId: 'santai-pool'; action: 'place-cue'; nx: number; nz: number };

export interface SoccerTeamFlag {
  code: string;
  name: string;
  emoji: string;
  accent: string;
}

export interface SoccerPuckOption {
  id: string;
  num: number;
  roleTag: string;
}

export type SantaiSoccerInput =
  | {
      gameId: 'santai-soccer';
      action: 'select';
      puckId: string;
    }
  | {
      gameId: 'santai-soccer';
      action: 'aim';
      puckId: string;
      /** Camera-relative shoot direction (ux: screen-right+, uy: screen-up+) */
      ux: number;
      uy: number;
      /** 0..1 power ratio (0 clears aim guide) */
      power: number;
    }
  | {
      gameId: 'santai-soccer';
      action: 'flick';
      puckId: string;
      /** Camera-relative shoot direction (ux: screen-right+, uy: screen-up+) */
      ux: number;
      uy: number;
      /** 0..1 power ratio */
      power: number;
    };

export interface SantaiFightInput {
  gameId: 'santai-fight';
  moveX: number;
  block: boolean;
  jump?: boolean;
  punch?: boolean;
  kick?: boolean;
  special?: boolean;
}

export type BrawlWeapon = 'unarmed' | 'sword' | 'hammer' | 'lance' | 'bomb';

export interface SantaiBrawlInput {
  gameId: 'santai-brawl';
  moveX: number;
  moveY: number;
  jump?: boolean;
  light?: boolean;
  heavy?: boolean;
  dodge?: boolean;
}

export type JutariaTileKind =
  | 'go'
  | 'property'
  | 'station'
  | 'utility'
  | 'tax'
  | 'chance'
  | 'chest'
  | 'jail'
  | 'free-parking'
  | 'go-to-jail';

export type JutariaTurnPhase =
  | 'await-roll'
  | 'rolling'
  | 'moving'
  | 'buy-decision'
  | 'debt-rescue'
  | 'post-action'
  | 'game-over';

export interface JutariaDeedSummary {
  tileId: number;
  name: string;
  kind: 'property' | 'station' | 'utility';
  group: string;
  groupColor: string;
  price: number;
  houses: number;
  mortgaged: boolean;
  houseCost: number;
  currentRent: number;
  canBuild: boolean;
  canSellHouse: boolean;
  canMortgage: boolean;
  canUnmortgage: boolean;
  hasMonopoly: boolean;
}

export interface JutariaOfferDeed {
  tileId: number;
  name: string;
  kind: 'property' | 'station' | 'utility';
  group: string;
  groupColor: string;
  price: number;
  rentBase: number;
  rentMonopoly?: number;
  rentHouses?: [number, number, number, number, number];
  houseCost: number;
  ownedInGroup: number;
  groupTotal: number;
  canAfford: boolean;
}

export interface JutariaStandingEntry {
  id: string;
  name: string;
  color: string;
  cash: number;
  netWorth: number;
  deedCount: number;
  tileName: string;
  inJail: boolean;
  bankrupt: boolean;
  isActive: boolean;
  disconnected?: boolean;
  botControlled?: boolean;
}

export type SantaiJutariaInput =
  | { gameId: 'santai-jutaria'; action: 'roll' }
  | { gameId: 'santai-jutaria'; action: 'pay-bail' }
  | { gameId: 'santai-jutaria'; action: 'use-jail-card' }
  | { gameId: 'santai-jutaria'; action: 'buy' }
  | { gameId: 'santai-jutaria'; action: 'pass' }
  | { gameId: 'santai-jutaria'; action: 'build'; tileId: number }
  | { gameId: 'santai-jutaria'; action: 'sell-house'; tileId: number }
  | { gameId: 'santai-jutaria'; action: 'mortgage'; tileId: number }
  | { gameId: 'santai-jutaria'; action: 'unmortgage'; tileId: number }
  | { gameId: 'santai-jutaria'; action: 'pay-debt' }
  | { gameId: 'santai-jutaria'; action: 'declare-bankrupt' }
  | { gameId: 'santai-jutaria'; action: 'end-turn' };

export type WordsLangMode = 'bm' | 'en';

export interface WordRackTile {
  id: string;
  letter: string; // 'A'-'Z' or '*' for blank wildcard
  points: number;
}

export interface WordBoardCell {
  letter: string; // 'A'-'Z'
  points: number;
  isBlank: boolean;
  ownerColor: string;
  isNew?: boolean;
}

export interface WordPlacementDraft {
  row: number;
  col: number;
  tileId: string;
  letter: string; // chosen A-Z if blank
}

export interface WordPlayerStanding {
  id: string;
  name: string;
  color: string;
  score: number;
  rackCount: number;
  isActive: boolean;
}

export interface WordChallengeBanner {
  playerId: string;
  playerName: string;
  words: string[];
  unlistedWords: string[];
  points: number;
  secondsLeft: number;
}

export type SantaiWordsInput =
  | { gameId: 'santai-words'; action: 'play'; placements: WordPlacementDraft[] }
  | { gameId: 'santai-words'; action: 'swap'; tileIds: string[] }
  | { gameId: 'santai-words'; action: 'pass' }
  | { gameId: 'santai-words'; action: 'challenge' };

export type QuestHeroClass = 'keris' | 'sumpit' | 'perisai' | 'wau';

export type QuestStagePhase =
  | 'intro'
  | 'relics'
  | 'shrine'
  | 'campfire'
  | 'boss'
  | 'chapter-clear'
  | 'victory'
  | 'defeat';

export interface SantaiQuestInput {
  gameId: 'santai-quest';
  moveX: number;
  moveY: number;
  attack?: boolean;
  dodge?: boolean;
  special?: boolean;
  selectClass?: QuestHeroClass;
}

export type KembaraRole = 'swordsman' | 'mage' | 'tank' | 'support';

export type KembaraHeroId =
  | 'hang_tuah'
  | 'merong'
  | 'ledang'
  | 'ulek_mayang'
  | 'hang_lekir'
  | 'hang_lekiu'
  | 'mahsuri'
  | 'hang_kasturi'
  | 'mayang_selida'
  | 'hang_jebat'
  | 'hang_nadim';

export type KembaraConsumableId =
  | 'enchanted_fruit'
  | 'geliga'
  | 'elves_mushroom'
  | 'dragon_heart';

export type KembaraUiMode =
  | 'hero-select'
  | 'explore'
  | 'guild'
  | 'merchant'
  | 'blacksmith'
  | 'dungeon-select'
  | 'quiz'
  | 'dialogue'
  | 'gameover';

export type MasaKembaraInput =
  | {
      gameId: 'masa-kembara';
      action: 'move';
      moveX: number;
      moveY: number;
    }
  | {
      gameId: 'masa-kembara';
      action: 'attack' | 'skill2' | 'skill3' | 'dodge' | 'interact' | 'advance-dialogue' | 'fast-travel';
    }
  | {
      gameId: 'masa-kembara';
      action: 'select-hero';
      heroId: KembaraHeroId;
    }
  | {
      gameId: 'masa-kembara';
      action: 'hire-companion';
      heroId: 'hang_jebat' | 'hang_nadim';
    }
  | {
      gameId: 'masa-kembara';
      action: 'buy-item';
      itemId: KembaraConsumableId;
    }
  | {
      gameId: 'masa-kembara';
      action: 'use-item';
      itemId: KembaraConsumableId;
    }
  | {
      gameId: 'masa-kembara';
      action: 'upgrade-weapon';
    }
  | {
      gameId: 'masa-kembara';
      action: 'enter-dungeon';
      wing: 'buragas' | 'pontianak' | 'bunian';
      difficulty: 'easy' | 'medium' | 'hard';
    }
  | {
      gameId: 'masa-kembara';
      action: 'accept-quest';
    }
  | {
      gameId: 'masa-kembara';
      action: 'close-menu';
    }
  | {
      gameId: 'masa-kembara';
      action: 'quiz-answer';
      choiceIndex: number;
    };

export interface KembaraQuizPrompt {
  stage: number;
  category: 'Math' | 'History' | 'Knowledge';
  question: string;
  choices: string[];
}

export interface SenjaInput {
  gameId: 'senja';
  moveX: number; // -1..1
  jump?: boolean;
  jumpPressed?: boolean;
  crouch?: boolean;
  interact?: boolean;
  pelitaToggle?: boolean;
}

export type BingoPattern = 'single-line' | 'double-line' | 'full-house';
export type BingoColumnLetter = 'B' | 'I' | 'N' | 'G' | 'O';

export type SantaiBingoInput =
  | { gameId: 'santai-bingo'; action: 'daub'; row: number; col: number }
  | { gameId: 'santai-bingo'; action: 'claim-bingo' };

export interface DonkeyCardView {
  id: string;
  animalId: string;
  name: string;
  isDonkey: boolean;
  accent: string;
  bgTint: string;
}

export type DonkeyPhase =
  | 'dealing'
  | 'opening-pairs'
  | 'picking'
  | 'slam-pair'
  | 'reveal-donkey';

export type SantaiDonkeyInput =
  | { gameId: 'santai-donkey'; action: 'hover'; cardIndex: number }
  | { gameId: 'santai-donkey'; action: 'pick'; cardIndex: number }
  | { gameId: 'santai-donkey'; action: 'shuffle' }
  | { gameId: 'santai-donkey'; action: 'nudge'; cardId: string | null }
  | { gameId: 'santai-donkey'; action: 'slam-pair' };

export type PianoDifficulty = 'easy' | 'normal' | 'hard' | 'expert';

export interface PianoChartNote {
  id: number;
  lane: 0 | 1 | 2 | 3;
  timeMs: number;
  durationMs: number;
  midiNote: number;
}

export type PianoJudgement = 'perfect' | 'great' | 'good' | 'miss';

export interface SantaiPianoInput {
  gameId: 'santai-piano';
  action: 'progress';
  trackRunId: string;
  score: number;
  combo: number;
  maxCombo: number;
  stars: number;
  accuracyPct: number;
  perfects: number;
  misses: number;
  lastJudgement?: PianoJudgement;
  lastLane?: 0 | 1 | 2 | 3;
  fever: boolean;
  finished?: boolean;
}

export type PlayerInputPayload =
  | JoystickDashInput
  | DontFlinchInput
  | SpeedQuizInput
  | CupPongInput
  | TapSprintInput
  | MostLikelyInput
  | SantaiUnoInput
  | SantaiChessInput
  | SantaiBsInput
  | HappyFamilyInput
  | SantaiPoolInput
  | SantaiSoccerInput
  | SantaiFightInput
  | SantaiBrawlInput
  | SantaiJutariaInput
  | SantaiWordsInput
  | SantaiQuestInput
  | MasaKembaraInput
  | SenjaInput
  | SantaiBingoInput
  | SantaiDonkeyInput
  | SantaiPianoInput
  | LagendaRoyaleInput
  | LumbaSantaiInput;

export type LumbaVehicleId = 'V01' | 'V02' | 'V03' | 'V04' | 'V05' | 'V06' | 'V07' | 'V08';
export type LumbaTrackId =
  | 'T01' | 'T02' | 'T03' | 'T04'
  | 'T05' | 'T06' | 'T07' | 'T08'
  | 'T09' | 'T10' | 'T11' | 'T12'
  | 'T13' | 'T14' | 'T15' | 'T16';
export type LumbaCupId = 'klang-valley' | 'northern-heritage' | 'highlands-pro' | 'kampung-borneo';
export type LumbaGameMode = 'grand-prix' | 'malaysia-cup' | 'elimination' | 'drift-jam';
export type LumbaItemId = 'durian' | 'teh-tarik' | 'high-beam' | 'shield';
export type LumbaPhase = 'garage' | 'countdown' | 'racing' | 'cup-standings' | 'podium';

export type LumbaSantaiInput =
  | { gameId: 'lumba-santai'; action: 'select-vehicle'; vehicleId: LumbaVehicleId }
  | { gameId: 'lumba-santai'; action: 'toggle-ready' }
  | { gameId: 'lumba-santai'; action: 'drive'; steer: number; drift: boolean; boost: boolean }
  | { gameId: 'lumba-santai'; action: 'use-item' }
  | { gameId: 'lumba-santai'; action: 'elim-hazard' };

export type LagendaArenaId =
  | 'kampung-nelayan'
  | 'pasar-malam'
  | 'kota-a-famosa'
  | 'hutan-belum'
  | 'gua-batu'
  | 'menara-langit';
export type LagendaMusimId = 'none' | 'hujan-lebat' | 'musim-durian';
export type LagendaPhase = 'setup' | 'draft' | 'battle' | 'victory';

export interface LagendaCardSummary {
  id: string;
  name: string;
  icon: string;
  portraitUrl: string;
  cost: number;
  cat: 'Tank' | 'Melee' | 'Ranged' | 'Spell';
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  isSpell: boolean;
  radius: number;
  shortTip: string;
}

export type LagendaRoyaleInput =
  | { gameId: 'lagenda-royale'; action: 'pick-draft'; cardId: string }
  | {
      gameId: 'lagenda-royale';
      action: 'preview';
      slotIndex: number;
      nx: number;
      ny: number;
    }
  | { gameId: 'lagenda-royale'; action: 'cancel-preview' }
  | {
      gameId: 'lagenda-royale';
      action: 'deploy';
      slotIndex: number;
      nx: number;
      ny: number;
    }
  | {
      gameId: 'lagenda-royale';
      action: 'cheer';
      kind: 'kompang' | 'horn' | 'fire' | 'clap';
    }
  | { gameId: 'lagenda-royale'; action: 'toggle-queue' };

export interface JoystickArenaPhoneState {
  gameId: JoystickGameId;
  alive: boolean;
  chargeRatio?: number;
  eliminatedReason?: string;
  vibrate?: number;
  hint?: string;
  scoreLabel?: string;
  aliveCount?: number;
  totalCount?: number;
}

export type BumpIslandPhoneState = JoystickArenaPhoneState;

export interface DontFlinchPhoneState {
  gameId: 'dont-flinch';
  round: number;
  totalRounds: number;
  status: 'waiting' | 'go' | 'locked' | 'foul' | 'scored' | 'done';
  message: string;
  subMessage?: string;
  canTap: boolean;
  reactionMs?: number;
  vibrate?: number;
}

export interface SpeedQuizPhoneState {
  gameId: 'speed-quiz';
  questionNumber: number;
  totalQuestions: number;
  category: string;
  phase: 'answering' | 'reveal' | 'done';
  choices: string[];
  selectedIndex: number | null;
  correctIndex: number | null;
  pointsEarned?: number;
  streak?: number;
  vibrate?: number;
}

export interface CupPongPhoneState {
  gameId: 'cup-pong';
  ready: boolean;
  score: number;
  streak: number;
  message?: string;
  vibrate?: number;
}

export interface TapSprintPhoneState {
  gameId: 'tap-sprint';
  nextFoot: 'L' | 'R' | null;
  progressPct: number;
  finishedRank?: number;
  stumbled?: boolean;
  message?: string;
  vibrate?: number;
}

export interface MostLikelyPhoneState {
  gameId: 'most-likely';
  round: number;
  totalRounds: number;
  prompt: string;
  phase: 'voting' | 'reveal' | 'done';
  candidates: { id: string; name: string; color: string }[];
  selectedPlayerId: string | null;
  winnerName?: string;
  matchedMajority?: boolean;
  pointsEarned?: number;
  vibrate?: number;
}

export interface SantaiUnoPhoneState {
  gameId: 'santai-uno';
  hand: UnoCard[];
  playableCardIds: string[];
  isMyTurn: boolean;
  activePlayerName: string;
  activeColor: UnoColor;
  topCard: UnoCard;
  pendingDraw: number;
  direction: 1 | -1;
  canCallUno: boolean;
  calledUno: boolean;
  catchablePlayer?: { id: string; name: string } | null;
  turnSecondsLeft: number;
  message?: string;
  vibrate?: number;
}

export interface SantaiChessPhoneState {
  gameId: 'santai-chess';
  role: 'w' | 'b' | 'spectator';
  fen: string;
  turn: ChessSide;
  whiteName: string;
  blackName: string;
  whiteMs: number;
  blackMs: number;
  inCheck: boolean;
  lastMove?: { from: string; to: string } | null;
  legalMovesBySquare: Record<string, string[]>;
  promotionSquares: Record<string, string[]>;
  drawOfferedBy?: ChessSide | null;
  message?: string;
  vibrate?: number;
}

export interface SantaiBsPhoneState {
  gameId: 'santai-bs';
  hand: PlayingCard[];
  phase: 'playing' | 'challenge' | 'reveal';
  isMyTurn: boolean;
  activePlayerName: string;
  targetRank: PlayingRank;
  pileCount: number;
  lastClaim?: {
    playerId: string;
    playerName: string;
    rank: PlayingRank;
    count: number;
  } | null;
  canCallBs: boolean;
  secondsLeft: number;
  revealBanner?: string;
  vibrate?: number;
}

export interface HappyFamilyPhoneState {
  gameId: 'happy-family';
  hand: FamilyCard[];
  isMyTurn: boolean;
  activePlayerName: string;
  rivals: { id: string; name: string; color: string; cardCount: number }[];
  myCompletedFamilies: { familyId: string; surname: string; emoji: string; color: string }[];
  totalCompleted: number;
  totalFamilies: number;
  drawPileCount: number;
  secondsLeft: number;
  lastEvent?: string;
  vibrate?: number;
}

export interface SantaiPoolPhoneState {
  gameId: 'santai-pool';
  role: 'p1' | 'p2' | 'spectator';
  isMyTurn: boolean;
  phase: 'aiming' | 'placing' | 'rolling';
  activePlayerName: string;
  myGroup: PoolGroup;
  p1Name: string;
  p2Name: string;
  p1Group: PoolGroup;
  p2Group: PoolGroup;
  solidsLeft: number;
  stripesLeft: number;
  aimAngle: number;
  message?: string;
  vibrate?: number;
}

export interface SantaiSoccerPhoneState {
  gameId: 'santai-soccer';
  role: 'p1' | 'p2' | 'spectator';
  isMyTurn: boolean;
  phase: 'aiming' | 'rolling' | 'goal';
  activePlayerName: string;
  p1Name: string;
  p2Name: string;
  p1Flag: SoccerTeamFlag;
  p2Flag: SoccerTeamFlag;
  p1Goals: number;
  p2Goals: number;
  targetGoals: number;
  turnSecondsLeft: number;
  selectedPuckId: string | null;
  myPucks: SoccerPuckOption[];
  spectatorCount: number;
  bonusTurnBanner?: string;
  message?: string;
  vibrate?: number;
}

export interface SantaiFightPhoneState {
  gameId: 'santai-fight';
  role: 'p1' | 'p2' | 'spectator';
  p1Name: string;
  p2Name: string;
  p1Color: string;
  p2Color: string;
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
  vibrate?: number;
}

export interface SantaiBrawlPhoneState {
  gameId: 'santai-brawl';
  alive: boolean;
  stocks: number;
  maxStocks: number;
  damagePct: number;
  weapon: BrawlWeapon;
  koCount: number;
  aliveCount: number;
  totalCount: number;
  dodgeReady: boolean;
  respawning?: boolean;
  banner?: string;
  vibrate?: number;
}

export interface SantaiJutariaPhoneState {
  gameId: 'santai-jutaria';
  role: 'player' | 'spectator';
  phase: JutariaTurnPhase;
  isMyTurn: boolean;
  activePlayerId: string;
  activePlayerName: string;
  activePlayerColor: string;
  roundNum: number;
  maxRounds: number;
  turnSecondsLeft: number;
  freeParkingPot: number;
  lastDice: [number, number] | null;
  wasDoubles: boolean;
  myCash: number;
  myNetWorth: number;
  myTileIndex: number;
  myTileName: string;
  myInJail: boolean;
  myJailTurns: number;
  myJailFreeCards: number;
  myLapsCompleted: number;
  myBankrupt: boolean;
  debtAmount: number;
  debtCreditorName?: string;
  offerDeed?: JutariaOfferDeed | null;
  landedUpgradeTileId?: number | null;
  myDeeds: JutariaDeedSummary[];
  standings: JutariaStandingEntry[];
  lastEvent: string;
  paused?: boolean;
  pauseReason?: string;
  disconnectedNames?: string[];
  vibrate?: number;
}

export interface SantaiWordsPhoneState {
  gameId: 'santai-words';
  role: 'player' | 'spectator';
  langMode: WordsLangMode;
  phase: 'playing' | 'challenge' | 'game-over';
  isMyTurn: boolean;
  activePlayerId: string;
  activePlayerName: string;
  activePlayerColor: string;
  turnSecondsLeft: number;
  bagCount: number;
  rackLimit: number;
  myRack: WordRackTile[];
  myScore: number;
  board: (WordBoardCell | null)[][];
  standings: WordPlayerStanding[];
  challenge: WordChallengeBanner | null;
  canChallenge: boolean;
  recentWords: { playerName: string; word: string; points: number }[];
  lastEvent: string;
  errorToast?: string;
  vibrate?: number;
}

export interface SantaiQuestPhoneState {
  gameId: 'santai-quest';
  chapterIndex: number; // 0..3
  chapterName: string;
  phase: QuestStagePhase;
  objectiveText: string;
  heroClass: QuestHeroClass;
  hp: number;
  maxHp: number;
  downed: boolean;
  reviveProgress: number; // 0..1
  specialReadyRatio: number; // 0..1
  dodgeReady: boolean;
  shielded: boolean;
  mvpScore: number;
  continuesLeft: number;
  canSwitchClass: boolean;
  bossName?: string;
  bossHpPct?: number;
  banner?: string;
  vibrate?: number;
}

export interface MasaKembaraPhoneState {
  gameId: 'masa-kembara';
  slotRole: 'p1' | 'p2' | 'p3' | 'spectator';
  chapter: number;
  chapterTitle: string;
  locationName: string;
  objectiveText: string;
  uiMode: KembaraUiMode;
  heroId: KembaraHeroId | null;
  heroName: string;
  heroRole: KembaraRole | null;
  weaponName: string;
  weaponLevel: number;
  weaponIconKey?: string;
  nextWeaponName?: string;
  nextWeaponIconKey?: string;
  worldZone?: 'overworld' | 'batu_belah';
  questCompass?: string;
  canFastTravel?: boolean;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  lives: number;
  gold: number;
  gems: number;
  level: number;
  skillsUnlocked: boolean;
  skill2CdRatio: number;
  skill3CdRatio: number;
  dodgeReady: boolean;
  items: Record<KembaraConsumableId, number>;
  interactLabel?: string;
  dialogueSpeaker?: string;
  dialogueText?: string;
  needCompanionChoice?: boolean;
  dungeonClears?: { buragas: number; pontianak: number; bunian: number };
  quiz?: KembaraQuizPrompt | null;
  bossName?: string;
  bossHpPct?: number;
  nagaTimerSec?: number;
  nagaFinisherReady?: boolean;
  infiniteFloor?: number;
  score: number;
  partySummary: {
    name: string;
    heroName: string;
    role: KembaraRole;
    hp: number;
    maxHp: number;
    lives: number;
    isNpc: boolean;
  }[];
  vibrate?: number;
}

export interface SenjaPhoneState {
  gameId: 'senja';
  isActiveHolder: boolean;
  holderName: string;
  nextHolderName: string;
  actNumber: number; // 1..5, 6=Subuh
  actTitle: string;
  actSubtitle: string;
  deaths: number;
  pelitaCarried: boolean;
  isHiding: boolean;
  inWater: boolean;
  breathRatio: number; // 0..1
  interactHint: string;
  threatLevel: number; // 0..1
  completed: boolean;
  vibrate?: number;
}

export interface SantaiBingoPhoneState {
  gameId: 'santai-bingo';
  card: (number | null)[][]; // 5x5 grid; [2][2] is null (FREE)
  daubed: boolean[][]; // 5x5 stamped state
  calledCount: number;
  currentBall: number | null;
  recentBalls: number[];
  pattern: BingoPattern;
  autoDaub: boolean;
  paused: boolean;
  lockoutSecondsLeft: number;
  canShoutBingo: boolean;
  oneAway: boolean;
  myScore: number;
  daubColor: string;
  winningCells?: [number, number][];
  winnerName?: string | null;
  toast?: string;
  vibrate?: number;
}

export interface SantaiDonkeyPhoneState {
  gameId: 'santai-donkey';
  phase: DonkeyPhase;
  role: 'picker' | 'victim' | 'waiting' | 'safe' | 'donkey-loser';
  hand: DonkeyCardView[];
  escapedRank: number | null;
  totalPlayers: number;
  activeRemaining: number;
  pickerId: string;
  pickerName: string;
  victimId: string;
  victimName: string;
  victimCardCount: number;
  victimNudgedIndex: number | null;
  hoverIndex: number;
  turnSecondsLeft: number;
  shuffleCooldownMs: number;
  pendingSlamPair: {
    animalId: string;
    name: string;
    cards: [DonkeyCardView, DonkeyCardView];
    secondsLeft: number;
  } | null;
  secretDonkeyAlert?: boolean;
  toast?: string;
  vibrate?: number;
}

export interface SantaiPianoPhoneState {
  gameId: 'santai-piano';
  phase: 'setup' | 'countdown' | 'playing' | 'track-summary' | 'finished';
  trackRunId: string;
  trackIndex: number;
  totalTracks: number;
  trackTitle: string;
  trackArtist: string;
  difficulty: PianoDifficulty;
  bpm: number;
  durationMs: number;
  scrollWindowMs: number;
  startInMs: number;
  notes?: PianoChartNote[];
  priorScore: number;
  rank: number;
  totalPlayers: number;
  leaderName: string;
  leaderScore: number;
  playlistPreview: string[];
  vibrate?: number;
}

export type PhoneStateUpdate =
  | JoystickArenaPhoneState
  | DontFlinchPhoneState
  | SpeedQuizPhoneState
  | CupPongPhoneState
  | TapSprintPhoneState
  | MostLikelyPhoneState
  | SantaiUnoPhoneState
  | SantaiChessPhoneState
  | SantaiBsPhoneState
  | HappyFamilyPhoneState
  | SantaiPoolPhoneState
  | SantaiSoccerPhoneState
  | SantaiFightPhoneState
  | SantaiBrawlPhoneState
  | SantaiJutariaPhoneState
  | SantaiWordsPhoneState
  | SantaiQuestPhoneState
  | MasaKembaraPhoneState
  | SenjaPhoneState
  | SantaiBingoPhoneState
  | SantaiDonkeyPhoneState
  | SantaiPianoPhoneState
  | LagendaRoyalePhoneState
  | LumbaSantaiPhoneState;

export interface LumbaLiveCar {
  id: string;
  name: string;
  color: string;
  vehicleId: LumbaVehicleId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  steer: number;
  drift: boolean;
  driftTier: 0 | 1 | 2 | 3;
  nitro: boolean;
  shield: boolean;
  spunOut: boolean;
  towed: boolean;
  eliminated: boolean;
  lap: number;
  progress: number;
  pos: number;
  hearts: number;
}

export interface LumbaLiveDrop {
  id: number;
  kind: 'box' | 'durian';
  x: number;
  y: number;
  z: number;
  active: boolean;
}

export interface LumbaLiveHazard {
  id: number;
  kind: 'flood' | 'pothole' | 'crowd' | 'toll';
  x: number;
  y: number;
  z: number;
  yaw?: number;
}

export interface LumbaSantaiPhoneState {
  gameId: 'lumba-santai';
  phase: LumbaPhase;
  mode: LumbaGameMode;
  trackId: LumbaTrackId;
  trackName: string;
  cupName?: string;
  cupRaceIndex?: number;
  countdownVal?: number;
  myId: string;
  myVehicleId: LumbaVehicleId;
  myReady: boolean;
  myPos: number;
  totalRacers: number;
  myLap: number;
  totalLaps: number;
  mySpeedKmh: number;
  myNitro: number;
  myNitroActive: boolean;
  myDriftTier: 0 | 1 | 2 | 3;
  myDriftScore: number;
  myHeldItem: LumbaItemId | null;
  myShieldSec: number;
  myBlindedSec: number;
  myHighBeamWarn: boolean;
  myTowed: boolean;
  mySpunOut: boolean;
  myFinished: boolean;
  myHearts: number;
  myEliminated: boolean;
  rainIntensity: number;
  fogIntensity: number;
  timeLeftSec?: number;
  popupText?: string;
  popupTone?: 'drift' | 'nitro' | 'item' | 'warn' | 'win';
  hornSeq?: number;
  cars: LumbaLiveCar[];
  drops: LumbaLiveDrop[];
  hazards: LumbaLiveHazard[];
  garagePlayers?: { id: string; name: string; color: string; vehicleId: LumbaVehicleId; ready: boolean }[];
  winnerName?: string;
  myAwardTitle?: string;
  vibrate?: number;
}

export interface LagendaLiveTower {
  id: string;
  team: 'p1' | 'p2';
  kind: 'istana' | 'balai-top' | 'balai-bot';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  alive: boolean;
}

export interface LagendaLiveUnit {
  uid: number;
  cardId: string;
  team: 'p1' | 'p2';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  layer: 'ground' | 'air' | 'building';
  frog: boolean;
  stealth: boolean;
  basah: boolean;
  bisa: number;
  kebal: boolean;
  stun: boolean;
  jump: number;
  parry: boolean;
  swing: number;
}

export interface LagendaLiveSpell {
  id: number;
  cardId: 'C13' | 'C14' | 'C15' | 'MUSIM_DURIAN';
  team: 'p1' | 'p2' | 'neutral';
  x: number;
  y: number;
  radius: number;
  progress: number;
}

export interface LagendaLiveProj {
  x: number;
  y: number;
  kind: 'arrow' | 'dart' | 'cannon' | 'water' | 'magic' | 'orb';
  team: 'p1' | 'p2';
}

export interface LagendaLiveFx {
  id: number;
  kind: 'water-jet' | 'lightning' | 'durian-slam' | 'tower-boom' | 'slash';
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  radius?: number;
  color?: string;
}

export interface LagendaLiveBattleSnapshot {
  frame: number;
  towers: LagendaLiveTower[];
  units: LagendaLiveUnit[];
  spells: LagendaLiveSpell[];
  projectiles: LagendaLiveProj[];
  fx: LagendaLiveFx[];
  lightningFlash: number;
}

export interface LagendaRoyalePhoneState {
  gameId: 'lagenda-royale';
  phase: LagendaPhase;
  role: 'p1' | 'p2' | 'spectator';
  arenaId: LagendaArenaId;
  arenaName: string;
  arenaThumbUrl: string;
  p1Name: string;
  p2Name: string;
  p1Crowns: number;
  p2Crowns: number;
  secondsLeft: number;
  isOvertime: boolean;
  semangatRateLabel: '1×' | '2×' | '3×';
  musim: LagendaMusimId;
  musimLabel: string;
  semangat: number;
  hand: LagendaCardSummary[];
  nextCard: LagendaCardSummary | null;
  unlockedEnemyTop: boolean;
  unlockedEnemyBot: boolean;
  live?: LagendaLiveBattleSnapshot;
  draft?: {
    isMyTurn: boolean;
    activeTeam: 'p1' | 'p2';
    picksLeftInTurn: number;
    timerSec: number;
    pool: Array<LagendaCardSummary & { pickedBy: 'p1' | 'p2' | null }>;
    myDeckCount: number;
    oppDeckCount: number;
  };
  inQueue?: boolean;
  queuePosition?: number | null;
  winnerSide?: 'p1' | 'p2' | 'draw' | null;
  winnerName?: string | null;
  toast?: string;
  vibrate?: number;
}

export interface ReactionEvent {
  id: string;
  playerId: string;
  playerName: string;
  color: string;
  emoji: EmojiReaction;
}

export interface FinishRoundPayload {
  gameId: GameId;
  headline: string;
  scores: Record<string, { points: number; badge?: string }>;
}

export type CreateRoomAck =
  | { ok: true; code: string; hostToken: string; room: RoomState }
  | { ok: false; error: string };

export type RejoinHostAck =
  | { ok: true; room: RoomState }
  | { ok: false; error: string };

export type JoinRoomAck =
  | { ok: true; playerId: string; playerToken: string; room: RoomState }
  | { ok: false; error: string };

export interface ClientToServerEvents {
  'host:create-room': (ack: (res: CreateRoomAck) => void) => void;
  'host:rejoin-room': (
    payload: { code: string; hostToken: string },
    ack: (res: RejoinHostAck) => void,
  ) => void;
  'host:select-game': (payload: { gameId: GameId }) => void;
  'host:add-bot': () => void;
  'host:remove-player': (payload: { playerId: string }) => void;
  'host:start-voting': () => void;
  'host:cancel-voting': () => void;
  'host:start-game': () => void;
  'host:finish-round': (payload: FinishRoundPayload) => void;
  'host:return-lobby': () => void;
  'host:set-paused': (payload: { paused: boolean; reason?: string }) => void;
  'host:phone-state': (payload: {
    targetPlayerId?: string;
    state: PhoneStateUpdate;
  }) => void;
  'host:close-room': () => void;

  'player:join-room': (
    payload: { code: string; name: string; playerToken?: string },
    ack: (res: JoinRoomAck) => void,
  ) => void;
  'player:update-profile': (payload: {
    accessory?: AccessoryId;
    color?: string;
  }) => void;
  'player:react': (payload: { emoji: EmojiReaction }) => void;
  'player:vote-game': (payload: { gameId: GameId }) => void;
  'player:input': (payload: PlayerInputPayload) => void;
  'player:leave-room': () => void;
}

export interface ServerToClientEvents {
  'room:state': (room: RoomState) => void;
  'room:reaction': (event: ReactionEvent) => void;
  'room:closed': (payload: { reason: string }) => void;
  'host:player-input': (payload: {
    playerId: string;
    input: PlayerInputPayload;
    serverTs: number;
  }) => void;
  'player:game-state': (state: PhoneStateUpdate) => void;
  'player:kicked': (payload: { reason: string }) => void;
}
