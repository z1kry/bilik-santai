import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Bot, Camera, Flag, Maximize2, Minimize2, Play, Trophy, Users } from 'lucide-react';
import type {
  LumbaCupId,
  LumbaGameMode,
  LumbaPhase,
  LumbaSantaiInput,
  LumbaSantaiPhoneState,
  LumbaTrackId,
  LumbaVehicleId,
  Player,
} from '@bilik-santai/shared';
import type { HostGameProps } from '../types';
import { CUP_POINTS, LUMBA_VEHICLES, VEHICLES_BY_ID } from './vehicleData';
import { LUMBA_CUPS, LUMBA_TRACKS, TRACKS_BY_ID } from './trackData';
import { buildTrack3DScene, createVehicleRig, type VehicleRig } from './racerModels';
import {
  computeFunnyAwards,
  createRaceWorld,
  serializeLiveCars,
  serializeLiveDrops,
  serializeLiveHazards,
  stepRaceWorld,
  triggerEliminatedDurian,
  triggerRacerItem,
  type RaceWorld,
} from './racerPhysics';
import { lumbaAudio } from './racerAudio';

type TvCameraMode = 'overview' | 'follow' | 'heli';

const AI_BOT_PROFILES: { name: string; color: string; vehicleId: LumbaVehicleId }[] = [
  { name: 'Abang Myvi', color: '#38BDF8', vehicleId: 'V01' },
  { name: 'Pakcik Teksi', color: '#EF4444', vehicleId: 'V03' },
  { name: 'Mat Kapcai', color: '#F97316', vehicleId: 'V04' },
  { name: 'Makan Rider', color: '#EC4899', vehicleId: 'V05' },
  { name: 'Tok Durian', color: '#84CC16', vehicleId: 'V06' },
  { name: 'Genting Drift', color: '#A855F7', vehicleId: 'V07' },
  { name: 'Saga Legend', color: '#14B8A6', vehicleId: 'V02' },
  { name: 'Kancil Turbo', color: '#22C55E', vehicleId: 'V08' },
];

interface LeaderboardRow {
  id: string;
  name: string;
  color: string;
  vehicleId: LumbaVehicleId;
  pos: number;
  lap: number;
  driftScore: number;
  hearts: number;
  eliminated: boolean;
  finished: boolean;
  isBot: boolean;
  cupPts: number;
  award?: string;
}

export function LumbaSantaiHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const sendPhoneRef = useRef(onSendPhoneState);
  sendPhoneRef.current = onSendPhoneState;
  const finishRef = useRef(onFinishRound);
  finishRef.current = onFinishRound;

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [phase, setPhase] = useState<LumbaPhase>('garage');
  const [mode, setMode] = useState<LumbaGameMode>('grand-prix');
  const [selectedCup, setSelectedCup] = useState<LumbaCupId>('klang-valley');
  const [selectedTrack, setSelectedTrack] = useState<LumbaTrackId>('T05');
  const [fillAiGrid, setFillAiGrid] = useState(true);
  const [tvCam, setTvCam] = useState<TvCameraMode>('overview');
  const tvCamRef = useRef<TvCameraMode>('overview');
  tvCamRef.current = tvCam;

  // Per-player garage selections
  const [selections, setSelections] = useState<Record<string, { vehicleId: LumbaVehicleId; ready: boolean }>>(() => {
    const init: Record<string, { vehicleId: LumbaVehicleId; ready: boolean }> = {};
    room.players.forEach((p, idx) => {
      init[p.id] = {
        vehicleId: LUMBA_VEHICLES[idx % LUMBA_VEHICLES.length].id,
        ready: p.isBot,
      };
    });
    return init;
  });

  // Cup cumulative state
  const [cupRaceIdx, setCupRaceIdx] = useState(0); // 0..3
  const cupScoresRef = useRef<Record<string, number>>({});
  const [countdownVal, setCountdownVal] = useState(3);
  const [raceRunId, setRaceRunId] = useState(0);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [lastEvent, setLastEvent] = useState('Pick your Malaysian ride on your phone!');
  const [timeLeftSec, setTimeLeftSec] = useState(120);
  const [podiumAwards, setPodiumAwards] = useState<Record<string, string>>({});

  const worldRef = useRef<RaceWorld | null>(null);
  const phaseRef = useRef<LumbaPhase>(phase);
  phaseRef.current = phase;
  const modeRef = useRef<LumbaGameMode>(mode);
  modeRef.current = mode;
  const trackRef = useRef<LumbaTrackId>(selectedTrack);
  trackRef.current = selectedTrack;
  const cupRef = useRef<LumbaCupId>(selectedCup);
  cupRef.current = selectedCup;
  const cupIdxRef = useRef<number>(cupRaceIdx);
  cupIdxRef.current = cupRaceIdx;
  const roomPlayersRef = useRef<Player[]>(room.players);
  roomPlayersRef.current = room.players;
  const selectionsRef = useRef(selections);
  selectionsRef.current = selections;

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Keep selections synced if players join/reconnect + hand off disconnected racers to AI smoothly!
  useEffect(() => {
    setSelections((prev) => {
      let changed = false;
      const next = { ...prev };
      room.players.forEach((p, idx) => {
        if (!next[p.id]) {
          next[p.id] = {
            vehicleId: LUMBA_VEHICLES[idx % LUMBA_VEHICLES.length].id,
            ready: p.isBot,
          };
          changed = true;
        }
      });
      return changed ? next : prev;
    });

    const w = worldRef.current;
    if (w) {
      for (const r of w.racers) {
        if (r.originalIsBot) continue;
        const rp = room.players.find((p) => p.id === r.id);
        const isConn = Boolean(rp && rp.connected);
        if (!isConn && !r.disconnected) {
          r.disconnected = true;
          r.isBot = true;
        } else if (isConn && r.disconnected) {
          r.disconnected = false;
          r.isBot = false;
        }
      }
    }
  }, [room.players]);

  // Broadcast Garage state to phones whenever garage choices update
  useEffect(() => {
    if (phase !== 'garage' && phase !== 'cup-standings' && phase !== 'podium') return;
    const track = TRACKS_BY_ID[selectedTrack];
    const cup = LUMBA_CUPS.find((c) => c.id === selectedCup);
    const garagePlayers = room.players.map((p, idx) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      vehicleId: selections[p.id]?.vehicleId ?? LUMBA_VEHICLES[idx % LUMBA_VEHICLES.length].id,
      ready: Boolean(selections[p.id]?.ready),
    }));

    const winner = leaderboard[0];

    for (const p of room.players) {
      if (p.isBot) continue;
      const sel = selections[p.id] ?? { vehicleId: 'V01' as LumbaVehicleId, ready: false };
      const row = leaderboard.find((r) => r.id === p.id);
      const state: LumbaSantaiPhoneState = {
        gameId: 'lumba-santai',
        phase,
        mode,
        trackId: selectedTrack,
        trackName: track.name,
        cupName: mode === 'malaysia-cup' ? cup?.name : undefined,
        cupRaceIndex: mode === 'malaysia-cup' ? cupRaceIdx + 1 : undefined,
        myId: p.id,
        myVehicleId: sel.vehicleId,
        myReady: sel.ready,
        myPos: row?.pos ?? 1,
        totalRacers: Math.max(room.players.length, fillAiGrid ? 8 : room.players.length),
        myLap: 1,
        totalLaps: track.laps,
        mySpeedKmh: 0,
        myNitro: 25,
        myNitroActive: false,
        myDriftTier: 0,
        myDriftScore: row?.driftScore ?? 0,
        myHeldItem: null,
        myShieldSec: 0,
        myBlindedSec: 0,
        myHighBeamWarn: false,
        myTowed: false,
        mySpunOut: false,
        myFinished: phase === 'podium',
        myHearts: 3,
        myEliminated: false,
        rainIntensity: track.rainIntensity,
        fogIntensity: track.fogIntensity,
        cars: [],
        drops: [],
        hazards: [],
        garagePlayers,
        winnerName: winner?.name,
        myAwardTitle: podiumAwards[p.id],
      };
      sendPhoneRef.current(state, p.id);
    }
  }, [phase, mode, selectedCup, selectedTrack, selections, room.players, fillAiGrid, cupRaceIdx, leaderboard, podiumAwards]);

  // Listen to player phone inputs (Garage selection + live racing controls)
  useEffect(() => {
    const unsub = subscribeInputs((playerId, payload) => {
      if (payload.gameId !== 'lumba-santai') return;
      const input = payload as LumbaSantaiInput;

      if (input.action === 'select-vehicle') {
        setSelections((prev) => ({
          ...prev,
          [playerId]: {
            vehicleId: input.vehicleId,
            ready: prev[playerId]?.ready ?? false,
          },
        }));
        return;
      }

      if (input.action === 'toggle-ready') {
        setSelections((prev) => ({
          ...prev,
          [playerId]: {
            vehicleId: prev[playerId]?.vehicleId ?? 'V01',
            ready: !(prev[playerId]?.ready ?? false),
          },
        }));
        return;
      }

      const w = worldRef.current;
      if (!w || phaseRef.current !== 'racing') return;

      if (input.action === 'drive') {
        const racer = w.racers.find((r) => r.id === playerId);
        if (racer && !racer.isBot) {
          racer.input.steer = Math.max(-1, Math.min(1, input.steer));
          racer.input.drift = Boolean(input.drift);
          racer.input.boost = Boolean(input.boost);
        }
        return;
      }

      if (input.action === 'use-item') {
        triggerRacerItem(w, playerId);
        return;
      }

      if (input.action === 'elim-hazard') {
        triggerEliminatedDurian(w, playerId);
      }
    });
    return unsub;
  }, [subscribeInputs]);

  // Launch a Race (either single track or cup track index)
  const launchRace = (targetTrackId: LumbaTrackId, nextCupIdx = 0) => {
    setSelectedTrack(targetTrackId);
    setCupRaceIdx(nextCupIdx);
    if (nextCupIdx === 0) {
      cupScoresRef.current = {};
    }

    const humansAndLobbyBots = roomPlayersRef.current.slice(0, 8).map((p, idx) => ({
      id: p.id,
      name: p.name,
      color: p.color,
      vehicleId: selectionsRef.current[p.id]?.vehicleId ?? LUMBA_VEHICLES[idx % LUMBA_VEHICLES.length].id,
      isBot: p.isBot,
    }));

    const entrants = [...humansAndLobbyBots];
    if (fillAiGrid && entrants.length < 8) {
      const usedVehicles = new Set(entrants.map((e) => e.vehicleId));
      let botIdx = 0;
      while (entrants.length < 8 && botIdx < AI_BOT_PROFILES.length) {
        const prof = AI_BOT_PROFILES[botIdx++];
        const pickVeh = usedVehicles.has(prof.vehicleId)
          ? (LUMBA_VEHICLES.find((v) => !usedVehicles.has(v.id))?.id ?? prof.vehicleId)
          : prof.vehicleId;
        usedVehicles.add(pickVeh);
        entrants.push({
          id: `ai_racer_${entrants.length}`,
          name: prof.name,
          color: prof.color,
          vehicleId: pickVeh,
          isBot: true,
        });
      }
    }

    worldRef.current = createRaceWorld(targetTrackId, modeRef.current, entrants);
    setCountdownVal(3);
    setPhase('countdown');
    setRaceRunId((n) => n + 1);
  };

  const startFromGarage = () => {
    if (mode === 'malaysia-cup') {
      const cup = LUMBA_CUPS.find((c) => c.id === selectedCup) ?? LUMBA_CUPS[0];
      launchRace(cup.tracks[0], 0);
    } else {
      launchRace(selectedTrack, 0);
    }
  };

  const concludeToRoomResults = (finalRows: LeaderboardRow[], awards: Record<string, string>) => {
    const scores: Record<string, { points: number; badge?: string }> = {};
    const rankPts = [500, 380, 300, 240, 190, 150, 120, 100];
    for (const p of roomPlayersRef.current) {
      const rowIdx = finalRows.findIndex((r) => r.id === p.id);
      const pts = rowIdx >= 0 ? (rankPts[rowIdx] ?? 100) : 80;
      scores[p.id] = {
        points: pts,
        badge: awards[p.id] ?? `#${rowIdx + 1}`,
      };
    }
    const champ = finalRows[0];
    finishRef.current({
      gameId: 'lumba-santai',
      headline: `🏆 ${champ?.name ?? 'Champion'} is Raja Jalanraya in Lumba Santai!`,
      scores,
    });
  };

  // Main 3D Three.js Race Broadcast Loop (only runs during countdown & racing — decoupled from room.players!)
  useEffect(() => {
    if (raceRunId === 0) return;
    const mount = canvasWrapRef.current;
    const world = worldRef.current;
    if (!mount || !world) return;

    const spec = world.built.spec;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(spec.skyTop);
    scene.fog = new THREE.FogExp2(spec.fogColor, spec.fogDensity * 0.65);

    const w = mount.clientWidth || 1280;
    const h = mount.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(50, w / h, 0.5, 650);
    camera.position.set(0, 96, 130);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    // Lighting tailored to track atmosphere
    const hemi = new THREE.HemisphereLight(spec.skyHorizon, spec.groundColor, 0.95);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#FFFBEB', 1.35);
    sun.position.set(60, 120, 75);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -150;
    sun.shadow.camera.right = 150;
    sun.shadow.camera.top = 150;
    sun.shadow.camera.bottom = -150;
    scene.add(sun);

    const trackScene = buildTrack3DScene(world.trackId, false);
    scene.add(trackScene.root);

    // Build all 8 stylized 3D vehicle rigs
    const rigs = new Map<string, VehicleRig>();
    for (const r of world.racers) {
      const rig = createVehicleRig(r.vehicleId, r.color);
      rig.group.position.set(r.x, r.y, r.z);
      rig.group.rotation.y = r.yaw;
      scene.add(rig.group);
      rigs.set(r.id, rig);
    }

    // Mystery Box & Durian 3D Meshes pool
    const boxGeo = new THREE.BoxGeometry(2.1, 2.1, 2.1);
    const boxMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#A855F7',
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.85,
    });
    const durianGeo = new THREE.DodecahedronGeometry(1.15, 0);
    const durianMat = new THREE.MeshStandardMaterial({
      color: '#84CC16',
      emissive: '#FACC15',
      emissiveIntensity: 0.3,
    });
    const dropMeshes = new Map<number, THREE.Mesh>();

    // Hazard 3D Meshes
    const hazardMeshes = new Map<number, THREE.Mesh>();
    for (const hz of world.hazards) {
      let mesh: THREE.Mesh;
      if (hz.kind === 'flood') {
        mesh = new THREE.Mesh(
          new THREE.CircleGeometry(hz.radius, 18),
          new THREE.MeshBasicMaterial({ color: '#0284C7', transparent: true, opacity: 0.55 }),
        );
        mesh.rotation.x = -Math.PI / 2;
      } else if (hz.kind === 'pothole') {
        mesh = new THREE.Mesh(
          new THREE.CircleGeometry(hz.radius, 12),
          new THREE.MeshBasicMaterial({ color: '#0F172A' }),
        );
        mesh.rotation.x = -Math.PI / 2;
      } else if (hz.kind === 'toll') {
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 0.45, 0.45),
          new THREE.MeshBasicMaterial({ color: '#EF4444' }),
        );
        mesh.rotation.y = hz.yaw;
      } else {
        // Crossing Pasar Malam / Monitor Lizard obstacle
        mesh = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 1.3, 1.5),
          new THREE.MeshStandardMaterial({ color: '#65A30D', emissive: '#FACC15', emissiveIntensity: 0.2 }),
        );
      }
      mesh.position.set(hz.x, hz.y, hz.z);
      scene.add(mesh);
      hazardMeshes.set(hz.id, mesh);
    }

    // Monsoon Rain Particles on TV if rainIntensity > 0.2
    let rainPoints: THREE.Points | null = null;
    if (spec.rainIntensity > 0.2) {
      const count = 700;
      const pos = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 260;
        pos[i * 3 + 1] = Math.random() * 65;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 260;
      }
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      rainPoints = new THREE.Points(
        rg,
        new THREE.PointsMaterial({ color: '#BAE6FD', size: 0.9, transparent: true, opacity: 0.65 }),
      );
      scene.add(rainPoints);
    }

    // Countdown sequence (3 -> 2 -> 1 -> GO!)
    let cdTimer = 3.2;
    let lastBeep = 4;
    let phoneSyncAcc = 0;
    let hudSyncAcc = 0;
    let finishHandled = false;

    const camPos = new THREE.Vector3(0, 96, 130);
    const camLook = new THREE.Vector3(0, 0, 0);

    const onResize = () => {
      const nw = mount.clientWidth || 1280;
      const nh = mount.clientHeight || 720;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const broadcastPhones = (cdVal?: number) => {
      const cars = serializeLiveCars(world);
      const drops = serializeLiveDrops(world);
      const hazards = serializeLiveHazards(world);
      const cup = LUMBA_CUPS.find((c) => c.id === cupRef.current);

      for (const r of world.racers) {
        if (r.originalIsBot || r.disconnected) continue;
        const st: LumbaSantaiPhoneState = {
          gameId: 'lumba-santai',
          phase: phaseRef.current,
          mode: world.mode,
          trackId: world.trackId,
          trackName: spec.name,
          cupName: world.mode === 'malaysia-cup' ? cup?.name : undefined,
          cupRaceIndex: world.mode === 'malaysia-cup' ? cupIdxRef.current + 1 : undefined,
          countdownVal: cdVal,
          myId: r.id,
          myVehicleId: r.vehicleId,
          myReady: true,
          myPos: r.pos,
          totalRacers: world.racers.length,
          myLap: Math.min(world.totalLaps, r.lap),
          totalLaps: world.totalLaps,
          mySpeedKmh: Math.round(r.speed * 2.95),
          myNitro: Math.round(r.nitro),
          myNitroActive: r.nitroSec > 0 || r.miniBoostSec > 0,
          myDriftTier: r.driftTier,
          myDriftScore: r.totalDriftScore,
          myHeldItem: r.heldItem,
          myShieldSec: Math.round(r.shieldSec * 10) / 10,
          myBlindedSec: Math.round(r.blindedSec * 10) / 10,
          myHighBeamWarn: r.highBeamWarn,
          myTowed: r.towedSec > 0,
          mySpunOut: r.spunOutSec > 0,
          myFinished: r.finished,
          myHearts: r.hearts,
          myEliminated: r.eliminated,
          rainIntensity: spec.rainIntensity,
          fogIntensity: spec.fogIntensity,
          timeLeftSec: world.mode === 'drift-jam' ? Math.ceil(world.timeLeftSec) : undefined,
          popupText: r.popupText,
          popupTone: r.popupTone,
          hornSeq: r.hornSeq,
          cars,
          drops,
          hazards,
          vibrate: r.vibrateMs > 0 ? r.vibrateMs : undefined,
        };
        sendPhoneRef.current(st, r.id);
      }
    };

    let rafId = 0;
    let lastNow = performance.now();

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.max(0.001, Math.min(0.05, (now - lastNow) / 1000));
      lastNow = now;

      // Handle 3-2-1-GO countdown
      if (phaseRef.current === 'countdown') {
        cdTimer -= dt;
        const ceilVal = Math.max(0, Math.ceil(cdTimer));
        if (ceilVal < lastBeep && ceilVal >= 1) {
          lastBeep = ceilVal;
          setCountdownVal(ceilVal);
          lumbaAudio.playCountdown(false);
          broadcastPhones(ceilVal);
        }
        if (cdTimer <= 0) {
          setCountdownVal(0);
          lumbaAudio.playCountdown(true);
          phaseRef.current = 'racing';
          setPhase('racing');
          broadcastPhones(0);
        }
      } else if (phaseRef.current === 'racing') {
        stepRaceWorld(world, dt);

        if (world.raceFinished && !finishHandled) {
          finishHandled = true;
          lumbaAudio.playVictory();
          const awards = computeFunnyAwards(world.racers);
          setPodiumAwards(awards);

          // Award Malaysia Cup points
          const sorted = [...world.racers].sort((a, b) => a.pos - b.pos);
          sorted.forEach((r, idx) => {
            const base = CUP_POINTS[idx] ?? 1;
            const driftBonus = Math.min(3, Math.floor(r.totalDriftScore / 600));
            const cleanBonus = Math.min(2, r.cleanLapsCount);
            cupScoresRef.current[r.id] = (cupScoresRef.current[r.id] ?? 0) + base + driftBonus + cleanBonus;
          });

          const finalRows: LeaderboardRow[] = sorted.map((r) => ({
            id: r.id,
            name: r.name,
            color: r.color,
            vehicleId: r.vehicleId,
            pos: r.pos,
            lap: r.lap,
            driftScore: r.totalDriftScore,
            hearts: r.hearts,
            eliminated: r.eliminated,
            finished: r.finished,
            isBot: r.isBot,
            cupPts: cupScoresRef.current[r.id] ?? 0,
            award: awards[r.id],
          }));
          if (world.mode === 'malaysia-cup') {
            finalRows.sort((a, b) => b.cupPts - a.cupPts);
          }
          setLeaderboard(finalRows);

          const cupTrackCount =
            LUMBA_CUPS.find((c) => c.id === cupRef.current)?.tracks.length ?? 3;
          if (world.mode === 'malaysia-cup' && cupIdxRef.current < cupTrackCount - 1) {
            phaseRef.current = 'cup-standings';
            setPhase('cup-standings');
          } else {
            phaseRef.current = 'podium';
            setPhase('podium');
          }
        }
      }

      // Animate 3D Track Props (Monorail, Cable Cars, Pulsing Chevrons, Rain, Fireworks)
      if (trackScene.monorailMesh) {
        trackScene.monorailMesh.position.x = -110 + ((now * 0.025) % 220);
      }
      trackScene.cableCars.forEach((cc, i) => {
        cc.position.x = -85 + (((now * 0.012) + i * 58) % 170);
      });
      trackScene.chevronMat.opacity = 0.65 + Math.sin(now * 0.008) * 0.25;

      const showFireworks = world.racers.some((r) => r.lap >= world.totalLaps || r.finished);
      trackScene.fireworkGroups.forEach((fg, idx) => {
        fg.visible = showFireworks;
        if (showFireworks) {
          const pulse = ((now * 0.0014 + idx * 0.27) % 1);
          fg.scale.setScalar(0.35 + pulse * 1.45);
          fg.rotation.y += dt * 1.2;
        }
      });

      if (rainPoints) {
        const attr = rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < attr.count; i++) {
          let y = attr.getY(i) - dt * 55;
          if (y < 0) y = 65;
          attr.setY(i, y);
        }
        attr.needsUpdate = true;
      }

      // Sync 3D Vehicle Rigs
      for (const r of world.racers) {
        const rig = rigs.get(r.id);
        if (!rig) continue;
        rig.group.visible = !r.eliminated;
        rig.group.position.set(r.x, r.y, r.z);
        rig.group.rotation.y = r.yaw;
        // Mopeds lean into turns; cars roll slightly
        const isMoped = VEHICLES_BY_ID[r.vehicleId].isMoped;
        rig.bodyGroup.rotation.z = isMoped ? -r.input.steer * 0.36 : -r.driftAngle * 0.14;
        rig.shieldMesh.visible = r.shieldSec > 0;
        rig.highBeamCone.visible = r.highBeamFlashSec > 0;
        const boosting = r.nitroSec > 0 || r.miniBoostSec > 0;
        for (const fl of rig.nitroFlames) {
          fl.visible = boosting;
          if (boosting) fl.scale.set(1, 0.8 + Math.sin(now * 0.04) * 0.35, 1);
        }
        for (let si = 0; si < rig.sparkPoints.length; si++) {
          const sp = rig.sparkPoints[si];
          sp.visible = r.drifting && r.driftTier > 0;
          if (sp.visible) {
            const mat = sp.material as THREE.MeshBasicMaterial;
            mat.color.set(r.driftTier === 3 ? '#22D3EE' : r.driftTier === 2 ? '#EC4899' : '#FACC15');
            sp.position.y = 0.22 + ((now * 0.02 + si * 0.5) % 0.45);
          }
        }
      }

      // Sync Mystery Boxes & Durians
      const activeDropIds = new Set<number>();
      for (const d of world.drops) {
        if (!d.active) continue;
        activeDropIds.add(d.id);
        let mesh = dropMeshes.get(d.id);
        if (!mesh) {
          mesh = new THREE.Mesh(
            d.kind === 'box' ? boxGeo : durianGeo,
            d.kind === 'box' ? boxMat : durianMat,
          );
          scene.add(mesh);
          dropMeshes.set(d.id, mesh);
        }
        mesh.position.set(d.x, d.y + Math.sin(now * 0.005 + d.id) * 0.32, d.z);
        mesh.rotation.y += dt * (d.kind === 'box' ? 2.2 : 1.0);
        mesh.visible = true;
      }
      for (const [id, mesh] of dropMeshes.entries()) {
        if (!activeDropIds.has(id)) {
          scene.remove(mesh);
          dropMeshes.delete(id);
        }
      }

      // Sync moving hazards
      for (const hz of world.hazards) {
        const m = hazardMeshes.get(hz.id);
        if (m) m.position.set(hz.x, hz.y, hz.z);
      }

      // TV Camera Modes: Dynamic Isometric Overview / Follow Leader / Broadcast Heli
      const leader = world.racers.find((r) => r.pos === 1 && !r.eliminated) ?? world.racers[0];
      const desiredPos = new THREE.Vector3();
      const desiredLook = new THREE.Vector3();

      if (tvCamRef.current === 'follow' && leader) {
        const backX = -Math.sin(leader.yaw) * 26;
        const backZ = -Math.cos(leader.yaw) * 26;
        desiredPos.set(leader.x + backX, leader.y + 14, leader.z + backZ);
        desiredLook.set(leader.x + Math.sin(leader.yaw) * 14, leader.y + 2, leader.z + Math.cos(leader.yaw) * 14);
      } else if (tvCamRef.current === 'heli' && leader) {
        const a = now * 0.00035;
        desiredPos.set(leader.x + Math.cos(a) * 62, leader.y + 48, leader.z + Math.sin(a) * 62);
        desiredLook.set(leader.x, leader.y + 1, leader.z);
      } else {
        // Default: Dynamic Isometric Overview tracking active pack center!
        const activeList = world.racers.filter((r) => !r.eliminated);
        let cx = 0;
        let cz = 0;
        let maxSpread = 45;
        if (activeList.length > 0) {
          for (const r of activeList) {
            cx += r.x;
            cz += r.z;
          }
          cx /= activeList.length;
          cz /= activeList.length;
          for (const r of activeList) {
            const d = Math.hypot(r.x - cx, r.z - cz);
            if (d > maxSpread) maxSpread = d;
          }
        }
        const zoom = Math.min(135, Math.max(58, maxSpread * 1.12));
        desiredPos.set(cx * 0.65, zoom * 0.92, cz * 0.65 + zoom * 0.85);
        desiredLook.set(cx * 0.72, 2, cz * 0.72);
      }

      camPos.lerp(desiredPos, Math.min(1, dt * 4.5));
      camLook.lerp(desiredLook, Math.min(1, dt * 5.5));
      camera.position.copy(camPos);
      camera.lookAt(camLook);

      renderer.render(scene, camera);

      // 20 Hz Phone Sync
      phoneSyncAcc += dt;
      if (phoneSyncAcc >= 0.05) {
        phoneSyncAcc = 0;
        broadcastPhones(phaseRef.current === 'countdown' ? Math.max(1, Math.ceil(cdTimer)) : undefined);
      }

      // 5 Hz TV React HUD Refresh
      hudSyncAcc += dt;
      if (hudSyncAcc >= 0.2) {
        hudSyncAcc = 0;
        const rows: LeaderboardRow[] = [...world.racers]
          .sort((a, b) => a.pos - b.pos)
          .map((r) => ({
            id: r.id,
            name: r.name,
            color: r.color,
            vehicleId: r.vehicleId,
            pos: r.pos,
            lap: Math.min(world.totalLaps, r.lap),
            driftScore: r.totalDriftScore,
            hearts: r.hearts,
            eliminated: r.eliminated,
            finished: r.finished,
            isBot: r.isBot,
            cupPts: cupScoresRef.current[r.id] ?? 0,
          }));
        setLeaderboard(rows);
        setLastEvent(world.lastEventText);
        if (world.mode === 'drift-jam') {
          setTimeLeftSec(Math.ceil(world.timeLeftSec));
        }
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      trackScene.dispose();
      boxGeo.dispose();
      boxMat.dispose();
      durianGeo.dispose();
      durianMat.dispose();
      renderer.dispose();
    };
  }, [raceRunId]);

  const activeTrackSpec = TRACKS_BY_ID[selectedTrack];
  const activeCupSpec = LUMBA_CUPS.find((c) => c.id === selectedCup) ?? LUMBA_CUPS[0];

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[100dvh] bg-[#0B132B] text-white overflow-hidden select-none flex flex-col"
    >
      {/* Top Broadcast Header */}
      <header className="relative z-20 px-3 py-2 bg-[#0F172A]/95 border-b-[3px] border-[#00D4FF]/40 flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="neo-pill bg-[#FF7A1A] text-[#0F172A] px-3 py-0.5 text-xs font-black">
            🏎️ LUMBA SANTAI
          </span>
          <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold">
            {activeTrackSpec.shortName} · {activeTrackSpec.state}
          </span>
          {mode === 'malaysia-cup' && (
            <span className="neo-pill bg-[#00D4FF] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold">
              {activeCupSpec.emoji} Race {cupRaceIdx + 1}/{activeCupSpec.tracks.length}
            </span>
          )}
          {phase === 'racing' && mode === 'drift-jam' && (
            <span className="neo-pill bg-rose-500 text-white px-2.5 py-0.5 text-xs font-extrabold">
              ⏱ {Math.floor(timeLeftSec / 60)}:{String(timeLeftSec % 60).padStart(2, '0')}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(phase === 'racing' || phase === 'countdown') && (
            <>
              <button
                type="button"
                onClick={() =>
                  setTvCam((c) => (c === 'overview' ? 'follow' : c === 'follow' ? 'heli' : 'overview'))
                }
                className="neo-pill bg-[#00D4FF] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold cursor-pointer"
                title="Cycle TV Broadcast Camera"
              >
                <Camera className="w-3.5 h-3.5" />
                {tvCam === 'overview' ? 'Overview' : tvCam === 'follow' ? 'Follow' : 'Heli Cam'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (worldRef.current) worldRef.current.raceFinished = true;
                }}
                className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                Finish
              </button>
            </>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="neo-pill bg-slate-800 text-white border-slate-500 px-2 py-0.5 text-xs cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={onExitToLobby}
            className="neo-pill bg-white text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold cursor-pointer"
          >
            Lobby
          </button>
        </div>
      </header>

      {/* Main Content Stage */}
      <div className="relative flex-1 min-h-0">
        {/* 3D Canvas Mount (always mounted behind racing/countdown overlays) */}
        <div
          ref={canvasWrapRef}
          className={`w-full h-full ${phase === 'garage' ? 'hidden' : 'block'}`}
        />

        {/* ─── PHASE 1: PRE-RACE MALAYSIAN STREET GARAGE ─── */}
        {phase === 'garage' && (
          <div className="w-full h-full overflow-y-auto p-4 bg-gradient-to-br from-[#0B132B] via-[#131C3E] to-[#1E1438]">
            <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left 8 Cols: Mode, Grid & All 16 Circuits (4 Malaysia Cups) */}
              <div className="lg:col-span-8 space-y-3">
                {/* Mode & AI Grid Row */}
                <div className="neo-card bg-[#0F172A] border-[#00D4FF]/50 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="font-display text-sm font-black uppercase tracking-wider text-[#FFC83D]">
                      1. Select Race Mode
                    </span>
                    <button
                      type="button"
                      onClick={() => setFillAiGrid((v) => !v)}
                      className={`neo-pill px-3 py-1 text-xs font-extrabold cursor-pointer ${
                        fillAiGrid ? 'bg-[#22C55E] text-[#0F172A]' : 'bg-slate-700 text-white'
                      }`}
                    >
                      {fillAiGrid ? <Bot className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
                      {fillAiGrid ? 'AI Fill: 8-Car Grid' : 'Humans Only Grid'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'grand-prix', label: '3-Lap Grand Prix', sub: 'Classic Race', emoji: '🏁' },
                        { id: 'malaysia-cup', label: 'Malaysia Cup', sub: '3-Race Series', emoji: '🏆' },
                        { id: 'elimination', label: 'Elimination', sub: '3 Hearts Survival', emoji: '💀' },
                        { id: 'drift-jam', label: 'Drift & Stunt', sub: '2-Min Score Jam', emoji: '🔥' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`rounded-xl border-[3px] p-2.5 text-left transition cursor-pointer ${
                          mode === m.id
                            ? 'bg-[#FFC83D] text-[#0F172A] border-white shadow-[0_0_14px_rgba(255,200,61,0.45)]'
                            : 'bg-slate-900 text-white border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        <div className="text-lg leading-none">{m.emoji}</div>
                        <div className="font-display font-extrabold text-xs mt-1">{m.label}</div>
                        <div className={`text-[10px] font-bold ${mode === m.id ? 'text-slate-800' : 'text-slate-400'}`}>
                          {m.sub}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4 Malaysia Cups + 16 Circuits Selector */}
                <div className="neo-card bg-[#0F172A] border-[#00D4FF]/50 p-3.5 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="font-display text-sm font-black uppercase tracking-wider text-[#00D4FF]">
                      2. Choose Malaysian Circuit (9 Illustrated Tracks · 3 Cups)
                    </span>
                    <div className="flex gap-1.5 flex-wrap">
                      {LUMBA_CUPS.map((cup) => (
                        <button
                          key={cup.id}
                          type="button"
                          onClick={() => {
                            setSelectedCup(cup.id);
                            setSelectedTrack(cup.tracks[0]);
                          }}
                          className={`neo-pill px-2.5 py-1 text-[11px] font-extrabold cursor-pointer ${
                            selectedCup === cup.id
                              ? 'bg-[#00D4FF] text-[#0F172A]'
                              : 'bg-slate-800 text-slate-200 border-slate-600'
                          }`}
                        >
                          {cup.emoji} {cup.name.replace(' Cup', '')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3 Illustrated Track Cards in Active Cup */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {activeCupSpec.tracks.map((tid) => {
                      const t = TRACKS_BY_ID[tid];
                      const active = selectedTrack === tid;
                      return (
                        <button
                          key={tid}
                          type="button"
                          onClick={() => setSelectedTrack(tid)}
                          className={`rounded-2xl border-[3px] overflow-hidden text-left transition cursor-pointer flex flex-col ${
                            active
                              ? 'border-[#FFC83D] ring-2 ring-[#FFC83D]/50 bg-slate-800'
                              : 'border-slate-700 bg-slate-900/90 hover:border-slate-500'
                          }`}
                        >
                          <div
                            className="relative h-24 w-full overflow-hidden flex items-end p-2"
                            style={{
                              background: `linear-gradient(135deg, ${t.skyTop}, ${t.skyHorizon})`,
                            }}
                          >
                            {t.thumbUrl && (
                              <img
                                src={t.thumbUrl}
                                alt={t.name}
                                className="absolute inset-0 w-full h-full object-cover"
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                            <div className="relative z-10 w-full flex items-end justify-between gap-2">
                              <div>
                                <div className="text-[10px] font-black uppercase text-[#FFC83D]">
                                  {t.id} · {t.state}
                                </div>
                                <div className="font-display font-extrabold text-sm leading-tight text-white">
                                  {t.name}
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-full bg-black/70 border border-white/25 text-[10px] font-extrabold text-amber-300 shrink-0">
                                {'★'.repeat(t.difficulty)}
                              </span>
                            </div>
                          </div>
                          <div className="px-2.5 py-1.5 flex items-center justify-between text-[10px] font-bold text-slate-300 gap-2">
                            <span className="truncate">⚠️ {t.primaryHazard}</span>
                            <span className="shrink-0 text-[#00D4FF]">{t.timeLabel}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Right 4 Cols: Racer Garage Grid + Start Button */}
              <div className="lg:col-span-4 neo-card bg-[#0F172A] border-[#FF7A1A]/60 p-3.5 flex flex-col justify-between gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-black uppercase tracking-wider text-[#FF7A1A]">
                      3. Starting Grid ({room.players.length} Joined)
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">
                      Pick car on phone!
                    </span>
                  </div>

                  <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                    {room.players.map((p, idx) => {
                      const sel = selections[p.id];
                      const veh = VEHICLES_BY_ID[sel?.vehicleId ?? LUMBA_VEHICLES[idx % LUMBA_VEHICLES.length].id];
                      return (
                        <div
                          key={p.id}
                          className="rounded-xl border-2 border-slate-700 bg-slate-900/90 p-2 flex items-center gap-2.5"
                        >
                          <img
                            src={veh.cardUrl}
                            alt={veh.name}
                            className="w-16 h-10 rounded-lg object-cover bg-slate-800 border border-slate-600 shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: p.color }}
                              />
                              <span className="font-extrabold text-xs truncate">{p.name}</span>
                            </div>
                            <div className="text-[11px] font-bold text-[#00D4FF] truncate">
                              {veh.shortName} · {veh.plate}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black shrink-0 ${
                              sel?.ready
                                ? 'bg-[#22C55E] text-[#0F172A]'
                                : 'bg-slate-700 text-slate-300'
                            }`}
                          >
                            {sel?.ready ? 'READY' : 'PICKING'}
                          </span>
                        </div>
                      );
                    })}
                    {fillAiGrid && room.players.length < 8 && (
                      <div className="rounded-xl border-2 border-dashed border-slate-700 p-2 text-center text-[11px] font-bold text-slate-400">
                        + {8 - room.players.length} Malaysian AI Street Racers filling the grid!
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startFromGarage}
                  className="neo-btn bg-[#22C55E] text-[#0F172A] w-full py-4 text-xl font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Play className="w-6 h-6 fill-current" />
                  MULAKAN LUMBA!
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─── COUNTDOWN LIGHTS OVERLAY ─── */}
        {phase === 'countdown' && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/35">
            <div className="neo-pill bg-[#0F172A] text-[#FFC83D] border-[#FFC83D] px-5 py-1.5 text-sm font-black mb-3">
              🏁 {activeTrackSpec.name.toUpperCase()}
            </div>
            <div className="font-display text-9xl font-black text-[#FFC83D] drop-shadow-[0_6px_0_#0F172A] animate-pop">
              {countdownVal > 0 ? countdownVal : 'GO!'}
            </div>
          </div>
        )}

        {/* ─── LIVE BROADCAST HUD (LEFT LEADERBOARD + BOTTOM TICKER) ─── */}
        {(phase === 'racing' || phase === 'countdown') && (
          <>
            <div className="pointer-events-none absolute top-3 left-3 z-10 w-56 space-y-1">
              {leaderboard.map((r) => (
                <div
                  key={r.id}
                  className={`rounded-lg border-2 px-2.5 py-1 flex items-center justify-between text-[11px] font-extrabold backdrop-blur-sm ${
                    r.eliminated
                      ? 'bg-slate-900/60 border-slate-700 text-slate-500 line-through'
                      : r.pos === 1
                        ? 'bg-[#FFC83D]/95 border-[#0F172A] text-[#0F172A]'
                        : 'bg-[#0F172A]/85 border-slate-600 text-white'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-4 text-center font-black">#{r.pos}</span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60"
                      style={{ backgroundColor: r.color }}
                    />
                    <span className="truncate">{r.name}</span>
                  </div>
                  <div className="shrink-0 flex items-center gap-1 text-[10px]">
                    {mode === 'drift-jam' ? (
                      <span className="text-[#00D4FF]">{r.driftScore}</span>
                    ) : mode === 'elimination' ? (
                      <span>{'❤️'.repeat(Math.max(0, r.hearts))}</span>
                    ) : (
                      <span>L{r.lap}/{activeTrackSpec.laps}</span>
                    )}
                    {r.isBot && <span className="opacity-70">🤖</span>}
                  </div>
                </div>
              ))}
            </div>

            <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 neo-pill bg-[#0F172A]/92 border-[#00D4FF] text-white px-4 py-1.5 text-xs font-extrabold max-w-[90%] truncate">
              🏎️ {lastEvent}
            </div>
          </>
        )}

        {/* ─── CUP INTERMISSION / FINAL PODIUM OVERLAY ─── */}
        {(phase === 'cup-standings' || phase === 'podium') && (
          <div className="absolute inset-0 z-30 bg-[#0B132B]/88 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="neo-card bg-[#0F172A] border-[#FFC83D] max-w-2xl w-full p-5 space-y-4">
              <div className="text-center space-y-1">
                <div className="neo-pill bg-[#FFC83D] text-[#0F172A] px-3.5 py-0.5 text-xs font-black inline-flex">
                  {phase === 'cup-standings'
                    ? `🏆 ${activeCupSpec.name} · Race ${cupRaceIdx + 1}/${activeCupSpec.tracks.length} Complete`
                    : '🏆 LUMBA SANTAI · MALAYSIAN STREET PODIUM'}
                </div>
                <h2 className="font-display text-3xl font-black text-white">
                  {leaderboard[0]?.name} Takes the Checkered Flag!
                </h2>
              </div>

              <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                {leaderboard.map((r, idx) => (
                  <div
                    key={r.id}
                    className={`rounded-xl border-2 px-3 py-2 flex items-center justify-between gap-2 text-xs font-extrabold ${
                      idx === 0
                        ? 'bg-[#FFC83D] text-[#0F172A] border-white'
                        : 'bg-slate-900 text-white border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-display text-base font-black w-6">#{idx + 1}</span>
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black"
                        style={{ backgroundColor: r.color }}
                      />
                      <span className="truncate">{r.name}</span>
                      <span className={`text-[10px] ${idx === 0 ? 'text-slate-800' : 'text-slate-400'}`}>
                        ({VEHICLES_BY_ID[r.vehicleId].shortName})
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {podiumAwards[r.id] && (
                        <span className="px-2 py-0.5 rounded-full bg-black/25 text-[10px] font-black">
                          {podiumAwards[r.id]}
                        </span>
                      )}
                      <span className="font-display text-sm font-black">
                        {mode === 'drift-jam'
                          ? `${r.driftScore} pts`
                          : mode === 'malaysia-cup'
                            ? `${r.cupPts} pts`
                            : `🔥 ${r.driftScore}`}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-center gap-3 flex-wrap">
                {phase === 'cup-standings' ? (
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = cupRaceIdx + 1;
                      launchRace(activeCupSpec.tracks[nextIdx], nextIdx);
                    }}
                    className="neo-btn bg-[#22C55E] text-[#0F172A] px-6 py-3 text-base font-black cursor-pointer"
                  >
                    ▶ Next Race ({TRACKS_BY_ID[activeCupSpec.tracks[cupRaceIdx + 1]].shortName})
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setPhase('garage')}
                      className="neo-btn bg-[#00D4FF] text-[#0F172A] px-5 py-2.5 text-sm font-black cursor-pointer"
                    >
                      🏎️ Back to Garage
                    </button>
                    <button
                      type="button"
                      onClick={() => concludeToRoomResults(leaderboard, podiumAwards)}
                      className="neo-btn bg-[#FFC83D] text-[#0F172A] px-5 py-2.5 text-sm font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trophy className="w-4 h-4" />
                      Award Room Points
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Floating Emoji Cheers */}
        {reactions.length > 0 && (
          <div className="pointer-events-none absolute bottom-4 right-4 z-20 flex flex-col items-end gap-1.5">
            {reactions.slice(-4).map((r) => (
              <div
                key={r.id}
                className="neo-pill bg-white text-[#0F172A] px-3 py-1 text-sm font-extrabold animate-pop"
              >
                <span className="text-lg">{r.emoji}</span>
                <span>{r.playerName}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
