import { useEffect, useRef, useState } from 'react';
import { Home, Maximize2, Pause } from 'lucide-react';
import { Chess } from 'chess.js';
import * as THREE from 'three';
import type { ChessSide, SantaiChessInput } from '@bilik-santai/shared';
import { Avatar } from '../../components/Avatar';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import { chooseBestChessMove } from './chessAi';
import {
  createChessPieceMesh,
  type ChessPieceColor,
  type ChessPieceType,
} from './pieces3d';

interface AnimatedPiece {
  mesh: THREE.Group;
  start: THREE.Vector3;
  end: THREE.Vector3;
  progress: number;
  duration: number;
  isKnight: boolean;
}

interface CapturedPop {
  mesh: THREE.Group;
  vy: number;
  life: number;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const INITIAL_CLOCK_MS = 5 * 60 * 1000; // 5 minutes
const INCREMENT_MS = 3 * 1000; // +3s per move
const SQ_SIZE = 1.15;

const CAPTURE_GLYPH: Record<string, string> = {
  p: '♟',
  n: '♞',
  b: '♝',
  r: '♜',
  q: '♛',
};

const MATERIAL_VALUE: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
};

function squareToWorld(sq: string): THREE.Vector3 {
  const fileIdx = FILES.indexOf(sq[0]);
  const rank = Number(sq[1]); // 1..8
  const x = (fileIdx - 3.5) * SQ_SIZE;
  const z = (4.5 - rank) * SQ_SIZE; // rank 8 at -Z, rank 1 at +Z (White at front)
  return new THREE.Vector3(x, 0.08, z);
}

function formatClock(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function SantaiChessHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(room.paused);
  pausedRef.current = room.paused;

  const whitePlayer = room.players[0];
  const blackPlayer = room.players[1];
  const spectators = room.players.slice(2);

  const [hud, setHud] = useState({
    turn: 'w' as ChessSide,
    whiteMs: INITIAL_CLOCK_MS,
    blackMs: INITIAL_CLOCK_MS,
    inCheck: false,
    lastSan: '',
    capturedByWhite: [] as string[],
    capturedByBlack: [] as string[],
    materialDiff: 0,
    callout: null as { id: number; text: string; bg: string } | null,
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !whitePlayer || !blackPlayer) return;

    const width = container.clientWidth || 1040;
    const height = container.clientHeight || 600;

    // 1. Setup Three.js 3D Chess Tabletop
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0F172A');
    scene.fog = new THREE.FogExp2('#0F172A', 0.013);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 140);
    camera.position.set(0, 11.2, 10.6);
    camera.lookAt(0, 0, 0);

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

    // Warm studio lights
    const hemi = new THREE.HemisphereLight('#FFFDF5', '#1E293B', 1.15);
    scene.add(hemi);

    const dir = new THREE.DirectionalLight('#FFFFFF', 1.35);
    dir.position.set(8, 17, 10);
    dir.castShadow = true;
    dir.shadow.mapSize.width = 1024;
    dir.shadow.mapSize.height = 1024;
    const dCam = 9;
    dir.shadow.camera.left = -dCam;
    dir.shadow.camera.right = dCam;
    dir.shadow.camera.top = dCam;
    dir.shadow.camera.bottom = -dCam;
    scene.add(dir);

    const fill = new THREE.DirectionalLight('#38BDF8', 0.35);
    fill.position.set(-9, 10, -8);
    scene.add(fill);

    // 3D Mahogany Board Base Frame
    const boardSpan = SQ_SIZE * 8;
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(boardSpan + 1.1, 0.56, boardSpan + 1.1),
      new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.45 }),
    );
    frame.position.y = -0.28;
    frame.receiveShadow = true;
    frame.castShadow = true;
    scene.add(frame);

    // Outer dark Neo-Brutalist outline trim
    const rimTrim = new THREE.Mesh(
      new THREE.BoxGeometry(boardSpan + 1.24, 0.48, boardSpan + 1.24),
      new THREE.MeshStandardMaterial({ color: '#141413', roughness: 0.7 }),
    );
    rimTrim.position.y = -0.34;
    scene.add(rimTrim);

    // 64 Individual 3D Squares
    const sqGeo = new THREE.BoxGeometry(SQ_SIZE, 0.16, SQ_SIZE);
    const squareMeshes = new Map<string, THREE.Mesh>();
    const squareBaseColors = new Map<string, string>();

    for (let rank = 1; rank <= 8; rank += 1) {
      for (let f = 0; f < 8; f += 1) {
        const sq = `${FILES[f]}${rank}`;
        const isLight = (f + rank) % 2 === 1;
        const baseHex = isLight ? '#F5F0DC' : '#2E6F5E';
        squareBaseColors.set(sq, baseHex);

        const mat = new THREE.MeshStandardMaterial({
          color: baseHex,
          roughness: 0.45,
          metalness: 0.04,
        });
        const m = new THREE.Mesh(sqGeo, mat);
        const pos = squareToWorld(sq);
        m.position.set(pos.x, 0, pos.z);
        m.receiveShadow = true;
        scene.add(m);
        squareMeshes.set(sq, m);
      }
    }

    // Pulsing Red Check Ring
    const checkRing = new THREE.Mesh(
      new THREE.RingGeometry(0.4, 0.54, 24),
      new THREE.MeshBasicMaterial({
        color: '#EF4444',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      }),
    );
    checkRing.rotation.x = -Math.PI / 2;
    checkRing.position.y = 0.1;
    checkRing.visible = false;
    scene.add(checkRing);

    // 2. Chess State & 3D Piece Sync
    const chess = new Chess();
    const piecesGroup = new THREE.Group();
    scene.add(piecesGroup);

    const pieceMeshBySquare = new Map<string, THREE.Group>();
    const animations: AnimatedPiece[] = [];
    const capturedPops: CapturedPop[] = [];

    const rebuildAllPieces = () => {
      for (const m of pieceMeshBySquare.values()) {
        piecesGroup.remove(m);
      }
      pieceMeshBySquare.clear();

      const board = chess.board();
      for (let r = 0; r < 8; r += 1) {
        for (let f = 0; f < 8; f += 1) {
          const cell = board[r][f];
          if (!cell) continue;
          const mesh = createChessPieceMesh(
            cell.type as ChessPieceType,
            cell.color as ChessPieceColor,
          );
          mesh.position.copy(squareToWorld(cell.square));
          piecesGroup.add(mesh);
          pieceMeshBySquare.set(cell.square, mesh);
        }
      }
    };

    rebuildAllPieces();

    let whiteMs = INITIAL_CLOCK_MS;
    let blackMs = INITIAL_CLOCK_MS;
    let lastMove: { from: string; to: string } | null = null;
    let lastSan = '';
    let drawOfferedBy: ChessSide | null = null;
    const capturedByWhite: string[] = [];
    const capturedByBlack: string[] = [];
    let botThinkTimer = 0.85;
    let finished = false;
    let calloutId = 1;
    let calloutBanner: { id: number; text: string; bg: string } | null = null;
    let calloutTimer: ReturnType<typeof setTimeout> | null = null;

    const showCallout = (text: string, bg = '#FFD84D') => {
      calloutBanner = { id: calloutId++, text, bg };
      if (calloutTimer) clearTimeout(calloutTimer);
      calloutTimer = setTimeout(() => {
        calloutBanner = null;
      }, 2200);
    };

    const updateSquareHighlights = () => {
      squareMeshes.forEach((mesh, sq) => {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const base = squareBaseColors.get(sq) ?? '#F5F0DC';
        if (lastMove && (lastMove.from === sq || lastMove.to === sq)) {
          mat.color.set(base === '#F5F0DC' ? '#FDE68A' : '#84CC16');
        } else {
          mat.color.set(base);
        }
      });

      // Highlight checked king
      if (chess.inCheck()) {
        const turnColor = chess.turn();
        const board = chess.board();
        for (let r = 0; r < 8; r += 1) {
          for (let f = 0; f < 8; f += 1) {
            const cell = board[r][f];
            if (cell && cell.type === 'k' && cell.color === turnColor) {
              const p = squareToWorld(cell.square);
              checkRing.position.set(p.x, 0.11, p.z);
              checkRing.visible = true;
            }
          }
        }
      } else {
        checkRing.visible = false;
      }
    };

    const computeLegalMaps = () => {
      const legalMovesBySquare: Record<string, string[]> = {};
      const promotionSquares: Record<string, string[]> = {};
      const moves = chess.moves({ verbose: true });
      for (const m of moves) {
        if (!legalMovesBySquare[m.from]) legalMovesBySquare[m.from] = [];
        if (!legalMovesBySquare[m.from].includes(m.to)) {
          legalMovesBySquare[m.from].push(m.to);
        }
        if (m.flags.includes('p')) {
          if (!promotionSquares[m.from]) promotionSquares[m.from] = [];
          if (!promotionSquares[m.from].includes(m.to)) {
            promotionSquares[m.from].push(m.to);
          }
        }
      }
      return { legalMovesBySquare, promotionSquares };
    };

    const syncAllPhones = (vibrateSide?: ChessSide) => {
      const turn = chess.turn() as ChessSide;
      const { legalMovesBySquare, promotionSquares } = computeLegalMaps();
      const fen = chess.fen();
      const inCheck = chess.inCheck();

      for (const p of room.players) {
        if (p.isBot) continue;
        const role: 'w' | 'b' | 'spectator' =
          p.id === whitePlayer.id
            ? 'w'
            : p.id === blackPlayer.id
              ? 'b'
              : 'spectator';
        const isMyTurn = role === turn;

        onSendPhoneState(
          {
            gameId: 'santai-chess',
            role,
            fen,
            turn,
            whiteName: whitePlayer.name,
            blackName: blackPlayer.name,
            whiteMs,
            blackMs,
            inCheck,
            lastMove,
            legalMovesBySquare: isMyTurn ? legalMovesBySquare : {},
            promotionSquares: isMyTurn ? promotionSquares : {},
            drawOfferedBy,
            vibrate:
              vibrateSide && role === vibrateSide ? 40 : undefined,
          },
          p.id,
        );
      }
    };

    const finishMatch = (
      winner: 'w' | 'b' | 'draw',
      reason: string,
      badgeWinner: string,
    ) => {
      if (finished) return;
      finished = true;
      sfx.victory();

      const headline =
        winner === 'draw'
          ? `Draw! ${reason}`
          : `${winner === 'w' ? whitePlayer.name : blackPlayer.name} wins by ${reason}!`;

      showCallout(
        winner === 'draw' ? '🤝 MATCH DRAW!' : `👑 ${reason.toUpperCase()}!`,
        '#B8F83B',
      );

      const scores: Record<string, { points: number; badge?: string }> = {};
      if (winner === 'draw') {
        scores[whitePlayer.id] = { points: 110, badge: `Draw · ${reason}` };
        scores[blackPlayer.id] = { points: 110, badge: `Draw · ${reason}` };
      } else {
        const winId = winner === 'w' ? whitePlayer.id : blackPlayer.id;
        const loseId = winner === 'w' ? blackPlayer.id : whitePlayer.id;
        scores[winId] = { points: 220, badge: badgeWinner };
        scores[loseId] = { points: 65, badge: 'Good Game' };
      }
      for (const spec of spectators) {
        scores[spec.id] = { points: 35, badge: '👏 Spectator' };
      }

      setTimeout(() => {
        onFinishRound({
          gameId: 'santai-chess',
          headline,
          scores,
        });
      }, 1700);
    };

    const executeMove = (
      from: string,
      to: string,
      promotion: 'q' | 'r' | 'b' | 'n' = 'q',
    ) => {
      if (finished) return;
      const movingSide = chess.turn() as ChessSide;

      let result;
      try {
        result = chess.move({ from, to, promotion });
      } catch {
        return;
      }
      if (!result) return;

      drawOfferedBy = null;
      lastMove = { from: result.from, to: result.to };
      lastSan = result.san;

      // Add +3s blitz increment to player who just moved
      if (movingSide === 'w') whiteMs += INCREMENT_MS;
      else blackMs += INCREMENT_MS;

      // Track captured material
      if (result.captured) {
        if (movingSide === 'w') capturedByWhite.push(result.captured);
        else capturedByBlack.push(result.captured);
      }

      // Animate 3D pieces cleanly
      const movingMesh = pieceMeshBySquare.get(result.from);
      const capturedSq = result.flags.includes('e')
        ? `${result.to[0]}${result.from[1]}`
        : result.to;
      const capturedMesh = pieceMeshBySquare.get(capturedSq);

      if (capturedMesh && capturedMesh !== movingMesh) {
        pieceMeshBySquare.delete(capturedSq);
        capturedPops.push({ mesh: capturedMesh, vy: 5.5, life: 0.45 });
      }

      const isSpecialRebuild =
        result.flags.includes('p') ||
        result.flags.includes('k') ||
        result.flags.includes('q');

      if (isSpecialRebuild || !movingMesh) {
        rebuildAllPieces();
      } else {
        pieceMeshBySquare.delete(result.from);
        pieceMeshBySquare.set(result.to, movingMesh);
        animations.push({
          mesh: movingMesh,
          start: movingMesh.position.clone(),
          end: squareToWorld(result.to),
          progress: 0,
          duration: result.piece === 'n' ? 0.34 : 0.24,
          isKnight: result.piece === 'n',
        });
      }

      // Audio & Callouts
      if (chess.isCheckmate()) {
        sfx.victory();
        updateSquareHighlights();
        syncAllPhones();
        finishMatch(movingSide, 'Checkmate', '♟️ Checkmate!');
        return;
      }
      if (chess.isStalemate()) {
        updateSquareHighlights();
        syncAllPhones();
        finishMatch('draw', 'Stalemate', 'Stalemate');
        return;
      }
      if (chess.isDraw()) {
        updateSquareHighlights();
        syncAllPhones();
        finishMatch('draw', 'Insufficient / Repetition', 'Draw');
        return;
      }

      if (chess.inCheck()) {
        sfx.foul();
        showCallout('⚠️ CHECK!', '#FF5D5D');
      } else if (result.flags.includes('p')) {
        sfx.powerup();
        showCallout('👑 PAWN PROMOTION!', '#B8F83B');
      } else if (result.flags.includes('k') || result.flags.includes('q')) {
        sfx.dash();
        showCallout('🏰 CASTLED!', '#38BDF8');
      } else if (result.captured) {
        sfx.bump();
      } else {
        sfx.pop();
      }

      botThinkTimer = 0.75 + Math.random() * 0.55;
      updateSquareHighlights();
      syncAllPhones(chess.turn() as ChessSide);
    };

    const unsub = subscribeInputs((playerId, input) => {
      if (input.gameId !== 'santai-chess' || finished) return;
      const ci = input as SantaiChessInput;
      const role: ChessSide | null =
        playerId === whitePlayer.id
          ? 'w'
          : playerId === blackPlayer.id
            ? 'b'
            : null;
      if (!role) return;

      if (ci.action === 'move') {
        if (chess.turn() !== role) return;
        executeMove(ci.from, ci.to, ci.promotion ?? 'q');
      } else if (ci.action === 'resign') {
        const winner: ChessSide = role === 'w' ? 'b' : 'w';
        finishMatch(winner, 'Resignation', 'Opponent Resigned');
      } else if (ci.action === 'offer-draw') {
        const opponent = role === 'w' ? blackPlayer : whitePlayer;
        if (opponent.isBot) {
          showCallout(`${opponent.name} declined the draw!`, '#FFD84D');
        } else {
          drawOfferedBy = role;
          showCallout(
            `🤝 ${role === 'w' ? whitePlayer.name : blackPlayer.name} offered a draw`,
            '#FFD84D',
          );
          syncAllPhones(role === 'w' ? 'b' : 'w');
        }
      } else if (ci.action === 'accept-draw') {
        if (drawOfferedBy && drawOfferedBy !== role) {
          finishMatch('draw', 'Mutual Agreement', 'Draw');
        }
      }
    });

    updateSquareHighlights();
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
    let lastClockPhoneSync = 0;
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;

      if (!pausedRef.current && !finished) {
        elapsed += dt;
        const turn = chess.turn() as ChessSide;

        // Tick active blitz clock
        if (turn === 'w') {
          whiteMs = Math.max(0, whiteMs - dt * 1000);
          if (whiteMs <= 0) {
            finishMatch('b', 'Time Out', '⏱ Won on Time');
          }
        } else {
          blackMs = Math.max(0, blackMs - dt * 1000);
          if (blackMs <= 0) {
            finishMatch('w', 'Time Out', '⏱ Won on Time');
          }
        }

        // Bot AI move
        const activePlayer = turn === 'w' ? whitePlayer : blackPlayer;
        if (activePlayer.isBot && animations.length === 0) {
          botThinkTimer -= dt;
          if (botThinkTimer <= 0) {
            const best = chooseBestChessMove(chess);
            if (best) {
              executeMove(
                best.from,
                best.to,
                (best.promotion as 'q' | 'r' | 'b' | 'n') ?? 'q',
              );
            }
          }
        }

        // Smooth 3D piece gliding / Knight hopping
        for (let i = animations.length - 1; i >= 0; i -= 1) {
          const anim = animations[i];
          anim.progress += dt / anim.duration;
          const t = Math.min(1, anim.progress);
          const ease = 1 - Math.pow(1 - t, 3);
          anim.mesh.position.lerpVectors(anim.start, anim.end, ease);
          if (anim.isKnight) {
            anim.mesh.position.y += Math.sin(t * Math.PI) * 1.45;
          }
          if (t >= 1) {
            anim.mesh.position.copy(anim.end);
            animations.splice(i, 1);
          }
        }

        // Captured piece pop-out animation
        for (let i = capturedPops.length - 1; i >= 0; i -= 1) {
          const cp = capturedPops[i];
          cp.life -= dt;
          cp.mesh.position.y += cp.vy * dt;
          cp.vy -= 14 * dt;
          cp.mesh.rotation.x += dt * 7;
          cp.mesh.rotation.z += dt * 5;
          const s = Math.max(0.01, cp.life / 0.45);
          cp.mesh.scale.set(s, s, s);
          if (cp.life <= 0) {
            piecesGroup.remove(cp.mesh);
            capturedPops.splice(i, 1);
          }
        }

        // Pulse check ring
        if (checkRing.visible) {
          const sc = 1 + Math.sin(elapsed * 12) * 0.1;
          checkRing.scale.set(sc, sc, 1);
        }

        // Gentle dynamic camera angle slightly favoring active side
        const targetZ = turn === 'w' ? 10.6 : 9.8;
        const swayX = Math.sin(elapsed * 0.2) * 1.3;
        camera.position.x += (swayX - camera.position.x) * Math.min(1, dt * 2.5);
        camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 2.0);
        camera.lookAt(0, 0.2, 0);

        if (now - lastHud > 140) {
          lastHud = now;
          const whiteMat = capturedByWhite.reduce(
            (sum, p) => sum + (MATERIAL_VALUE[p] ?? 0),
            0,
          );
          const blackMat = capturedByBlack.reduce(
            (sum, p) => sum + (MATERIAL_VALUE[p] ?? 0),
            0,
          );
          setHud({
            turn,
            whiteMs,
            blackMs,
            inCheck: chess.inCheck(),
            lastSan,
            capturedByWhite: [...capturedByWhite],
            capturedByBlack: [...capturedByBlack],
            materialDiff: whiteMat - blackMat,
            callout: calloutBanner,
          });
        }

        // Keep phone clocks synced every ~2s
        if (now - lastClockPhoneSync > 2000) {
          lastClockPhoneSync = now;
          syncAllPhones();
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
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
        }
      });
      renderer.dispose();
    };
  }, [room.players, whitePlayer, blackPlayer, onFinishRound, onSendPhoneState, subscribeInputs]);

  if (!whitePlayer || !blackPlayer) return null;

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col p-3 sm:p-4 select-none relative overflow-hidden">
      {/* Floating Spectator Reactions over the 3D Table */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {reactions.map((r, idx) => (
          <div
            key={r.id}
            className="animate-reaction absolute bottom-16 flex items-center gap-1.5 neo-pill px-3 py-1 bg-white shadow-[3px_3px_0_#141413]"
            style={{
              left: `${12 + ((idx * 19 + r.playerName.length * 11) % 76)}%`,
            }}
          >
            <span className="text-2xl">{r.emoji}</span>
            <span className="text-xs font-extrabold text-[#141413]">
              {r.playerName}
            </span>
          </div>
        ))}
      </div>

      {/* Top Match HUD */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 pb-3 text-white">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-[#141413] text-sm">
            ♟️ Santai Chess · 5+3
          </span>

          {/* White Player Clock Card */}
          <div
            className={`neo-pill px-3 py-1 text-xs flex items-center gap-2 ${
              hud.turn === 'w'
                ? 'bg-[#B8F83B] text-[#141413] ring-2 ring-white'
                : 'bg-white text-[#141413]'
            }`}
          >
            <Avatar
              color={whitePlayer.color}
              accessory={whitePlayer.accessory}
              size={22}
              isBot={whitePlayer.isBot}
            />
            <span>♔ {whitePlayer.name}</span>
            <span className="font-display text-sm">
              {formatClock(hud.whiteMs)}
            </span>
            {hud.materialDiff > 0 && (
              <span className="text-[11px] opacity-75">
                +{hud.materialDiff}
              </span>
            )}
          </div>

          <span className="font-display text-sm text-white/60">VS</span>

          {/* Black Player Clock Card */}
          <div
            className={`neo-pill px-3 py-1 text-xs flex items-center gap-2 ${
              hud.turn === 'b'
                ? 'bg-[#B8F83B] text-[#141413] ring-2 ring-white'
                : 'bg-white/90 text-[#141413]'
            }`}
          >
            <Avatar
              color={blackPlayer.color}
              accessory={blackPlayer.accessory}
              size={22}
              isBot={blackPlayer.isBot}
            />
            <span>♚ {blackPlayer.name}</span>
            <span className="font-display text-sm">
              {formatClock(hud.blackMs)}
            </span>
            {hud.materialDiff < 0 && (
              <span className="text-[11px] opacity-75">
                +{Math.abs(hud.materialDiff)}
              </span>
            )}
          </div>

          {spectators.length > 0 && (
            <span className="neo-pill px-2.5 py-1 bg-white/15 text-white border-white/25 text-xs">
              👀 {spectators.length} cheering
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

      {/* 3D WebGL Chessboard Stage */}
      <div className="flex-1 flex items-center justify-center max-w-6xl w-full mx-auto">
        <div className="w-full aspect-[16/9] max-h-[82vh] rounded-3xl overflow-hidden border-4 border-white/85 shadow-2xl relative bg-[#0F172A]">
          <div ref={containerRef} className="w-full h-full" />

          {/* Last Move & Captured Pieces Strip */}
          <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between gap-2 pointer-events-none">
            <div className="neo-pill px-3 py-1 bg-white/95 text-[#141413] text-xs">
              ♔ Captured:{' '}
              {hud.capturedByWhite.length > 0
                ? hud.capturedByWhite.map((c) => CAPTURE_GLYPH[c] ?? '').join('')
                : '—'}
            </div>

            {hud.lastSan && (
              <div className="neo-pill px-3.5 py-1 bg-[#FFD84D] text-[#141413] font-display text-sm">
                Last move: {hud.lastSan}
              </div>
            )}

            <div className="neo-pill px-3 py-1 bg-white/95 text-[#141413] text-xs">
              ♚ Captured:{' '}
              {hud.capturedByBlack.length > 0
                ? hud.capturedByBlack.map((c) => CAPTURE_GLYPH[c] ?? '').join('')
                : '—'}
            </div>
          </div>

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
