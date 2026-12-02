import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import * as THREE from 'three';
import type {
  AccessoryId,
  PlayingCard,
  PlayingRank,
  SantaiBsInput,
} from '@bilik-santai/shared';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import {
  RANK_ORDER,
  createBsCardBackTexture,
  createPlayingCardFaceTexture,
  createShuffled52Deck,
  sortPlayingHand,
} from './deck52';

interface BsSeat {
  id: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  hand: PlayingCard[];
  successfulBluffs: number;
  bsCatches: number;
  x: number;
  z: number;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  fanGroup: THREE.Group;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
}

interface FlyingCard {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  duration: number;
  spinY: number;
  onDone?: () => void;
}

interface FlipCard {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  progress: number;
}

const TURN_SEC = 16;
const CHALLENGE_SEC = 5;
const REVEAL_SEC = 3.2;
const TABLE_RADIUS = 5.6;
const SEAT_RADIUS = 7.4;

function drawSeatLabel(
  canvas: HTMLCanvasElement,
  name: string,
  count: number,
  isTurn: boolean,
  isAccused: boolean,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = isAccused ? '#FFD84D' : isTurn ? '#B8F83B' : '#FFFFFF';
  ctx.strokeStyle = '#141413';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(10, 10, 280, 68, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#141413';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${name.slice(0, 10)} · 🃏 ${count}`, 150, 45);
}

function buildSeatAvatar(color: string, accessory: AccessoryId): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.45, 0.5, 6, 14),
    new THREE.MeshStandardMaterial({ color, roughness: 0.35 }),
  );
  body.position.y = 0.72;
  body.castShadow = true;
  g.add(body);

  const eyeGeo = new THREE.SphereGeometry(0.085, 8, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#141413' });
  const lEye = new THREE.Mesh(eyeGeo, eyeMat);
  lEye.position.set(-0.16, 0.88, 0.4);
  const rEye = new THREE.Mesh(eyeGeo, eyeMat);
  rEye.position.set(0.16, 0.88, 0.4);
  g.add(lEye, rEye);

  if (accessory === 'crown') {
    const c = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.24, 0.26, 6),
      new THREE.MeshStandardMaterial({ color: '#FFD84D', roughness: 0.25, metalness: 0.3 }),
    );
    c.position.y = 1.36;
    g.add(c);
  } else if (accessory === 'cap') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.4 }),
    );
    dome.position.y = 1.02;
    const brim = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.08, 0.46),
      new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.4 }),
    );
    brim.position.set(0, 1.04, 0.34);
    g.add(dome, brim);
  } else if (accessory === 'glasses') {
    const sh = new THREE.Mesh(
      new THREE.BoxGeometry(0.64, 0.17, 0.12),
      new THREE.MeshStandardMaterial({ color: '#141413', roughness: 0.2 }),
    );
    sh.position.set(0, 0.88, 0.42);
    g.add(sh);
  } else if (accessory === 'headband') {
    const b = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.065, 8, 18),
      new THREE.MeshStandardMaterial({ color: '#FF5D5D', roughness: 0.4 }),
    );
    b.rotation.x = Math.PI / 2;
    b.position.y = 1.04;
    g.add(b);
  } else if (accessory === 'peci') {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.37, 0.34, 14),
      new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.6 }),
    );
    p.position.y = 1.32;
    g.add(p);
  } else if (accessory === 'helmet') {
    const h = new THREE.Mesh(
      new THREE.SphereGeometry(0.48, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: '#84CC16', roughness: 0.35 }),
    );
    h.position.y = 1.0;
    g.add(h);
  }
  return g;
}

export function SantaiBsHost({
  room,
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(room.paused);
  pausedRef.current = room.paused;

  const [hud, setHud] = useState({
    phase: 'playing' as 'playing' | 'challenge' | 'reveal',
    activePlayerName: room.players[0]?.name ?? '',
    targetRank: 'A' as PlayingRank,
    pileCount: 0,
    secondsLeft: TURN_SEC,
    callout: null as { id: number; text: string; bg: string } | null,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 1040;
    const height = container.clientHeight || 600;

    // 1. Setup Three.js 3D Velvet Bluff Table
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0F172A');
    scene.fog = new THREE.FogExp2('#0F172A', 0.013);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    camera.position.set(0, 13.4, 13.8);
    camera.lookAt(0, 0.5, 0.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight('#F5F3FF', '#1E1B4B', 1.05);
    scene.add(hemi);

    const spot = new THREE.DirectionalLight('#FFFFFF', 1.3);
    spot.position.set(7, 18, 9);
    spot.castShadow = true;
    spot.shadow.mapSize.width = 1024;
    spot.shadow.mapSize.height = 1024;
    const dCam = 12;
    spot.shadow.camera.left = -dCam;
    spot.shadow.camera.right = dCam;
    spot.shadow.camera.top = dCam;
    spot.shadow.camera.bottom = -dCam;
    scene.add(spot);

    const moodLight = new THREE.PointLight('#A855F7', 5.5, 22);
    moodLight.position.set(0, 5.0, 0);
    scene.add(moodLight);

    // Velvet Purple Casino Table
    const tableFelt = new THREE.Mesh(
      new THREE.CylinderGeometry(TABLE_RADIUS, TABLE_RADIUS * 1.03, 0.7, 48),
      new THREE.MeshStandardMaterial({ color: '#4C1D95', roughness: 0.78 }),
    );
    tableFelt.position.y = -0.35;
    tableFelt.receiveShadow = true;
    scene.add(tableFelt);

    const tableRim = new THREE.Mesh(
      new THREE.TorusGeometry(TABLE_RADIUS + 0.12, 0.34, 14, 56),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.46 }),
    );
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.y = 0.02;
    tableRim.castShadow = true;
    tableRim.receiveShadow = true;
    scene.add(tableRim);

    // Tension Ring around center pile (pulses red during CALL BS! window)
    const tensionRingMat = new THREE.MeshBasicMaterial({
      color: '#B8F83B',
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const tensionRing = new THREE.Mesh(
      new THREE.RingGeometry(2.35, 2.6, 48),
      tensionRingMat,
    );
    tensionRing.rotation.x = -Math.PI / 2;
    tensionRing.position.y = 0.05;
    scene.add(tensionRing);

    // Shared Card Geometry & Back Texture
    const cardGeo = new THREE.BoxGeometry(1.38, 0.04, 1.94);
    const smallCardGeo = new THREE.BoxGeometry(0.6, 0.03, 0.85);
    const cardBackTex = createBsCardBackTexture();
    const cardEdgeMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 });
    const cardBackMat = new THREE.MeshStandardMaterial({ map: cardBackTex, roughness: 0.35 });

    const centerPileGroup = new THREE.Group();
    scene.add(centerPileGroup);

    const flipRevealGroup = new THREE.Group();
    scene.add(flipRevealGroup);

    const makeFaceDownMesh = () => {
      const m = new THREE.Mesh(cardGeo, [
        cardEdgeMat,
        cardEdgeMat,
        cardBackMat,
        cardBackMat,
        cardEdgeMat,
        cardEdgeMat,
      ]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const rebuildCenterPileVisual = (count: number) => {
      while (centerPileGroup.children.length > 0) {
        centerPileGroup.remove(centerPileGroup.children[0]);
      }
      const visualCount = Math.min(count, 18);
      for (let i = 0; i < visualCount; i += 1) {
        const m = makeFaceDownMesh();
        m.position.set(
          Math.sin(i * 1.9) * 0.24,
          0.05 + i * 0.04,
          Math.cos(i * 2.3) * 0.24,
        );
        m.rotation.y = Math.sin(i * 3.1) * 0.5;
        centerPileGroup.add(m);
      }
    };

    const clearFlipReveal = () => {
      while (flipRevealGroup.children.length > 0) {
        const child = flipRevealGroup.children[0] as THREE.Mesh;
        flipRevealGroup.remove(child);
        if (Array.isArray(child.material)) {
          const faceMat = child.material[2] as THREE.MeshStandardMaterial;
          if (faceMat && faceMat !== cardBackMat) {
            faceMat.map?.dispose();
            faceMat.dispose();
          }
        }
      }
    };

    // 2. Deal Cards Evenly Across Players
    const deck = createShuffled52Deck();
    const total = room.players.length;
    // Full 52 cards for 4+ players; snappy 12 cards each for 2-3 players
    const cardsPerPlayer = total <= 3 ? 12 : Math.floor(52 / total);

    const seats: BsSeat[] = room.players.map((p, idx) => {
      const angle = Math.PI / 2 + (idx / Math.max(1, total)) * Math.PI * 2;
      const x = Math.cos(angle) * SEAT_RADIUS;
      const z = Math.sin(angle) * SEAT_RADIUS;

      const group = new THREE.Group();
      group.position.set(x, 0, z);
      group.lookAt(0, 0, 0);

      group.add(buildSeatAvatar(p.color, p.accessory));

      const ringMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 1.05, 28),
        new THREE.MeshBasicMaterial({
          color: '#B8F83B',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0,
        }),
      );
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.y = 0.04;
      group.add(ringMesh);

      const fanGroup = new THREE.Group();
      fanGroup.position.set(0, 0.72, 1.15);
      group.add(fanGroup);

      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 300;
      labelCanvas.height = 88;
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: labelTex, transparent: true }),
      );
      sprite.scale.set(2.7, 0.78, 1);
      sprite.position.set(0, 2.35, 0);
      group.add(sprite);

      scene.add(group);

      const dealt = sortPlayingHand(deck.splice(0, cardsPerPlayer));

      return {
        id: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        hand: dealt,
        successfulBluffs: 0,
        bsCatches: 0,
        x,
        z,
        group,
        ringMesh,
        fanGroup,
        labelCanvas,
        labelTex,
      };
    });

    // Distribute leftover cards for 4+ players
    if (total >= 4) {
      let extraIdx = 0;
      while (deck.length > 0) {
        seats[extraIdx % total].hand.push(deck.pop()!);
        extraIdx += 1;
      }
      seats.forEach((s) => {
        s.hand = sortPlayingHand(s.hand);
      });
    }

    // 3. Game State Machine
    let phase: 'playing' | 'challenge' | 'reveal' = 'playing';
    let currentIndex = 0;
    let rankIndex = 0; // Starts at 'A', cycles A -> 2 -> ... -> K -> A
    let centerPile: PlayingCard[] = [];
    let lastPlay: {
      playerIndex: number;
      playerId: string;
      playerName: string;
      rank: PlayingRank;
      cards: PlayingCard[];
    } | null = null;
    let deadline = Date.now() + TURN_SEC * 1000;
    let botActTimer = 1.2;
    let botChallengePlannedAt: number | null = null;
    let botChallengerIndex: number | null = null;
    let revealBannerText = '';
    let finished = false;
    let calloutId = 1;
    let calloutBanner: { id: number; text: string; bg: string } | null = null;
    let calloutTimer: ReturnType<typeof setTimeout> | null = null;
    const flyingCards: FlyingCard[] = [];
    const flipCards: FlipCard[] = [];

    const showCallout = (text: string, bg = '#FFD84D', ms = 2500) => {
      calloutBanner = { id: calloutId++, text, bg };
      if (calloutTimer) clearTimeout(calloutTimer);
      calloutTimer = setTimeout(() => {
        calloutBanner = null;
      }, ms);
    };

    const rebuildSeatFan = (seat: BsSeat) => {
      while (seat.fanGroup.children.length > 0) {
        seat.fanGroup.remove(seat.fanGroup.children[0]);
      }
      const vis = Math.min(seat.hand.length, 10);
      for (let i = 0; i < vis; i += 1) {
        const m = new THREE.Mesh(smallCardGeo, [
          cardEdgeMat,
          cardEdgeMat,
          cardBackMat,
          cardBackMat,
          cardEdgeMat,
          cardEdgeMat,
        ]);
        const frac = vis === 1 ? 0 : i / (vis - 1) - 0.5;
        m.position.set(frac * 1.45, Math.abs(frac) * -0.14, i * 0.02);
        m.rotation.x = Math.PI / 2 - 0.25;
        m.rotation.z = -frac * 0.52;
        seat.fanGroup.add(m);
      }
    };

    const refreshSeats = () => {
      seats.forEach((s, idx) => {
        const isTurn = phase === 'playing' && idx === currentIndex;
        const isAccused =
          (phase === 'challenge' || phase === 'reveal') &&
          lastPlay?.playerIndex === idx;
        drawSeatLabel(s.labelCanvas, s.name, s.hand.length, isTurn, isAccused);
        s.labelTex.needsUpdate = true;
        (s.ringMesh.material as THREE.MeshBasicMaterial).opacity =
          isTurn || isAccused ? 0.9 : 0;
        rebuildSeatFan(s);
      });
    };

    const spawnFly = (
      from: THREE.Vector3,
      to: THREE.Vector3,
      onDone?: () => void,
    ) => {
      const m = makeFaceDownMesh();
      m.position.copy(from);
      scene.add(m);
      flyingCards.push({
        mesh: m,
        start: from.clone(),
        end: to.clone(),
        progress: 0,
        duration: 0.34,
        spinY: (Math.random() > 0.5 ? 1 : -1) * Math.PI * 1.4,
        onDone,
      });
    };

    const syncPhones = (vibrateAll = false) => {
      const targetRank = RANK_ORDER[rankIndex];
      const remSec = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      const claimPayload = lastPlay
        ? {
            playerId: lastPlay.playerId,
            playerName: lastPlay.playerName,
            rank: lastPlay.rank,
            count: lastPlay.cards.length,
          }
        : null;

      seats.forEach((s, idx) => {
        if (s.isBot) return;
        const isMyTurn = phase === 'playing' && idx === currentIndex;
        const canCallBs =
          phase === 'challenge' &&
          Boolean(lastPlay && lastPlay.playerIndex !== idx);

        onSendPhoneState(
          {
            gameId: 'santai-bs',
            hand: s.hand,
            phase,
            isMyTurn,
            activePlayerName: seats[currentIndex].name,
            targetRank,
            pileCount: centerPile.length,
            lastClaim: claimPayload,
            canCallBs,
            secondsLeft: remSec,
            revealBanner: phase === 'reveal' ? revealBannerText : undefined,
            vibrate: vibrateAll || isMyTurn ? 32 : undefined,
          },
          s.id,
        );
      });
    };

    const finishGame = (winner: BsSeat) => {
      if (finished) return;
      finished = true;
      sfx.victory();
      showCallout(`🏆 ${winner.name} CLEARED THEIR HAND!`, '#B8F83B', 4000);

      const ranked = [...seats].sort((a, b) => a.hand.length - b.hand.length);
      const scores: Record<string, { points: number; badge?: string }> = {};
      ranked.forEach((s, idx) => {
        const base =
          s.id === winner.id ? 220 : Math.max(25, 130 - idx * 22);
        const bonus = s.bsCatches * 25 + s.successfulBluffs * 15;
        scores[s.id] = {
          points: base + bonus,
          badge:
            s.id === winner.id
              ? '🏆 Master Bluffer!'
              : s.bsCatches >= 2
                ? `🚨 ${s.bsCatches} BS Catches`
                : `${s.hand.length} cards left`,
        };
      });

      setTimeout(() => {
        onFinishRound({
          gameId: 'santai-bs',
          headline: `${winner.name} bluffed their way to victory!`,
          scores,
        });
      }, 1700);
    };

    const advanceToNextTurn = () => {
      clearFlipReveal();
      flipCards.length = 0;

      // Did the last player survive the challenge window with 0 cards?!
      if (lastPlay && seats[lastPlay.playerIndex].hand.length === 0) {
        finishGame(seats[lastPlay.playerIndex]);
        return;
      }

      // Credit successful bluff if nobody called BS on a bluff!
      if (
        lastPlay &&
        lastPlay.cards.some((c) => c.rank !== lastPlay!.rank)
      ) {
        seats[lastPlay.playerIndex].successfulBluffs += 1;
      }

      lastPlay = null;
      currentIndex = (currentIndex + 1) % seats.length;
      rankIndex = (rankIndex + 1) % RANK_ORDER.length;
      phase = 'playing';
      deadline = Date.now() + TURN_SEC * 1000;
      botActTimer = 1.0 + Math.random() * 0.9;
      botChallengePlannedAt = null;
      botChallengerIndex = null;

      refreshSeats();
      syncPhones();
    };

    const playCards = (seatIdx: number, cardIds: string[]) => {
      if (finished || phase !== 'playing' || seatIdx !== currentIndex) return;
      const seat = seats[seatIdx];
      const uniqueIds = Array.from(new Set(cardIds)).slice(0, 4);
      const chosen = uniqueIds
        .map((id) => seat.hand.find((c) => c.id === id))
        .filter((c): c is PlayingCard => Boolean(c));
      if (chosen.length === 0) return;

      const chosenSet = new Set(chosen.map((c) => c.id));
      seat.hand = seat.hand.filter((c) => !chosenSet.has(c.id));
      centerPile.push(...chosen);

      const claimedRank = RANK_ORDER[rankIndex];
      lastPlay = {
        playerIndex: seatIdx,
        playerId: seat.id,
        playerName: seat.name,
        rank: claimedRank,
        cards: chosen,
      };

      // Launch face-down 3D cards to center pile
      const fromPos = new THREE.Vector3(seat.x * 0.76, 1.15, seat.z * 0.76);
      chosen.forEach((_card, idx) => {
        spawnFly(
          fromPos,
          new THREE.Vector3(
            (Math.random() - 0.5) * 0.35,
            0.2 + idx * 0.06,
            (Math.random() - 0.5) * 0.35,
          ),
          idx === chosen.length - 1
            ? () => rebuildCenterPileVisual(centerPile.length)
            : undefined,
        );
      });

      sfx.dash();
      const goingOutNote = seat.hand.length === 0 ? ' (FINAL CARDS!!)' : '';
      showCallout(
        `${seat.name} claims: ${chosen.length}× ${claimedRank}${goingOutNote}`,
        '#FFD84D',
        CHALLENGE_SEC * 1000,
      );

      // Enter 5-second Challenge Window
      phase = 'challenge';
      deadline = Date.now() + CHALLENGE_SEC * 1000;
      botChallengePlannedAt = null;
      botChallengerIndex = null;

      // Smart card-counting Bot challenge evaluation
      for (let i = 0; i < seats.length; i += 1) {
        const bot = seats[i];
        if (!bot.isBot || i === seatIdx) continue;
        const botHasRank = bot.hand.filter((c) => c.rank === claimedRank).length;
        const impossible = chosen.length + botHasRank > 4;
        const finalPlay = seat.hand.length === 0;

        let prob = 0.08;
        if (impossible) prob = 0.92;
        else if (finalPlay) prob = 0.72;
        else if (chosen.length >= 3) prob = 0.58;
        else if (chosen.length === 2 && botHasRank >= 2) prob = 0.42;

        if (Math.random() < prob) {
          botChallengerIndex = i;
          botChallengePlannedAt =
            Date.now() + 950 + Math.random() * 2100;
          break;
        }
      }

      refreshSeats();
      syncPhones(true);
    };

    const resolveBsCall = (challengerIdx: number) => {
      if (finished || phase !== 'challenge' || !lastPlay) return;
      const challenger = seats[challengerIdx];
      const accused = seats[lastPlay.playerIndex];
      if (!challenger || !accused || challengerIdx === lastPlay.playerIndex) {
        return;
      }

      phase = 'reveal';
      botChallengePlannedAt = null;
      botChallengerIndex = null;
      deadline = Date.now() + REVEAL_SEC * 1000;

      const wasTruth = lastPlay.cards.every((c) => c.rank === lastPlay!.rank);
      const loser = wasTruth ? challenger : accused;

      if (!wasTruth) {
        challenger.bsCatches += 1;
        sfx.foul();
        revealBannerText = `💀 CAUGHT BLUFFING! ${accused.name} takes ${centerPile.length} cards!`;
        showCallout(revealBannerText, '#FF5D5D', REVEAL_SEC * 1000);
      } else {
        sfx.correct();
        revealBannerText = `✅ IT WAS TRUE! ${challenger.name} takes ${centerPile.length} cards!`;
        showCallout(revealBannerText, '#B8F83B', REVEAL_SEC * 1000);
      }

      // Dramatic 3D 180-degree Flip Reveal in mid-air!
      clearFlipReveal();
      flipCards.length = 0;
      const playedCards = lastPlay.cards;
      const spread = 1.65;
      playedCards.forEach((card, idx) => {
        const verdict = card.rank === lastPlay!.rank ? 'truth' : 'lie';
        const faceTex = createPlayingCardFaceTexture(card, verdict);
        const faceMat = new THREE.MeshStandardMaterial({
          map: faceTex,
          roughness: 0.3,
        });
        const m = new THREE.Mesh(cardGeo, [
          cardEdgeMat,
          cardEdgeMat,
          faceMat,
          cardBackMat,
          cardEdgeMat,
          cardEdgeMat,
        ]);
        const offsetX = (idx - (playedCards.length - 1) / 2) * spread;
        const startPos = new THREE.Vector3(0, 0.5, 0);
        const targetPos = new THREE.Vector3(offsetX, 3.6, 1.8);
        m.position.copy(startPos);
        m.rotation.x = Math.PI; // start face-down
        flipRevealGroup.add(m);
        flipCards.push({
          mesh: m,
          startPos,
          targetPos,
          progress: 0,
        });
      });

      // Give entire pile to loser
      const pileSnapshotCount = centerPile.length;
      loser.hand = sortPlayingHand([...loser.hand, ...centerPile]);
      centerPile = [];
      rebuildCenterPileVisual(0);

      // Animate burst of cards flying from center into loser's seat after short beat
      const loserSeatPos = new THREE.Vector3(loser.x * 0.78, 1.0, loser.z * 0.78);
      const flyBurstCount = Math.min(pileSnapshotCount, 6);
      for (let i = 0; i < flyBurstCount; i += 1) {
        spawnFly(new THREE.Vector3(0, 0.5, 0), loserSeatPos);
      }

      refreshSeats();
      syncPhones(true);
    };

    const runBotPlay = (seatIdx: number) => {
      const bot = seats[seatIdx];
      const targetRank = RANK_ORDER[rankIndex];
      const matching = bot.hand.filter((c) => c.rank === targetRank);

      if (matching.length > 0) {
        const ids = matching.map((c) => c.id);
        // 15% cheeky chance to sneak 1 bluff card alongside real cards
        if (ids.length < 3 && bot.hand.length > ids.length && Math.random() < 0.15) {
          const other = bot.hand.find((c) => c.rank !== targetRank);
          if (other) ids.push(other.id);
        }
        playCards(seatIdx, ids);
      } else {
        // Must bluff 1 (or occasionally 2) random cards
        const count = bot.hand.length >= 2 && Math.random() < 0.25 ? 2 : 1;
        const ids = bot.hand.slice(0, count).map((c) => c.id);
        playCards(seatIdx, ids);
      }
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'santai-bs' || finished) return;
      const bi = input as SantaiBsInput;
      const idx = seats.findIndex((s) => s.id === playerId);
      if (idx === -1) return;

      if (bi.action === 'play') {
        playCards(idx, bi.cardIds);
      } else if (bi.action === 'call-bs') {
        resolveBsCall(idx);
      }
    });

    refreshSeats();
    syncPhones();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1040;
      const h = container.clientHeight || 600;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let rafId = 0;
    let lastNow = performance.now();
    let lastHud = 0;
    let lastPhoneTick = 0;
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current && !finished) {
        elapsed += dt;
        const nowMs = Date.now();

        // Tension lighting & ring color
        if (phase === 'challenge') {
          const pulse = 0.5 + Math.sin(elapsed * 14) * 0.4;
          moodLight.color.set('#EF4444');
          tensionRingMat.color.set('#FF5D5D');
          tensionRingMat.opacity = pulse;
        } else if (phase === 'reveal') {
          moodLight.color.set('#FFD84D');
          tensionRingMat.color.set('#FFD84D');
          tensionRingMat.opacity = 0.85;
        } else {
          moodLight.color.set('#A855F7');
          tensionRingMat.color.set('#B8F83B');
          tensionRingMat.opacity = 0.45;
        }

        // Bob active player
        seats.forEach((s, idx) => {
          const active = phase === 'playing' && idx === currentIndex;
          s.group.position.y = active ? Math.abs(Math.sin(elapsed * 5)) * 0.25 : 0;
        });

        // Animate flying face-down cards
        for (let i = flyingCards.length - 1; i >= 0; i -= 1) {
          const fc = flyingCards[i];
          fc.progress += dt / fc.duration;
          const t = Math.min(1, fc.progress);
          fc.mesh.position.lerpVectors(fc.start, fc.end, t);
          fc.mesh.position.y += Math.sin(t * Math.PI) * 2.1;
          fc.mesh.rotation.y = fc.spinY * t;
          if (t >= 1) {
            scene.remove(fc.mesh);
            fc.onDone?.();
            flyingCards.splice(i, 1);
          }
        }

        // Animate dramatic 180-deg 3D flip reveal cards facing camera!
        for (const fl of flipCards) {
          fl.progress = Math.min(1, fl.progress + dt * 2.4);
          const ease = 1 - Math.pow(1 - fl.progress, 3);
          fl.mesh.position.lerpVectors(fl.startPos, fl.targetPos, ease);
          // Flip from PI (face-down) to 0.72 rad (tilted clearly toward camera!)
          fl.mesh.rotation.x = Math.PI * (1 - ease) + 0.72 * ease;
        }

        // Phase timers & Bot decisions
        if (phase === 'playing') {
          const activeSeat = seats[currentIndex];
          if (activeSeat.isBot) {
            botActTimer -= dt;
            if (botActTimer <= 0) {
              runBotPlay(currentIndex);
            }
          } else if (nowMs >= deadline) {
            // Auto-play 1 card if AFK
            const first = activeSeat.hand[0];
            if (first) playCards(currentIndex, [first.id]);
          }
        } else if (phase === 'challenge') {
          if (
            botChallengePlannedAt !== null &&
            botChallengerIndex !== null &&
            nowMs >= botChallengePlannedAt
          ) {
            resolveBsCall(botChallengerIndex);
          } else if (nowMs >= deadline) {
            advanceToNextTurn();
          }
        } else if (phase === 'reveal') {
          if (nowMs >= deadline) {
            advanceToNextTurn();
          }
        }

        camera.position.x = Math.sin(elapsed * 0.22) * 1.4;
        camera.lookAt(0, 0.7, 0.4);

        if (now - lastHud > 140) {
          lastHud = now;
          setHud({
            phase,
            activePlayerName: seats[currentIndex]?.name ?? '',
            targetRank: RANK_ORDER[rankIndex],
            pileCount: centerPile.length,
            secondsLeft: Math.max(0, Math.ceil((deadline - nowMs) / 1000)),
            callout: calloutBanner,
          });
        }

        if (now - lastPhoneTick > 950) {
          lastPhoneTick = now;
          syncPhones(false);
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (calloutTimer) clearTimeout(calloutTimer);
      ro.disconnect();
      unsub();
      clearFlipReveal();
      cardBackTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        } else if (obj instanceof THREE.Sprite) {
          obj.material.map?.dispose();
          obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [room.players, onFinishRound, onSendPhoneState, subscribeInputs]);

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col p-3 sm:p-4 select-none">
      {/* Top HUD */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="neo-pill px-3.5 py-1 bg-[#A855F7] text-white text-sm">
            🤥 Santai BS · 3D
          </span>
          <span className="neo-pill px-3.5 py-1 bg-[#B8F83B] text-[#141413] text-sm">
            Current Rank: {hud.targetRank}
          </span>
          <span className="neo-pill px-3.5 py-1 bg-white text-[#141413] text-sm">
            Pile: {hud.pileCount} {hud.pileCount === 1 ? 'card' : 'cards'}
          </span>
          <span
            className={`neo-pill px-3.5 py-1 text-sm font-display ${
              hud.phase === 'challenge'
                ? 'bg-[#FF5D5D] text-white animate-bounce'
                : 'bg-[#FFD84D] text-[#141413]'
            }`}
          >
            {hud.phase === 'challenge'
              ? `🚨 CALL BS? ${hud.secondsLeft}s`
              : hud.phase === 'reveal'
                ? '🃏 REVEALING!'
                : `${hud.activePlayerName} · ${hud.secondsLeft}s`}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              document.documentElement.requestFullscreen?.().catch(() => {})
            }
            className="neo-pill px-3 py-1 bg-white/15 text-white border-white/30 text-xs cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fullscreen
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            className="neo-pill px-3 py-1 bg-white text-[#141413] text-xs cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            End Early
          </button>
        </div>
      </div>

      {/* 3D WebGL Table Stage */}
      <div className="flex-1 flex items-center justify-center max-w-6xl w-full mx-auto">
        <div className="w-full aspect-[16/9] max-h-[82vh] rounded-3xl overflow-hidden border-4 border-white/85 shadow-2xl relative bg-[#0F172A]">
          <div ref={containerRef} className="w-full h-full" />

          {/* Action / Reveal Callout */}
          {hud.callout && (
            <div
              key={hud.callout.id}
              style={{ backgroundColor: hud.callout.bg }}
              className="absolute top-5 left-1/2 -translate-x-1/2 neo-pill px-6 py-2 text-[#141413] font-display text-xl sm:text-2xl shadow-[4px_4px_0_#141413] animate-pop pointer-events-none text-center"
            >
              {hud.callout.text}
            </div>
          )}

          {/* Bottom Rank Order Hint */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 neo-pill px-4 py-1 bg-white/95 text-[#141413] text-xs pointer-events-none">
            Auto Order: A → 2 → 3 → … → Q → K · Bluff or tell the truth!
          </div>

          {room.paused && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <div className="neo-card p-6 bg-[#FFD84D] text-center">
                <Pause className="w-10 h-10 mx-auto mb-2" />
                <div className="font-display text-3xl font-bold">Paused</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
