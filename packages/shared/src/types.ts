export type GameId = 'bump-island' | 'dont-flinch' | 'speed-quiz';

export type ControllerType = 'joystick-dash' | 'reaction-button' | 'quiz-pad';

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

export interface BumpIslandInput {
  gameId: 'bump-island';
  dx: number;
  dy: number;
  charging: boolean;
  dashReleased?: boolean;
}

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

export type PlayerInputPayload =
  | BumpIslandInput
  | DontFlinchInput
  | SpeedQuizInput;

export interface BumpIslandPhoneState {
  gameId: 'bump-island';
  alive: boolean;
  chargeRatio?: number;
  eliminatedReason?: string;
  vibrate?: number;
  hint?: string;
  aliveCount?: number;
  totalCount?: number;
}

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

export type PhoneStateUpdate =
  | BumpIslandPhoneState
  | DontFlinchPhoneState
  | SpeedQuizPhoneState;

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
