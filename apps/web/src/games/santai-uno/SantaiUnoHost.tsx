import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import * as THREE from 'three';
import type {
  AccessoryId,
  SantaiUnoInput,
  UnoCard,
  UnoColor,
} from '@bilik-santai/shared';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import {
  UNO_COLOR_HEX,
  UNO_COLORS,
  cardDisplaySymbol,
  cardPointValue,
  createCardBackTexture,
  createCardFaceTexture,
  createShuffledDeck,
  isCardPlayable,
  shuffleDeck,
} from './deck';

interface UnoSeat {
  id: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  hand: UnoCard[];
  calledUno: boolean;
  seatAngle: number;
  x: number;
  z: number;
  group: THREE.Group;
  ringMesh: THREE.Mesh;
  fanGroup: THREE.Group;
  labelSprite: THREE.Sprite;
  labelCanvas: HTMLCanvasElement;
  labelTex: THREE.CanvasTexture;
}

interface FlyingCard {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  progress: number;
  duration: number;
  spinY: number;
  onLand?: () => void;
}

const TURN_SECONDS = 16;
const TABLE_RADIUS = 5.6;
const SEAT_RADIUS = 7.4;

function drawSeatLabel(
  canvas: HTMLCanvasElement,
  name: string,
  count: number,
  isTurn: boolean,
  isUno: boolean,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = isUno ? '#FF5D5D' : isTurn ? '#B8F83B' : '#FFFFFF';
  ctx.strokeStyle = '#141413';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(10, 10, 280, 68, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isUno ? '#FFFFFF' : '#141413';
  ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const suffix = count === 1 ? '🔥 1' : `🃏 ${count}`;
  ctx.fillText(`${name.slice(0, 10)} · ${suffix}`, 150, 45);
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

export function SantaiUnoHost({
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
    activePlayerName: room.players[0]?.name ?? '',
    activeColor: 'red' as UnoColor,
    topCardLabel: '...',
    pendingDraw: 0,
    direction: 1 as 1 | -1,
    turnSeconds: TURN_SECONDS,
    callout: null as { id: number; text: string; bg: string } | null,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 1040;
    const height = container.clientHeight || 600;

    // 1. Setup Three.js 3D Tabletop Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0F172A');
    scene.fog = new THREE.FogExp2('#0F172A', 0.014);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    camera.position.set(0, 13.5, 13.8);
    camera.lookAt(0, 0.4, 0.4);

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

    // Lighting
    const hemi = new THREE.HemisphereLight('#FFFBEB', '#1E1B4B', 1.05);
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

    // Active color ambient table glow light
    const colorGlowLight = new THREE.PointLight('#EF4444', 5.5, 22);
    colorGlowLight.position.set(0, 4.8, 0);
    scene.add(colorGlowLight);

    // 3D Round Card Table
    const tableFelt = new THREE.Mesh(
      new THREE.CylinderGeometry(TABLE_RADIUS, TABLE_RADIUS * 1.03, 0.7, 48),
      new THREE.MeshStandardMaterial({ color: '#134E4A', roughness: 0.78 }),
    );
    tableFelt.position.y = -0.35;
    tableFelt.receiveShadow = true;
    scene.add(tableFelt);

    // Bold Wooden Outer Rim
    const tableRim = new THREE.Mesh(
      new THREE.TorusGeometry(TABLE_RADIUS + 0.12, 0.34, 14, 56),
      new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.48 }),
    );
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.y = 0.02;
    tableRim.castShadow = true;
    tableRim.receiveShadow = true;
    scene.add(tableRim);

    // Inner decorative felt circle
    const innerLine = new THREE.Mesh(
      new THREE.RingGeometry(3.2, 3.32, 48),
      new THREE.MeshBasicMaterial({
        color: '#FFFFFF',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
      }),
    );
    innerLine.rotation.x = -Math.PI / 2;
    innerLine.position.y = 0.02;
    scene.add(innerLine);

    // Rotating 3D Turn-Direction Ring (segmented neon arcs around table)
    const dirRingGroup = new THREE.Group();
    dirRingGroup.position.y = 0.16;
    const dirRingMat = new THREE.MeshBasicMaterial({
      color: '#EF4444',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 4; i += 1) {
      const arc = new THREE.Mesh(
        new THREE.RingGeometry(4.65, 4.92, 20, 1, (i * Math.PI) / 2, Math.PI * 0.32),
        dirRingMat,
      );
      arc.rotation.x = -Math.PI / 2;
      dirRingGroup.add(arc);
    }
    scene.add(dirRingGroup);

    // Shared Card Geometry & Back Texture
    const cardGeo = new THREE.BoxGeometry(1.38, 0.04, 1.94);
    const smallCardGeo = new THREE.BoxGeometry(0.62, 0.03, 0.88);
    const cardBackTex = createCardBackTexture();
    const cardEdgeMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.4 });
    const cardBackMat = new THREE.MeshStandardMaterial({ map: cardBackTex, roughness: 0.35 });

    // Center 3D Draw Pile (left of center)
    const drawPilePos = new THREE.Vector3(-1.35, 0.32, 0);
    const drawStack = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.52, 1.94),
      [cardEdgeMat, cardEdgeMat, cardBackMat, cardEdgeMat, cardEdgeMat, cardEdgeMat],
    );
    drawStack.position.set(drawPilePos.x, 0.26, drawPilePos.z);
    drawStack.castShadow = true;
    drawStack.receiveShadow = true;
    scene.add(drawStack);

    // Center 3D Discard Pile Container (right of center)
    const discardPos = new THREE.Vector3(1.2, 0.12, 0);
    const discardGroup = new THREE.Group();
    scene.add(discardGroup);

    const makeCardMesh = (
      card: UnoCard,
      overrideColor?: UnoColor,
      faceDown = false,
    ): THREE.Mesh => {
      const topMat = faceDown
        ? cardBackMat
        : new THREE.MeshStandardMaterial({
            map: createCardFaceTexture(card, overrideColor),
            roughness: 0.3,
          });
      const mesh = new THREE.Mesh(cardGeo, [
        cardEdgeMat,
        cardEdgeMat,
        topMat,
        cardBackMat,
        cardEdgeMat,
        cardEdgeMat,
      ]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    const pushCardToDiscardVisual = (card: UnoCard, chosenColor?: UnoColor) => {
      const m = makeCardMesh(card, chosenColor, false);
      const stackIdx = discardGroup.children.length;
      m.position.set(
        discardPos.x + (Math.random() - 0.5) * 0.22,
        0.05 + Math.min(stackIdx, 12) * 0.035,
        discardPos.z + (Math.random() - 0.5) * 0.22,
      );
      m.rotation.y = (Math.random() - 0.5) * 0.45;
      discardGroup.add(m);

      // Trim older discard meshes so GPU stays fast
      if (discardGroup.children.length > 10) {
        const oldest = discardGroup.children[0] as THREE.Mesh;
        discardGroup.remove(oldest);
        if (Array.isArray(oldest.material)) {
          const topM = oldest.material[2] as THREE.MeshStandardMaterial;
          topM.map?.dispose();
          topM.dispose();
        }
        discardGroup.children.forEach((child, idx) => {
          child.position.y = 0.05 + idx * 0.035;
        });
      }
    };

    // 2. Initialize Deck & Player Seats Around Table
    let drawPile: UnoCard[] = createShuffledDeck();
    const discardPile: UnoCard[] = [];

    const drawOneFromDeck = (): UnoCard => {
      if (drawPile.length === 0) {
        // Reshuffle discard pile beneath top card
        const top = discardPile.pop();
        drawPile = shuffleDeck(discardPile.splice(0));
        if (top) discardPile.push(top);
        if (drawPile.length === 0) {
          drawPile = createShuffledDeck();
        }
      }
      return drawPile.pop()!;
    };

    const total = room.players.length;
    const seats: UnoSeat[] = room.players.map((p, idx) => {
      // Arrange seats evenly in a circle facing the center
      const seatAngle = Math.PI / 2 + (idx / Math.max(1, total)) * Math.PI * 2;
      const x = Math.cos(seatAngle) * SEAT_RADIUS;
      const z = Math.sin(seatAngle) * SEAT_RADIUS;

      const group = new THREE.Group();
      group.position.set(x, 0, z);
      group.lookAt(0, 0, 0);

      const avatar = buildSeatAvatar(p.color, p.accessory);
      group.add(avatar);

      // Glowing active-turn ring under seat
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

      // Fanned 3D card backs in front of avatar (toward center of table)
      const fanGroup = new THREE.Group();
      fanGroup.position.set(0, 0.72, 1.15);
      group.add(fanGroup);

      // Floating nameplate showing Name + Card Count
      const labelCanvas = document.createElement('canvas');
      labelCanvas.width = 300;
      labelCanvas.height = 88;
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      const labelSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: labelTex, transparent: true }),
      );
      labelSprite.scale.set(2.7, 0.78, 1);
      labelSprite.position.set(0, 2.35, 0);
      group.add(labelSprite);

      scene.add(group);

      const hand: UnoCard[] = [];
      for (let c = 0; c < 7; c += 1) {
        hand.push(drawOneFromDeck());
      }

      return {
        id: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        hand,
        calledUno: false,
        seatAngle,
        x,
        z,
        group,
        ringMesh,
        fanGroup,
        labelSprite,
        labelCanvas,
        labelTex,
      };
    });

    // Flip first non-wild starter card onto discard pile
    let starter = drawOneFromDeck();
    while (starter.color === 'wild') {
      drawPile.unshift(starter);
      starter = drawOneFromDeck();
    }
    discardPile.push(starter);
    pushCardToDiscardVisual(starter);

    let activeColor: UnoColor = starter.color as UnoColor;
    let currentIndex = 0;
    let direction: 1 | -1 = 1;
    let pendingDraw = 0;
    let turnDeadline = Date.now() + TURN_SECONDS * 1000;
    let botThinkTimer = 1.4;
    let finished = false;
    let calloutId = 1;
    let calloutBanner: { id: number; text: string; bg: string } | null = null;
    let calloutClearTimer: ReturnType<typeof setTimeout> | null = null;
    const flyingCards: FlyingCard[] = [];

    const showCallout = (text: string, bg = '#FFD84D') => {
      calloutBanner = { id: calloutId++, text, bg };
      if (calloutClearTimer) clearTimeout(calloutClearTimer);
      calloutClearTimer = setTimeout(() => {
        calloutBanner = null;
      }, 2100);
    };

    const rebuildSeatFan = (seat: UnoSeat) => {
      while (seat.fanGroup.children.length > 0) {
        seat.fanGroup.remove(seat.fanGroup.children[0]);
      }
      const visibleCount = Math.min(seat.hand.length, 10);
      for (let i = 0; i < visibleCount; i += 1) {
        const cardMesh = new THREE.Mesh(smallCardGeo, [
          cardEdgeMat,
          cardEdgeMat,
          cardBackMat,
          cardBackMat,
          cardEdgeMat,
          cardEdgeMat,
        ]);
        const frac = visibleCount === 1 ? 0 : i / (visibleCount - 1) - 0.5;
        cardMesh.position.set(frac * 1.45, Math.abs(frac) * -0.15, i * 0.02);
        cardMesh.rotation.x = Math.PI / 2 - 0.25;
        cardMesh.rotation.z = -frac * 0.55;
        seat.fanGroup.add(cardMesh);
      }
    };

    const refreshAllSeatVisuals = () => {
      seats.forEach((s, idx) => {
        const isTurn = idx === currentIndex;
        const isUno = s.hand.length === 1;
        drawSeatLabel(s.labelCanvas, s.name, s.hand.length, isTurn, isUno);
        s.labelTex.needsUpdate = true;
        (s.ringMesh.material as THREE.MeshBasicMaterial).opacity = isTurn
          ? 0.9
          : 0;
        rebuildSeatFan(s);
      });
    };

    const spawnFlyingCard = (
      card: UnoCard,
      from: THREE.Vector3,
      to: THREE.Vector3,
      faceDown: boolean,
      chosenColor?: UnoColor,
      onLand?: () => void,
    ) => {
      const mesh = makeCardMesh(card, chosenColor, faceDown);
      mesh.position.copy(from);
      scene.add(mesh);
      flyingCards.push({
        mesh,
        startPos: from.clone(),
        endPos: to.clone(),
        progress: 0,
        duration: 0.36,
        spinY: (Math.random() > 0.5 ? 1 : -1) * Math.PI * 1.3,
        onLand,
      });
    };

    const getCatchablePlayer = (forPlayerId: string) => {
      const vulnerable = seats.find(
        (s) => s.id !== forPlayerId && s.hand.length === 1 && !s.calledUno,
      );
      return vulnerable ? { id: vulnerable.id, name: vulnerable.name } : null;
    };

    const syncAllPhones = (vibrateTargetId?: string, msg?: string) => {
      const topCard = discardPile[discardPile.length - 1];
      const activeSeat = seats[currentIndex];
      const remSec = Math.max(
        0,
        Math.ceil((turnDeadline - Date.now()) / 1000),
      );

      for (let i = 0; i < seats.length; i += 1) {
        const s = seats[i];
        if (s.isBot) continue;
        const isMyTurn = i === currentIndex;
        const playableCardIds = isMyTurn
          ? s.hand
              .filter((c) => isCardPlayable(c, topCard, activeColor, pendingDraw))
              .map((c) => c.id)
          : [];

        onSendPhoneState(
          {
            gameId: 'santai-uno',
            hand: s.hand,
            playableCardIds,
            isMyTurn,
            activePlayerName: activeSeat.name,
            activeColor,
            topCard,
            pendingDraw,
            direction,
            canCallUno: s.hand.length <= 2 && s.hand.length >= 1,
            calledUno: s.calledUno,
            catchablePlayer: getCatchablePlayer(s.id),
            turnSecondsLeft: remSec,
            message: msg,
            vibrate:
              vibrateTargetId === s.id ? 45 : isMyTurn ? 28 : undefined,
          },
          s.id,
        );
      }
    };

    const advanceTurn = (steps = 1) => {
      currentIndex =
        (((currentIndex + direction * steps) % seats.length) + seats.length) %
        seats.length;
      turnDeadline = Date.now() + TURN_SECONDS * 1000;
      botThinkTimer = 1.05 + Math.random() * 0.85;
      refreshAllSeatVisuals();
      syncAllPhones();
    };

    const finishGame = (winnerSeat: UnoSeat) => {
      if (finished) return;
      finished = true;
      sfx.victory();
      showCallout(`🏆 ${winnerSeat.name} WINS SANTAI UNO!`, '#B8F83B');

      // Sum penalty points from remaining hands
      let rivalPoints = 0;
      for (const s of seats) {
        if (s.id === winnerSeat.id) continue;
        for (const c of s.hand) rivalPoints += cardPointValue(c);
      }

      const ranked = [...seats].sort((a, b) => a.hand.length - b.hand.length);
      const scores: Record<string, { points: number; badge?: string }> = {};
      ranked.forEach((s, idx) => {
        if (s.id === winnerSeat.id) {
          scores[s.id] = {
            points: 180 + Math.min(220, rivalPoints),
            badge: '🏆 Empty Hand!',
          };
        } else {
          scores[s.id] = {
            points: Math.max(20, 110 - idx * 20),
            badge: `${s.hand.length} cards left`,
          };
        }
      });

      setTimeout(() => {
        onFinishRound({
          gameId: 'santai-uno',
          headline: `${winnerSeat.name} cleared their hand first!`,
          scores,
        });
      }, 1600);
    };

    const playCard = (
      seatIdx: number,
      cardId: string,
      chosenColor?: UnoColor,
    ) => {
      if (finished || seatIdx !== currentIndex) return;
      const seat = seats[seatIdx];
      const topCard = discardPile[discardPile.length - 1];
      const cIdx = seat.hand.findIndex((c) => c.id === cardId);
      if (cIdx === -1) return;
      const card = seat.hand[cIdx];

      if (!isCardPlayable(card, topCard, activeColor, pendingDraw)) return;

      seat.hand.splice(cIdx, 1);
      if (seat.hand.length > 1) seat.calledUno = false;

      const resolvedColor: UnoColor =
        card.color === 'wild'
          ? chosenColor && UNO_COLORS.includes(chosenColor)
            ? chosenColor
            : UNO_COLORS[Math.floor(Math.random() * 4)]
          : card.color;

      activeColor = resolvedColor;
      discardPile.push(card);

      // Animate 3D card flying from seat onto discard pile
      const startPos = new THREE.Vector3(seat.x * 0.78, 1.15, seat.z * 0.78);
      spawnFlyingCard(
        card,
        startPos,
        new THREE.Vector3(discardPos.x, 0.35, discardPos.z),
        false,
        card.color === 'wild' ? resolvedColor : undefined,
        () => pushCardToDiscardVisual(card, card.color === 'wild' ? resolvedColor : undefined),
      );

      // Bot auto-shouts UNO 78% of the time when dropping to 1 card
      if (seat.isBot && seat.hand.length === 1 && Math.random() < 0.78) {
        seat.calledUno = true;
        showCallout(`📢 ${seat.name} SHOUTED UNO!`, '#FFD84D');
      }

      if (seat.hand.length === 0) {
        refreshAllSeatVisuals();
        syncAllPhones();
        finishGame(seat);
        return;
      }

      // Apply card effects (House Rules stacking!)
      let stepAdvance = 1;
      if (card.value === 'skip') {
        sfx.bump();
        stepAdvance = 2;
        showCallout(`🚫 ${seat.name} played SKIP!`, UNO_COLOR_HEX[resolvedColor]);
      } else if (card.value === 'reverse') {
        sfx.dash();
        if (seats.length === 2) {
          stepAdvance = 2;
          showCallout(`⇄ REVERSE (Skip in 2P)!`, UNO_COLOR_HEX[resolvedColor]);
        } else {
          direction = direction === 1 ? -1 : 1;
          showCallout(`⇄ DIRECTION REVERSED!`, UNO_COLOR_HEX[resolvedColor]);
        }
      } else if (card.value === 'draw2') {
        sfx.powerup();
        pendingDraw += 2;
        showCallout(
          pendingDraw > 2 ? `🔥 STACKED +${pendingDraw}!!` : `💥 +2! Stack or Draw!`,
          UNO_COLOR_HEX[resolvedColor],
        );
      } else if (card.value === 'wild4') {
        sfx.powerup();
        pendingDraw += 4;
        showCallout(
          `🔥 WILD +${pendingDraw} → ${resolvedColor.toUpperCase()}!`,
          UNO_COLOR_HEX[resolvedColor],
        );
      } else if (card.value === 'wild') {
        sfx.correct();
        showCallout(
          `🌈 WILD → ${resolvedColor.toUpperCase()}!`,
          UNO_COLOR_HEX[resolvedColor],
        );
      } else {
        sfx.pop();
      }

      advanceTurn(stepAdvance);
    };

    const drawAction = (seatIdx: number) => {
      if (finished || seatIdx !== currentIndex) return;
      const seat = seats[seatIdx];
      const count = pendingDraw > 0 ? pendingDraw : 1;
      const wasPenalty = pendingDraw > 0;
      pendingDraw = 0;
      seat.calledUno = false;

      for (let i = 0; i < count; i += 1) {
        const drawn = drawOneFromDeck();
        seat.hand.push(drawn);
        if (i < 4) {
          spawnFlyingCard(
            drawn,
            drawPilePos,
            new THREE.Vector3(seat.x * 0.8, 1.0, seat.z * 0.8),
            true,
          );
        }
      }

      if (wasPenalty) {
        sfx.foul();
        showCallout(`😵 ${seat.name} drew +${count} cards!`, '#FF5D5D');
      } else {
        sfx.pop();
      }

      advanceTurn(1);
    };

    const callUno = (playerId: string) => {
      const seat = seats.find((s) => s.id === playerId);
      if (!seat || seat.hand.length > 2 || seat.calledUno) return;
      seat.calledUno = true;
      sfx.goSignal();
      showCallout(`📢 ${seat.name} SHOUTED UNO!`, '#B8F83B');
      refreshAllSeatVisuals();
      syncAllPhones();
    };

    const catchUno = (catcherId: string, targetId: string) => {
      const catcher = seats.find((s) => s.id === catcherId);
      const target = seats.find((s) => s.id === targetId);
      if (!catcher || !target || target.hand.length !== 1 || target.calledUno) {
        return;
      }
      target.calledUno = false;
      for (let i = 0; i < 2; i += 1) {
        const drawn = drawOneFromDeck();
        target.hand.push(drawn);
        spawnFlyingCard(
          drawn,
          drawPilePos,
          new THREE.Vector3(target.x * 0.8, 1.0, target.z * 0.8),
          true,
        );
      }
      sfx.foul();
      showCallout(
        `🚨 ${catcher.name} caught ${target.name}! +2 penalty!`,
        '#A855F7',
      );
      refreshAllSeatVisuals();
      syncAllPhones(target.id, 'Caught without saying UNO! +2 cards!');
    };

    const runBotTurn = (seatIdx: number) => {
      const bot = seats[seatIdx];
      const topCard = discardPile[discardPile.length - 1];
      const playable = bot.hand.filter((c) =>
        isCardPlayable(c, topCard, activeColor, pendingDraw),
      );

      if (playable.length === 0) {
        drawAction(seatIdx);
        return;
      }

      // Prefer non-wild cards first so bots save Wilds
      const nonWild = playable.filter((c) => c.color !== 'wild');
      const choice =
        nonWild.length > 0
          ? nonWild[Math.floor(Math.random() * nonWild.length)]
          : playable[0];

      // Pick most common color in bot's hand for Wilds
      let chosenColor: UnoColor = 'red';
      if (choice.color === 'wild') {
        const counts: Record<UnoColor, number> = {
          red: 0,
          blue: 0,
          green: 0,
          yellow: 0,
        };
        for (const c of bot.hand) {
          if (c.color !== 'wild') counts[c.color] += 1;
        }
        chosenColor = (Object.keys(counts) as UnoColor[]).sort(
          (a, b) => counts[b] - counts[a],
        )[0];
      }

      playCard(seatIdx, choice.id, chosenColor);
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'santai-uno') return;
      const ui = input as SantaiUnoInput;
      const seatIdx = seats.findIndex((s) => s.id === playerId);
      if (seatIdx === -1) return;

      if (ui.action === 'play') {
        playCard(seatIdx, ui.cardId, ui.chosenColor);
      } else if (ui.action === 'draw') {
        drawAction(seatIdx);
      } else if (ui.action === 'call-uno') {
        callUno(playerId);
      } else if (ui.action === 'catch-uno') {
        catchUno(playerId, ui.targetPlayerId);
      }
    });

    // Initial visual & phone sync
    refreshAllSeatVisuals();
    syncAllPhones();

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
    let elapsed = 0;
    const targetGlowColor = new THREE.Color(UNO_COLOR_HEX[activeColor]);

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current && !finished) {
        elapsed += dt;

        // Smoothly shift table lighting & direction ring to active color
        targetGlowColor.set(UNO_COLOR_HEX[activeColor]);
        colorGlowLight.color.lerp(targetGlowColor, Math.min(1, dt * 6));
        dirRingMat.color.lerp(targetGlowColor, Math.min(1, dt * 6));
        dirRingGroup.rotation.y -= direction * dt * 1.15;

        // Gentle idle bob on active player's avatar
        seats.forEach((s, idx) => {
          const isTurn = idx === currentIndex;
          s.group.position.y = isTurn ? Math.abs(Math.sin(elapsed * 5)) * 0.28 : 0;
        });

        // Animate flying 3D cards
        for (let i = flyingCards.length - 1; i >= 0; i -= 1) {
          const fc = flyingCards[i];
          fc.progress += dt / fc.duration;
          const t = Math.min(1, fc.progress);
          fc.mesh.position.lerpVectors(fc.startPos, fc.endPos, t);
          fc.mesh.position.y += Math.sin(t * Math.PI) * 2.2;
          fc.mesh.rotation.y = fc.spinY * t;
          if (t >= 1) {
            scene.remove(fc.mesh);
            if (Array.isArray(fc.mesh.material)) {
              const topM = fc.mesh.material[2] as THREE.MeshStandardMaterial;
              if (topM !== cardBackMat) {
                topM.map?.dispose();
                topM.dispose();
              }
            }
            fc.onLand?.();
            flyingCards.splice(i, 1);
          }
        }

        // Bot turn & AFK timer
        const activeSeat = seats[currentIndex];
        if (activeSeat.isBot) {
          botThinkTimer -= dt;
          if (botThinkTimer <= 0) {
            runBotTurn(currentIndex);
          }
        } else if (Date.now() >= turnDeadline) {
          drawAction(currentIndex);
        }

        // Subtle camera breathing
        camera.position.x = Math.sin(elapsed * 0.22) * 1.4;
        camera.lookAt(0, 0.35, 0.4);

        if (now - lastHud > 150) {
          lastHud = now;
          const top = discardPile[discardPile.length - 1];
          setHud({
            activePlayerName: seats[currentIndex]?.name ?? '',
            activeColor,
            topCardLabel: cardDisplaySymbol(top.value),
            pendingDraw,
            direction,
            turnSeconds: Math.max(
              0,
              Math.ceil((turnDeadline - Date.now()) / 1000),
            ),
            callout: calloutBanner,
          });
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (calloutClearTimer) clearTimeout(calloutClearTimer);
      ro.disconnect();
      unsub();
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
          <span className="neo-pill px-3.5 py-1 bg-[#FF5D5D] text-white text-sm">
            🃏 Santai UNO · 3D
          </span>
          <span className="neo-pill px-3.5 py-1 bg-[#B8F83B] text-[#141413] text-sm">
            Turn: {hud.activePlayerName} ({hud.turnSeconds}s)
          </span>
          <span
            className="neo-pill px-3.5 py-1 text-sm"
            style={{
              backgroundColor: UNO_COLOR_HEX[hud.activeColor],
              color: hud.activeColor === 'yellow' ? '#141413' : '#FFFFFF',
            }}
          >
            {hud.direction === 1 ? '↻ CW' : '↺ CCW'} · {hud.activeColor.toUpperCase()}{' '}
            {hud.topCardLabel}
          </span>
          {hud.pendingDraw > 0 && (
            <span className="neo-pill px-3.5 py-1 bg-[#FF5D5D] text-white text-sm animate-bounce">
              🔥 STACK +{hud.pendingDraw}!
            </span>
          )}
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

          {/* Action Callout Overlay */}
          {hud.callout && (
            <div
              key={hud.callout.id}
              style={{ backgroundColor: hud.callout.bg }}
              className="absolute top-5 left-1/2 -translate-x-1/2 neo-pill px-6 py-2 text-[#141413] font-display text-xl sm:text-2xl shadow-[4px_4px_0_#141413] animate-pop pointer-events-none"
            >
              {hud.callout.text}
            </div>
          )}

          {/* Bottom Hint */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 neo-pill px-4 py-1 bg-white/95 text-[#141413] text-xs pointer-events-none">
            Check your phone for your secret hand · +2 &amp; +4 Stacking ON!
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
