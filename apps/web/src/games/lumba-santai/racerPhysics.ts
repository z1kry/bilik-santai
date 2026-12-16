import type {
  LumbaGameMode,
  LumbaItemId,
  LumbaLiveCar,
  LumbaLiveDrop,
  LumbaLiveHazard,
  LumbaTrackId,
  LumbaVehicleId,
} from '@bilik-santai/shared';
import { getBuiltTrackCurve, type BuiltTrackCurve } from './trackData';
import { VEHICLES_BY_ID } from './vehicleData';

export interface RacerInputState {
  steer: number; // -1..+1
  drift: boolean;
  boost: boolean;
}

export interface RacerEntity {
  id: string;
  name: string;
  color: string;
  vehicleId: LumbaVehicleId;
  isBot: boolean;
  originalIsBot: boolean;
  disconnected: boolean;
  /** Progress along spline in laps (e.g. 1.35 = lap 2, 35% around) */
  totalProgress: number;
  lap: number;
  lateral: number; // -halfW..+halfW
  lateralVel: number;
  speed: number;   // world units / sec (approx 1 unit/s ≈ 2.9 km/h)
  x: number;
  y: number;
  z: number;
  yaw: number;
  driftAngle: number;
  drifting: boolean;
  driftDir: number; // -1 | 0 | 1
  driftHoldSec: number;
  driftTier: 0 | 1 | 2 | 3;
  comboScore: number;
  comboTimer: number;
  totalDriftScore: number;
  nitro: number; // 0..100
  nitroSec: number;
  miniBoostSec: number;
  slipstreamSec: number;
  heldItem: LumbaItemId | null;
  shieldSec: number;
  blindedSec: number;
  highBeamFlashSec: number;
  highBeamWarn: boolean;
  spunOutSec: number;
  towedSec: number;
  stallSec: number;
  cleanLapIntact: boolean;
  cleanLapsCount: number;
  hearts: number;
  eliminated: boolean;
  finished: boolean;
  finishTime: number;
  pos: number;
  // Fun award trackers
  highBeamsFired: number;
  duriansHit: number;
  towsTaken: number;
  // Live input & AI
  input: RacerInputState;
  aiTargetLane: number;
  aiLaneTimer: number;
  // Per-player HUD feedback
  popupText?: string;
  popupTone?: 'drift' | 'nitro' | 'item' | 'warn' | 'win';
  popupUntil: number;
  hornSeq: number;
  vibrateMs: number;
}

export interface TrackDropEntity {
  id: number;
  kind: 'box' | 'durian';
  t: number;
  lateral: number;
  x: number;
  y: number;
  z: number;
  active: boolean;
  respawnTimer: number;
  ownerId?: string;
  ttl?: number;
}

export interface TrackHazardEntity {
  id: number;
  kind: 'flood' | 'pothole' | 'crowd' | 'toll';
  t: number;
  baseLateral: number;
  lateral: number;
  radius: number;
  phase: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface RaceWorld {
  trackId: LumbaTrackId;
  built: BuiltTrackCurve;
  mode: LumbaGameMode;
  totalLaps: number;
  elapsed: number;
  timeLeftSec: number;
  elimTickTimer: number;
  racers: RacerEntity[];
  drops: TrackDropEntity[];
  hazards: TrackHazardEntity[];
  nextDropId: number;
  raceFinished: boolean;
  firstFinisherTime: number | null;
  lastEventText: string;
}

function sampleTrackPose(built: BuiltTrackCurve, tNorm: number, lateral: number) {
  const t = ((tNorm % 1) + 1) % 1;
  const pos = built.curve.getPointAt(t);
  const tangent = built.curve.getTangentAt(t).normalize();
  const rightX = -tangent.z;
  const rightZ = tangent.x;
  const yaw = Math.atan2(tangent.x, tangent.z);
  return {
    x: pos.x + rightX * lateral,
    y: pos.y,
    z: pos.z + rightZ * lateral,
    yaw,
    tangent,
  };
}

export function createRaceWorld(
  trackId: LumbaTrackId,
  mode: LumbaGameMode,
  entrants: {
    id: string;
    name: string;
    color: string;
    vehicleId: LumbaVehicleId;
    isBot: boolean;
  }[],
): RaceWorld {
  const built = getBuiltTrackCurve(trackId);
  const spec = built.spec;
  const totalLaps = mode === 'drift-jam' ? 99 : mode === 'elimination' ? 99 : spec.laps;

  const racers: RacerEntity[] = entrants.map((e, idx) => {
    const row = Math.floor(idx / 2);
    const col = idx % 2 === 0 ? -1 : 1;
    const startT = (((1 - (0.015 + row * 0.012)) % 1) + 1) % 1;
    const startLat = col * Math.min(3.8, spec.roadWidth * 0.22);
    const pose = sampleTrackPose(built, startT, startLat);

    return {
      id: e.id,
      name: e.name,
      color: e.color,
      vehicleId: e.vehicleId,
      isBot: e.isBot,
      originalIsBot: e.isBot,
      disconnected: false,
      totalProgress: -(0.015 + row * 0.012),
      lap: 1,
      lateral: startLat,
      lateralVel: 0,
      speed: 0,
      x: pose.x,
      y: pose.y,
      z: pose.z,
      yaw: pose.yaw,
      driftAngle: 0,
      drifting: false,
      driftDir: 0,
      driftHoldSec: 0,
      driftTier: 0,
      comboScore: 0,
      comboTimer: 0,
      totalDriftScore: 0,
      nitro: 25,
      nitroSec: 0,
      miniBoostSec: 0,
      slipstreamSec: 0,
      heldItem: null,
      shieldSec: 0,
      blindedSec: 0,
      highBeamFlashSec: 0,
      highBeamWarn: false,
      spunOutSec: 0,
      towedSec: 0,
      stallSec: 0,
      cleanLapIntact: true,
      cleanLapsCount: 0,
      hearts: 3,
      eliminated: false,
      finished: false,
      finishTime: 0,
      pos: idx + 1,
      highBeamsFired: 0,
      duriansHit: 0,
      towsTaken: 0,
      input: { steer: 0, drift: false, boost: false },
      aiTargetLane: startLat,
      aiLaneTimer: 1 + idx * 0.3,
      popupUntil: 0,
      hornSeq: 0,
      vibrateMs: 0,
    };
  });

  // Populate Mystery Boxes across 4 iconic rows around the circuit
  let nextDropId = 1;
  const drops: TrackDropEntity[] = [];
  const boxRows = [0.16, 0.38, 0.62, 0.84];
  const halfW = spec.roadWidth * 0.5;
  for (const rowT of boxRows) {
    for (const laneFrac of [-0.52, 0, 0.52]) {
      const lat = laneFrac * (halfW - 2.2);
      const pose = sampleTrackPose(built, rowT, lat);
      drops.push({
        id: nextDropId++,
        kind: 'box',
        t: rowT,
        lateral: lat,
        x: pose.x,
        y: pose.y + 1.1,
        z: pose.z,
        active: true,
        respawnTimer: 0,
      });
    }
  }

  // Populate Track-Specific Hazards
  const hazards: TrackHazardEntity[] = [];
  let hazId = 1;
  if (spec.hasFloodZones) {
    for (const ft of [0.26, 0.72]) {
      const lat = ft < 0.5 ? -2.6 : 2.6;
      const pose = sampleTrackPose(built, ft, lat);
      hazards.push({
        id: hazId++,
        kind: 'flood',
        t: ft,
        baseLateral: lat,
        lateral: lat,
        radius: 4.5,
        phase: 0,
        x: pose.x,
        y: pose.y + 0.08,
        z: pose.z,
        yaw: pose.yaw,
      });
    }
  }
  if (spec.hasPotholes) {
    for (const pt of [0.22, 0.51, 0.77]) {
      const lat = ((hazId % 3) - 1) * 3.2;
      const pose = sampleTrackPose(built, pt, lat);
      hazards.push({
        id: hazId++,
        kind: 'pothole',
        t: pt,
        baseLateral: lat,
        lateral: lat,
        radius: 2.1,
        phase: 0,
        x: pose.x,
        y: pose.y + 0.08,
        z: pose.z,
        yaw: pose.yaw,
      });
    }
  }
  if (spec.hasCrossingHazard) {
    for (const ct of [0.31, 0.69]) {
      const pose = sampleTrackPose(built, ct, 0);
      hazards.push({
        id: hazId++,
        kind: 'crowd',
        t: ct,
        baseLateral: 0,
        lateral: 0,
        radius: 2.4,
        phase: ct * 10,
        x: pose.x,
        y: pose.y + 0.8,
        z: pose.z,
        yaw: pose.yaw,
      });
    }
  }
  if (spec.hasTollPlaza) {
    // 2 closed cash/barrier toll gates (outer right lanes) — SmartTAG/TnG left lanes open, or Shield blasts through!
    for (const lat of [2.4, 7.2]) {
      const pose = sampleTrackPose(built, 0.48, lat);
      hazards.push({
        id: hazId++,
        kind: 'toll',
        t: 0.48,
        baseLateral: lat,
        lateral: lat,
        radius: 2.2,
        phase: 0,
        x: pose.x,
        y: pose.y + 1.0,
        z: pose.z,
        yaw: pose.yaw,
      });
    }
  }

  return {
    trackId,
    built,
    mode,
    totalLaps,
    elapsed: 0,
    timeLeftSec: mode === 'drift-jam' ? 120 : 240,
    elimTickTimer: 16,
    racers,
    drops,
    hazards,
    nextDropId,
    raceFinished: false,
    firstFinisherTime: null,
    lastEventText: `${spec.name} — Engines Ready!`,
  };
}

function setPopup(
  r: RacerEntity,
  now: number,
  text: string,
  tone: 'drift' | 'nitro' | 'item' | 'warn' | 'win',
  vibrate = 0,
) {
  r.popupText = text;
  r.popupTone = tone;
  r.popupUntil = now + 2.0;
  if (vibrate > 0) r.vibrateMs = Math.max(r.vibrateMs, vibrate);
}

function rollPowerUp(pos: number): LumbaItemId {
  const r = Math.random();
  // Rubber-banding: 6th-8th place get higher Teh Tarik Nitro & Shield odds!
  if (pos >= 6) {
    if (r < 0.5) return 'teh-tarik';
    if (r < 0.72) return 'shield';
    if (r < 0.88) return 'high-beam';
    return 'durian';
  }
  if (r < 0.3) return 'durian';
  if (r < 0.6) return 'teh-tarik';
  if (r < 0.8) return 'high-beam';
  return 'shield';
}

export function triggerRacerItem(world: RaceWorld, racerId: string) {
  const r = world.racers.find((x) => x.id === racerId);
  if (!r || r.eliminated || r.finished) return;
  const spec = VEHICLES_BY_ID[r.vehicleId];

  // Empty ITEM button -> Signature Malaysian Vehicle Horn Taunt!
  if (!r.heldItem) {
    r.hornSeq += 1;
    setPopup(r, world.elapsed, `📣 HONK! (${spec.plate})`, 'item', 18);
    return;
  }

  const item = r.heldItem;
  r.heldItem = null;

  if (item === 'teh-tarik') {
    const dur = r.vehicleId === 'V07' ? 4.3 : 3.5; // Modified Tuner Nitro Overcharge
    r.nitroSec = Math.max(r.nitroSec, dur);
    setPopup(r, world.elapsed, '🧋 TEH TARIK NITRO!', 'nitro', 36);
    world.lastEventText = `🧋 ${r.name} unleashed TEH TARIK NITRO!`;
    return;
  }

  if (item === 'shield') {
    r.shieldSec = 6.0;
    setPopup(r, world.elapsed, "🛡️ TOUCH 'N GO SHIELD!", 'item', 24);
    world.lastEventText = `🛡️ ${r.name} activated Touch 'n Go Shield!`;
    return;
  }

  if (item === 'durian') {
    // Drop spiky Durian Bomb right behind racer
    const dropT = (((r.totalProgress - 0.012) % 1) + 1) % 1;
    const pose = sampleTrackPose(world.built, dropT, r.lateral);
    world.drops.push({
      id: world.nextDropId++,
      kind: 'durian',
      t: dropT,
      lateral: r.lateral,
      x: pose.x,
      y: pose.y + 0.85,
      z: pose.z,
      active: true,
      respawnTimer: 0,
      ownerId: r.id,
      ttl: 18,
    });
    setPopup(r, world.elapsed, '🥭 DURIAN BOMB DROPPED!', 'item', 28);
    world.lastEventText = `🥭 ${r.name} dropped a spiky Durian Bomb!`;
    return;
  }

  if (item === 'high-beam') {
    r.highBeamFlashSec = 0.85;
    r.highBeamsFired += 1;
    let hitCount = 0;
    for (const target of world.racers) {
      if (target.id === r.id || target.eliminated || target.finished) continue;
      const dtAhead = target.totalProgress - r.totalProgress;
      const latDiff = Math.abs(target.lateral - r.lateral);
      if (dtAhead > 0.005 && dtAhead < 0.09 && latDiff < 6.0) {
        if (target.shieldSec > 0) {
          target.shieldSec = 0;
          setPopup(target, world.elapsed, '🛡️ SHIELD BLOCKED HIGH-BEAM!', 'item', 24);
        } else {
          target.blindedSec = 3.0;
          setPopup(target, world.elapsed, '🔦 BLINDED! HIGH-BEAM FLASH!', 'warn', 45);
          hitCount += 1;
        }
      }
    }
    setPopup(
      r,
      world.elapsed,
      hitCount > 0 ? `🔦 HIGH-BEAM FLASHED ${hitCount}!` : '🔦 HIGH-BEAM FLASH!',
      'item',
      25,
    );
    world.lastEventText = `🔦 ${r.name} flashed High-Beams down the straight!`;
  }
}

export function triggerEliminatedDurian(world: RaceWorld, racerId: string) {
  const r = world.racers.find((x) => x.id === racerId);
  if (!r || !r.eliminated) return;
  // Drop a chaos durian slightly ahead of the race leader!
  const leader = world.racers.find((x) => !x.eliminated && !x.finished);
  if (!leader) return;
  const dropT = (((leader.totalProgress + 0.05) % 1) + 1) % 1;
  const lat = (Math.random() - 0.5) * (world.built.spec.roadWidth * 0.6);
  const pose = sampleTrackPose(world.built, dropT, lat);
  world.drops.push({
    id: world.nextDropId++,
    kind: 'durian',
    t: dropT,
    lateral: lat,
    x: pose.x,
    y: pose.y + 0.85,
    z: pose.z,
    active: true,
    respawnTimer: 0,
    ownerId: r.id,
    ttl: 12,
  });
  r.hornSeq += 1;
  world.lastEventText = `💀 ${r.name} dropped a Chaos Durian ahead of the pack!`;
}

export function stepRaceWorld(world: RaceWorld, dt: number) {
  if (world.raceFinished) return;
  world.elapsed += dt;
  const built = world.built;
  const spec = built.spec;
  const halfW = spec.roadWidth * 0.5;

  // Drift Jam 2-minute countdown
  if (world.mode === 'drift-jam') {
    world.timeLeftSec = Math.max(0, world.timeLeftSec - dt);
    if (world.timeLeftSec <= 0) {
      world.raceFinished = true;
      world.lastEventText = '⏱️ TIME UP! Tallying Drift & Stunt Champions!';
      return;
    }
  }

  // Update Mystery Box respawns & Durian TTLs
  for (let i = world.drops.length - 1; i >= 0; i--) {
    const d = world.drops[i];
    if (d.kind === 'box' && !d.active) {
      d.respawnTimer -= dt;
      if (d.respawnTimer <= 0) d.active = true;
    }
    if (d.kind === 'durian' && d.ttl !== undefined) {
      d.ttl -= dt;
      if (d.ttl <= 0 || !d.active) {
        world.drops.splice(i, 1);
      }
    }
  }

  // Animate moving crossing hazards (Pasar Malam Crowd / Monitor Lizard)
  for (const h of world.hazards) {
    if (h.kind === 'crowd') {
      h.phase += dt * 1.45;
      h.lateral = Math.sin(h.phase) * (halfW - 2.6);
      const pose = sampleTrackPose(built, h.t, h.lateral);
      h.x = pose.x;
      h.y = pose.y + 0.8;
      h.z = pose.z;
      h.yaw = pose.yaw;
    }
  }

  // Compute leader progress for rubber-banding & Abang Tow
  const activeRacers = world.racers.filter((r) => !r.eliminated);
  let leaderProg = -1;
  for (const r of activeRacers) {
    if (r.totalProgress > leaderProg) leaderProg = r.totalProgress;
  }

  // Step each racer
  for (const r of world.racers) {
    r.vibrateMs = 0;
    r.highBeamWarn = false;
    if (r.popupUntil > 0 && world.elapsed > r.popupUntil) {
      r.popupText = undefined;
      r.popupTone = undefined;
      r.popupUntil = 0;
    }
    if (r.eliminated) continue;

    const vSpec = VEHICLES_BY_ID[r.vehicleId];

    // Timers
    if (r.nitroSec > 0) r.nitroSec = Math.max(0, r.nitroSec - dt);
    if (r.miniBoostSec > 0) r.miniBoostSec = Math.max(0, r.miniBoostSec - dt);
    if (r.shieldSec > 0) r.shieldSec = Math.max(0, r.shieldSec - dt);
    if (r.blindedSec > 0) r.blindedSec = Math.max(0, r.blindedSec - dt);
    if (r.highBeamFlashSec > 0) r.highBeamFlashSec = Math.max(0, r.highBeamFlashSec - dt);
    if (r.spunOutSec > 0) r.spunOutSec = Math.max(0, r.spunOutSec - dt);
    if (r.towedSec > 0) r.towedSec = Math.max(0, r.towedSec - dt);
    if (r.stallSec > 0) r.stallSec = Math.max(0, r.stallSec - dt);
    if (r.comboTimer > 0) {
      r.comboTimer -= dt;
      if (r.comboTimer <= 0) r.comboScore = 0;
    }

    // Smart AI Bot Steering & Decisions (also covers finished cars coasting & disconnected humans!)
    if (r.isBot || r.finished) {
      r.aiLaneTimer -= dt;
      if (r.aiLaneTimer <= 0) {
        r.aiLaneTimer = 0.8 + Math.random() * 1.4;
        r.aiTargetLane = (Math.random() - 0.5) * (spec.roadWidth * 0.56);
      }
      // Dodge nearby Durians or Toll Barriers
      const curT = ((r.totalProgress % 1) + 1) % 1;
      for (const h of world.hazards) {
        const dtAhead = ((h.t - curT + 1) % 1);
        if (dtAhead > 0.004 && dtAhead < 0.065 && Math.abs(h.lateral - r.aiTargetLane) < h.radius + 1.8) {
          r.aiTargetLane = h.lateral > 0 ? -(halfW * 0.48) : halfW * 0.48;
        }
      }
      for (const d of world.drops) {
        if (d.kind === 'durian' && d.active) {
          const dtAhead = ((d.t - curT + 1) % 1);
          if (dtAhead > 0.004 && dtAhead < 0.06 && Math.abs(d.lateral - r.aiTargetLane) < 3.0) {
            r.aiTargetLane = d.lateral > 0 ? -(halfW * 0.45) : halfW * 0.45;
          }
        }
      }
      const laneErr = r.aiTargetLane - r.lateral;
      r.input.steer = Math.max(-1, Math.min(1, laneErr * 0.28));
      // Drift through curved segments!
      const p0 = built.curve.getTangentAt(curT);
      const p1 = built.curve.getTangentAt((curT + 0.03) % 1);
      const curveCross = p0.x * p1.z - p0.z * p1.x;
      r.input.drift = !r.finished && Math.abs(curveCross) > 0.14;
      r.input.boost = !r.finished && r.nitro >= 65 && Math.abs(curveCross) < 0.12;
      if (!r.finished && r.heldItem && Math.random() < dt * 0.75) {
        triggerRacerItem(world, r.id);
      }
    }

    // Stored Nitro Activation on BOOST hold/tap
    if (r.input.boost && r.nitro >= 22 && r.nitroSec <= 0 && !r.finished) {
      const drain = Math.min(r.nitro, 38);
      r.nitro -= drain;
      const mult = r.vehicleId === 'V07' ? 1.25 : 1.0;
      r.nitroSec = (1.35 + (drain / 100) * 1.4) * mult;
      setPopup(
        r,
        world.elapsed,
        r.comboScore >= 600 ? `+${r.comboScore + 300} NITRO DRIFT COMBO!` : '🔥 NITRO BOOST!',
        'nitro',
        30,
      );
      if (r.comboScore > 0) {
        r.comboScore += 300;
        r.totalDriftScore += 300;
        r.comboTimer = 3.2;
      }
    }

    // Effective Steer (reversed if High-Beam blinded!)
    let steer = Math.max(-1, Math.min(1, r.input.steer));
    if (r.blindedSec > 0) steer = -steer;

    // Base Vehicle Performance tuned for crisp 110..215 km/h arcade feel
    const statSpeed = 48 + vSpec.stats.topSpeed * 4.4; // ~61..70 u/s (~175..205 km/h)
    const statAccel = 26 + vSpec.stats.acceleration * 4.2;
    const statHandl = 12 + vSpec.stats.handling * 2.4 + (r.vehicleId === 'V08' ? 3.2 : 0);

    // Rubber-banding keeps all 8 players in an exciting pack!
    const gapBehind = Math.max(0, leaderProg - r.totalProgress);
    const rubberBoost = r.pos >= 2 ? 1 + Math.min(0.14, gapBehind * 0.45) : 1;

    // Surface friction (Kampung Pickup V06 ignores mud/flood penalties!)
    let surfaceMult = 1.0;
    if (spec.surface === 'mud' && r.vehicleId !== 'V06' && r.nitroSec <= 0) {
      surfaceMult = 0.88;
    }

    let targetSpeed = statSpeed * rubberBoost * surfaceMult;
    if (r.nitroSec > 0) targetSpeed *= r.vehicleId === 'V07' ? 1.38 : 1.32;
    else if (r.miniBoostSec > 0) targetSpeed *= 1.18;
    else if (r.slipstreamSec > 1.0) {
      targetSpeed *= r.vehicleId === 'V01' ? 1.18 : 1.12;
    }

    if (r.finished) targetSpeed *= 0.55;
    if (r.spunOutSec > 0 || r.stallSec > 0) targetSpeed = 8;
    if (r.towedSec > 0) targetSpeed = 52;

    // Drift State Machine (Tier 1 Amber / Tier 2 Magenta / Tier 3 Cyan+Magenta)
    const canDrift = r.input.drift && r.speed > 26 && r.spunOutSec <= 0 && r.stallSec <= 0 && !r.finished;
    if (canDrift) {
      if (!r.drifting) {
        r.drifting = true;
        r.driftDir = Math.abs(steer) > 0.12 ? Math.sign(steer) : 1;
        r.driftHoldSec = 0;
      }
      const driftChargeRate = (r.vehicleId === 'V02' ? 1.25 : 1.0) * (1 + vSpec.stats.drift * 0.05);
      r.driftHoldSec += dt * driftChargeRate;
      const newTier: 0 | 1 | 2 | 3 =
        r.driftHoldSec >= 2.1 ? 3 : r.driftHoldSec >= 1.35 ? 2 : r.driftHoldSec >= 0.65 ? 1 : 0;
      if (newTier > r.driftTier) {
        r.driftTier = newTier;
        const pts = newTier === 3 ? 450 : newTier === 2 ? 300 : 150;
        r.comboScore += pts;
        r.totalDriftScore += pts;
        r.comboTimer = 3.5;
        r.nitro = Math.min(100, r.nitro + (newTier === 3 ? 28 : newTier === 2 ? 18 : 10));
        const label =
          newTier === 3
            ? `+${r.comboScore} APEX DRIFT!`
            : newTier === 2
              ? `+${r.comboScore} ${spec.driftTag}`
              : `+${pts} DRIFT!`;
        setPopup(r, world.elapsed, label, 'drift', 18);
      }
      const targetAngle = r.driftDir * (0.28 + Math.abs(steer) * 0.16);
      r.driftAngle += (targetAngle - r.driftAngle) * Math.min(1, dt * 8);
      targetSpeed *= 0.96;
    } else {
      if (r.drifting && r.driftTier > 0) {
        // Exit mini-boost proportional to drift tier!
        const boostSec = r.driftTier === 3 ? 1.2 : r.driftTier === 2 ? 0.8 : 0.4;
        r.miniBoostSec = Math.max(r.miniBoostSec, boostSec);
        r.nitro = Math.min(100, r.nitro + r.driftTier * 8);
      }
      r.drifting = false;
      r.driftTier = 0;
      r.driftHoldSec = 0;
      r.driftAngle += (0 - r.driftAngle) * Math.min(1, dt * 9);
    }

    // Smooth acceleration
    const accelRate = r.speed < targetSpeed ? statAccel : 36;
    if (r.speed < targetSpeed) r.speed = Math.min(targetSpeed, r.speed + accelRate * dt);
    else r.speed = Math.max(targetSpeed, r.speed - accelRate * dt);

    // Lateral steering + road boundary containment
    const steerLatVel = (steer * statHandl + (r.drifting ? r.driftDir * 4.5 : 0)) * (r.spunOutSec > 0 ? 0.2 : 1);
    r.lateralVel += (steerLatVel - r.lateralVel) * Math.min(1, dt * 10);
    r.lateral += r.lateralVel * dt;

    const maxLat = halfW - (vSpec.isMoped ? 1.1 : 1.75);
    if (r.lateral < -maxLat) {
      r.lateral = -maxLat;
      r.lateralVel = Math.max(0, r.lateralVel * -0.35);
      r.cleanLapIntact = false;
      if (world.mode === 'drift-jam') r.comboScore = 0;
      r.speed *= 0.96;
    } else if (r.lateral > maxLat) {
      r.lateral = maxLat;
      r.lateralVel = Math.min(0, r.lateralVel * -0.35);
      r.cleanLapIntact = false;
      if (world.mode === 'drift-jam') r.comboScore = 0;
      r.speed *= 0.96;
    }

    // Advance along closed spline
    const prevLap = Math.floor(Math.max(0, r.totalProgress)) + 1;
    r.totalProgress += (r.speed * dt) / built.totalLength;
    const newLap = Math.floor(Math.max(0, r.totalProgress)) + 1;

    if (newLap > prevLap && r.totalProgress > 0) {
      if (r.cleanLapIntact) r.cleanLapsCount += 1;
      r.cleanLapIntact = true;
      r.lap = Math.min(world.totalLaps, newLap);

      if (world.mode !== 'drift-jam' && world.mode !== 'elimination' && newLap > world.totalLaps && !r.finished) {
        r.finished = true;
        r.finishTime = world.elapsed;
        if (world.firstFinisherTime === null) {
          world.firstFinisherTime = world.elapsed;
          world.lastEventText = `🏆 ${r.name} CROSSED THE FINISH LINE FIRST!`;
          setPopup(r, world.elapsed, '🏆 +200 WINNER BONUS!', 'win', 55);
        } else {
          setPopup(r, world.elapsed, `🏁 FINISHED #${r.pos}!`, 'win', 35);
        }
      } else if (r.lap === world.totalLaps && world.totalLaps <= 5) {
        setPopup(r, world.elapsed, '🔥 FINAL LAP!', 'nitro', 30);
      }
    }

    // Abang Tow Truck Respawn if hopelessly behind (> 0.55 lap behind leader in Grand Prix/Cup)
    if (
      (world.mode === 'grand-prix' || world.mode === 'malaysia-cup') &&
      !r.finished &&
      leaderProg - r.totalProgress > 0.58 &&
      r.towedSec <= 0
    ) {
      r.totalProgress = leaderProg - 0.16;
      r.lateral = 0;
      r.towedSec = 1.5;
      r.towsTaken += 1;
      r.nitro = Math.min(100, r.nitro + 35);
      setPopup(r, world.elapsed, '🚛 ABANG TOW RESPAWN!', 'warn', 35);
      world.lastEventText = `🚛 Abang Tow rescued ${r.name} back into the pack!`;
    }

    // Update 3D world pose
    const pose = sampleTrackPose(built, r.totalProgress, r.lateral);
    r.x = pose.x;
    r.y = pose.y;
    r.z = pose.z;
    const spinExtra = r.spunOutSec > 0 ? r.spunOutSec * 12 : 0;
    r.yaw = pose.yaw + r.driftAngle * 0.72 + steer * 0.12 + spinExtra;

    // Mystery Box & Durian Drop Collisions
    const curT = ((r.totalProgress % 1) + 1) % 1;
    const hitRadius = vSpec.isMoped || r.vehicleId === 'V08' ? 1.65 : 2.35;
    for (const d of world.drops) {
      if (!d.active) continue;
      let dtDiff = Math.abs(d.t - curT);
      if (dtDiff > 0.5) dtDiff = 1 - dtDiff;
      if (dtDiff * built.totalLength < 2.8 && Math.abs(d.lateral - r.lateral) < hitRadius + 0.9) {
        if (d.kind === 'box') {
          d.active = false;
          d.respawnTimer = 6.0;
          if (!r.heldItem) {
            r.heldItem = rollPowerUp(r.pos);
            setPopup(r, world.elapsed, `🎁 GOT ${r.heldItem.toUpperCase()}!`, 'item', 22);
          } else {
            r.nitro = Math.min(100, r.nitro + 18);
          }
        } else if (d.kind === 'durian' && d.ownerId !== r.id) {
          d.active = false;
          if (r.shieldSec > 0 || r.nitroSec > 0) {
            if (r.shieldSec > 0) r.shieldSec = 0;
            setPopup(r, world.elapsed, '🛡️ DURIAN BLOCKED!', 'item', 22);
          } else {
            const rec = r.vehicleId === 'V05' ? 0.55 : 1.15; // Delivery Scooter Quick Recovery
            r.spunOutSec = rec;
            r.speed *= 0.35;
            r.duriansHit += 1;
            r.cleanLapIntact = false;
            r.comboScore = 0;
            setPopup(r, world.elapsed, '💥 MANGSA DURIAN!', 'warn', 50);
            world.lastEventText = `💥 ${r.name} spun out on a spiky Durian Bomb!`;
          }
        }
      }
    }

    // Track Hazards Collisions
    for (const h of world.hazards) {
      let dtDiff = Math.abs(h.t - curT);
      if (dtDiff > 0.5) dtDiff = 1 - dtDiff;
      if (dtDiff * built.totalLength < h.radius + 1.4 && Math.abs(h.lateral - r.lateral) < h.radius + (vSpec.isMoped ? 0.5 : 1.1)) {
        if (h.kind === 'flood') {
          if (r.vehicleId !== 'V06' && r.nitroSec <= 0) {
            r.speed *= 1 - 0.55 * dt;
            r.lateralVel += Math.sin(world.elapsed * 18) * 6 * dt;
          }
        } else if (h.kind === 'pothole') {
          if (r.shieldSec <= 0 && r.nitroSec <= 0 && r.stallSec <= 0) {
            r.speed *= 0.65;
            r.stallSec = r.vehicleId === 'V05' ? 0.25 : 0.45;
            r.comboScore = 0;
            setPopup(r, world.elapsed, '🕳️ LUBANG JALAN!', 'warn', 32);
          }
        } else if (h.kind === 'crowd') {
          if (r.shieldSec <= 0 && r.nitroSec <= 0 && r.stallSec <= 0) {
            r.speed *= 0.55;
            r.stallSec = 0.4;
            setPopup(r, world.elapsed, '🦎 WATCH OUT!', 'warn', 30);
          }
        } else if (h.kind === 'toll') {
          if (r.shieldSec > 0) {
            r.shieldSec = 0;
            r.nitro = Math.min(100, r.nitro + 30);
            r.totalDriftScore += 200;
            setPopup(r, world.elapsed, '⚡ +200 SMARTTAG SMASH!', 'nitro', 30);
          } else if (r.stallSec <= 0 && r.nitroSec <= 0) {
            r.speed = 6;
            r.stallSec = 1.15;
            setPopup(r, world.elapsed, '🚧 TOLL GATE STALL!', 'warn', 42);
          }
        }
      }
    }
  }

  // Pairwise Car-to-Car Bumping, Slipstream Drafting & Rearview High-Beam Warning
  for (let i = 0; i < world.racers.length; i++) {
    const a = world.racers[i];
    if (a.eliminated) continue;
    let drafting = false;

    for (let j = 0; j < world.racers.length; j++) {
      if (i === j) continue;
      const b = world.racers[j];
      if (b.eliminated) continue;

      const progDiff = b.totalProgress - a.totalProgress;
      const latDiff = b.lateral - a.lateral;

      // Slipstream behind rival B
      if (progDiff > 0.004 && progDiff < 0.032 && Math.abs(latDiff) < 2.6) {
        drafting = true;
      }

      // High-Beam warning in A's rearview mirror if B behind has High-Beam held!
      if (progDiff < -0.005 && progDiff > -0.07 && Math.abs(latDiff) < 4.5 && b.heldItem === 'high-beam') {
        a.highBeamWarn = true;
      }

      // Bump collision (only compute once per pair i < j)
      if (i < j && Math.abs(progDiff) * built.totalLength < 3.4 && Math.abs(latDiff) < 2.3) {
        const pushDir = latDiff >= 0 ? -1 : 1;
        const durA = VEHICLES_BY_ID[a.vehicleId].stats.durability + (a.vehicleId === 'V03' ? 2.5 : 0);
        const durB = VEHICLES_BY_ID[b.vehicleId].stats.durability + (b.vehicleId === 'V03' ? 2.5 : 0);
        const ratioA = durB / (durA + durB);
        const ratioB = durA / (durA + durB);
        if (a.nitroSec <= 0) a.lateralVel += pushDir * 11 * ratioA;
        if (b.nitroSec <= 0) b.lateralVel -= pushDir * 11 * ratioB;
        a.vibrateMs = Math.max(a.vibrateMs, 16);
        b.vibrateMs = Math.max(b.vibrateMs, 16);
      }
    }

    if (drafting && !a.finished) {
      const prev = a.slipstreamSec;
      a.slipstreamSec += dt;
      if (prev < 1.2 && a.slipstreamSec >= 1.2) {
        a.nitro = Math.min(100, a.nitro + 20);
        a.totalDriftScore += 250;
        setPopup(a, world.elapsed, '💨 +250 SLIPSTREAM!', 'drift', 20);
      }
    } else {
      a.slipstreamSec = Math.max(0, a.slipstreamSec - dt * 2);
    }
  }

  // Sort Standings
  const sorted = [...world.racers].sort((a, b) => {
    if (world.mode === 'drift-jam') {
      return b.totalDriftScore - a.totalDriftScore;
    }
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.totalProgress - a.totalProgress;
  });
  sorted.forEach((r, idx) => {
    r.pos = idx + 1;
  });

  // Elimination Mode Heart Tick
  if (world.mode === 'elimination') {
    const alive = sorted.filter((r) => !r.eliminated);
    if (alive.length <= 1) {
      world.raceFinished = true;
      world.lastEventText = `🏆 ${alive[0]?.name ?? 'Champion'} IS LAST RACER STANDING!`;
      return;
    }
    world.elimTickTimer -= dt;
    if (world.elimTickTimer <= 0) {
      world.elimTickTimer = 14;
      const last = alive[alive.length - 1];
      last.hearts -= 1;
      if (last.hearts <= 0) {
        last.eliminated = true;
        setPopup(last, world.elapsed, '💀 ELIMINATED! DROP DURIANS!', 'warn', 60);
        world.lastEventText = `💀 ${last.name} was ELIMINATED!`;
      } else {
        last.totalProgress = Math.max(last.totalProgress, leaderProg - 0.12);
        last.towedSec = 1.2;
        setPopup(last, world.elapsed, `❤️ ${last.hearts} HEARTS LEFT!`, 'warn', 45);
        world.lastEventText = `⚠️ ${last.name} lost a Heart (${last.hearts} left)!`;
      }
    }
  }

  // Grand Prix / Cup Completion Rule: finish when all humans finish OR 10s after 1st place crosses
  if (world.mode === 'grand-prix' || world.mode === 'malaysia-cup') {
    const allHumansDone = world.racers
      .filter((r) => !r.originalIsBot && !r.disconnected)
      .every((r) => r.finished);
    if (
      (allHumansDone && world.firstFinisherTime !== null) ||
      (world.firstFinisherTime !== null && world.elapsed - world.firstFinisherTime >= 10)
    ) {
      world.raceFinished = true;
    }
  }
}

export function serializeLiveCars(world: RaceWorld): LumbaLiveCar[] {
  return world.racers.map((r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    vehicleId: r.vehicleId,
    x: Math.round(r.x * 10) / 10,
    y: Math.round(r.y * 10) / 10,
    z: Math.round(r.z * 10) / 10,
    yaw: Math.round(r.yaw * 100) / 100,
    speed: Math.round(r.speed * 10) / 10,
    steer: Math.round(r.input.steer * 100) / 100,
    drift: r.drifting,
    driftTier: r.driftTier,
    nitro: r.nitroSec > 0 || r.miniBoostSec > 0,
    shield: r.shieldSec > 0,
    spunOut: r.spunOutSec > 0,
    towed: r.towedSec > 0,
    eliminated: r.eliminated,
    lap: r.lap,
    progress: Math.round(r.totalProgress * 1000) / 1000,
    pos: r.pos,
    hearts: r.hearts,
  }));
}

export function serializeLiveDrops(world: RaceWorld): LumbaLiveDrop[] {
  return world.drops
    .filter((d) => d.active)
    .map((d) => ({
      id: d.id,
      kind: d.kind,
      x: Math.round(d.x * 10) / 10,
      y: Math.round(d.y * 10) / 10,
      z: Math.round(d.z * 10) / 10,
      active: d.active,
    }));
}

export function serializeLiveHazards(world: RaceWorld): LumbaLiveHazard[] {
  return world.hazards.map((h) => ({
    id: h.id,
    kind: h.kind,
    x: Math.round(h.x * 10) / 10,
    y: Math.round(h.y * 10) / 10,
    z: Math.round(h.z * 10) / 10,
    yaw: Math.round(h.yaw * 100) / 100,
  }));
}

export function computeFunnyAwards(racers: RacerEntity[]): Record<string, string> {
  const awards: Record<string, string> = {};
  const byPos = [...racers].sort((a, b) => a.pos - b.pos);
  if (byPos[0]) awards[byPos[0].id] = '👑 Raja Jalanraya';

  const topDrifter = [...racers].sort((a, b) => b.totalDriftScore - a.totalDriftScore)[0];
  if (topDrifter && topDrifter.totalDriftScore > 0 && !awards[topDrifter.id]) {
    awards[topDrifter.id] = '🔥 Raja Drift';
  }
  const topBeamer = [...racers].sort((a, b) => b.highBeamsFired - a.highBeamsFired)[0];
  if (topBeamer && topBeamer.highBeamsFired > 0 && !awards[topBeamer.id]) {
    awards[topBeamer.id] = '🔦 Raja High-Beam';
  }
  const topDurian = [...racers].sort((a, b) => b.duriansHit - a.duriansHit)[0];
  if (topDurian && topDurian.duriansHit > 0 && !awards[topDurian.id]) {
    awards[topDurian.id] = '🥭 Mangsa Durian';
  }
  const topTow = [...racers].sort((a, b) => b.towsTaken - a.towsTaken)[0];
  if (topTow && topTow.towsTaken > 0 && !awards[topTow.id]) {
    awards[topTow.id] = '🚛 Pelanggan Tetap Abang Tow';
  }
  for (const r of racers) {
    if (!awards[r.id]) {
      awards[r.id] = r.pos <= 3 ? '🏅 Podium Regular' : '🚦 Sangkut Jam';
    }
  }
  return awards;
}
