import type {
  DonkeyCardView,
  DonkeyPhase,
  FinishRoundPayload,
  Player,
  SantaiDonkeyInput,
  SantaiDonkeyPhoneState,
} from '@bilik-santai/shared';
import { buildDonkeyDeck, shuffleArray } from './donkeyDeck';

export interface DonkeySeatState {
  playerId: string;
  name: string;
  color: string;
  accessory: Player['accessory'];
  isBot: boolean;
  hand: DonkeyCardView[];
  escapedRank: number | null; // 1 = 1st Safe
  lastShuffleAt: number;
  pairsDiscarded: number;
}

export interface DiscardedPairRecord {
  id: string;
  animalId: string;
  name: string;
  playerId: string;
  playerName: string;
  cards: [DonkeyCardView, DonkeyCardView];
}

export type DonkeyVisualEvent =
  | { type: 'deal-complete' }
  | { type: 'opening-pair'; playerId: string; animalId: string; name: string }
  | { type: 'hover'; pickerId: string; victimId: string; cardIndex: number }
  | { type: 'shuffle'; playerId: string }
  | { type: 'nudge'; victimId: string; cardIndex: number | null }
  | {
      type: 'card-pull';
      pickerId: string;
      victimId: string;
      fromIndex: number;
      matched: boolean;
    }
  | {
      type: 'pair-slam';
      pickerId: string;
      animalId: string;
      name: string;
    }
  | { type: 'no-pair'; pickerId: string }
  | { type: 'player-safe'; playerId: string; rank: number }
  | { type: 'donkey-reveal'; loserId: string; loserName: string };

export interface DonkeyEngineState {
  phase: DonkeyPhase;
  seats: DonkeySeatState[];
  escapedOrder: string[];
  discardPairs: DiscardedPairRecord[];
  pickerId: string;
  victimId: string;
  hoverIndex: number;
  victimNudgedCardId: string | null;
  turnStartedAt: number;
  turnDurationMs: number;
  phaseEndsAt: number;
  pendingSlam: {
    pickerId: string;
    animalId: string;
    name: string;
    cards: [DonkeyCardView, DonkeyCardView];
    endsAt: number;
  } | null;
  secretDonkeyAlert: { playerId: string; expiresAt: number } | null;
  bannerText: string;
  subBannerText: string;
  donkeyLoserId: string | null;
  finished: boolean;
  // Bot scheduling timestamps
  botNextHoverAt: number;
  botHoversLeft: number;
  botPickAt: number;
  botVictimActed: boolean;
  botVictimActAt: number;
}

const TURN_DURATION_MS = 18_000;
const SLAM_DURATION_MS = 3_200;
const SHUFFLE_COOLDOWN_MS = 2_500;
const OPENING_CLEAR_MS = 1_500;
const REVEAL_FINALE_MS = 4_800;

function extractPairsFromHand(hand: DonkeyCardView[]): {
  remaining: DonkeyCardView[];
  pairs: [DonkeyCardView, DonkeyCardView][];
} {
  const byAnimal = new Map<string, DonkeyCardView[]>();
  const remaining: DonkeyCardView[] = [];
  const pairs: [DonkeyCardView, DonkeyCardView][] = [];

  for (const card of hand) {
    if (card.isDonkey) {
      remaining.push(card);
      continue;
    }
    const list = byAnimal.get(card.animalId);
    if (list && list.length > 0) {
      const partner = list.pop()!;
      pairs.push([partner, card]);
    } else {
      byAnimal.set(card.animalId, [card]);
    }
  }

  for (const leftover of byAnimal.values()) {
    for (const c of leftover) remaining.push(c);
  }

  return { remaining: shuffleArray(remaining), pairs };
}

export function getActiveSeats(state: DonkeyEngineState): DonkeySeatState[] {
  return state.seats.filter((s) => s.hand.length > 0 && s.escapedRank === null);
}

function getNextActiveSeatAfter(
  state: DonkeyEngineState,
  fromPlayerId: string,
): DonkeySeatState | null {
  const n = state.seats.length;
  const startIdx = state.seats.findIndex((s) => s.playerId === fromPlayerId);
  if (startIdx < 0) return getActiveSeats(state)[0] ?? null;

  for (let offset = 1; offset <= n; offset++) {
    const candidate = state.seats[(startIdx + offset) % n];
    if (candidate.hand.length > 0 && candidate.escapedRank === null) {
      return candidate;
    }
  }
  return null;
}

export function getVictimNudgedIndex(state: DonkeyEngineState): number | null {
  if (!state.victimNudgedCardId) return null;
  const victim = state.seats.find((s) => s.playerId === state.victimId);
  if (!victim) return null;
  const idx = victim.hand.findIndex((c) => c.id === state.victimNudgedCardId);
  return idx >= 0 ? idx : null;
}

export class DonkeyEngine {
  state: DonkeyEngineState;
  private onEvent: (ev: DonkeyVisualEvent) => void;
  private onFinish: (payload: FinishRoundPayload) => void;
  private openingPairsQueue: {
    playerId: string;
    animalId: string;
    name: string;
    cards: [DonkeyCardView, DonkeyCardView];
  }[] = [];
  private nextOpeningEmitAt = 0;

  constructor(
    players: Player[],
    onEvent: (ev: DonkeyVisualEvent) => void,
    onFinish: (payload: FinishRoundPayload) => void,
  ) {
    this.onEvent = onEvent;
    this.onFinish = onFinish;

    const now = Date.now();
    const deck = buildDonkeyDeck(players.length);

    const seats: DonkeySeatState[] = players.map((p) => ({
      playerId: p.id,
      name: p.name,
      color: p.color,
      accessory: p.accessory,
      isBot: p.isBot,
      hand: [],
      escapedRank: null,
      lastShuffleAt: 0,
      pairsDiscarded: 0,
    }));

    // Deal evenly clockwise
    deck.forEach((card, i) => {
      seats[i % seats.length].hand.push(card);
    });

    // Queue opening pairs to clear in a snappy cascade
    for (const seat of seats) {
      const { remaining, pairs } = extractPairsFromHand(seat.hand);
      seat.hand = remaining;
      seat.pairsDiscarded += pairs.length;
      for (const pair of pairs) {
        this.openingPairsQueue.push({
          playerId: seat.playerId,
          animalId: pair[0].animalId,
          name: pair[0].name,
          cards: pair,
        });
      }
    }

    const escapedOrder: string[] = [];
    for (const seat of seats) {
      if (seat.hand.length === 0) {
        escapedOrder.push(seat.playerId);
        seat.escapedRank = escapedOrder.length;
      }
    }

    this.state = {
      phase: 'opening-pairs',
      seats,
      escapedOrder,
      discardPairs: [],
      pickerId: seats[0]?.playerId ?? '',
      victimId: seats[1 % seats.length]?.playerId ?? '',
      hoverIndex: 0,
      victimNudgedCardId: null,
      turnStartedAt: now,
      turnDurationMs: TURN_DURATION_MS,
      phaseEndsAt: now + OPENING_CLEAR_MS,
      pendingSlam: null,
      secretDonkeyAlert: null,
      bannerText: 'Clearing Opening Pairs...',
      subBannerText: 'Watch closely — 1 lone DONKEY card is hiding!',
      donkeyLoserId: null,
      finished: false,
      botNextHoverAt: 0,
      botHoversLeft: 0,
      botPickAt: 0,
      botVictimActed: false,
      botVictimActAt: 0,
    };

    this.nextOpeningEmitAt = now + 180;
    this.onEvent({ type: 'deal-complete' });
  }

  private setupNextTurn(preferredPickerId?: string) {
    const now = Date.now();
    const active = getActiveSeats(this.state);

    if (active.length <= 1) {
      this.triggerDonkeyFinale(active[0] ?? this.state.seats[0]);
      return;
    }

    let picker: DonkeySeatState | null = null;
    if (preferredPickerId) {
      const pref = this.state.seats.find(
        (s) =>
          s.playerId === preferredPickerId &&
          s.hand.length > 0 &&
          s.escapedRank === null,
      );
      picker = pref ?? getNextActiveSeatAfter(this.state, preferredPickerId);
    } else {
      picker = active[Math.floor(Math.random() * active.length)];
    }

    if (!picker) {
      this.triggerDonkeyFinale(active[0]);
      return;
    }

    const victim = getNextActiveSeatAfter(this.state, picker.playerId);
    if (!victim || victim.playerId === picker.playerId) {
      this.triggerDonkeyFinale(picker);
      return;
    }

    this.state.phase = 'picking';
    this.state.pickerId = picker.playerId;
    this.state.victimId = victim.playerId;
    this.state.hoverIndex = Math.floor(victim.hand.length / 2);
    this.state.victimNudgedCardId = null;
    this.state.turnStartedAt = now;
    this.state.turnDurationMs = TURN_DURATION_MS;
    this.state.phaseEndsAt = now + TURN_DURATION_MS;
    this.state.pendingSlam = null;
    this.state.bannerText = `${picker.name} picks from ${victim.name}`;
    this.state.subBannerText = `${victim.name} can SHUFFLE or BAIT a card!`;

    // Schedule Bot behaviors
    this.state.botVictimActed = false;
    this.state.botVictimActAt = now + 550 + Math.random() * 550;

    if (picker.isBot) {
      const sweeps = victim.hand.length > 1 ? 2 + Math.floor(Math.random() * 2) : 1;
      this.state.botHoversLeft = sweeps;
      this.state.botNextHoverAt = now + 750;
      this.state.botPickAt = now + 750 + sweeps * 620 + 420;
    } else {
      this.state.botHoversLeft = 0;
      this.state.botNextHoverAt = 0;
      this.state.botPickAt = 0;
    }
  }

  private triggerDonkeyFinale(loser: DonkeySeatState) {
    if (this.state.phase === 'reveal-donkey') return;
    const now = Date.now();
    this.state.phase = 'reveal-donkey';
    this.state.donkeyLoserId = loser.playerId;
    this.state.pendingSlam = null;
    this.state.victimNudgedCardId = null;
    this.state.phaseEndsAt = now + REVEAL_FINALE_MS;
    this.state.bannerText = `🫏 ${loser.name} IS THE DONKEY!`;
    this.state.subBannerText = 'HEE-HAW!! Stuck holding the Donkey card!';

    this.onEvent({
      type: 'donkey-reveal',
      loserId: loser.playerId,
      loserName: loser.name,
    });
  }

  private markEscapedIfEmpty(seat: DonkeySeatState) {
    if (seat.hand.length === 0 && seat.escapedRank === null) {
      this.state.escapedOrder.push(seat.playerId);
      seat.escapedRank = this.state.escapedOrder.length;
      this.onEvent({
        type: 'player-safe',
        playerId: seat.playerId,
        rank: seat.escapedRank,
      });
    }
  }

  handleInput(playerId: string, input: SantaiDonkeyInput) {
    if (this.state.finished || this.state.phase === 'reveal-donkey') return;
    const now = Date.now();

    if (input.action === 'shuffle') {
      const seat = this.state.seats.find((s) => s.playerId === playerId);
      if (!seat || seat.hand.length < 2 || seat.escapedRank !== null) return;
      if (now - seat.lastShuffleAt < SHUFFLE_COOLDOWN_MS) return;

      seat.hand = shuffleArray(seat.hand);
      seat.lastShuffleAt = now;
      if (playerId === this.state.victimId) {
        this.state.victimNudgedCardId = null;
        this.state.hoverIndex = Math.min(
          this.state.hoverIndex,
          Math.max(0, seat.hand.length - 1),
        );
      }
      this.onEvent({ type: 'shuffle', playerId });
      return;
    }

    if (input.action === 'nudge') {
      if (this.state.phase !== 'picking' || playerId !== this.state.victimId) {
        return;
      }
      const victim = this.state.seats.find((s) => s.playerId === playerId);
      if (!victim) return;
      if (input.cardId === null || this.state.victimNudgedCardId === input.cardId) {
        this.state.victimNudgedCardId = null;
        this.onEvent({ type: 'nudge', victimId: playerId, cardIndex: null });
      } else {
        const idx = victim.hand.findIndex((c) => c.id === input.cardId);
        if (idx >= 0) {
          this.state.victimNudgedCardId = input.cardId;
          this.onEvent({ type: 'nudge', victimId: playerId, cardIndex: idx });
        }
      }
      return;
    }

    if (input.action === 'hover') {
      if (this.state.phase !== 'picking' || playerId !== this.state.pickerId) {
        return;
      }
      const victim = this.state.seats.find(
        (s) => s.playerId === this.state.victimId,
      );
      if (!victim || victim.hand.length === 0) return;
      const clamped = Math.max(
        0,
        Math.min(victim.hand.length - 1, Math.floor(input.cardIndex)),
      );
      if (clamped !== this.state.hoverIndex) {
        this.state.hoverIndex = clamped;
        this.onEvent({
          type: 'hover',
          pickerId: playerId,
          victimId: victim.playerId,
          cardIndex: clamped,
        });
      }
      return;
    }

    if (input.action === 'pick') {
      if (this.state.phase !== 'picking' || playerId !== this.state.pickerId) {
        return;
      }
      this.commitPick(input.cardIndex);
      return;
    }

    if (input.action === 'slam-pair') {
      if (
        this.state.phase !== 'slam-pair' ||
        !this.state.pendingSlam ||
        playerId !== this.state.pendingSlam.pickerId
      ) {
        return;
      }
      this.commitSlamPair();
    }
  }

  private commitPick(requestedIndex: number) {
    const now = Date.now();
    const picker = this.state.seats.find(
      (s) => s.playerId === this.state.pickerId,
    );
    const victim = this.state.seats.find(
      (s) => s.playerId === this.state.victimId,
    );
    if (!picker || !victim || victim.hand.length === 0) {
      this.setupNextTurn();
      return;
    }

    const idx = Math.max(
      0,
      Math.min(victim.hand.length - 1, Math.floor(requestedIndex)),
    );
    const [drawn] = victim.hand.splice(idx, 1);
    this.state.victimNudgedCardId = null;

    // Check if victim just escaped SAFE by having their final card taken!
    this.markEscapedIfEmpty(victim);

    // Check if drawn card matches an existing card in picker's hand
    const partnerIdx = drawn.isDonkey
      ? -1
      : picker.hand.findIndex(
          (c) => !c.isDonkey && c.animalId === drawn.animalId,
        );

    this.onEvent({
      type: 'card-pull',
      pickerId: picker.playerId,
      victimId: victim.playerId,
      fromIndex: idx,
      matched: partnerIdx >= 0,
    });

    if (partnerIdx >= 0) {
      const partner = picker.hand[partnerIdx];
      picker.hand.push(drawn);
      this.state.phase = 'slam-pair';
      const slamMs = picker.isBot ? 820 : SLAM_DURATION_MS;
      this.state.pendingSlam = {
        pickerId: picker.playerId,
        animalId: drawn.animalId,
        name: drawn.name,
        cards: [partner, drawn],
        endsAt: now + slamMs,
      };
      this.state.phaseEndsAt = now + slamMs;
      this.state.bannerText = `✨ ${picker.name} FOUND A PAIR!`;
      this.state.subBannerText = `${drawn.name} — SLAM IT ON THE TABLE!`;
      return;
    }

    // No match — insert card at a slightly randomized position so observers can't track exact slot
    const insertPos = Math.floor(Math.random() * (picker.hand.length + 1));
    picker.hand.splice(insertPos, 0, drawn);

    if (drawn.isDonkey) {
      this.state.secretDonkeyAlert = {
        playerId: picker.playerId,
        expiresAt: now + 3800,
      };
    }

    this.onEvent({ type: 'no-pair', pickerId: picker.playerId });
    this.state.bannerText = `No Pair for ${picker.name}...`;
    this.state.subBannerText = 'Poker face! Next player up...';

    // Advance turn to the next active player clockwise after picker
    const active = getActiveSeats(this.state);
    if (active.length <= 1) {
      this.triggerDonkeyFinale(active[0] ?? picker);
      return;
    }
    const nextPicker = getNextActiveSeatAfter(this.state, picker.playerId);
    this.setupNextTurn(nextPicker?.playerId);
  }

  private commitSlamPair() {
    const pending = this.state.pendingSlam;
    if (!pending) return;

    const picker = this.state.seats.find(
      (s) => s.playerId === pending.pickerId,
    );
    this.state.pendingSlam = null;

    if (picker) {
      const idsToRemove = new Set(pending.cards.map((c) => c.id));
      picker.hand = picker.hand.filter((c) => !idsToRemove.has(c.id));
      picker.pairsDiscarded += 1;

      this.state.discardPairs.push({
        id: `pair-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        animalId: pending.animalId,
        name: pending.name,
        playerId: picker.playerId,
        playerName: picker.name,
        cards: pending.cards,
      });

      this.onEvent({
        type: 'pair-slam',
        pickerId: picker.playerId,
        animalId: pending.animalId,
        name: pending.name,
      });

      this.markEscapedIfEmpty(picker);

      const active = getActiveSeats(this.state);
      if (active.length <= 1) {
        this.triggerDonkeyFinale(active[0] ?? picker);
        return;
      }

      const nextPicker = getNextActiveSeatAfter(this.state, picker.playerId);
      this.setupNextTurn(nextPicker?.playerId);
    } else {
      this.setupNextTurn();
    }
  }

  tick(now: number) {
    if (this.state.finished) return;

    // Expire private donkey alert
    if (
      this.state.secretDonkeyAlert &&
      now >= this.state.secretDonkeyAlert.expiresAt
    ) {
      this.state.secretDonkeyAlert = null;
    }

    if (this.state.phase === 'opening-pairs') {
      if (this.openingPairsQueue.length > 0 && now >= this.nextOpeningEmitAt) {
        const nextPair = this.openingPairsQueue.shift()!;
        const seat = this.state.seats.find(
          (s) => s.playerId === nextPair.playerId,
        );
        this.state.discardPairs.push({
          id: `open-${this.state.discardPairs.length}`,
          animalId: nextPair.animalId,
          name: nextPair.name,
          playerId: nextPair.playerId,
          playerName: seat?.name ?? '',
          cards: nextPair.cards,
        });
        this.onEvent({
          type: 'opening-pair',
          playerId: nextPair.playerId,
          animalId: nextPair.animalId,
          name: nextPair.name,
        });
        this.nextOpeningEmitAt = now + 110;
      }

      if (this.openingPairsQueue.length === 0 && now >= this.state.phaseEndsAt) {
        this.setupNextTurn();
      }
      return;
    }

    if (this.state.phase === 'slam-pair') {
      if (this.state.pendingSlam && now >= this.state.pendingSlam.endsAt) {
        this.commitSlamPair();
      }
      return;
    }

    if (this.state.phase === 'reveal-donkey') {
      if (now >= this.state.phaseEndsAt) {
        this.finishRound();
      }
      return;
    }

    if (this.state.phase === 'picking') {
      const victim = this.state.seats.find(
        (s) => s.playerId === this.state.victimId,
      );
      const picker = this.state.seats.find(
        (s) => s.playerId === this.state.pickerId,
      );

      // Bot Victim mind-games (shuffle + cheeky bait/nudge!)
      if (
        victim &&
        victim.isBot &&
        !this.state.botVictimActed &&
        now >= this.state.botVictimActAt
      ) {
        this.state.botVictimActed = true;
        if (victim.hand.length >= 2) {
          if (Math.random() < 0.45) {
            this.handleInput(victim.playerId, {
              gameId: 'santai-donkey',
              action: 'shuffle',
            });
          }
          if (Math.random() < 0.58) {
            const donkeyCard = victim.hand.find((c) => c.isDonkey);
            const target =
              donkeyCard && Math.random() < 0.55
                ? donkeyCard
                : victim.hand[Math.floor(Math.random() * victim.hand.length)];
            this.handleInput(victim.playerId, {
              gameId: 'santai-donkey',
              action: 'nudge',
              cardId: target.id,
            });
          }
        }
      }

      // Bot Picker live hover sweep + pick!
      if (picker && picker.isBot && victim && victim.hand.length > 0) {
        if (
          this.state.botHoversLeft > 0 &&
          now >= this.state.botNextHoverAt
        ) {
          this.state.botHoversLeft -= 1;
          this.state.botNextHoverAt = now + 560;
          let nextIdx = Math.floor(Math.random() * victim.hand.length);
          if (victim.hand.length > 1 && nextIdx === this.state.hoverIndex) {
            nextIdx = (nextIdx + 1) % victim.hand.length;
          }
          this.handleInput(picker.playerId, {
            gameId: 'santai-donkey',
            action: 'hover',
            cardIndex: nextIdx,
          });
        } else if (this.state.botPickAt > 0 && now >= this.state.botPickAt) {
          // React playfully to nudges: 35% falls for bait, 65% picks current hover or avoids bait
          const nudgedIdx = getVictimNudgedIndex(this.state);
          let chosen = this.state.hoverIndex;
          if (nudgedIdx !== null && victim.hand.length > 1) {
            if (Math.random() < 0.35) {
              chosen = nudgedIdx;
            } else if (chosen === nudgedIdx) {
              chosen = (nudgedIdx + 1) % victim.hand.length;
            }
          }
          this.commitPick(chosen);
          return;
        }
      }

      // Turn timeout auto-pick for stalled human player
      if (now >= this.state.phaseEndsAt) {
        this.commitPick(this.state.hoverIndex);
      }
    }
  }

  private finishRound() {
    if (this.state.finished) return;
    this.state.finished = true;

    const total = this.state.seats.length;
    const scores: Record<string, { points: number; badge?: string }> = {};
    const loser = this.state.seats.find(
      (s) => s.playerId === this.state.donkeyLoserId,
    );

    for (const seat of this.state.seats) {
      if (seat.playerId === this.state.donkeyLoserId) {
        scores[seat.playerId] = {
          points: 100,
          badge: '🫏 THE DONKEY',
        };
      } else {
        const rank = seat.escapedRank ?? total - 1;
        const pts = Math.max(300, 1000 - (rank - 1) * 140);
        scores[seat.playerId] = {
          points: pts,
          badge:
            rank === 1
              ? '🥇 1st Safe!'
              : rank === 2
                ? '🥈 2nd Safe'
                : `✅ Safe #${rank}`,
        };
      }
    }

    this.onFinish({
      gameId: 'santai-donkey',
      headline: loser
        ? `🫏 ${loser.name} got stuck with THE DONKEY!`
        : 'Santai Donkey Complete!',
      scores,
    });
  }

  buildPhoneState(playerId: string, now: number): SantaiDonkeyPhoneState {
    const seat = this.state.seats.find((s) => s.playerId === playerId);
    const picker = this.state.seats.find(
      (s) => s.playerId === this.state.pickerId,
    );
    const victim = this.state.seats.find(
      (s) => s.playerId === this.state.victimId,
    );
    const activeRemaining = getActiveSeats(this.state).length;

    let role: SantaiDonkeyPhoneState['role'] = 'waiting';
    if (this.state.donkeyLoserId === playerId) {
      role = 'donkey-loser';
    } else if (seat?.escapedRank !== null && seat?.escapedRank !== undefined) {
      role = 'safe';
    } else if (
      (this.state.phase === 'picking' || this.state.phase === 'slam-pair') &&
      this.state.pickerId === playerId
    ) {
      role = 'picker';
    } else if (
      this.state.phase === 'picking' &&
      this.state.victimId === playerId
    ) {
      role = 'victim';
    }

    const pendingSlamPair =
      this.state.pendingSlam && this.state.pendingSlam.pickerId === playerId
        ? {
            animalId: this.state.pendingSlam.animalId,
            name: this.state.pendingSlam.name,
            cards: this.state.pendingSlam.cards,
            secondsLeft: Math.max(
              0,
              Math.ceil((this.state.pendingSlam.endsAt - now) / 1000),
            ),
          }
        : null;

    const secretDonkeyAlert =
      this.state.secretDonkeyAlert?.playerId === playerId &&
      now < this.state.secretDonkeyAlert.expiresAt;

    const shuffleCooldownMs = seat
      ? Math.max(0, SHUFFLE_COOLDOWN_MS - (now - seat.lastShuffleAt))
      : 0;

    return {
      gameId: 'santai-donkey',
      phase: this.state.phase,
      role,
      hand: seat?.hand ?? [],
      escapedRank: seat?.escapedRank ?? null,
      totalPlayers: this.state.seats.length,
      activeRemaining,
      pickerId: this.state.pickerId,
      pickerName: picker?.name ?? '',
      victimId: this.state.victimId,
      victimName: victim?.name ?? '',
      victimCardCount: victim?.hand.length ?? 0,
      victimNudgedIndex: getVictimNudgedIndex(this.state),
      hoverIndex: this.state.hoverIndex,
      turnSecondsLeft: Math.max(
        0,
        Math.ceil((this.state.phaseEndsAt - now) / 1000),
      ),
      shuffleCooldownMs,
      pendingSlamPair,
      secretDonkeyAlert,
    };
  }
}
