import * as THREE from 'three';
import type { LumbaCupId, LumbaTrackId } from '@bilik-santai/shared';

export type TrackSurface = 'asphalt' | 'wet' | 'mud' | 'brick';
export type TrackLandmarkKind =
  | 'kl-pasar'
  | 'penang-heritage'
  | 'genting-touge'
  | 'kampung-sawit'
  | 'kl-toll'
  | 'penang-bridge'
  | 'putrajaya-bridge'
  | 'jonker-street'
  | 'cameron-tea'
  | 'bukit-bintang'
  | 'sepang-f1'
  | 'langkawi-eagle'
  | 'ipoh-oldtown'
  | 'dataran-merdeka'
  | 'kuching-river'
  | 'kk-coastal';

export interface LumbaTrackSpec {
  id: LumbaTrackId;
  name: string;
  shortName: string;
  state: string;
  cupId: LumbaCupId;
  timeLabel: string;
  surface: TrackSurface;
  difficulty: 1 | 2 | 3 | 4 | 5;
  laps: number;
  roadWidth: number;
  driftTag: string;
  primaryHazard: string;
  thumbUrl?: string;
  landmark: TrackLandmarkKind;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  groundColor: string;
  roadColor: string;
  kerbA: string;
  kerbB: string;
  rainIntensity: number; // 0..1
  fogIntensity: number;  // 0..1
  hasTollPlaza?: boolean;
  hasPotholes?: boolean;
  hasFloodZones?: boolean;
  hasCrossingHazard?: boolean;
  /** Control points [x, y, z] forming a closed racing circuit loop */
  points: [number, number, number][];
}

export interface LumbaCupSpec {
  id: LumbaCupId;
  name: string;
  emoji: string;
  accent: string;
  tracks: LumbaTrackId[];
}

export const LUMBA_CUPS: LumbaCupSpec[] = [
  {
    id: 'klang-valley',
    name: 'Klang Valley Cup',
    emoji: '🏙️',
    accent: '#00D4FF',
    tracks: ['T01', 'T05', 'T10', 'T14'],
  },
  {
    id: 'northern-heritage',
    name: 'Northern & Heritage Cup',
    emoji: '🌉',
    accent: '#FF7A1A',
    tracks: ['T06', 'T12', 'T02', 'T13'],
  },
  {
    id: 'highlands-pro',
    name: 'Highlands & Pro Speed Cup',
    emoji: '⛰️',
    accent: '#22C55E',
    tracks: ['T03', 'T09', 'T11', 'T07'],
  },
  {
    id: 'kampung-borneo',
    name: 'Kampung, Melaka & Borneo Cup',
    emoji: '🌴',
    accent: '#FFC83D',
    tracks: ['T04', 'T08', 'T15', 'T16'],
  },
];

export const LUMBA_TRACKS: LumbaTrackSpec[] = [
  {
    id: 'T01',
    name: 'KL Twilight Pasar Malam',
    shortName: 'KL Pasar Malam',
    state: 'Kuala Lumpur',
    cupId: 'klang-valley',
    timeLabel: 'Twilight / Clear',
    surface: 'wet',
    difficulty: 2,
    laps: 3,
    roadWidth: 18,
    driftTag: 'PASAR DRIFT!',
    primaryHazard: 'Pasar Malam Crowd & Stalls',
    thumbUrl: '/lumba-santai/tracks/T01.webp',
    landmark: 'kl-pasar',
    skyTop: '#0B132B',
    skyHorizon: '#2D3263',
    fogColor: '#1E254B',
    fogDensity: 0.0022,
    groundColor: '#181C2E',
    roadColor: '#262B3C',
    kerbA: '#FACC15',
    kerbB: '#1E293B',
    rainIntensity: 0,
    fogIntensity: 0.1,
    hasCrossingHazard: true,
    points: [
      [0, 0, 95], [68, 0, 95], [110, 0, 62], [112, 0, -8],
      [78, 0, -52], [22, 0, -45], [8, 0, -96], [-62, 0, -96],
      [-108, 0, -52], [-96, 0, 18], [-64, 0, 54], [-58, 0, 92],
    ],
  },
  {
    id: 'T02',
    name: 'Penang Heritage Circuit',
    shortName: 'Penang Heritage',
    state: 'Penang',
    cupId: 'northern-heritage',
    timeLabel: 'Night / Clear',
    surface: 'asphalt',
    difficulty: 3,
    laps: 3,
    roadWidth: 15.5,
    driftTag: 'HERITAGE DRIFT!',
    primaryHazard: 'Tight 90° Shophouse Corners',
    landmark: 'penang-heritage',
    skyTop: '#0F1021',
    skyHorizon: '#3B1E36',
    fogColor: '#25172D',
    fogDensity: 0.0024,
    groundColor: '#1E1B24',
    roadColor: '#2E2B35',
    kerbA: '#EF4444',
    kerbB: '#FEF3C7',
    rainIntensity: 0,
    fogIntensity: 0.1,
    hasPotholes: true,
    points: [
      [0, 0, 88], [76, 0, 88], [88, 0, 26], [42, 0, 12],
      [88, 0, -42], [68, 0, -92], [-18, 0, -90], [-36, 0, -34],
      [-90, 0, -46], [-96, 0, 32], [-56, 0, 86],
    ],
  },
  {
    id: 'T03',
    name: 'Genting Touge Circuit',
    shortName: 'Genting Touge',
    state: 'Pahang',
    cupId: 'highlands-pro',
    timeLabel: 'Night / Misty Fog',
    surface: 'wet',
    difficulty: 5,
    laps: 3,
    roadWidth: 16,
    driftTag: 'TOUGE DRIFT!',
    primaryHazard: 'Highland Mist & Hairpins',
    thumbUrl: '/lumba-santai/tracks/T03.webp',
    landmark: 'genting-touge',
    skyTop: '#0B172A',
    skyHorizon: '#334E68',
    fogColor: '#3B526B',
    fogDensity: 0.0055,
    groundColor: '#163024',
    roadColor: '#2B333F',
    kerbA: '#EF4444',
    kerbB: '#F8FAFC',
    rainIntensity: 0.25,
    fogIntensity: 0.72,
    points: [
      [0, 0, 105], [75, 4, 102], [118, 10, 56], [76, 15, 16],
      [114, 18, -42], [64, 16, -98], [-8, 12, -62], [-66, 9, -104],
      [-115, 6, -42], [-68, 4, 8], [-108, 2, 62], [-58, 0, 104],
    ],
  },
  {
    id: 'T04',
    name: 'Kampung Sawit Dirt Circuit',
    shortName: 'Kampung Sawit',
    state: 'Perak / Johor',
    cupId: 'kampung-borneo',
    timeLabel: 'Golden Dusk',
    surface: 'mud',
    difficulty: 3,
    laps: 3,
    roadWidth: 17.5,
    driftTag: 'MUD DRIFT!',
    primaryHazard: 'Deep Mud Puddles & Monitor Lizard',
    thumbUrl: '/lumba-santai/tracks/T04.webp',
    landmark: 'kampung-sawit',
    skyTop: '#4A2B1D',
    skyHorizon: '#F59E0B',
    fogColor: '#925B2F',
    fogDensity: 0.0026,
    groundColor: '#3A5A2A',
    roadColor: '#7C4523',
    kerbA: '#F59E0B',
    kerbB: '#451A03',
    rainIntensity: 0,
    fogIntensity: 0.15,
    hasFloodZones: true,
    hasCrossingHazard: true,
    points: [
      [0, 0, 92], [72, 0, 88], [108, 1.8, 34], [84, 0, -34],
      [112, 0, -82], [38, 0, -98], [-12, 0, -56], [-74, 0, -88],
      [-108, 1.5, -24], [-86, 0, 44], [-52, 0, 92],
    ],
  },
  {
    id: 'T05',
    name: 'KL Expressway Toll Plaza',
    shortName: 'KL Toll Plaza',
    state: 'Kuala Lumpur',
    cupId: 'klang-valley',
    timeLabel: 'Night / Monsoon Rain',
    surface: 'wet',
    difficulty: 4,
    laps: 3,
    roadWidth: 20,
    driftTag: 'MONSOON DRIFT!',
    primaryHazard: 'Banjir Kilat & Toll Gate Barriers',
    thumbUrl: '/lumba-santai/tracks/T05.webp',
    landmark: 'kl-toll',
    skyTop: '#081224',
    skyHorizon: '#1E3A5F',
    fogColor: '#162A45',
    fogDensity: 0.0038,
    groundColor: '#111827',
    roadColor: '#1E293B',
    kerbA: '#00D4FF',
    kerbB: '#FACC15',
    rainIntensity: 0.95,
    fogIntensity: 0.3,
    hasTollPlaza: true,
    hasFloodZones: true,
    points: [
      [-10, 0, 108], [76, 0, 108], [122, 0, 62], [116, 0, -22],
      [78, 0, -94], [0, 0, -106], [-78, 0, -92], [-122, 0, -24],
      [-114, 0, 64], [-72, 0, 108],
    ],
  },
  {
    id: 'T06',
    name: 'Penang Bridge Twilight Sprint',
    shortName: 'Penang Bridge',
    state: 'Penang',
    cupId: 'northern-heritage',
    timeLabel: 'Twilight / Clear',
    surface: 'asphalt',
    difficulty: 2,
    laps: 3,
    roadWidth: 18,
    driftTag: 'BRIDGE DRIFT!',
    primaryHazard: 'High-Speed Sweeps & Crosswinds',
    thumbUrl: '/lumba-santai/tracks/T06.webp',
    landmark: 'penang-bridge',
    skyTop: '#1E1B4B',
    skyHorizon: '#EC4899',
    fogColor: '#4C2A62',
    fogDensity: 0.0018,
    groundColor: '#0E4F73',
    roadColor: '#2B3142',
    kerbA: '#FACC15',
    kerbB: '#0F172A',
    rainIntensity: 0,
    fogIntensity: 0.1,
    points: [
      [-20, 4, 102], [66, 7, 102], [130, 8, 56], [126, 4, -26],
      [68, 2, -96], [-18, 2, -104], [-96, 3, -76], [-132, 4, -8],
      [-110, 4, 68], [-66, 4, 102],
    ],
  },
  {
    id: 'T07',
    name: 'Putrajaya Seri Wawasan Circuit',
    shortName: 'Putrajaya Neon',
    state: 'Putrajaya',
    cupId: 'highlands-pro',
    timeLabel: 'Night / Neon',
    surface: 'asphalt',
    difficulty: 2,
    laps: 3,
    roadWidth: 19,
    driftTag: 'NEON DRIFT!',
    primaryHazard: 'Sweeping High-Speed Curves',
    landmark: 'putrajaya-bridge',
    skyTop: '#070B1E',
    skyHorizon: '#31104F',
    fogColor: '#1B113B',
    fogDensity: 0.002,
    groundColor: '#0C2D48',
    roadColor: '#21263B',
    kerbA: '#00D4FF',
    kerbB: '#EC4899',
    rainIntensity: 0,
    fogIntensity: 0.08,
    points: [
      [0, 3, 104], [86, 6, 94], [128, 4, 24], [94, 2, -62],
      [26, 2, -104], [-58, 2, -92], [-118, 3, -30], [-108, 4, 58],
      [-58, 3, 102],
    ],
  },
  {
    id: 'T08',
    name: 'Jonker Street Night Run',
    shortName: 'Jonker Street',
    state: 'Melaka',
    cupId: 'kampung-borneo',
    timeLabel: 'Night / Clear',
    surface: 'brick',
    difficulty: 4,
    laps: 3,
    roadWidth: 16,
    driftTag: 'HERITAGE DRIFT!',
    primaryHazard: 'Lubang Jalan (Potholes) & Tight Lanes',
    thumbUrl: '/lumba-santai/tracks/T08.webp',
    landmark: 'jonker-street',
    skyTop: '#160B18',
    skyHorizon: '#5C1E26',
    fogColor: '#36141F',
    fogDensity: 0.0024,
    groundColor: '#26181A',
    roadColor: '#69362C',
    kerbA: '#EF4444',
    kerbB: '#FDE68A',
    rainIntensity: 0,
    fogIntensity: 0.1,
    hasPotholes: true,
    hasCrossingHazard: true,
    points: [
      [0, 0, 88], [68, 0, 88], [94, 0, 44], [52, 0, 6],
      [96, 0, -48], [52, 0, -96], [-26, 0, -88], [-64, 0, -34],
      [-102, 0, -4], [-86, 0, 62], [-44, 0, 88],
    ],
  },
  {
    id: 'T09',
    name: 'Cameron Highlands Tea Circuit',
    shortName: 'Cameron Tea',
    state: 'Pahang',
    cupId: 'highlands-pro',
    timeLabel: 'Dusk / Cool Mist',
    surface: 'asphalt',
    difficulty: 4,
    laps: 3,
    roadWidth: 16.5,
    driftTag: 'HILL DRIFT!',
    primaryHazard: 'Blind Hill Crests & Highland Mist',
    thumbUrl: '/lumba-santai/tracks/T09.webp',
    landmark: 'cameron-tea',
    skyTop: '#1E3A3A',
    skyHorizon: '#FDBA74',
    fogColor: '#6B8E7A',
    fogDensity: 0.0044,
    groundColor: '#1E5B3A',
    roadColor: '#333D47',
    kerbA: '#EF4444',
    kerbB: '#FFFFFF',
    rainIntensity: 0,
    fogIntensity: 0.52,
    points: [
      [0, 2, 100], [72, 7, 90], [112, 11, 28], [64, 8, -14],
      [98, 12, -74], [32, 9, -104], [-34, 6, -68], [-94, 8, -86],
      [-116, 5, -12], [-78, 3, 56], [-48, 2, 98],
    ],
  },
  {
    id: 'T10',
    name: 'Bukit Bintang Neon Circuit',
    shortName: 'Bukit Bintang',
    state: 'Kuala Lumpur',
    cupId: 'klang-valley',
    timeLabel: 'Night / Wet Glow',
    surface: 'wet',
    difficulty: 3,
    laps: 3,
    roadWidth: 18,
    driftTag: 'BINTANG DRIFT!',
    primaryHazard: 'Neon Chicanes & Wet Asphalt',
    landmark: 'bukit-bintang',
    skyTop: '#0A0821',
    skyHorizon: '#4C1D95',
    fogColor: '#25134D',
    fogDensity: 0.0022,
    groundColor: '#141428',
    roadColor: '#222638',
    kerbA: '#EC4899',
    kerbB: '#00D4FF',
    rainIntensity: 0.3,
    fogIntensity: 0.12,
    points: [
      [0, 0, 96], [82, 0, 96], [102, 0, 42], [62, 0, 4],
      [104, 0, -48], [64, 0, -98], [-32, 0, -96], [-86, 0, -56],
      [-58, 0, 4], [-98, 0, 56], [-56, 0, 96],
    ],
  },
  {
    id: 'T11',
    name: 'Sepang International Circuit',
    shortName: 'Sepang F1',
    state: 'Selangor',
    cupId: 'highlands-pro',
    timeLabel: 'Night / Floodlit',
    surface: 'asphalt',
    difficulty: 4,
    laps: 3,
    roadWidth: 20,
    driftTag: 'APEX DRIFT!',
    primaryHazard: 'Double-Hairpin Pro Apexes',
    thumbUrl: '/lumba-santai/tracks/T11.webp',
    landmark: 'sepang-f1',
    skyTop: '#091124',
    skyHorizon: '#1E293B',
    fogColor: '#131D33',
    fogDensity: 0.0016,
    groundColor: '#1F5132',
    roadColor: '#2B303A',
    kerbA: '#DC2626',
    kerbB: '#FFFFFF',
    rainIntensity: 0,
    fogIntensity: 0.05,
    points: [
      [-18, 0, 108], [94, 0, 108], [134, 0, 66], [96, 0, 18],
      [42, 0, 22], [32, 0, -16], [116, 0, -54], [96, 0, -106],
      [-26, 0, -104], [-92, 0, -64], [-64, 0, -14], [-118, 0, 44],
      [-86, 0, 104],
    ],
  },
  {
    id: 'T12',
    name: 'Langkawi Coastal Highway',
    shortName: 'Langkawi Coast',
    state: 'Kedah',
    cupId: 'northern-heritage',
    timeLabel: 'Tropical Sunset',
    surface: 'asphalt',
    difficulty: 2,
    laps: 3,
    roadWidth: 18,
    driftTag: 'COASTAL DRIFT!',
    primaryHazard: 'Seaside Sweeps & Durian Drops',
    thumbUrl: '/lumba-santai/tracks/T12.webp',
    landmark: 'langkawi-eagle',
    skyTop: '#4A1D52',
    skyHorizon: '#FB923C',
    fogColor: '#9A4A4F',
    fogDensity: 0.0018,
    groundColor: '#0E5D7A',
    roadColor: '#363C4A',
    kerbA: '#FACC15',
    kerbB: '#1E293B',
    rainIntensity: 0,
    fogIntensity: 0.08,
    points: [
      [0, 1, 98], [80, 1, 94], [122, 2, 42], [108, 3, -38],
      [58, 2, -96], [-24, 1, -100], [-94, 1, -62], [-116, 1, 14],
      [-82, 1, 84],
    ],
  },
  {
    id: 'T13',
    name: 'Ipoh Old Town Circuit',
    shortName: 'Ipoh Old Town',
    state: 'Perak',
    cupId: 'northern-heritage',
    timeLabel: 'Night / Clear',
    surface: 'asphalt',
    difficulty: 3,
    laps: 3,
    roadWidth: 16,
    driftTag: 'KOPI DRIFT!',
    primaryHazard: 'Alley Splits & Lubang Jalan',
    landmark: 'ipoh-oldtown',
    skyTop: '#0F172A',
    skyHorizon: '#47362B',
    fogColor: '#2B2320',
    fogDensity: 0.0023,
    groundColor: '#1E2028',
    roadColor: '#32343D',
    kerbA: '#F59E0B',
    kerbB: '#FEF3C7',
    rainIntensity: 0,
    fogIntensity: 0.12,
    hasPotholes: true,
    points: [
      [0, 0, 92], [74, 0, 92], [96, 0, 32], [48, 0, -4],
      [94, 0, -56], [42, 0, -98], [-38, 0, -92], [-88, 0, -44],
      [-52, 0, 12], [-96, 0, 62], [-50, 0, 92],
    ],
  },
  {
    id: 'T14',
    name: 'Dataran Merdeka Circuit',
    shortName: 'Dataran Merdeka',
    state: 'Kuala Lumpur',
    cupId: 'klang-valley',
    timeLabel: 'Night / Clear',
    surface: 'asphalt',
    difficulty: 2,
    laps: 3,
    roadWidth: 19,
    driftTag: 'MERDEKA DRIFT!',
    primaryHazard: 'Wide Roundabout Drift Zones',
    landmark: 'dataran-merdeka',
    skyTop: '#0C1229',
    skyHorizon: '#2E2B5F',
    fogColor: '#1B1F42',
    fogDensity: 0.002,
    groundColor: '#183D2B',
    roadColor: '#292E3E',
    kerbA: '#EF4444',
    kerbB: '#FACC15',
    rainIntensity: 0,
    fogIntensity: 0.08,
    points: [
      [0, 0, 96], [84, 0, 92], [116, 0, 32], [108, 0, -44],
      [56, 0, -96], [-32, 0, -98], [-98, 0, -58], [-114, 0, 22],
      [-76, 0, 88],
    ],
  },
  {
    id: 'T15',
    name: 'Kuching Waterfront River Run',
    shortName: 'Kuching River',
    state: 'Sarawak',
    cupId: 'kampung-borneo',
    timeLabel: 'Night / Clear',
    surface: 'asphalt',
    difficulty: 3,
    laps: 3,
    roadWidth: 17.5,
    driftTag: 'BORNEO DRIFT!',
    primaryHazard: 'Riverbank Chicanes & Crowd',
    landmark: 'kuching-river',
    skyTop: '#0E152E',
    skyHorizon: '#5E2B46',
    fogColor: '#291D3A',
    fogDensity: 0.0021,
    groundColor: '#103C54',
    roadColor: '#2C3140',
    kerbA: '#FACC15',
    kerbB: '#DC2626',
    rainIntensity: 0,
    fogIntensity: 0.1,
    hasCrossingHazard: true,
    points: [
      [0, 0, 94], [78, 0, 94], [114, 1.5, 42], [74, 0, -8],
      [108, 0, -64], [48, 0, -100], [-36, 0, -94], [-96, 1.5, -44],
      [-104, 0, 36], [-62, 0, 90],
    ],
  },
  {
    id: 'T16',
    name: 'KK Coastal Pasar Malam',
    shortName: 'KK Coastal',
    state: 'Sabah',
    cupId: 'kampung-borneo',
    timeLabel: 'Twilight / Sea Spray',
    surface: 'wet',
    difficulty: 3,
    laps: 3,
    roadWidth: 17.5,
    driftTag: 'SABAH DRIFT!',
    primaryHazard: 'Wet Sea Spray & Market Turns',
    landmark: 'kk-coastal',
    skyTop: '#161B3B',
    skyHorizon: '#F97316',
    fogColor: '#4A3452',
    fogDensity: 0.0022,
    groundColor: '#0C4A6E',
    roadColor: '#2B3242',
    kerbA: '#38BDF8',
    kerbB: '#FACC15',
    rainIntensity: 0.25,
    fogIntensity: 0.15,
    hasCrossingHazard: true,
    points: [
      [0, 0, 96], [80, 0, 92], [118, 0, 34], [94, 0, -44],
      [42, 0, -96], [-44, 0, -96], [-108, 0, -46], [-92, 0, 26],
      [-58, 0, 90],
    ],
  },
];

export const TRACKS_BY_ID: Record<LumbaTrackId, LumbaTrackSpec> = Object.fromEntries(
  LUMBA_TRACKS.map((t) => [t.id, t]),
) as Record<LumbaTrackId, LumbaTrackSpec>;

export interface SampledSplinePoint {
  t: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
}

export interface BuiltTrackCurve {
  spec: LumbaTrackSpec;
  curve: THREE.CatmullRomCurve3;
  totalLength: number;
  samples: SampledSplinePoint[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const curveCache = new Map<LumbaTrackId, BuiltTrackCurve>();

export function getBuiltTrackCurve(trackId: LumbaTrackId): BuiltTrackCurve {
  const cached = curveCache.get(trackId);
  if (cached) return cached;

  const spec = TRACKS_BY_ID[trackId] ?? LUMBA_TRACKS[0];
  const vecs = spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(vecs, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();
  const sampleCount = 240;
  const up = new THREE.Vector3(0, 1, 0);
  const samples: SampledSplinePoint[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleCount;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
    samples.push({ t, pos, tangent, right });
    if (pos.x < minX) minX = pos.x;
    if (pos.x > maxX) maxX = pos.x;
    if (pos.z < minZ) minZ = pos.z;
    if (pos.z > maxZ) maxZ = pos.z;
  }

  const built: BuiltTrackCurve = {
    spec,
    curve,
    totalLength,
    samples,
    minX,
    maxX,
    minZ,
    maxZ,
  };
  curveCache.set(trackId, built);
  return built;
}

/** Find nearest point on track spline and return normalized progress t (0..1), signed lateral offset, elevation y, and road tangent */
export function projectOntoTrack(
  built: BuiltTrackCurve,
  x: number,
  z: number,
  hintT?: number,
): {
  t: number;
  lateral: number;
  y: number;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  center: THREE.Vector3;
} {
  const samples = built.samples;
  const n = samples.length;
  let bestIdx = 0;
  let bestDistSq = Infinity;

  if (hintT !== undefined) {
    const hintIdx = ((Math.round(hintT * n) % n) + n) % n;
    for (let offset = -24; offset <= 24; offset++) {
      const idx = (hintIdx + offset + n) % n;
      const p = samples[idx].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = idx;
      }
    }
  }

  // Fallback full scan if car jumped far (e.g. respawn)
  if (bestDistSq > 900) {
    for (let i = 0; i < n; i++) {
      const p = samples[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
  }

  const s = samples[bestIdx];
  const dx = x - s.pos.x;
  const dz = z - s.pos.z;
  const along = dx * s.tangent.x + dz * s.tangent.z;
  const lateral = dx * s.right.x + dz * s.right.z;
  const dt = along / built.totalLength;
  const t = (((s.t + dt) % 1) + 1) % 1;

  return {
    t,
    lateral,
    y: s.pos.y,
    tangent: s.tangent,
    right: s.right,
    center: s.pos,
  };
}
