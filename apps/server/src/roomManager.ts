import crypto from 'node:crypto';
import {
  ACCESSORY_OPTIONS,
  AVATAR_COLORS,
  BOT_NAMES,
  COUNTDOWN_MS,
  GAME_CATALOG,
  GAMES_BY_ID,
  HOST_GRACE_MS,
  MAX_PLAYERS_PER_ROOM,
  ROOM_IDLE_TTL_MS,
  VOTING_DURATION_MS,
  type AccessoryId,
  type FinishRoundPayload,
  type GameId,
  type Player,
  type RoomState,
  type RoundResultEntry,
} from '@bilik-santai/shared';

export interface InternalPlayer extends Player {
  token: string;
  socketId: string | null;
}

export interface InternalRoom {
  code: string;
  hostToken: string;
  hostSocketId: string | null;
  hostConnected: boolean;
  phase: RoomState['phase'];
  selectedGameId: GameId;
  players: InternalPlayer[];
  paused: boolean;
  pauseReason?: string;
  roundNumber: number;
  countdownEndsAt?: number;
  voting?: {
    active: boolean;
    endsAt: number;
    nominees: GameId[];
    voterChoices: Record<string, GameId>;
  };
  lastResults?: RoomState['lastResults'];
  lastActivityAt: number;
  countdownTimer?: NodeJS.Timeout;
  votingTimer?: NodeJS.Timeout;
  hostGraceTimer?: NodeJS.Timeout;
}

export interface RoomManagerHooks {
  onRoomUpdated: (room: InternalRoom) => void;
  onRoomClosed: (code: string, reason: string) => void;
  onPlayerKicked: (socketId: string, reason: string) => void;
}

function randomToken(bytes = 16): string {
  return crypto.randomBytes(bytes).toString('hex');
}

function sanitizeName(raw: string): string {
  const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 16);
  return cleaned || 'Player';
}

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private socketToRoom = new Map<
    string,
    { code: string; role: 'host' | 'player'; playerId?: string }
  >();
  private cleanupInterval: NodeJS.Timeout;

  constructor(private hooks: RoomManagerHooks) {
    this.cleanupInterval = setInterval(() => this.sweepIdleRooms(), 60_000);
    this.cleanupInterval.unref?.();
  }

  getRoomCount(): number {
    return this.rooms.size;
  }

  getRoom(code: string): InternalRoom | undefined {
    return this.rooms.get(code.trim());
  }

  getSocketBinding(socketId: string) {
    return this.socketToRoom.get(socketId);
  }

  serialize(room: InternalRoom): RoomState {
    const voting = room.voting
      ? {
          active: room.voting.active,
          endsAt: room.voting.endsAt,
          nominees: [...room.voting.nominees],
          voterChoices: { ...room.voting.voterChoices },
          tallies: this.computeVoteTallies(room.voting.voterChoices),
        }
      : undefined;

    return {
      code: room.code,
      phase: room.phase,
      selectedGameId: room.selectedGameId,
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        connected: p.connected,
        score: p.score,
        lastRoundScore: p.lastRoundScore,
        joinedAt: p.joinedAt,
      })),
      hostConnected: room.hostConnected,
      paused: room.paused,
      pauseReason: room.pauseReason,
      roundNumber: room.roundNumber,
      countdownEndsAt: room.countdownEndsAt,
      voting,
      lastResults: room.lastResults,
    };
  }

  private computeVoteTallies(
    choices: Record<string, GameId>,
  ): Record<GameId, number> {
    const tallies = Object.fromEntries(
      GAME_CATALOG.map((g) => [g.id, 0]),
    ) as Record<GameId, number>;
    for (const gameId of Object.values(choices)) {
      if (tallies[gameId] !== undefined) {
        tallies[gameId] += 1;
      }
    }
    return tallies;
  }

  private pickVoteNominees(currentGameId: GameId): GameId[] {
    const others = GAME_CATALOG.map((g) => g.id).filter(
      (id) => id !== currentGameId,
    );
    for (let i = others.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [others[i], others[j]] = [others[j], others[i]];
    }
    return others.slice(0, 3);
  }

  private generateCode(): string {
    for (let i = 0; i < 100; i += 1) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      if (!this.rooms.has(code)) return code;
    }
    return String(Date.now()).slice(-6);
  }

  createRoom(hostSocketId: string): {
    room: InternalRoom;
    hostToken: string;
  } {
    this.detachSocket(hostSocketId);

    const code = this.generateCode();
    const hostToken = randomToken();
    const room: InternalRoom = {
      code,
      hostToken,
      hostSocketId,
      hostConnected: true,
      phase: 'lobby',
      selectedGameId: 'santai-soccer',
      players: [],
      paused: false,
      roundNumber: 0,
      lastActivityAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(hostSocketId, { code, role: 'host' });
    return { room, hostToken };
  }

  rejoinHost(
    hostSocketId: string,
    code: string,
    hostToken: string,
  ): { ok: true; room: InternalRoom } | { ok: false; error: string } {
    const room = this.rooms.get(code.trim());
    if (!room) {
      return { ok: false, error: 'Room not found or already closed.' };
    }
    if (room.hostToken !== hostToken) {
      return { ok: false, error: 'Invalid host session token.' };
    }

    if (room.hostGraceTimer) {
      clearTimeout(room.hostGraceTimer);
      room.hostGraceTimer = undefined;
    }

    if (room.hostSocketId && room.hostSocketId !== hostSocketId) {
      this.socketToRoom.delete(room.hostSocketId);
    }

    room.hostSocketId = hostSocketId;
    room.hostConnected = true;
    if (room.pauseReason === 'Host reconnecting...') {
      room.paused = false;
      room.pauseReason = undefined;
    }
    room.lastActivityAt = Date.now();
    this.socketToRoom.set(hostSocketId, { code: room.code, role: 'host' });
    this.hooks.onRoomUpdated(room);

    return { ok: true, room };
  }

  joinPlayer(
    socketId: string,
    rawCode: string,
    rawName: string,
    playerToken?: string,
  ):
    | { ok: true; room: InternalRoom; player: InternalPlayer }
    | { ok: false; error: string } {
    const code = rawCode.replace(/\D/g, '').trim();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Room code not found. Double-check the 6 digits!' };
    }

    // Attempt token-based slot recovery first (works even during an active round!)
    if (playerToken) {
      const existing = room.players.find(
        (p) => !p.isBot && p.token === playerToken,
      );
      if (existing) {
        if (existing.socketId && existing.socketId !== socketId) {
          this.socketToRoom.delete(existing.socketId);
        }
        existing.socketId = socketId;
        existing.connected = true;
        room.lastActivityAt = Date.now();
        this.socketToRoom.set(socketId, {
          code: room.code,
          role: 'player',
          playerId: existing.id,
        });
        this.hooks.onRoomUpdated(room);
        return { ok: true, room, player: existing };
      }
    }

    // Smart seat reclaim during an active round when entering the 6-digit code
    // (e.g. player switched browsers, cleared tabs, or lost localStorage token).
    if (room.phase === 'playing' || room.phase === 'countdown') {
      const offlineHumans = room.players.filter((p) => !p.isBot && !p.connected);
      if (offlineHumans.length > 0) {
        const cleaned = sanitizeName(rawName).toLowerCase();
        const exactMatch = offlineHumans.find(
          (p) => p.name.toLowerCase() === cleaned,
        );
        const reclaimed =
          exactMatch ?? (offlineHumans.length === 1 ? offlineHumans[0] : undefined);

        if (reclaimed) {
          if (reclaimed.socketId && reclaimed.socketId !== socketId) {
            this.socketToRoom.delete(reclaimed.socketId);
          }
          reclaimed.socketId = socketId;
          reclaimed.connected = true;
          room.lastActivityAt = Date.now();
          this.socketToRoom.set(socketId, {
            code: room.code,
            role: 'player',
            playerId: reclaimed.id,
          });
          this.hooks.onRoomUpdated(room);
          return { ok: true, room, player: reclaimed };
        }

        const offlineList = offlineHumans.map((p) => p.name).join(', ');
        return {
          ok: false,
          error: `Round in progress! Enter your exact player name to rejoin: ${offlineList}.`,
        };
      }

      return {
        ok: false,
        error: 'A round is in progress! Wait a moment for the lobby to reopen.',
      };
    }

    if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
      return { ok: false, error: `Room is full (max ${MAX_PLAYERS_PER_ROOM} players).` };
    }

    const baseName = sanitizeName(rawName);
    let finalName = baseName;
    let suffix = 2;
    while (
      room.players.some(
        (p) => p.name.toLowerCase() === finalName.toLowerCase(),
      )
    ) {
      finalName = `${baseName.slice(0, 13)} ${suffix}`;
      suffix += 1;
    }

    const usedColors = new Set(room.players.map((p) => p.color));
    const color =
      AVATAR_COLORS.find((c) => !usedColors.has(c)) ??
      AVATAR_COLORS[room.players.length % AVATAR_COLORS.length];

    const player: InternalPlayer = {
      id: `p_${randomToken(6)}`,
      token: randomToken(16),
      socketId,
      name: finalName,
      color,
      accessory: 'none',
      isBot: false,
      connected: true,
      score: 0,
      lastRoundScore: 0,
      joinedAt: Date.now(),
    };

    room.players.push(player);
    room.lastActivityAt = Date.now();
    this.socketToRoom.set(socketId, {
      code: room.code,
      role: 'player',
      playerId: player.id,
    });
    this.hooks.onRoomUpdated(room);
    return { ok: true, room, player };
  }

  addBot(hostSocketId: string): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room) return false;
    if (room.players.length >= MAX_PLAYERS_PER_ROOM) return false;
    if (room.phase !== 'lobby' && room.phase !== 'results') return false;

    const usedNames = new Set(room.players.map((p) => p.name));
    const botName =
      BOT_NAMES.find((n) => !usedNames.has(n)) ??
      `Bot ${room.players.length + 1}`;
    const usedColors = new Set(room.players.map((p) => p.color));
    const color =
      AVATAR_COLORS.find((c) => !usedColors.has(c)) ??
      AVATAR_COLORS[room.players.length % AVATAR_COLORS.length];
    const accessories = ACCESSORY_OPTIONS.map((a) => a.id);
    const accessory =
      accessories[Math.floor(Math.random() * accessories.length)];

    room.players.push({
      id: `bot_${randomToken(5)}`,
      token: randomToken(8),
      socketId: null,
      name: botName,
      color,
      accessory,
      isBot: true,
      connected: true,
      score: 0,
      lastRoundScore: 0,
      joinedAt: Date.now(),
    });

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room);
    return true;
  }

  removePlayer(hostSocketId: string, playerId: string): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room) return false;
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return false;

    const [removed] = room.players.splice(idx, 1);
    if (removed.socketId) {
      this.socketToRoom.delete(removed.socketId);
      this.hooks.onPlayerKicked(
        removed.socketId,
        'You were removed from the room by the host.',
      );
    }

    if (room.voting?.voterChoices[playerId]) {
      delete room.voting.voterChoices[playerId];
    }

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room);
    return true;
  }

  selectGame(hostSocketId: string, gameId: GameId): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room || !GAMES_BY_ID[gameId]) return false;
    if (room.phase === 'playing' || room.phase === 'countdown') return false;

    room.selectedGameId = gameId;
    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room);
    return true;
  }

  updatePlayerProfile(
    socketId: string,
    patch: { accessory?: AccessoryId; color?: string },
  ): boolean {
    const binding = this.socketToRoom.get(socketId);
    if (!binding || binding.role !== 'player' || !binding.playerId) return false;
    const room = this.rooms.get(binding.code);
    if (!room) return false;
    const player = room.players.find((p) => p.id === binding.playerId);
    if (!player) return false;

    if (
      patch.accessory &&
      ACCESSORY_OPTIONS.some((a) => a.id === patch.accessory)
    ) {
      player.accessory = patch.accessory;
    }
    if (
      patch.color &&
      (AVATAR_COLORS as readonly string[]).includes(patch.color)
    ) {
      player.color = patch.color;
    }

    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room);
    return true;
  }

  startVoting(hostSocketId: string): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room) return false;
    if (room.phase !== 'lobby' && room.phase !== 'results') return false;

    this.clearTimers(room);
    room.phase = 'voting';
    room.voting = {
      active: true,
      endsAt: Date.now() + VOTING_DURATION_MS,
      nominees: this.pickVoteNominees(room.selectedGameId),
      voterChoices: {},
    };
    room.lastActivityAt = Date.now();

    room.votingTimer = setTimeout(() => {
      this.finalizeVoting(room.code);
    }, VOTING_DURATION_MS);

    this.hooks.onRoomUpdated(room);
    return true;
  }

  cancelVoting(hostSocketId: string): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room || room.phase !== 'voting') return false;

    if (room.votingTimer) {
      clearTimeout(room.votingTimer);
      room.votingTimer = undefined;
    }
    room.voting = undefined;
    room.phase = 'lobby';
    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room);
    return true;
  }

  castVote(socketId: string, gameId: GameId): boolean {
    const binding = this.socketToRoom.get(socketId);
    if (!binding || binding.role !== 'player' || !binding.playerId) return false;
    const room = this.rooms.get(binding.code);
    if (!room || room.phase !== 'voting' || !room.voting) return false;
    if (!GAMES_BY_ID[gameId] || !room.voting.nominees.includes(gameId)) {
      return false;
    }

    room.voting.voterChoices[binding.playerId] = gameId;
    room.lastActivityAt = Date.now();

    const connectedHumans = room.players.filter((p) => !p.isBot && p.connected);
    const allVoted =
      connectedHumans.length > 0 &&
      connectedHumans.every((p) => Boolean(room.voting?.voterChoices[p.id]));

    if (allVoted) {
      this.finalizeVoting(room.code);
    } else {
      this.hooks.onRoomUpdated(room);
    }
    return true;
  }

  private finalizeVoting(code: string) {
    const room = this.rooms.get(code);
    if (!room || !room.voting) return;

    if (room.votingTimer) {
      clearTimeout(room.votingTimer);
      room.votingTimer = undefined;
    }

    const tallies = this.computeVoteTallies(room.voting.voterChoices);
    const maxVotes = Math.max(...Object.values(tallies));
    if (maxVotes > 0) {
      const leaders = (Object.keys(tallies) as GameId[]).filter(
        (id) => tallies[id] === maxVotes,
      );
      room.selectedGameId =
        leaders[Math.floor(Math.random() * leaders.length)];
    }

    room.voting = undefined;
    room.phase = 'lobby';
    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room);
  }

  startGame(hostSocketId: string): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room) return false;
    if (room.phase === 'countdown' || room.phase === 'playing') return false;

    const meta = GAMES_BY_ID[room.selectedGameId];
    if (room.players.length < meta.minPlayers) return false;

    this.clearTimers(room);
    room.voting = undefined;
    room.paused = false;
    room.pauseReason = undefined;
    room.phase = 'countdown';
    room.roundNumber += 1;
    room.countdownEndsAt = Date.now() + COUNTDOWN_MS;
    room.lastActivityAt = Date.now();

    room.countdownTimer = setTimeout(() => {
      const current = this.rooms.get(room.code);
      if (!current || current.phase !== 'countdown') return;
      current.phase = 'playing';
      current.countdownEndsAt = undefined;
      current.lastActivityAt = Date.now();
      this.hooks.onRoomUpdated(current);
    }, COUNTDOWN_MS);

    this.hooks.onRoomUpdated(room);
    return true;
  }

  finishRound(hostSocketId: string, payload: FinishRoundPayload): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room) return false;
    if (room.phase !== 'playing' && room.phase !== 'countdown') return false;

    this.clearTimers(room);
    room.paused = false;
    room.pauseReason = undefined;

    for (const player of room.players) {
      const entry = payload.scores[player.id];
      const earned = entry ? Math.max(0, Math.round(entry.points)) : 0;
      player.lastRoundScore = earned;
      player.score += earned;
    }

    const sorted = [...room.players].sort((a, b) => {
      if (b.lastRoundScore !== a.lastRoundScore) {
        return b.lastRoundScore - a.lastRoundScore;
      }
      return b.score - a.score;
    });

    const entries: RoundResultEntry[] = sorted.map((p, index) => ({
      playerId: p.id,
      name: p.name,
      color: p.color,
      accessory: p.accessory,
      isBot: p.isBot,
      roundPoints: p.lastRoundScore,
      totalScore: p.score,
      rank: index + 1,
      badge: payload.scores[p.id]?.badge,
    }));

    room.lastResults = {
      gameId: payload.gameId,
      headline: payload.headline,
      entries,
    };
    room.phase = 'results';
    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room);
    return true;
  }

  returnToLobby(hostSocketId: string): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room) return false;
    this.clearTimers(room);
    room.phase = 'lobby';
    room.paused = false;
    room.pauseReason = undefined;
    room.voting = undefined;
    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room);
    return true;
  }

  setPaused(hostSocketId: string, paused: boolean, reason?: string): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room || room.phase !== 'playing') return false;
    room.paused = paused;
    room.pauseReason = paused ? reason || 'Paused by host' : undefined;
    room.lastActivityAt = Date.now();
    this.hooks.onRoomUpdated(room);
    return true;
  }

  closeRoomByHost(hostSocketId: string): boolean {
    const room = this.getHostRoom(hostSocketId);
    if (!room) return false;
    this.destroyRoom(room.code, 'The host closed the room.');
    return true;
  }

  leavePlayerExplicit(socketId: string): void {
    const binding = this.socketToRoom.get(socketId);
    if (!binding || binding.role !== 'player' || !binding.playerId) return;
    const room = this.rooms.get(binding.code);
    this.socketToRoom.delete(socketId);
    if (!room) return;

    const idx = room.players.findIndex((p) => p.id === binding.playerId);
    if (idx !== -1) {
      room.players.splice(idx, 1);
      room.lastActivityAt = Date.now();
      this.hooks.onRoomUpdated(room);
    }
  }

  handleDisconnect(socketId: string): void {
    const binding = this.socketToRoom.get(socketId);
    if (!binding) return;
    this.socketToRoom.delete(socketId);

    const room = this.rooms.get(binding.code);
    if (!room) return;

    if (binding.role === 'host') {
      if (room.hostSocketId !== socketId) return;
      room.hostConnected = false;
      room.hostSocketId = null;
      if (room.phase === 'playing') {
        room.paused = true;
        room.pauseReason = 'Host reconnecting...';
      }
      this.hooks.onRoomUpdated(room);

      room.hostGraceTimer = setTimeout(() => {
        const current = this.rooms.get(room.code);
        if (current && !current.hostConnected) {
          this.destroyRoom(
            room.code,
            'The host disconnected and the room expired.',
          );
        }
      }, HOST_GRACE_MS);
      return;
    }

    // Player disconnect: keep their slot reserved so phone sleep/refresh auto-recovers
    const player = room.players.find((p) => p.id === binding.playerId);
    if (player && player.socketId === socketId) {
      player.connected = false;
      player.socketId = null;
      room.lastActivityAt = Date.now();
      this.hooks.onRoomUpdated(room);
    }
  }

  getHostRoom(hostSocketId: string): InternalRoom | undefined {
    const binding = this.socketToRoom.get(hostSocketId);
    if (!binding || binding.role !== 'host') return undefined;
    return this.rooms.get(binding.code);
  }

  private detachSocket(socketId: string) {
    if (this.socketToRoom.has(socketId)) {
      this.handleDisconnect(socketId);
    }
  }

  private clearTimers(room: InternalRoom) {
    if (room.countdownTimer) {
      clearTimeout(room.countdownTimer);
      room.countdownTimer = undefined;
    }
    if (room.votingTimer) {
      clearTimeout(room.votingTimer);
      room.votingTimer = undefined;
    }
  }

  private destroyRoom(code: string, reason: string) {
    const room = this.rooms.get(code);
    if (!room) return;
    this.clearTimers(room);
    if (room.hostGraceTimer) {
      clearTimeout(room.hostGraceTimer);
      room.hostGraceTimer = undefined;
    }
    if (room.hostSocketId) {
      this.socketToRoom.delete(room.hostSocketId);
    }
    for (const p of room.players) {
      if (p.socketId) {
        this.socketToRoom.delete(p.socketId);
      }
    }
    this.rooms.delete(code);
    this.hooks.onRoomClosed(code, reason);
  }

  private sweepIdleRooms() {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
        this.destroyRoom(room.code, 'Room expired due to inactivity.');
      }
    }
  }

  dispose() {
    clearInterval(this.cleanupInterval);
    for (const room of this.rooms.values()) {
      this.clearTimers(room);
      if (room.hostGraceTimer) clearTimeout(room.hostGraceTimer);
    }
    this.rooms.clear();
  }
}
