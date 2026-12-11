import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { FastForward, Heart, Maximize2, Minimize2, Trophy } from 'lucide-react';
import type {
  QuestHeroClass,
  QuestStagePhase,
  SantaiQuestInput,
  SantaiQuestPhoneState,
} from '@bilik-santai/shared';
import { sfx } from '../../lib/sfx';
import type { HostGameProps } from '../types';
import {
  CAMPFIRE_DURATION_SEC,
  CHAPTERS,
  HERO_CLASSES,
  HERO_CLASS_ORDER,
  MAX_TEAM_CONTINUES,
  REVIVE_DURATION_SEC,
  WORLD_HALF_X,
  WORLD_HALF_Z,
  type MobArchetype,
} from './questData';
import {
  buildBossMesh,
  buildCampfireMesh,
  buildHeroMesh,
  buildMobMesh,
  buildRealmEnvironment,
  buildRelicMesh,
  buildShrineMesh,
  type BossRig,
  type HeroRig,
  type RealmBuildResult,
} from './realmBuilder';

interface HeroSim {
  id: string;
  name: string;
  color: string;
  isBot: boolean;
  heroClass: QuestHeroClass;
  x: number;
  z: number;
  facing: number;
  hp: number;
  maxHp: number;
  downed: boolean;
  reviveProgress: number;
  attackCd: number;
  dodgeCd: number;
  dodgeTimer: number;
  dodgeVx: number;
  dodgeVz: number;
  specialCd: number;
  shieldTimer: number;
  speedBoostTimer: number;
  slashTimer: number;
  invulnTimer: number;
  inputX: number;
  inputY: number;
  mvpScore: number;
  bossDamage: number;
  revivesDone: number;
  rig: HeroRig;
}

interface MobSim {
  id: number;
  kind: MobArchetype;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackCd: number;
  stunTimer: number;
  poisonTimer: number;
  mesh: THREE.Group;
}

interface BossSim {
  chapterIndex: number;
  name: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  enraged: boolean;
  actionTimer: number;
  dashTimer: number;
  dashVx: number;
  dashVz: number;
  facing: number;
  rig: BossRig;
}

interface ProjectileSim {
  fromHeroId?: string;
  fromEnemy?: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  damage: number;
  radius: number;
  life: number;
  maxLife: number;
  boomerang?: boolean;
  piercing?: boolean;
  poison?: boolean;
  hitIds: Set<number>;
  mesh: THREE.Mesh;
}

interface DangerZoneSim {
  x: number;
  z: number;
  radius: number;
  elapsed: number;
  telegraph: number;
  damage: number;
  ringMesh: THREE.Mesh;
  fillMesh: THREE.Mesh;
}

interface HealZoneSim {
  x: number;
  z: number;
  radius: number;
  life: number;
  tickAcc: number;
  mesh: THREE.Mesh;
}

interface RelicSim {
  id: number;
  x: number;
  z: number;
  collected: boolean;
  mesh: THREE.Group;
}

interface PickupSim {
  id: number;
  kind: 'heal' | 'coin';
  x: number;
  z: number;
  life: number;
  mesh: THREE.Mesh;
}

interface SparkSim {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface SquadHudChip {
  id: string;
  name: string;
  color: string;
  heroClass: QuestHeroClass;
  hp: number;
  maxHp: number;
  downed: boolean;
  mvpScore: number;
}

interface QuestHudState {
  chapterIndex: number;
  chapterName: string;
  chapterSubtitle: string;
  phase: QuestStagePhase;
  objectiveText: string;
  continuesLeft: number;
  banner: string | null;
  lore: string | null;
  bossName: string | null;
  bossHpPct: number;
  bossEnraged: boolean;
  squad: SquadHudChip[];
}

export function SantaiQuestHost({
  room,
  reactions = [],
  onSendPhoneState,
  onFinishRound,
  onExitToLobby,
  subscribeInputs,
}: HostGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const finishRef = useRef(onFinishRound);
  finishRef.current = onFinishRound;
  const sendPhoneRef = useRef(onSendPhoneState);
  sendPhoneRef.current = onSendPhoneState;

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hud, setHud] = useState<QuestHudState>({
    chapterIndex: 0,
    chapterName: CHAPTERS[0].name,
    chapterSubtitle: CHAPTERS[0].subtitle,
    phase: 'intro',
    objectiveText: 'Preparing Kampung Santai...',
    continuesLeft: MAX_TEAM_CONTINUES,
    banner: CHAPTERS[0].name,
    lore: CHAPTERS[0].lore,
    bossName: null,
    bossHpPct: 100,
    bossEnraged: false,
    squad: [],
  });

  const nextChapterRef = useRef<(() => void) | null>(null);
  const finishNowRef = useRef<(() => void) | null>(null);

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

  useEffect(() => {
    const mount = canvasWrapRef.current;
    if (!mount) return;

    // ─── Three.js Scene Setup ───────────────────────────────────────
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(CHAPTERS[0].skyColor);
    scene.fog = new THREE.Fog(CHAPTERS[0].fogColor, 28, 62);

    const width = mount.clientWidth || 1280;
    const height = mount.clientHeight || 720;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 120);
    camera.position.set(0, 17.5, 17.0);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight('#FFFBEB', '#0F172A', 1.05));
    const dirLight = new THREE.DirectionalLight('#FFF7ED', 1.45);
    dirLight.position.set(12, 24, 14);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 64;
    dirLight.shadow.camera.left = -24;
    dirLight.shadow.camera.right = 24;
    dirLight.shadow.camera.top = 20;
    dirLight.shadow.camera.bottom = -20;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight('#00D4FF', 0.48);
    rimLight.position.set(-16, 12, -14);
    scene.add(rimLight);

    // Dynamic entity containers
    const worldGroup = new THREE.Group();
    const entitiesGroup = new THREE.Group();
    scene.add(worldGroup, entitiesGroup);

    // Pooled sparks (32 reusable 3D hit/heal particles)
    const sparkGeo = new THREE.OctahedronGeometry(0.18, 0);
    const sparks: SparkSim[] = Array.from({ length: 32 }, () => {
      const mesh = new THREE.Mesh(
        sparkGeo,
        new THREE.MeshBasicMaterial({ color: '#FFC83D' }),
      );
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, vx: 0, vy: 0, vz: 0, life: 0 };
    });
    let sparkCursor = 0;

    const spawnSparks = (x: number, y: number, z: number, color: string, count = 6) => {
      for (let i = 0; i < count; i++) {
        const s = sparks[sparkCursor % sparks.length];
        sparkCursor++;
        const a = Math.random() * Math.PI * 2;
        const spd = 2.5 + Math.random() * 4.5;
        s.mesh.position.set(x, y, z);
        (s.mesh.material as THREE.MeshBasicMaterial).color.set(color);
        s.mesh.visible = true;
        s.vx = Math.cos(a) * spd;
        s.vy = 2.5 + Math.random() * 4;
        s.vz = Math.sin(a) * spd;
        s.life = 0.35 + Math.random() * 0.25;
      }
    };

    // ─── Simulation State ───────────────────────────────────────────
    let realmRes: RealmBuildResult | null = null;
    let chapterIndex = 0;
    let phase: QuestStagePhase = 'intro';
    let phaseTimer = 4.2;
    let continuesLeft = MAX_TEAM_CONTINUES;
    let gameOver = false;
    let bannerText: string | null = CHAPTERS[0].name;
    let loreText: string | null = CHAPTERS[0].lore;
    let screenShake = 0;

    let entitySeq = 1;
    let relics: RelicSim[] = [];
    let relicsCollected = 0;
    let shrineMesh: THREE.Group | null = null;
    let shrineProgress = 0; // 0..1
    let campfireMesh: THREE.Group | null = null;
    let mobs: MobSim[] = [];
    let mobSpawnTimer = 1.6;
    let boss: BossSim | null = null;
    let projectiles: ProjectileSim[] = [];
    let dangerZones: DangerZoneSim[] = [];
    let healZones: HealZoneSim[] = [];
    let pickups: PickupSim[] = [];

    // Initialize 2–8 Heroes
    const heroes: HeroSim[] = room.players.map((p, idx) => {
      const heroClass = HERO_CLASS_ORDER[idx % HERO_CLASS_ORDER.length];
      const spec = HERO_CLASSES[heroClass];
      const rig = buildHeroMesh(heroClass, p.color);
      const startX = -3.5 + (idx % 4) * 2.3;
      const startZ = 4.5 + Math.floor(idx / 4) * 2.2;
      rig.root.position.set(startX, 0, startZ);
      scene.add(rig.root);
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        isBot: p.isBot,
        heroClass,
        x: startX,
        z: startZ,
        facing: 0,
        hp: spec.maxHp,
        maxHp: spec.maxHp,
        downed: false,
        reviveProgress: 0,
        attackCd: 0,
        dodgeCd: 0,
        dodgeTimer: 0,
        dodgeVx: 0,
        dodgeVz: 0,
        specialCd: 0,
        shieldTimer: 0,
        speedBoostTimer: 0,
        slashTimer: 0,
        invulnTimer: 0,
        inputX: 0,
        inputY: 0,
        mvpScore: 0,
        bossDamage: 0,
        revivesDone: 0,
        rig,
      };
    });

    const swapHeroClass = (hero: HeroSim, nextClass: QuestHeroClass) => {
      if (hero.heroClass === nextClass) return;
      hero.heroClass = nextClass;
      const spec = HERO_CLASSES[nextClass];
      const hpRatio = hero.hp / Math.max(1, hero.maxHp);
      hero.maxHp = spec.maxHp;
      hero.hp = hero.downed ? 0 : Math.max(20, Math.round(spec.maxHp * hpRatio));
      scene.remove(hero.rig.root);
      const rig = buildHeroMesh(nextClass, hero.color);
      rig.root.position.set(hero.x, 0, hero.z);
      scene.add(rig.root);
      hero.rig = rig;
      spawnSparks(hero.x, 1.2, hero.z, spec.accent, 8);
      sfx.pop();
    };

    const clearDynamicEntities = () => {
      while (entitiesGroup.children.length > 0) {
        entitiesGroup.remove(entitiesGroup.children[0]);
      }
      relics = [];
      relicsCollected = 0;
      shrineMesh = null;
      shrineProgress = 0;
      campfireMesh = null;
      mobs = [];
      boss = null;
      projectiles = [];
      dangerZones = [];
      healZones = [];
      pickups = [];
    };

    const spawnMob = (kind: MobArchetype, x: number, z: number) => {
      const scale = 0.8 + heroes.length * 0.15;
      const isHeavy = kind === 'boar' || kind === 'python' || kind === 'pirate' || kind === 'shadow';
      const maxHp = Math.round((isHeavy ? 68 : 42) * scale + chapterIndex * 18);
      const mesh = buildMobMesh(kind);
      mesh.position.set(x, 0, z);
      entitiesGroup.add(mesh);
      mobs.push({
        id: entitySeq++,
        kind,
        x,
        z,
        hp: maxHp,
        maxHp,
        speed: isHeavy ? 3.9 : 5.0,
        damage: 11 + chapterIndex * 3 + (isHeavy ? 4 : 0),
        attackCd: 0.7,
        stunTimer: 0,
        poisonTimer: 0,
        mesh,
      });
    };

    const spawnPickup = (kind: 'heal' | 'coin', x: number, z: number) => {
      const mat = new THREE.MeshBasicMaterial({
        color: kind === 'heal' ? '#22C55E' : '#FFC83D',
      });
      const mesh = new THREE.Mesh(
        kind === 'heal' ? new THREE.BoxGeometry(0.55, 0.55, 0.55) : new THREE.CylinderGeometry(0.36, 0.36, 0.14, 12),
        mat,
      );
      mesh.position.set(x, 0.55, z);
      entitiesGroup.add(mesh);
      pickups.push({ id: entitySeq++, kind, x, z, life: 18, mesh });
    };

    const spawnDangerZone = (x: number, z: number, radius: number, telegraph: number, damage: number) => {
      const ringMesh = new THREE.Mesh(
        new THREE.RingGeometry(radius - 0.18, radius, 32),
        new THREE.MeshBasicMaterial({ color: '#EF4444', side: THREE.DoubleSide }),
      );
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(x, 0.09, z);

      const fillMesh = new THREE.Mesh(
        new THREE.CircleGeometry(radius, 32),
        new THREE.MeshBasicMaterial({
          color: '#EF4444',
          transparent: true,
          opacity: 0.25,
          side: THREE.DoubleSide,
        }),
      );
      fillMesh.rotation.x = -Math.PI / 2;
      fillMesh.position.set(x, 0.07, z);
      fillMesh.scale.set(0.05, 0.05, 1);

      entitiesGroup.add(ringMesh, fillMesh);
      dangerZones.push({ x, z, radius, elapsed: 0, telegraph, damage, ringMesh, fillMesh });
    };

    const spawnHeroProjectile = (
      hero: HeroSim,
      angle: number,
      speed: number,
      damage: number,
      color: string,
      opts: { boomerang?: boolean; piercing?: boolean; poison?: boolean; radius?: number } = {},
    ) => {
      const mesh = new THREE.Mesh(
        opts.boomerang
          ? new THREE.TorusGeometry(0.42, 0.11, 8, 14, Math.PI * 1.4)
          : new THREE.SphereGeometry(opts.radius ?? 0.24, 10, 10),
        new THREE.MeshBasicMaterial({ color }),
      );
      mesh.position.set(hero.x, 0.9, hero.z);
      if (opts.boomerang) mesh.rotation.x = Math.PI / 2;
      entitiesGroup.add(mesh);
      projectiles.push({
        fromHeroId: hero.id,
        x: hero.x,
        z: hero.z,
        vx: Math.sin(angle) * speed,
        vz: Math.cos(angle) * speed,
        damage,
        radius: opts.radius ?? 0.65,
        life: opts.boomerang ? 1.15 : 1.0,
        maxLife: opts.boomerang ? 1.15 : 1.0,
        boomerang: opts.boomerang,
        piercing: opts.piercing,
        poison: opts.poison,
        hitIds: new Set(),
        mesh,
      });
    };

    const spawnEnemyBolt = (x: number, z: number, angle: number, speed: number, damage: number, color = '#F472B6') => {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 10),
        new THREE.MeshBasicMaterial({ color }),
      );
      mesh.position.set(x, 0.95, z);
      entitiesGroup.add(mesh);
      projectiles.push({
        fromEnemy: true,
        x,
        z,
        vx: Math.sin(angle) * speed,
        vz: Math.cos(angle) * speed,
        damage,
        radius: 0.55,
        life: 2.2,
        maxLife: 2.2,
        hitIds: new Set(),
        mesh,
      });
    };

    const resetHeroesForChapter = () => {
      heroes.forEach((h, idx) => {
        h.x = -3.6 + (idx % 4) * 2.4;
        h.z = 5.5 + Math.floor(idx / 4) * 2.1;
        h.hp = h.maxHp;
        h.downed = false;
        h.reviveProgress = 0;
        h.invulnTimer = 1.5;
        h.shieldTimer = 0;
        h.rig.root.position.set(h.x, 0, h.z);
      });
    };

    const loadChapter = (idx: number) => {
      chapterIndex = idx;
      const ch = CHAPTERS[idx];
      clearDynamicEntities();

      if (realmRes) {
        worldGroup.remove(realmRes.group);
        realmRes.dispose();
      }
      realmRes = buildRealmEnvironment(idx);
      worldGroup.add(realmRes.group);

      scene.background = new THREE.Color(ch.skyColor);
      scene.fog = new THREE.Fog(ch.fogColor, 28, 62);

      resetHeroesForChapter();

      // Spawn 4 Cultural Relics across the four quadrants
      const relicCoords: [number, number][] = [
        [-13.5, -7.8],
        [13.5, -7.8],
        [-13.2, 7.6],
        [13.2, 7.6],
      ];
      relicCoords.forEach(([rx, rz], i) => {
        const mesh = buildRelicMesh(idx);
        mesh.position.set(rx, 0, rz);
        entitiesGroup.add(mesh);
        relics.push({ id: i + 1, x: rx, z: rz, collected: false, mesh });
      });

      phase = 'intro';
      phaseTimer = 4.0;
      bannerText = `${ch.subtitle} — ${ch.name}`;
      loreText = ch.lore;
      mobSpawnTimer = 1.4;
      sfx.goSignal();
      syncAll();
    };

    const startShrinePhase = () => {
      const ch = CHAPTERS[chapterIndex];
      phase = 'shrine';
      shrineProgress = 0;
      shrineMesh = buildShrineMesh();
      shrineMesh.position.set(0, 0, -1.5);
      entitiesGroup.add(shrineMesh);
      bannerText = `🗿 Defend ${ch.shrineName}!`;
      loreText = 'Stand inside the glowing blue ring to charge the shrine while fighting off the ambush!';
      phaseTimer = 3.2;
      mobSpawnTimer = 0.8;
      sfx.powerup();
    };

    const startCampfirePhase = () => {
      if (shrineMesh) {
        entitiesGroup.remove(shrineMesh);
        shrineMesh = null;
      }
      // Clear leftover mobs for a rewarding breather
      for (const m of mobs) entitiesGroup.remove(m.mesh);
      mobs = [];

      phase = 'campfire';
      phaseTimer = CAMPFIRE_DURATION_SEC;
      campfireMesh = buildCampfireMesh();
      campfireMesh.position.set(0, 0, 0);
      entitiesGroup.add(campfireMesh);

      for (const h of heroes) {
        h.downed = false;
        h.hp = h.maxHp;
        h.reviveProgress = 0;
        spawnSparks(h.x, 1.2, h.z, '#22C55E', 8);
      }

      bannerText = '☕ Teh Tarik Campfire Checkpoint!';
      loreText = 'Full squad healed! Switch Hero Class on your phone if you like — Boss approaches!';
      sfx.victory();
    };

    const startBossPhase = () => {
      if (campfireMesh) {
        entitiesGroup.remove(campfireMesh);
        campfireMesh = null;
      }
      const ch = CHAPTERS[chapterIndex];
      phase = 'boss';
      const scaledHp = Math.round(ch.bossBaseHp * (0.75 + heroes.length * 0.25));
      const rig = buildBossMesh(chapterIndex);
      rig.root.position.set(0, 0, -6.5);
      entitiesGroup.add(rig.root);

      boss = {
        chapterIndex,
        name: ch.bossName,
        x: 0,
        z: -6.5,
        hp: scaledHp,
        maxHp: scaledHp,
        enraged: false,
        actionTimer: 1.8,
        dashTimer: 0,
        dashVx: 0,
        dashVz: 0,
        facing: 0,
        rig,
      };
      bannerText = `🔥 BOSS: ${ch.bossName}!`;
      loreText = ch.bossTitle;
      phaseTimer = 3.2;
      sfx.foul();
    };

    // ─── Damage & Combat Helpers ────────────────────────────────────
    const damageHero = (hero: HeroSim, rawDamage: number) => {
      if (hero.downed || hero.invulnTimer > 0 || hero.dodgeTimer > 0) return;
      const mult = hero.shieldTimer > 0 ? 0.4 : 1.0;
      const dmg = Math.max(2, Math.round(rawDamage * mult));
      hero.hp = Math.max(0, hero.hp - dmg);
      hero.invulnTimer = 0.55;
      screenShake = Math.max(screenShake, 0.25);
      spawnSparks(hero.x, 1.1, hero.z, '#EF4444', 6);
      sfx.bump();

      if (hero.hp <= 0) {
        hero.downed = true;
        hero.reviveProgress = 0;
        sfx.eliminated();
      }
    };

    const damageMob = (mob: MobSim, dmg: number, attacker: HeroSim, knock = 1.6, stun = 0) => {
      mob.hp -= dmg;
      if (stun > 0) mob.stunTimer = Math.max(mob.stunTimer, stun);
      const dx = mob.x - attacker.x;
      const dz = mob.z - attacker.z;
      const len = Math.hypot(dx, dz) || 1;
      mob.x = Math.max(-WORLD_HALF_X, Math.min(WORLD_HALF_X, mob.x + (dx / len) * knock));
      mob.z = Math.max(-WORLD_HALF_Z, Math.min(WORLD_HALF_Z, mob.z + (dz / len) * knock));
      spawnSparks(mob.x, 0.9, mob.z, '#FFC83D', 5);
      sfx.pop();

      if (mob.hp <= 0) {
        attacker.mvpScore += 30;
        if (Math.random() < 0.38) spawnPickup('heal', mob.x, mob.z);
        else if (Math.random() < 0.45) spawnPickup('coin', mob.x, mob.z);
        entitiesGroup.remove(mob.mesh);
      }
    };

    const damageBoss = (dmg: number, attacker: HeroSim) => {
      if (!boss || boss.hp <= 0) return;
      boss.hp = Math.max(0, boss.hp - dmg);
      attacker.bossDamage += dmg;
      attacker.mvpScore += Math.max(2, Math.round(dmg / 4));
      spawnSparks(boss.x, 1.8, boss.z, '#FF7A1A', 6);
      sfx.pop();

      if (!boss.enraged && boss.hp <= boss.maxHp * 0.5 && boss.hp > 0) {
        boss.enraged = true;
        bannerText = `⚡ ${boss.name} ENRAGED!`;
        loreText = 'Watch the red ground circles and use DODGE!';
        phaseTimer = 2.6;
        screenShake = 0.5;
        sfx.foul();
      }

      if (boss.hp <= 0) {
        attacker.mvpScore += 200;
        for (const h of heroes) h.mvpScore += 300;
        spawnSparks(boss.x, 2.0, boss.z, '#FFC83D', 18);
        entitiesGroup.remove(boss.rig.root);
        boss = null;
        for (const m of mobs) entitiesGroup.remove(m.mesh);
        mobs = [];
        for (const d of dangerZones) {
          entitiesGroup.remove(d.ringMesh);
          entitiesGroup.remove(d.fillMesh);
        }
        dangerZones = [];

        if (chapterIndex >= CHAPTERS.length - 1) {
          concludeQuest(true);
        } else {
          phase = 'chapter-clear';
          phaseTimer = 4.2;
          bannerText = `🏆 ${CHAPTERS[chapterIndex].name} CLEARED!`;
          loreText = `Next destination: ${CHAPTERS[chapterIndex + 1].name} (+300 MVP each!)`;
          sfx.victory();
        }
      }
    };

    const performAttack = (hero: HeroSim) => {
      if (hero.downed || hero.attackCd > 0) return;
      const spec = HERO_CLASSES[hero.heroClass];
      hero.attackCd = spec.attackCooldown;
      hero.slashTimer = 0.18;

      // Auto-face nearest enemy if standing still
      let aimAngle = hero.facing;
      let nearestDist = spec.range + 2.5;
      if (boss) {
        const d = Math.hypot(boss.x - hero.x, boss.z - hero.z);
        if (d < nearestDist) {
          nearestDist = d;
          aimAngle = Math.atan2(boss.x - hero.x, boss.z - hero.z);
        }
      }
      for (const m of mobs) {
        const d = Math.hypot(m.x - hero.x, m.z - hero.z);
        if (d < nearestDist) {
          nearestDist = d;
          aimAngle = Math.atan2(m.x - hero.x, m.z - hero.z);
        }
      }
      hero.facing = aimAngle;

      if (hero.heroClass === 'sumpit') {
        spawnHeroProjectile(hero, aimAngle, 18.5, spec.attackDmg, '#22C55E', { poison: true });
        sfx.dash();
        return;
      }

      if (hero.heroClass === 'wau') {
        spawnHeroProjectile(hero, aimAngle, 14.5, spec.attackDmg, '#FFC83D', {
          boomerang: true,
          piercing: true,
          radius: 0.9,
        });
        sfx.dash();
        return;
      }

      // Melee classes: Pendekar (keris) & Panglima (perisai)
      sfx.dash();
      const stun = hero.heroClass === 'perisai' ? 0.85 : 0.15;
      for (let i = mobs.length - 1; i >= 0; i--) {
        const m = mobs[i];
        const d = Math.hypot(m.x - hero.x, m.z - hero.z);
        if (d <= spec.range) {
          damageMob(m, spec.attackDmg, hero, hero.heroClass === 'perisai' ? 2.6 : 1.4, stun);
          if (m.hp <= 0) mobs.splice(i, 1);
        }
      }
      if (boss && Math.hypot(boss.x - hero.x, boss.z - hero.z) <= spec.range + 1.8) {
        damageBoss(spec.attackDmg, hero);
      }
    };

    const performDodge = (hero: HeroSim) => {
      if (hero.downed || hero.dodgeCd > 0) return;
      hero.dodgeCd = 1.65;
      hero.dodgeTimer = 0.24;
      const dx = Math.abs(hero.inputX) > 0.08 || Math.abs(hero.inputY) > 0.08 ? hero.inputX : Math.sin(hero.facing);
      const dz = Math.abs(hero.inputX) > 0.08 || Math.abs(hero.inputY) > 0.08 ? hero.inputY : Math.cos(hero.facing);
      const len = Math.hypot(dx, dz) || 1;
      hero.dodgeVx = (dx / len) * 18.5;
      hero.dodgeVz = (dz / len) * 18.5;
      spawnSparks(hero.x, 0.5, hero.z, '#00D4FF', 5);
      sfx.dash();
    };

    const performSpecial = (hero: HeroSim) => {
      if (hero.downed || hero.specialCd > 0) return;
      const spec = HERO_CLASSES[hero.heroClass];
      hero.specialCd = spec.specialCooldown;
      sfx.powerup();

      if (hero.heroClass === 'keris') {
        // Keris Taming Sari 360 whirlwind
        hero.slashTimer = 0.35;
        spawnSparks(hero.x, 1.0, hero.z, '#FFC83D', 14);
        for (let i = mobs.length - 1; i >= 0; i--) {
          const m = mobs[i];
          if (Math.hypot(m.x - hero.x, m.z - hero.z) <= 5.2) {
            damageMob(m, 48, hero, 4.2, 0.6);
            if (m.hp <= 0) mobs.splice(i, 1);
          }
        }
        if (boss && Math.hypot(boss.x - hero.x, boss.z - hero.z) <= 6.2) {
          damageBoss(58, hero);
        }
      } else if (hero.heroClass === 'sumpit') {
        // 5-Dart Fan Volley
        for (let k = -2; k <= 2; k++) {
          spawnHeroProjectile(hero, hero.facing + k * 0.22, 19.5, 22, '#4ADE80', {
            piercing: true,
            poison: true,
          });
        }
      } else if (hero.heroClass === 'perisai') {
        // Team Shield Aura + Shockwave Stun
        for (const ally of heroes) {
          if (!ally.downed && Math.hypot(ally.x - hero.x, ally.z - hero.z) <= 9.0) {
            ally.shieldTimer = 5.5;
            spawnSparks(ally.x, 1.2, ally.z, '#00D4FF', 6);
          }
        }
        for (let i = mobs.length - 1; i >= 0; i--) {
          const m = mobs[i];
          if (Math.hypot(m.x - hero.x, m.z - hero.z) <= 5.5) {
            damageMob(m, 34, hero, 4.5, 1.8);
            if (m.hp <= 0) mobs.splice(i, 1);
          }
        }
        if (boss && Math.hypot(boss.x - hero.x, boss.z - hero.z) <= 6.2) {
          damageBoss(40, hero);
        }
      } else {
        // Pawang Wau: Teh Tarik Feast Healing Circle
        const mesh = new THREE.Mesh(
          new THREE.RingGeometry(0.4, 3.8, 32),
          new THREE.MeshBasicMaterial({
            color: '#22C55E',
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.45,
          }),
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(hero.x, 0.08, hero.z);
        entitiesGroup.add(mesh);
        healZones.push({ x: hero.x, z: hero.z, radius: 4.0, life: 5.0, tickAcc: 0, mesh });
        hero.mvpScore += 40;
      }
    };

    // ─── Quest Victory / Finish & Tally ─────────────────────────────
    const concludeQuest = (won: boolean, customHeadline?: string) => {
      if (gameOver) return;
      gameOver = true;
      phase = won ? 'victory' : 'defeat';
      bannerText = won
        ? '🏆 NUSANTARA SAVED! NAGA TASIK CHINI DEFEATED!'
        : '⚔️ EXPEDITION COMPLETE — TALLYING MVP!';
      loreText = null;
      sfx.victory();

      const ranked = [...heroes].sort((a, b) => b.mvpScore - a.mvpScore);
      const topHealer = [...heroes].sort((a, b) => b.revivesDone - a.revivesDone)[0];
      const topSlayer = [...heroes].sort((a, b) => b.bossDamage - a.bossDamage)[0];

      const scores: Record<string, { points: number; badge?: string }> = {};
      ranked.forEach((h, idx) => {
        let badge = `${HERO_CLASSES[h.heroClass].emoji} ${h.mvpScore} MVP`;
        if (idx === 0) badge = `🏆 Pendekar Agung (${h.mvpScore})`;
        else if (topSlayer && h.id === topSlayer.id && h.bossDamage > 120) badge = `🐉 Dragon Slayer`;
        else if (topHealer && h.id === topHealer.id && h.revivesDone > 0) badge = `❤️ Kampung Healer`;
        scores[h.id] = {
          points: Math.max(120, Math.round(h.mvpScore * 0.45) + (won ? 200 : 80)),
          badge,
        };
      });

      const headline =
        customHeadline ??
        (won
          ? `Naga Tasik Chini Defeated! ${ranked[0]?.name} is Pendekar Agung!`
          : `Santai Quest Complete! ${ranked[0]?.name} leads the Expedition!`);
      syncAll();

      setTimeout(() => {
        finishRef.current({
          gameId: 'santai-quest',
          headline,
          scores,
        });
      }, 1600);
    };

    finishNowRef.current = () => concludeQuest(false);
    nextChapterRef.current = () => {
      if (gameOver) return;
      if (chapterIndex < CHAPTERS.length - 1) {
        loadChapter(chapterIndex + 1);
      } else if (phase !== 'boss') {
        startBossPhase();
      }
    };

    // ─── HUD & Phone State Sync ─────────────────────────────────────
    const getObjectiveText = (): string => {
      const ch = CHAPTERS[chapterIndex];
      if (phase === 'intro') return `Entering ${ch.name}...`;
      if (phase === 'relics') return `${ch.relicEmoji} Collect ${ch.relicName}s: ${relicsCollected}/${ch.relicTarget}`;
      if (phase === 'shrine') return `🗿 Defend ${ch.shrineName}: ${Math.round(shrineProgress * 100)}%`;
      if (phase === 'campfire') return `☕ Teh Tarik Checkpoint (${Math.ceil(phaseTimer)}s) — Switch Hero if ready!`;
      if (phase === 'boss' && boss) return `🔥 Defeat ${boss.name} (${Math.round((boss.hp / boss.maxHp) * 100)}%)`;
      if (phase === 'chapter-clear') return `✨ ${ch.name} Cleared! Marching onward...`;
      return 'Santai Quest Complete!';
    };

    const syncAll = () => {
      const ch = CHAPTERS[chapterIndex];
      const obj = getObjectiveText();
      const canSwitchClass = phase === 'intro' || phase === 'campfire';

      setHud({
        chapterIndex,
        chapterName: ch.name,
        chapterSubtitle: ch.subtitle,
        phase,
        objectiveText: obj,
        continuesLeft,
        banner: bannerText,
        lore: loreText,
        bossName: boss ? boss.name : null,
        bossHpPct: boss ? Math.max(0, Math.round((boss.hp / boss.maxHp) * 100)) : 0,
        bossEnraged: Boolean(boss?.enraged),
        squad: heroes.map((h) => ({
          id: h.id,
          name: h.name,
          color: h.color,
          heroClass: h.heroClass,
          hp: h.hp,
          maxHp: h.maxHp,
          downed: h.downed,
          mvpScore: h.mvpScore,
        })),
      });

      for (const h of heroes) {
        if (h.isBot) continue;
        const spec = HERO_CLASSES[h.heroClass];
        const state: SantaiQuestPhoneState = {
          gameId: 'santai-quest',
          chapterIndex,
          chapterName: ch.name,
          phase,
          objectiveText: obj,
          heroClass: h.heroClass,
          hp: h.hp,
          maxHp: h.maxHp,
          downed: h.downed,
          reviveProgress: h.reviveProgress,
          specialReadyRatio: Math.max(0, Math.min(1, 1 - h.specialCd / spec.specialCooldown)),
          dodgeReady: h.dodgeCd <= 0,
          shielded: h.shieldTimer > 0,
          mvpScore: h.mvpScore,
          continuesLeft,
          canSwitchClass,
          bossName: boss?.name,
          bossHpPct: boss ? Math.round((boss.hp / boss.maxHp) * 100) : undefined,
        };
        sendPhoneRef.current(state, h.id);
      }
    };

    // ─── Phone Input Subscription ───────────────────────────────────
    const unsubscribe = subscribeInputs((playerId, payload) => {
      if (payload.gameId !== 'santai-quest' || gameOver) return;
      const inp = payload as SantaiQuestInput;
      const hero = heroes.find((h) => h.id === playerId);
      if (!hero) return;

      hero.inputX = Math.max(-1, Math.min(1, inp.moveX || 0));
      hero.inputY = Math.max(-1, Math.min(1, inp.moveY || 0));

      if (inp.selectClass && (phase === 'intro' || phase === 'campfire')) {
        swapHeroClass(hero, inp.selectClass);
      }
      if (inp.attack) performAttack(hero);
      if (inp.dodge) performDodge(hero);
      if (inp.special) performSpecial(hero);
    });

    // Boot Chapter 1!
    loadChapter(0);

    // ─── 60fps Main Simulation Loop ─────────────────────────────────
    const onResize = () => {
      const w = mount.clientWidth || 1280;
      const h = mount.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let lastNow = performance.now();
    let syncAcc = 0;
    const camPos = new THREE.Vector3(0, 17.5, 17.0);
    const camLook = new THREE.Vector3(0, 0, 0);

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.max(0, Math.min(0.04, (now - lastNow) / 1000));
      lastNow = now;

      // Animate Realm Ambient Props
      if (realmRes) {
        const tSec = now * 0.001;
        for (const prop of realmRes.animatedProps) {
          if (prop.kind === 'bob') {
            prop.mesh.position.y = prop.baseY + Math.sin(tSec * 2.2 + prop.phase) * 0.22;
          } else if (prop.kind === 'sway') {
            prop.mesh.rotation.z = Math.sin(tSec * 1.4 + prop.phase) * 0.05;
          } else if (prop.kind === 'flicker') {
            const sc = 0.88 + Math.sin(tSec * 7.0 + prop.phase) * 0.16;
            prop.mesh.scale.setScalar(sc);
          }
        }
      }

      // Phase timers
      if (!gameOver && phaseTimer > 0) {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          bannerText = null;
          loreText = null;
          if (phase === 'intro') {
            phase = 'relics';
          } else if (phase === 'campfire') {
            startBossPhase();
          } else if (phase === 'chapter-clear') {
            loadChapter(chapterIndex + 1);
          }
        }
      }

      const ch = CHAPTERS[chapterIndex];

      // ─── Smart Co-Op Bot AI ───────────────────────────────────────
      for (const h of heroes) {
        if (!h.isBot || h.downed || gameOver) continue;
        const spec = HERO_CLASSES[h.heroClass];
        let tx = 0;
        let tz = 0;
        let wantAttack = false;

        // 1. Dodge out of crimson danger zones
        const danger = dangerZones.find((dz) => Math.hypot(h.x - dz.x, h.z - dz.z) < dz.radius + 0.9);
        if (danger) {
          const dx = h.x - danger.x;
          const dz = h.z - danger.z;
          const len = Math.hypot(dx, dz) || 1;
          h.inputX = dx / len;
          h.inputY = dz / len;
          if (h.dodgeCd <= 0) performDodge(h);
          continue;
        }

        // 2. Prioritize reviving downed friends
        const downedFriend = heroes.find((o) => o.downed);
        if (downedFriend) {
          tx = downedFriend.x;
          tz = downedFriend.z;
        } else if (phase === 'relics') {
          const nextRelic = relics.find((r) => !r.collected);
          if (nextRelic) {
            tx = nextRelic.x;
            tz = nextRelic.z;
          }
        } else if (phase === 'shrine') {
          tx = Math.cos(now * 0.001 + h.x) * 2.2;
          tz = -1.5 + Math.sin(now * 0.001 + h.z) * 2.2;
        } else if (phase === 'boss' && boss) {
          tx = boss.x;
          tz = boss.z;
          if (Math.hypot(boss.x - h.x, boss.z - h.z) <= spec.range + 1.4) wantAttack = true;
        }

        // Attack nearby mob if close
        let nearestMob: MobSim | null = null;
        let bestMobDist = 9.0;
        for (const m of mobs) {
          const d = Math.hypot(m.x - h.x, m.z - h.z);
          if (d < bestMobDist) {
            bestMobDist = d;
            nearestMob = m;
          }
        }
        if (nearestMob && !downedFriend) {
          if (bestMobDist <= spec.range) {
            wantAttack = true;
          } else if (phase !== 'relics' || bestMobDist < 5.5) {
            tx = nearestMob.x;
            tz = nearestMob.z;
          }
        }

        const dx = tx - h.x;
        const dz = tz - h.z;
        const dist = Math.hypot(dx, dz);
        const keepDist = spec.isRanged && wantAttack ? 4.5 : 1.1;
        if (dist > keepDist) {
          h.inputX = dx / dist;
          h.inputY = dz / dist;
        } else {
          h.inputX = 0;
          h.inputY = 0;
        }

        if (wantAttack) {
          performAttack(h);
          if (h.specialCd <= 0 && (boss || mobs.length >= 2 || h.heroClass === 'wau')) {
            performSpecial(h);
          }
        }
      }

      // ─── Hero Movement, Revives & Animation ───────────────────────
      let aliveCount = 0;
      let sumX = 0;
      let sumZ = 0;

      for (const h of heroes) {
        h.attackCd = Math.max(0, h.attackCd - dt);
        h.dodgeCd = Math.max(0, h.dodgeCd - dt);
        h.specialCd = Math.max(0, h.specialCd - dt);
        h.shieldTimer = Math.max(0, h.shieldTimer - dt);
        h.speedBoostTimer = Math.max(0, h.speedBoostTimer - dt);
        h.slashTimer = Math.max(0, h.slashTimer - dt);
        h.invulnTimer = Math.max(0, h.invulnTimer - dt);

        if (!h.downed) {
          aliveCount++;
          const spec = HERO_CLASSES[h.heroClass];
          const spd = spec.speed * (h.speedBoostTimer > 0 ? 1.28 : 1.0);
          if (h.dodgeTimer > 0) {
            h.dodgeTimer -= dt;
            h.x += h.dodgeVx * dt;
            h.z += h.dodgeVz * dt;
          } else if (Math.abs(h.inputX) > 0.05 || Math.abs(h.inputY) > 0.05) {
            h.x += h.inputX * spd * dt;
            h.z += h.inputY * spd * dt;
            h.facing = Math.atan2(h.inputX, h.inputY);
          }
          h.x = Math.max(-WORLD_HALF_X, Math.min(WORLD_HALF_X, h.x));
          h.z = Math.max(-WORLD_HALF_Z, Math.min(WORLD_HALF_Z, h.z));

          h.rig.root.position.set(h.x, 0, h.z);
          h.rig.body.rotation.y = h.facing;
          h.rig.body.rotation.x = 0;
          const bob = Math.hypot(h.inputX, h.inputY) > 0.1 ? Math.abs(Math.sin(now * 0.014)) * 0.18 : 0;
          h.rig.body.position.y = bob;
          h.rig.slashMesh.visible = h.slashTimer > 0;
          h.rig.slashMesh.rotation.z = -h.facing + Math.PI / 2;
          h.rig.shieldDome.visible = h.shieldTimer > 0;
          h.rig.reviveRing.visible = false;
        } else {
          // Downed hero kneeling with pulsing golden Revive Ring
          h.rig.root.position.set(h.x, 0, h.z);
          h.rig.body.rotation.x = Math.PI / 2.4;
          h.rig.body.position.y = 0.2;
          h.rig.slashMesh.visible = false;
          h.rig.shieldDome.visible = false;
          h.rig.reviveRing.visible = true;
          const pulse = 1 + Math.sin(now * 0.008) * 0.1;
          h.rig.reviveRing.scale.set(pulse, pulse, 1);

          // Check alive allies standing inside Revive Ring
          const helper = heroes.find(
            (o) => !o.downed && Math.hypot(o.x - h.x, o.z - h.z) <= 2.2,
          );
          if (helper) {
            h.reviveProgress = Math.min(1, h.reviveProgress + dt / REVIVE_DURATION_SEC);
            if (h.reviveProgress >= 1) {
              h.downed = false;
              h.hp = Math.round(h.maxHp * 0.65);
              h.invulnTimer = 2.0;
              h.reviveProgress = 0;
              helper.revivesDone += 1;
              helper.mvpScore += 150;
              spawnSparks(h.x, 1.3, h.z, '#22C55E', 12);
              sfx.powerup();
            }
          } else {
            h.reviveProgress = Math.max(0, h.reviveProgress - dt * 0.35);
          }
        }

        sumX += h.x;
        sumZ += h.z;
      }

      // Full Squad Wipe → Spend 1 of 3 Shared Team Continues!
      if (!gameOver && aliveCount === 0) {
        if (continuesLeft > 0) {
          continuesLeft -= 1;
          loadChapter(chapterIndex);
          bannerText = `❤️ TEAM CONTINUE USED! (${continuesLeft} left)`;
          loreText = `Restarting ${CHAPTERS[chapterIndex].name} with full squad HP!`;
        } else {
          concludeQuest(false, 'All 3 Team Continues Used — Valiant Effort, Pendekars!');
        }
      }

      // ─── Relic Collection (Phase 1) ───────────────────────────────
      if (phase === 'relics') {
        for (const r of relics) {
          if (r.collected) continue;
          r.mesh.rotation.y += dt * 2.2;
          const picker = heroes.find((h) => !h.downed && Math.hypot(h.x - r.x, h.z - r.z) <= 1.7);
          if (picker) {
            r.collected = true;
            r.mesh.visible = false;
            relicsCollected += 1;
            picker.mvpScore += 120;
            spawnSparks(r.x, 1.1, r.z, '#FFC83D', 12);
            sfx.powerup();
            if (relicsCollected >= ch.relicTarget) {
              startShrinePhase();
            }
          }
        }
      }

      // ─── Shrine Defense (Phase 2) ─────────────────────────────────
      if (phase === 'shrine' && shrineMesh) {
        const defenders = heroes.filter(
          (h) => !h.downed && Math.hypot(h.x, h.z + 1.5) <= 4.1,
        ).length;
        if (defenders > 0) {
          const rate = (1 + (defenders - 1) * 0.25) / ch.shrineDurationSec;
          shrineProgress = Math.min(1, shrineProgress + dt * rate);
        }
        shrineMesh.rotation.y += dt * (0.4 + shrineProgress * 2.2);
        if (shrineProgress >= 1) {
          startCampfirePhase();
        }
      }

      // ─── Mob Spawning & AI ────────────────────────────────────────
      if ((phase === 'relics' || phase === 'shrine') && !gameOver) {
        const maxMobs = Math.min(9, 4 + chapterIndex + Math.floor(heroes.length / 2));
        mobSpawnTimer -= dt;
        if (mobSpawnTimer <= 0 && mobs.length < maxMobs) {
          mobSpawnTimer = phase === 'shrine' ? 2.4 : 3.2;
          const edge = Math.floor(Math.random() * 4);
          const sx = edge === 0 ? -WORLD_HALF_X + 1 : edge === 1 ? WORLD_HALF_X - 1 : (Math.random() - 0.5) * 30;
          const sz = edge === 2 ? -WORLD_HALF_Z + 1 : edge === 3 ? WORLD_HALF_Z - 1 : (Math.random() - 0.5) * 20;
          const kind = ch.mobs[Math.random() < 0.58 ? 0 : 1];
          spawnMob(kind, sx, sz);
        }
      }

      for (let i = mobs.length - 1; i >= 0; i--) {
        const m = mobs[i];
        m.attackCd = Math.max(0, m.attackCd - dt);
        m.stunTimer = Math.max(0, m.stunTimer - dt);
        if (m.poisonTimer > 0) {
          m.poisonTimer -= dt;
          m.hp -= dt * 7;
          if (m.hp <= 0) {
            entitiesGroup.remove(m.mesh);
            mobs.splice(i, 1);
            continue;
          }
        }

        if (m.stunTimer > 0) continue;

        let target: HeroSim | null = null;
        let bestD = 999;
        for (const h of heroes) {
          if (h.downed) continue;
          const d = Math.hypot(h.x - m.x, h.z - m.z);
          if (d < bestD) {
            bestD = d;
            target = h;
          }
        }
        if (target) {
          const dx = target.x - m.x;
          const dz = target.z - m.z;
          const dist = Math.hypot(dx, dz) || 1;
          const isRangedMob = m.kind === 'monkey' || m.kind === 'wisp' || m.kind === 'spirit';

          if (!isRangedMob || dist > 6.5) {
            m.x += (dx / dist) * m.speed * dt;
            m.z += (dz / dist) * m.speed * dt;
          }
          m.mesh.position.set(m.x, 0, m.z);
          m.mesh.rotation.y = Math.atan2(dx, dz);

          if (isRangedMob && dist < 11 && m.attackCd <= 0) {
            m.attackCd = 2.1;
            spawnEnemyBolt(m.x, m.z, Math.atan2(dx, dz), 9.5, m.damage);
          } else if (dist < 1.35 && m.attackCd <= 0) {
            m.attackCd = 1.15;
            damageHero(target, m.damage);
          }
        }
      }

      // ─── Boss AI & Multi-Segment Naga Animation ───────────────────
      if (phase === 'boss' && boss && !gameOver) {
        const aliveHeroes = heroes.filter((h) => !h.downed);
        const target = aliveHeroes.length > 0
          ? aliveHeroes.reduce((a, b) =>
              Math.hypot(a.x - boss!.x, a.z - boss!.z) < Math.hypot(b.x - boss!.x, b.z - boss!.z) ? a : b,
            )
          : null;

        if (target) {
          const dx = target.x - boss.x;
          const dz = target.z - boss.z;
          const dist = Math.hypot(dx, dz) || 1;
          boss.facing = Math.atan2(dx, dz);

          if (boss.dashTimer > 0) {
            boss.dashTimer -= dt;
            boss.x += boss.dashVx * dt;
            boss.z += boss.dashVz * dt;
          } else {
            const bSpd = (boss.enraged ? 4.4 : 3.2) + chapterIndex * 0.3;
            if (dist > 3.2) {
              boss.x += (dx / dist) * bSpd * dt;
              boss.z += (dz / dist) * bSpd * dt;
            }
          }
          boss.x = Math.max(-WORLD_HALF_X + 2, Math.min(WORLD_HALF_X - 2, boss.x));
          boss.z = Math.max(-WORLD_HALF_Z + 2, Math.min(WORLD_HALF_Z - 2, boss.z));

          boss.rig.root.position.set(boss.x, 0, boss.z);
          boss.rig.root.rotation.y = boss.facing;

          // Undulate Naga Tasik Chini dragon tail / orbiting wisps
          if (chapterIndex === 3) {
            boss.rig.segments.forEach((seg, idx) => {
              if (idx > 0) {
                seg.position.x = Math.sin(now * 0.006 - idx * 0.85) * (0.45 * idx);
              }
            });
          } else if (chapterIndex === 2) {
            boss.rig.segments.forEach((wisp, idx) => {
              const a = now * 0.003 + idx * Math.PI;
              wisp.position.set(Math.cos(a) * 2.3, 1.9 + Math.sin(now * 0.005) * 0.3, Math.sin(a) * 2.3);
            });
          }

          // Contact slam
          for (const h of aliveHeroes) {
            if (Math.hypot(h.x - boss.x, h.z - boss.z) < 2.2) {
              damageHero(h, 16 + chapterIndex * 3);
            }
          }

          // Telegraphed Boss Pattern Attacks
          boss.actionTimer -= dt;
          if (boss.actionTimer <= 0) {
            boss.actionTimer = boss.enraged ? 1.85 : 2.6;
            const roll = Math.random();
            if (roll < 0.45) {
              // Telegraphed Red Danger Circles under heroes
              const picks = aliveHeroes.slice(0, boss.enraged ? 3 : 2);
              for (const p of picks) {
                spawnDangerZone(p.x, p.z, 3.2, boss.enraged ? 1.05 : 1.3, 24 + chapterIndex * 4);
              }
            } else if (roll < 0.78) {
              // Radial Folklore Projectile Ring (fireballs / cursed orbs)
              const count = boss.enraged ? 10 : 7;
              for (let k = 0; k < count; k++) {
                const a = boss.facing + (k / count) * Math.PI * 2;
                spawnEnemyBolt(boss.x, boss.z, a, 10.5, 16 + chapterIndex * 3, ch.accentColor);
              }
            } else {
              // Boss Charge + Minion Summon
              boss.dashTimer = 0.55;
              boss.dashVx = (dx / dist) * 14.5;
              boss.dashVz = (dz / dist) * 14.5;
              if (mobs.length < 3) {
                spawnMob(ch.mobs[0], boss.x + 2.5, boss.z);
              }
            }
          }
        }
      }

      // ─── Projectiles Update ───────────────────────────────────────
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.life -= dt;
        if (p.boomerang && p.life < p.maxLife * 0.5 && p.fromHeroId) {
          const owner = heroes.find((h) => h.id === p.fromHeroId);
          if (owner) {
            const dx = owner.x - p.x;
            const dz = owner.z - p.z;
            const d = Math.hypot(dx, dz) || 1;
            p.vx = (dx / d) * 16;
            p.vz = (dz / d) * 16;
            if (d < 1.1) p.life = 0;
          }
        }
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        p.mesh.position.set(p.x, 0.9, p.z);
        if (p.boomerang) p.mesh.rotation.z += dt * 16;

        let remove = p.life <= 0 || Math.abs(p.x) > WORLD_HALF_X + 3 || Math.abs(p.z) > WORLD_HALF_Z + 3;

        if (!remove && p.fromEnemy) {
          for (const h of heroes) {
            if (!h.downed && Math.hypot(h.x - p.x, h.z - p.z) < p.radius + 0.55) {
              damageHero(h, p.damage);
              remove = true;
              break;
            }
          }
        } else if (!remove && p.fromHeroId) {
          const attacker = heroes.find((h) => h.id === p.fromHeroId);
          if (attacker) {
            for (let j = mobs.length - 1; j >= 0; j--) {
              const m = mobs[j];
              if (p.hitIds.has(m.id)) continue;
              if (Math.hypot(m.x - p.x, m.z - p.z) < p.radius + 0.65) {
                p.hitIds.add(m.id);
                if (p.poison) m.poisonTimer = 3.0;
                damageMob(m, p.damage, attacker, 0.8);
                if (m.hp <= 0) mobs.splice(j, 1);
                if (!p.piercing) {
                  remove = true;
                  break;
                }
              }
            }
            if (!remove && boss && !p.hitIds.has(-999) && Math.hypot(boss.x - p.x, boss.z - p.z) < p.radius + 1.8) {
              p.hitIds.add(-999);
              damageBoss(p.damage, attacker);
              if (!p.piercing) remove = true;
            }
          }
        }

        if (remove) {
          entitiesGroup.remove(p.mesh);
          projectiles.splice(i, 1);
        }
      }

      // ─── Telegraphed Danger Zones ─────────────────────────────────
      for (let i = dangerZones.length - 1; i >= 0; i--) {
        const dz = dangerZones[i];
        dz.elapsed += dt;
        const pct = Math.min(1, dz.elapsed / dz.telegraph);
        dz.fillMesh.scale.set(pct, pct, 1);
        if (dz.elapsed >= dz.telegraph) {
          spawnSparks(dz.x, 0.8, dz.z, '#EF4444', 12);
          screenShake = Math.max(screenShake, 0.35);
          for (const h of heroes) {
            if (!h.downed && Math.hypot(h.x - dz.x, h.z - dz.z) <= dz.radius) {
              damageHero(h, dz.damage);
            }
          }
          entitiesGroup.remove(dz.ringMesh);
          entitiesGroup.remove(dz.fillMesh);
          dangerZones.splice(i, 1);
        }
      }

      // ─── Teh Tarik Healing Circles ────────────────────────────────
      for (let i = healZones.length - 1; i >= 0; i--) {
        const hz = healZones[i];
        hz.life -= dt;
        hz.tickAcc += dt;
        hz.mesh.rotation.z += dt * 1.4;
        if (hz.tickAcc >= 0.7) {
          hz.tickAcc = 0;
          for (const h of heroes) {
            if (!h.downed && Math.hypot(h.x - hz.x, h.z - hz.z) <= hz.radius) {
              h.hp = Math.min(h.maxHp, h.hp + 12);
              h.speedBoostTimer = 2.0;
              spawnSparks(h.x, 1.2, h.z, '#22C55E', 3);
            }
          }
        }
        if (hz.life <= 0) {
          entitiesGroup.remove(hz.mesh);
          healZones.splice(i, 1);
        }
      }

      // ─── Kuih Heal & Coin Pickups ─────────────────────────────────
      for (let i = pickups.length - 1; i >= 0; i--) {
        const pk = pickups[i];
        pk.life -= dt;
        pk.mesh.rotation.y += dt * 3;
        const collector = heroes.find((h) => !h.downed && Math.hypot(h.x - pk.x, h.z - pk.z) <= 1.5);
        if (collector || pk.life <= 0) {
          if (collector) {
            if (pk.kind === 'heal') {
              collector.hp = Math.min(collector.maxHp, collector.hp + 30);
              spawnSparks(pk.x, 0.9, pk.z, '#22C55E', 6);
            } else {
              collector.mvpScore += 45;
              spawnSparks(pk.x, 0.9, pk.z, '#FFC83D', 6);
            }
            sfx.pop();
          }
          entitiesGroup.remove(pk.mesh);
          pickups.splice(i, 1);
        }
      }

      // ─── Sparks Update ────────────────────────────────────────────
      for (const s of sparks) {
        if (s.life <= 0) continue;
        s.life -= dt;
        s.vy -= 14 * dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y = Math.max(0.05, s.mesh.position.y + s.vy * dt);
        s.mesh.position.z += s.vz * dt;
        if (s.life <= 0) s.mesh.visible = false;
      }

      // ─── Smooth Squad-Tracking 3D Camera + Shake ──────────────────
      const avgX = sumX / Math.max(1, heroes.length);
      const avgZ = sumZ / Math.max(1, heroes.length);
      const targetCamX = Math.max(-7, Math.min(7, avgX * 0.48));
      const targetCamZ = Math.max(11.5, Math.min(20.5, 16.5 + avgZ * 0.45));
      camPos.lerp(new THREE.Vector3(targetCamX, 17.5, targetCamZ), Math.min(1, dt * 3.5));
      camLook.lerp(new THREE.Vector3(targetCamX * 0.65, 0.3, avgZ * 0.35), Math.min(1, dt * 3.5));

      let shakeX = 0;
      let shakeY = 0;
      if (screenShake > 0) {
        screenShake = Math.max(0, screenShake - dt * 1.6);
        shakeX = (Math.random() - 0.5) * screenShake;
        shakeY = (Math.random() - 0.5) * screenShake;
      }
      camera.position.set(camPos.x + shakeX, camPos.y + shakeY, camPos.z);
      camera.lookAt(camLook);

      renderer.render(scene, camera);

      // Sync HUD & Phones at ~7Hz
      syncAcc += dt;
      if (syncAcc >= 0.14) {
        syncAcc = 0;
        syncAll();
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      unsubscribe();
      realmRes?.dispose();
      sparkGeo.dispose();
      renderer.dispose();
    };
  }, [room.players, subscribeInputs]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[100dvh] bg-[#0B132B] overflow-hidden select-none flex flex-col"
    >
      {/* Clean Two-Row Neo-Brutalist Expedition HUD */}
      <div className="relative z-20 px-3 py-2 bg-[#0F172A]/95 border-b-[3px] border-[#10B981]/50 flex flex-col gap-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
            <span className="neo-pill bg-[#10B981] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold shrink-0">
              🗡️ Ch {hud.chapterIndex + 1}/4 · {hud.chapterName}
            </span>
            <span className="neo-pill bg-[#FFC83D] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold shrink-0">
              {hud.objectiveText}
            </span>
            <span className="neo-pill bg-[#0F172A] text-rose-400 border-rose-400 px-2.5 py-0.5 text-xs font-extrabold shrink-0">
              <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
              Continues: {hud.continuesLeft}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => nextChapterRef.current?.()}
              className="neo-pill bg-[#00D4FF] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold cursor-pointer"
              title="Advance to next Malaysian chapter or Boss"
            >
              <FastForward className="w-3.5 h-3.5" />
              {hud.chapterIndex < CHAPTERS.length - 1 ? 'Next Realm' : 'Boss'}
            </button>
            <button
              type="button"
              onClick={() => finishNowRef.current?.()}
              className="neo-pill bg-[#FF7A1A] text-[#0F172A] px-2.5 py-0.5 text-xs font-extrabold cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5" />
              Tally MVP
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="neo-pill bg-slate-800 text-white border-slate-500 px-2 py-0.5 text-xs font-bold cursor-pointer"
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
        </div>

        {/* Row 2: Squad HP & MVP Score Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {hud.squad.map((p) => {
            const pct = Math.max(0, Math.round((p.hp / Math.max(1, p.maxHp)) * 100));
            return (
              <div
                key={p.id}
                className={`px-2.5 py-0.5 rounded-lg border-2 flex items-center gap-2 text-[11px] font-extrabold shrink-0 ${
                  p.downed
                    ? 'bg-red-950/90 border-red-500 text-red-200 animate-pulse'
                    : 'bg-slate-900 border-slate-600 text-white'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border border-white shrink-0"
                  style={{ backgroundColor: p.color }}
                />
                <span>{HERO_CLASSES[p.heroClass].emoji}</span>
                <span className="truncate max-w-[74px]">{p.name}</span>
                <div className="w-12 h-2 rounded-full bg-slate-700 overflow-hidden border border-slate-400">
                  <div
                    className="h-full transition-all duration-100"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: pct > 35 ? '#22C55E' : '#EF4444',
                    }}
                  />
                </div>
                <span className="text-[#FFC83D]">{p.downed ? 'REVIVE!' : `${p.mvpScore}p`}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3D Three.js Canvas Mount */}
      <div className="relative flex-1 min-h-0">
        <div ref={canvasWrapRef} className="w-full h-full" />

        {/* Boss Health Bar Overlay */}
        {hud.bossName && (
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-20 w-[92%] max-w-xl">
            <div className="neo-card-sm bg-[#0F172A]/95 border-[#EF4444] px-4 py-2 text-white">
              <div className="flex items-center justify-between text-xs font-extrabold mb-1">
                <span className="text-[#FFC83D]">
                  🔥 {hud.bossName} {hud.bossEnraged ? '· ⚡ ENRAGED!' : ''}
                </span>
                <span>{hud.bossHpPct}% HP</span>
              </div>
              <div className="h-3.5 rounded-full bg-slate-800 border-2 border-white overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    hud.bossEnraged ? 'bg-[#FF7A1A]' : 'bg-[#EF4444]'
                  }`}
                  style={{ width: `${hud.bossHpPct}%` }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Chapter / Boss / Campfire Lore Banner */}
        {hud.banner && (
          <div className="pointer-events-none absolute bottom-5 left-1/2 -translate-x-1/2 z-20 max-w-xl w-[92%] animate-pop">
            <div className="neo-card bg-[#0F172A]/92 border-[#FFC83D] text-white px-5 py-3 text-center">
              <div className="font-display text-xl font-extrabold text-[#FFC83D]">
                {hud.banner}
              </div>
              {hud.lore && (
                <p className="text-xs font-bold text-slate-200 mt-1">{hud.lore}</p>
              )}
            </div>
          </div>
        )}

        {/* Floating Emoji Cheers */}
        {reactions.length > 0 && (
          <div className="pointer-events-none absolute bottom-5 right-4 z-20 flex flex-col items-end gap-2">
            {reactions.slice(-4).map((r) => (
              <div
                key={r.id}
                className="neo-pill bg-white text-[#0F172A] px-3 py-1 text-sm font-extrabold animate-pop"
              >
                <span className="text-xl">{r.emoji}</span>
                <span>{r.playerName}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
