import type { LumbaItemId, LumbaVehicleId } from '@bilik-santai/shared';

export interface LumbaVehicleSpec {
  id: LumbaVehicleId;
  name: string;
  shortName: string;
  plate: string;
  classLabel: string;
  archetype: string;
  isMoped: boolean;
  cardUrl: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  interiorColor: string;
  dashAccent: string;
  stats: {
    topSpeed: number;     // 1..5
    acceleration: number; // 1..5
    handling: number;     // 1..5
    drift: number;        // 1..5
    durability: number;   // 1..5
    offRoad: number;      // 1..5
  };
  abilityName: string;
  abilityDesc: string;
  cockpitProps: {
    hasPSticker?: boolean;
    hasSmartTag?: boolean;
    hasTissueBox?: boolean;
    hasCrochetTissue?: boolean;
    hasTaxiMeter?: boolean;
    hasCoolingFan?: boolean;
    hasPandanLeaves?: boolean;
    hasClipboard?: boolean;
    hasRollCage?: boolean;
    hasGaugePod?: boolean;
    hasDigitalDash?: boolean;
    hasPhoneMount?: boolean;
    wheelEmblem: string;
  };
  hornFreqs: [number, number];
}

export const LUMBA_VEHICLES: LumbaVehicleSpec[] = [
  {
    id: 'V01',
    name: 'The King Hatchback',
    shortName: 'The King',
    plate: 'KING 1',
    classLabel: 'Compact Hatchback',
    archetype: 'All-Rounder',
    isMoped: false,
    cardUrl: '/lumba-santai/vehicles/V01.webp',
    primaryColor: '#F8FAFC',
    secondaryColor: '#1E293B',
    accentColor: '#84CC16',
    interiorColor: '#1E293B',
    dashAccent: '#00D4FF',
    stats: { topSpeed: 4, acceleration: 4, handling: 4, drift: 5, durability: 3, offRoad: 2 },
    abilityName: 'High-Beam Slipstream',
    abilityDesc: '+16% extra slipstream boost when tailgating rivals!',
    cockpitProps: {
      hasPSticker: true,
      hasSmartTag: true,
      hasTissueBox: true,
      hasDigitalDash: true,
      hasPhoneMount: true,
      wheelEmblem: 'THE KING',
    },
    hornFreqs: [440, 554],
  },
  {
    id: 'V02',
    name: 'Retro Saga',
    shortName: 'Retro Saga',
    plate: 'SAGA 1985',
    classLabel: 'Classic Sedan',
    archetype: 'Drift Specialist',
    isMoped: false,
    cardUrl: '/lumba-santai/vehicles/V02.webp',
    primaryColor: '#1F6F66',
    secondaryColor: '#CBD5E1',
    accentColor: '#F59E0B',
    interiorColor: '#1A3A3A',
    dashAccent: '#F59E0B',
    stats: { topSpeed: 3, acceleration: 3, handling: 5, drift: 5, durability: 3, offRoad: 3 },
    abilityName: 'Retro Drift Boost',
    abilityDesc: 'Charges Drift Nitro 25% faster on every corner!',
    cockpitProps: {
      hasCrochetTissue: true,
      hasDigitalDash: false,
      wheelEmblem: 'SAGA',
    },
    hornFreqs: [392, 494],
  },
  {
    id: 'V03',
    name: 'Teksi Bermeter',
    shortName: 'Teksi',
    plate: 'TEK 351',
    classLabel: 'Classic Taxi',
    archetype: 'Heavy Brawler',
    isMoped: false,
    cardUrl: '/lumba-santai/vehicles/V03.webp',
    primaryColor: '#DC2626',
    secondaryColor: '#F8FAFC',
    accentColor: '#FACC15',
    interiorColor: '#451A1A',
    dashAccent: '#EF4444',
    stats: { topSpeed: 3, acceleration: 3, handling: 3, drift: 4, durability: 5, offRoad: 3 },
    abilityName: 'Heavy Bumper Ram',
    abilityDesc: 'Resists knockback & shoves rivals off the racing line!',
    cockpitProps: {
      hasTaxiMeter: true,
      hasCoolingFan: true,
      hasTissueBox: true,
      wheelEmblem: 'TEKSI',
    },
    hornFreqs: [330, 415],
  },
  {
    id: 'V04',
    name: 'Sporty Kapcai',
    shortName: 'Kapcai 88',
    plate: 'KAP 88',
    classLabel: 'Moped',
    archetype: 'Agile Speedster',
    isMoped: true,
    cardUrl: '/lumba-santai/vehicles/V04.webp',
    primaryColor: '#E11D48',
    secondaryColor: '#1D4ED8',
    accentColor: '#F8FAFC',
    interiorColor: '#991B1B',
    dashAccent: '#38BDF8',
    stats: { topSpeed: 4, acceleration: 5, handling: 5, drift: 4, durability: 1, offRoad: 2 },
    abilityName: 'Slipstream Weave',
    abilityDesc: 'Slim hitbox weaves cleanly through hazards & tight gaps!',
    cockpitProps: {
      hasDigitalDash: true,
      hasPhoneMount: true,
      wheelEmblem: '88',
    },
    hornFreqs: [660, 880],
  },
  {
    id: 'V05',
    name: 'Delivery Scooter',
    shortName: 'Makan Go!',
    plate: 'MKN 77',
    classLabel: 'Utility Moped',
    archetype: 'Acceleration King',
    isMoped: true,
    cardUrl: '/lumba-santai/vehicles/V05.webp',
    primaryColor: '#EC4899',
    secondaryColor: '#84CC16',
    accentColor: '#FDE047',
    interiorColor: '#BE185D',
    dashAccent: '#A3E635',
    stats: { topSpeed: 3, acceleration: 5, handling: 4, drift: 4, durability: 2, offRoad: 3 },
    abilityName: 'Quick Recovery',
    abilityDesc: 'Bounces back 50% faster from Durian Bombs & hazards!',
    cockpitProps: {
      hasDigitalDash: true,
      hasPhoneMount: true,
      wheelEmblem: 'MAKAN GO',
    },
    hornFreqs: [620, 784],
  },
  {
    id: 'V06',
    name: 'Kampung Pickup',
    shortName: 'Kampung 99',
    plate: 'KAMP 99',
    classLabel: 'Utility Pickup',
    archetype: 'Off-Road Tank',
    isMoped: false,
    cardUrl: '/lumba-santai/vehicles/V06.webp',
    primaryColor: '#2B8A9C',
    secondaryColor: '#C25934',
    accentColor: '#A3E635',
    interiorColor: '#22474E',
    dashAccent: '#F59E0B',
    stats: { topSpeed: 3, acceleration: 3, handling: 2, drift: 3, durability: 5, offRoad: 5 },
    abilityName: 'Off-Road Durush',
    abilityDesc: 'Zero slowdown in mud, Banjir Kilat floods, & grass cuts!',
    cockpitProps: {
      hasPandanLeaves: true,
      hasClipboard: true,
      hasCoolingFan: true,
      wheelEmblem: 'KAMPUNG',
    },
    hornFreqs: [262, 330],
  },
  {
    id: 'V07',
    name: 'Modified Tuner',
    shortName: 'Tuner 01',
    plate: 'TUNER 01',
    classLabel: 'Street Racer',
    archetype: 'High-Speed Cannon',
    isMoped: false,
    cardUrl: '/lumba-santai/vehicles/V07.webp',
    primaryColor: '#9333EA',
    secondaryColor: '#0F172A',
    accentColor: '#22D3EE',
    interiorColor: '#3B0764',
    dashAccent: '#22D3EE',
    stats: { topSpeed: 5, acceleration: 4, handling: 4, drift: 5, durability: 2, offRoad: 1 },
    abilityName: 'Nitro Overcharge',
    abilityDesc: 'Teh Tarik Nitro lasts 25% longer with extreme top speed!',
    cockpitProps: {
      hasRollCage: true,
      hasGaugePod: true,
      hasDigitalDash: true,
      hasPhoneMount: true,
      wheelEmblem: 'TUNER',
    },
    hornFreqs: [494, 622],
  },
  {
    id: 'V08',
    name: 'Kancil Micro',
    shortName: 'Kancil 660',
    plate: 'KCL 660',
    classLabel: 'Micro Compact',
    archetype: 'Cornering Specialist',
    isMoped: false,
    cardUrl: '/lumba-santai/vehicles/V08.webp',
    primaryColor: '#15803D',
    secondaryColor: '#F8FAFC',
    accentColor: '#FACC15',
    interiorColor: '#14532D',
    dashAccent: '#FACC15',
    stats: { topSpeed: 3, acceleration: 4, handling: 5, drift: 4, durability: 2, offRoad: 3 },
    abilityName: 'Tight-Gap Squeeze',
    abilityDesc: 'Ultra-sharp turn radius & tiny hitbox for tight alleys!',
    cockpitProps: {
      hasPSticker: true,
      hasTissueBox: true,
      wheelEmblem: 'KANCIL',
    },
    hornFreqs: [523, 659],
  },
];

export const VEHICLES_BY_ID: Record<LumbaVehicleId, LumbaVehicleSpec> = Object.fromEntries(
  LUMBA_VEHICLES.map((v) => [v.id, v]),
) as Record<LumbaVehicleId, LumbaVehicleSpec>;

export interface LumbaItemSpec {
  id: LumbaItemId;
  name: string;
  emoji: string;
  color: string;
  desc: string;
}

export const LUMBA_ITEMS: Record<LumbaItemId, LumbaItemSpec> = {
  durian: {
    id: 'durian',
    name: 'Durian Bomb',
    emoji: '🥭',
    color: '#FACC15',
    desc: 'Drops a spiky Durian behind you — spins out chasing rivals!',
  },
  'teh-tarik': {
    id: 'teh-tarik',
    name: 'Teh Tarik Nitro',
    emoji: '🧋',
    color: '#FF7A1A',
    desc: '3.5s frothy +35% speed burst with bump & hazard immunity!',
  },
  'high-beam': {
    id: 'high-beam',
    name: 'High-Beam Flash',
    emoji: '🔦',
    color: '#F8FAFC',
    desc: 'Blinds rivals ahead for 3s & flips their steering!',
  },
  shield: {
    id: 'shield',
    name: "Touch 'n Go Shield",
    emoji: '🛡️',
    color: '#00D4FF',
    desc: '6s cyan shield — blocks 1 hit & blasts through Toll Barriers!',
  },
};

export const CUP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
