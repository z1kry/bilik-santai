import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import * as THREE from 'three';
import type {
  AccessoryId,
  FamilyCard,
  FamilyMemberRole,
  HappyFamilyInput,
} from '@bilik-santai/shared';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import {
  CLASSIC_FAMILIES,
  MEMBER_ROLES,
  createFamilyCardBackTexture,
  createFamilyCardFaceTexture,
  createShuffledFamilyDeck,
  formatMemberLabel,
  sortFamilyHand,
} from './families';

interface FamilySeat {
  id: string;
  name: string;
  color: string;
  accessory: AccessoryId;
  isBot: boolean;
  hand: FamilyCard[];
  completedFamilies: {
    familyId: string;
    surname: string;
    emoji: string;
    color: string;
  }[];
  steals: number;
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
}

interface ShowcaseCard {
  mesh: THREE.Mesh;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  progress: number;
}

const TURN_SEC = 20;
const TABLE_RADIUS = 5.6;
const SEAT_RADIUS = 7.4;

function drawSeatLabel(
  canvas: HTMLCanvasElement,
  name: string,
  sets: number,
  cards: number,
  isTurn: boolean,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = isTurn ? '#B8F83B' : '#FFFFFF';
  ctx.strokeStyle = '#141413';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.roundRect(10, 10, 300, 68, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#141413';
  ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${name.slice(0, 9)} · 🏡${sets} · 🃏${cards}`, 160, 45);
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

export function HappyFamilyHost({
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
    totalCompleted: 0,
    totalFamilies: CLASSIC_FAMILIES.length,
    drawPileCount: 0,
    secondsLeft: TURN_SEC,
    recentAsks: [] as { id: number; text: string; hit: boolean }[],
    callout: null as { id: number; text: string; bg: string } | null,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 1040;
    const height = container.clientHeight || 600;

    // 1. Setup Three.js Cozy Parlor 3D Card Table
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0F172A');
    scene.fog = new THREE.FogExp2('#0F172A', 0.013);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 140);
    camera.position.set(0, 13.4, 13.8);
    camera.lookAt(0, 0.6, 0.4);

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

    const hemi = new THREE.HemisphereLight('#FFFBEB', '#1E293B', 1.12);
    scene.add(hemi);

    const spot = new THREE.DirectionalLight('#FFFFFF', 1.32);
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

    const warmGlow = new THREE.PointLight('#F59E0B', 5.0, 22);
    warmGlow.position.set(0, 5.2, 0);
    scene.add(warmGlow);

    // Classic Parlor Emerald Card Table
    const tableFelt = new THREE.Mesh(
      new THREE.CylinderGeometry(TABLE_RADIUS, TABLE_RADIUS * 1.03, 0.7, 48),
      new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.78 }),
    );
    tableFelt.position.y = -0.35;
    tableFelt.receiveShadow = true;
    scene.add(tableFelt);

    const tableRim = new THREE.Mesh(
      new THREE.TorusGeometry(TABLE_RADIUS + 0.12, 0.34, 14, 56),
      new THREE.MeshStandardMaterial({ color: '#92400E', roughness: 0.45 }),
    );
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.y = 0.02;
    tableRim.castShadow = true;
    tableRim.receiveShadow = true;
    scene.add(tableRim);

    // Inner gold inlay ring
    const inlay = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 3.52, 48),
      new THREE.MeshBasicMaterial({
        color: '#FFD84D',
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
      }),
    );
    inlay.rotation.x = -Math.PI / 2;
    inlay.position.y = 0.03;
    scene.add(inlay);

    // Shared Card Geometries & Back Texture
    const cardGeo = new THREE.BoxGeometry(1.38, 0.04, 1.94);
    const smallCardGeo = new THREE.BoxGeometry(0.6, 0.03, 0.85);
    const cardBackTex = createFamilyCardBackTexture();
    const cardEdgeMat = new THREE.MeshStandardMaterial({ color: '#FFFDF5', roughness: 0.4 });
    const cardBackMat = new THREE.MeshStandardMaterial({ map: cardBackTex, roughness: 0.35 });

    // Center 3D Draw Deck
    const drawPileMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.38, 0.55, 1.94),
      [cardEdgeMat, cardEdgeMat, cardBackMat, cardEdgeMat, cardEdgeMat, cardEdgeMat],
    );
    drawPileMesh.position.set(0, 0.28, 0);
    drawPileMesh.castShadow = true;
    drawPileMesh.receiveShadow = true;
    scene.add(drawPileMesh);

    const showcaseGroup = new THREE.Group();
    scene.add(showcaseGroup);

    const makeCardMesh = (card: FamilyCard | null) => {
      const topMat = card
        ? new THREE.MeshStandardMaterial({
            map: createFamilyCardFaceTexture(card),
            roughness: 0.3,
          })
        : cardBackMat;
      const m = new THREE.Mesh(cardGeo, [
        cardEdgeMat,
        cardEdgeMat,
        topMat,
        cardBackMat,
        cardEdgeMat,
        cardEdgeMat,
      ]);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    const clearShowcase = () => {
      while (showcaseGroup.children.length > 0) {
        const ch = showcaseGroup.children[0] as THREE.Mesh;
        showcaseGroup.remove(ch);
        if (Array.isArray(ch.material)) {
          const topM = ch.material[2] as THREE.MeshStandardMaterial;
          if (topM && topM !== cardBackMat) {
            topM.map?.dispose();
            topM.dispose();
          }
        }
      }
    };

    // 2. Deal 40-Card Classic Happy Family Deck
    const drawPile = createShuffledFamilyDeck();
    const total = room.players.length;
    const startCards = total <= 3 ? 6 : 5;

    const seats: FamilySeat[] = room.players.map((p, idx) => {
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
      labelCanvas.width = 320;
      labelCanvas.height = 88;
      const labelTex = new THREE.CanvasTexture(labelCanvas);
      labelTex.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: labelTex, transparent: true }),
      );
      sprite.scale.set(2.85, 0.78, 1);
      sprite.position.set(0, 2.35, 0);
      group.add(sprite);

      scene.add(group);

      return {
        id: p.id,
        name: p.name,
        color: p.color,
        accessory: p.accessory,
        isBot: p.isBot,
        hand: sortFamilyHand(drawPile.splice(0, startCards)),
        completedFamilies: [],
        steals: 0,
        x,
        z,
        group,
        ringMesh,
        fanGroup,
        labelCanvas,
        labelTex,
      };
    });

    // Memory map for smart Bots: playerId -> Set of familyIds they recently revealed holding
    const botMemory = new Map<string, Set<string>>();
    const rememberFamily = (playerId: string, familyId: string) => {
      if (!botMemory.has(playerId)) botMemory.set(playerId, new Set());
      botMemory.get(playerId)!.add(familyId);
    };

    let currentIndex = 0;
    let deadline = Date.now() + TURN_SEC * 1000;
    let botTimer = 1.3;
    let finished = false;
    let lastEventText = 'Game started! Collect complete classic families!';
    let askId = 1;
    let recentAsksLocal: { id: number; text: string; hit: boolean }[] = [];
    let calloutId = 1;
    let calloutBanner: { id: number; text: string; bg: string } | null = null;
    let calloutTimer: ReturnType<typeof setTimeout> | null = null;
    let showcaseClearTimer: ReturnType<typeof setTimeout> | null = null;
    const flyingCards: FlyingCard[] = [];
    const showcaseCards: ShowcaseCard[] = [];

    const showCallout = (text: string, bg = '#FFD84D', ms = 2600) => {
      calloutBanner = { id: calloutId++, text, bg };
      if (calloutTimer) clearTimeout(calloutTimer);
      calloutTimer = setTimeout(() => {
        calloutBanner = null;
      }, ms);
    };

    const pushRecentAsk = (text: string, hit: boolean) => {
      recentAsksLocal = [{ id: askId++, text, hit }, ...recentAsksLocal].slice(
        0,
        3,
      );
    };

    const updateDrawPileVisual = () => {
      if (drawPile.length === 0) {
        drawPileMesh.visible = false;
      } else {
        drawPileMesh.visible = true;
        const scaleY = Math.max(0.2, drawPile.length / 28);
        drawPileMesh.scale.set(1, scaleY, 1);
        drawPileMesh.position.y = (0.55 * scaleY) / 2;
      }
    };

    const rebuildSeatFan = (seat: FamilySeat) => {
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
      updateDrawPileVisual();
      seats.forEach((s, idx) => {
        const isTurn = idx === currentIndex;
        drawSeatLabel(
          s.labelCanvas,
          s.name,
          s.completedFamilies.length,
          s.hand.length,
          isTurn,
        );
        s.labelTex.needsUpdate = true;
        (s.ringMesh.material as THREE.MeshBasicMaterial).opacity = isTurn
          ? 0.9
          : 0;
        rebuildSeatFan(s);
      });
    };

    const spawnFlyCard = (
      card: FamilyCard | null,
      from: THREE.Vector3,
      to: THREE.Vector3,
    ) => {
      const m = makeCardMesh(card);
      m.position.copy(from);
      scene.add(m);
      flyingCards.push({
        mesh: m,
        start: from.clone(),
        end: to.clone(),
        progress: 0,
        duration: 0.44,
        spinY: (Math.random() > 0.5 ? 1 : -1) * Math.PI * 1.2,
      });
    };

    const showCompletedFamilyShowcase = (cards: FamilyCard[]) => {
      clearShowcase();
      showcaseCards.length = 0;
      const spread = 1.62;
      cards.forEach((c, idx) => {
        const m = makeCardMesh(c);
        const startPos = new THREE.Vector3(0, 0.5, 0);
        const targetPos = new THREE.Vector3(
          (idx - (cards.length - 1) / 2) * spread,
          3.7,
          1.7,
        );
        m.position.copy(startPos);
        m.rotation.x = 0.72;
        showcaseGroup.add(m);
        showcaseCards.push({ mesh: m, startPos, targetPos, progress: 0 });
      });
      if (showcaseClearTimer) clearTimeout(showcaseClearTimer);
      showcaseClearTimer = setTimeout(() => {
        clearShowcase();
        showcaseCards.length = 0;
      }, 2700);
    };

    const totalCompletedCount = () =>
      seats.reduce((acc, s) => acc + s.completedFamilies.length, 0);

    const checkAndCompleteFamilies = (seat: FamilySeat): boolean => {
      let completedAny = false;
      const byFam = new Map<string, FamilyCard[]>();
      for (const c of seat.hand) {
        if (!byFam.has(c.familyId)) byFam.set(c.familyId, []);
        byFam.get(c.familyId)!.push(c);
      }

      for (const [famId, cards] of byFam.entries()) {
        if (cards.length === 4) {
          completedAny = true;
          seat.hand = seat.hand.filter((c) => c.familyId !== famId);
          const meta = CLASSIC_FAMILIES.find((f) => f.familyId === famId)!;
          seat.completedFamilies.push({
            familyId: meta.familyId,
            surname: meta.surname,
            emoji: meta.emoji,
            color: meta.color,
          });
          sfx.victory();
          showCompletedFamilyShowcase(cards);
          const msg = `🏡 HAPPY FAMILY! ${seat.name} completed The ${meta.surname}s (${meta.job})!`;
          lastEventText = msg;
          showCallout(msg, meta.color, 3000);
        }
      }

      // If hand emptied and draw pile still has cards, draw 1 to stay active!
      if (seat.hand.length === 0 && drawPile.length > 0) {
        const drawn = drawPile.pop()!;
        seat.hand = sortFamilyHand([drawn]);
        spawnFlyCard(
          null,
          new THREE.Vector3(0, 0.5, 0),
          new THREE.Vector3(seat.x * 0.78, 1.0, seat.z * 0.78),
        );
      }
      return completedAny;
    };

    const syncPhones = (vibrateTargetId?: string) => {
      const totalDone = totalCompletedCount();
      const remSec = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));

      seats.forEach((s, idx) => {
        if (s.isBot) return;
        const isMyTurn = idx === currentIndex;
        onSendPhoneState(
          {
            gameId: 'happy-family',
            hand: s.hand,
            isMyTurn,
            activePlayerName: seats[currentIndex].name,
            rivals: seats
              .filter((r) => r.id !== s.id)
              .map((r) => ({
                id: r.id,
                name: r.name,
                color: r.color,
                cardCount: r.hand.length,
              })),
            myCompletedFamilies: s.completedFamilies,
            totalCompleted: totalDone,
            totalFamilies: CLASSIC_FAMILIES.length,
            drawPileCount: drawPile.length,
            secondsLeft: remSec,
            lastEvent: lastEventText,
            vibrate:
              vibrateTargetId === s.id ? 45 : isMyTurn ? 28 : undefined,
          },
          s.id,
        );
      });
    };

    const finishGame = () => {
      if (finished) return;
      finished = true;
      sfx.victory();

      const ranked = [...seats].sort((a, b) => {
        if (b.completedFamilies.length !== a.completedFamilies.length) {
          return b.completedFamilies.length - a.completedFamilies.length;
        }
        return b.steals - a.steals;
      });

      const scores: Record<string, { points: number; badge?: string }> = {};
      ranked.forEach((s, idx) => {
        const setPts = s.completedFamilies.length * 140;
        const rankBonus = Math.max(20, 80 - idx * 15);
        scores[s.id] = {
          points: setPts + rankBonus,
          badge: `🏡 ${s.completedFamilies.length} ${s.completedFamilies.length === 1 ? 'Family' : 'Families'}`,
        };
      });

      setTimeout(() => {
        onFinishRound({
          gameId: 'happy-family',
          headline: `${ranked[0]?.name ?? 'Winner'} collected ${ranked[0]?.completedFamilies.length ?? 0} Happy Families!`,
          scores,
        });
      }, 1800);
    };

    const checkEndOrEnsureActivePlayer = (): boolean => {
      // Ensure any empty-handed player draws if drawPile still has cards
      for (const s of seats) {
        if (s.hand.length === 0 && drawPile.length > 0) {
          s.hand.push(drawPile.pop()!);
          checkAndCompleteFamilies(s);
        }
      }

      if (
        totalCompletedCount() >= CLASSIC_FAMILIES.length ||
        seats.every((s) => s.hand.length === 0)
      ) {
        refreshSeats();
        syncPhones();
        finishGame();
        return true;
      }

      // Skip to next player who still holds at least 1 card
      let guard = 0;
      while (seats[currentIndex].hand.length === 0 && guard < seats.length) {
        currentIndex = (currentIndex + 1) % seats.length;
        guard += 1;
      }
      return false;
    };

    const handleAsk = (
      askerIdx: number,
      targetPlayerId: string,
      familyId: string,
      role: FamilyMemberRole,
    ) => {
      if (finished || askerIdx !== currentIndex) return;
      const asker = seats[askerIdx];
      const targetIdx = seats.findIndex((s) => s.id === targetPlayerId);
      if (targetIdx === -1 || targetIdx === askerIdx) return;
      const target = seats[targetIdx];

      // Validate asker holds >= 1 card of that family and doesn't already own that role
      const holdsFamily = asker.hand.some((c) => c.familyId === familyId);
      const alreadyHas = asker.hand.some(
        (c) => c.familyId === familyId && c.role === role,
      );
      if (!holdsFamily || alreadyHas) return;

      const famMeta = CLASSIC_FAMILIES.find((f) => f.familyId === familyId);
      if (!famMeta) return;
      const cardName = formatMemberLabel(famMeta.surname, famMeta.job, role);

      // Everyone learns that asker holds this family!
      rememberFamily(asker.id, familyId);

      const matchIdx = target.hand.findIndex(
        (c) => c.familyId === familyId && c.role === role,
      );

      if (matchIdx !== -1) {
        // HIT! Steal card & go again!
        const [stolen] = target.hand.splice(matchIdx, 1);
        asker.hand = sortFamilyHand([...asker.hand, stolen]);
        asker.steals += 1;

        spawnFlyCard(
          stolen,
          new THREE.Vector3(target.x * 0.76, 1.15, target.z * 0.76),
          new THREE.Vector3(asker.x * 0.76, 1.15, asker.z * 0.76),
        );

        sfx.powerup();
        const msg = `🎉 ${asker.name} got ${cardName} from ${target.name}! Go again!`;
        lastEventText = msg;
        pushRecentAsk(`${asker.name} ← ${target.name}: ${cardName} ✓`, true);
        showCallout(msg, '#B8F83B', 2400);

        checkAndCompleteFamilies(asker);
        if (target.hand.length === 0 && drawPile.length > 0) {
          target.hand.push(drawPile.pop()!);
          checkAndCompleteFamilies(target);
        }

        if (checkEndOrEnsureActivePlayer()) return;

        deadline = Date.now() + TURN_SEC * 1000;
        botTimer = 1.25 + Math.random() * 0.65;
        refreshSeats();
        syncPhones(target.id);
      } else {
        // MISS! Draw 1 from deck (if any) & pass turn
        sfx.bump();
        let drawNote = '';
        if (drawPile.length > 0) {
          const drawn = drawPile.pop()!;
          asker.hand = sortFamilyHand([...asker.hand, drawn]);
          drawNote = ' (drew 1)';
          spawnFlyCard(
            null,
            new THREE.Vector3(0, 0.5, 0),
            new THREE.Vector3(asker.x * 0.78, 1.0, asker.z * 0.78),
          );
          checkAndCompleteFamilies(asker);
        }

        const msg = `❌ ${target.name}: "No ${cardName}!"${drawNote}`;
        lastEventText = msg;
        pushRecentAsk(`${asker.name} asked ${target.name} for ${cardName} ✕`, false);
        showCallout(msg, '#FFD84D', 2000);

        currentIndex = (currentIndex + 1) % seats.length;
        if (checkEndOrEnsureActivePlayer()) return;

        deadline = Date.now() + TURN_SEC * 1000;
        botTimer = 1.25 + Math.random() * 0.7;
        refreshSeats();
        syncPhones();
      }
    };

    const runBotTurn = (botIdx: number) => {
      const bot = seats[botIdx];
      const askableTargets = seats.filter(
        (s, idx) => idx !== botIdx && s.hand.length > 0,
      );
      if (bot.hand.length === 0 || askableTargets.length === 0) return;

      // Group bot's hand by family and prioritize families closest to 4/4!
      const counts = new Map<string, Set<FamilyMemberRole>>();
      for (const c of bot.hand) {
        if (!counts.has(c.familyId)) counts.set(c.familyId, new Set());
        counts.get(c.familyId)!.add(c.role);
      }

      const sortedFams = Array.from(counts.entries()).sort(
        (a, b) => b[1].size - a[1].size,
      );
      const [chosenFamId, ownedRoles] = sortedFams[0];
      const missingRoles = MEMBER_ROLES.map((r) => r.role).filter(
        (r) => !ownedRoles.has(r),
      );
      const chosenRole =
        missingRoles[Math.floor(Math.random() * missingRoles.length)];

      // Prefer a rival who previously revealed holding this family!
      const rememberedTarget = askableTargets.find((t) =>
        botMemory.get(t.id)?.has(chosenFamId),
      );
      const target =
        rememberedTarget ??
        askableTargets[Math.floor(Math.random() * askableTargets.length)];

      handleAsk(botIdx, target.id, chosenFamId, chosenRole);
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'happy-family' || finished) return;
      const hi = input as HappyFamilyInput;
      const idx = seats.findIndex((s) => s.id === playerId);
      if (idx === -1) return;
      handleAsk(idx, hi.targetPlayerId, hi.familyId, hi.role);
    });

    // Check any initial dealt 4/4 sets
    seats.forEach((s) => checkAndCompleteFamilies(s));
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

        // Bob active player
        seats.forEach((s, idx) => {
          s.group.position.y =
            idx === currentIndex ? Math.abs(Math.sin(elapsed * 5)) * 0.25 : 0;
        });

        // Animate flying cards
        for (let i = flyingCards.length - 1; i >= 0; i -= 1) {
          const fc = flyingCards[i];
          fc.progress += dt / fc.duration;
          const t = Math.min(1, fc.progress);
          fc.mesh.position.lerpVectors(fc.start, fc.end, t);
          fc.mesh.position.y += Math.sin(t * Math.PI) * 2.5;
          fc.mesh.rotation.y = fc.spinY * t;
          if (t >= 1) {
            scene.remove(fc.mesh);
            if (Array.isArray(fc.mesh.material)) {
              const topM = fc.mesh.material[2] as THREE.MeshStandardMaterial;
              if (topM && topM !== cardBackMat) {
                topM.map?.dispose();
                topM.dispose();
              }
            }
            flyingCards.splice(i, 1);
          }
        }

        // Animate 4-card completed family showcase
        for (const sc of showcaseCards) {
          sc.progress = Math.min(1, sc.progress + dt * 2.8);
          const ease = 1 - Math.pow(1 - sc.progress, 3);
          sc.mesh.position.lerpVectors(sc.startPos, sc.targetPos, ease);
        }

        // Bot turn or AFK auto-ask
        const activeSeat = seats[currentIndex];
        if (activeSeat.isBot) {
          botTimer -= dt;
          if (botTimer <= 0) {
            runBotTurn(currentIndex);
          }
        } else if (nowMs >= deadline) {
          runBotTurn(currentIndex);
        }

        camera.position.x = Math.sin(elapsed * 0.2) * 1.4;
        camera.lookAt(0, 0.7, 0.4);

        if (now - lastHud > 140) {
          lastHud = now;
          setHud({
            activePlayerName: seats[currentIndex]?.name ?? '',
            totalCompleted: totalCompletedCount(),
            totalFamilies: CLASSIC_FAMILIES.length,
            drawPileCount: drawPile.length,
            secondsLeft: Math.max(0, Math.ceil((deadline - nowMs) / 1000)),
            recentAsks: recentAsksLocal,
            callout: calloutBanner,
          });
        }

        if (now - lastPhoneTick > 1000) {
          lastPhoneTick = now;
          syncPhones();
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      if (calloutTimer) clearTimeout(calloutTimer);
      if (showcaseClearTimer) clearTimeout(showcaseClearTimer);
      ro.disconnect();
      unsub();
      clearShowcase();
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
          <span className="neo-pill px-3.5 py-1 bg-[#F59E0B] text-[#141413] text-sm">
            🏡 Happy Family · 3D
          </span>
          <span className="neo-pill px-3.5 py-1 bg-[#B8F83B] text-[#141413] text-sm">
            Turn: {hud.activePlayerName} ({hud.secondsLeft}s)
          </span>
          <span className="neo-pill px-3.5 py-1 bg-white text-[#141413] text-sm">
            Sets: {hud.totalCompleted} / {hud.totalFamilies}
          </span>
          <span className="neo-pill px-3 py-1 bg-[#FFD84D] text-[#141413] text-xs">
            🃏 Deck: {hud.drawPileCount}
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

          {/* Action Callout Overlay */}
          {hud.callout && (
            <div
              key={hud.callout.id}
              style={{ backgroundColor: hud.callout.bg }}
              className="absolute top-5 left-1/2 -translate-x-1/2 neo-pill px-6 py-2 text-[#141413] font-display text-xl sm:text-2xl shadow-[4px_4px_0_#141413] animate-pop pointer-events-none text-center"
            >
              {hud.callout.text}
            </div>
          )}

          {/* Recent Asks Memory Ticker */}
          {hud.recentAsks.length > 0 && (
            <div className="absolute bottom-3 left-3 space-y-1 pointer-events-none max-w-md">
              {hud.recentAsks.map((item) => (
                <div
                  key={item.id}
                  className={`neo-pill px-3 py-1 text-xs shadow-[2px_2px_0_#141413] ${
                    item.hit
                      ? 'bg-[#B8F83B] text-[#141413]'
                      : 'bg-white/95 text-[#141413]'
                  }`}
                >
                  {item.text}
                </div>
              ))}
            </div>
          )}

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
