import type { JutariaTileKind } from '@bilik-santai/shared';

export type PropertyGroup =
  | 'brown'
  | 'light-blue'
  | 'pink'
  | 'orange'
  | 'red'
  | 'yellow'
  | 'green'
  | 'dark-blue'
  | 'station'
  | 'utility'
  | 'special';

export interface JutariaTile {
  id: number;
  name: string;
  shortName: string;
  kind: JutariaTileKind;
  group: PropertyGroup;
  color: string;
  price?: number;
  rentBase?: number;
  rentHouses?: [number, number, number, number, number];
  houseCost?: number;
  taxAmount?: number;
  icon?: string;
}

export const STARTING_CASH = 15000;
export const GO_SALARY = 2000;
export const JAIL_BAIL = 500;
export const JAIL_TILE_INDEX = 10;
export const MAX_ROUNDS = 30;
export const MAX_BOARD_PLAYERS = 6;
export const TURN_LIMIT_SECONDS = 30;

export function formatRM(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}RM ${Math.abs(Math.round(amount)).toLocaleString('en-MY')}`;
}

export const GROUP_COLORS: Record<PropertyGroup, string> = {
  brown: '#8B5A2B',
  'light-blue': '#38BDF8',
  pink: '#EC4899',
  orange: '#F97316',
  red: '#EF4444',
  yellow: '#EAB308',
  green: '#22C55E',
  'dark-blue': '#2563EB',
  station: '#0F172A',
  utility: '#06B6D4',
  special: '#64748B',
};

export const JUTARIA_TILES: JutariaTile[] = [
  {
    id: 0,
    name: 'GO (Start)',
    shortName: 'GO',
    kind: 'go',
    group: 'special',
    color: '#22C55E',
    icon: '🏁',
  },
  {
    id: 1,
    name: 'Alor Setar',
    shortName: 'Alor Setar',
    kind: 'property',
    group: 'brown',
    color: GROUP_COLORS.brown,
    price: 600,
    rentBase: 20,
    rentHouses: [100, 300, 900, 1600, 2500],
    houseCost: 500,
  },
  {
    id: 2,
    name: 'Community Chest',
    shortName: 'Chest',
    kind: 'chest',
    group: 'special',
    color: '#0EA5E9',
    icon: '📦',
  },
  {
    id: 3,
    name: 'Kangar',
    shortName: 'Kangar',
    kind: 'property',
    group: 'brown',
    color: GROUP_COLORS.brown,
    price: 600,
    rentBase: 40,
    rentHouses: [200, 600, 1800, 3200, 4500],
    houseCost: 500,
  },
  {
    id: 4,
    name: 'Income Tax',
    shortName: 'Income Tax',
    kind: 'tax',
    group: 'special',
    color: '#EF4444',
    taxAmount: 2000,
    icon: '💸',
  },
  {
    id: 5,
    name: 'KL Sentral',
    shortName: 'KL Sentral',
    kind: 'station',
    group: 'station',
    color: GROUP_COLORS.station,
    price: 2000,
    rentBase: 250,
    icon: '🚆',
  },
  {
    id: 6,
    name: 'Kota Bharu',
    shortName: 'Kota Bharu',
    kind: 'property',
    group: 'light-blue',
    color: GROUP_COLORS['light-blue'],
    price: 1000,
    rentBase: 60,
    rentHouses: [300, 900, 2700, 4000, 5500],
    houseCost: 500,
  },
  {
    id: 7,
    name: 'Chance',
    shortName: 'Chance',
    kind: 'chance',
    group: 'special',
    color: '#FF7A1A',
    icon: '❓',
  },
  {
    id: 8,
    name: 'Kuala Terengganu',
    shortName: 'Terengganu',
    kind: 'property',
    group: 'light-blue',
    color: GROUP_COLORS['light-blue'],
    price: 1000,
    rentBase: 60,
    rentHouses: [300, 900, 2700, 4000, 5500],
    houseCost: 500,
  },
  {
    id: 9,
    name: 'Kuantan',
    shortName: 'Kuantan',
    kind: 'property',
    group: 'light-blue',
    color: GROUP_COLORS['light-blue'],
    price: 1200,
    rentBase: 80,
    rentHouses: [400, 1000, 3000, 4500, 6000],
    houseCost: 500,
  },
  {
    id: 10,
    name: 'Jail / Just Visiting',
    shortName: 'JAIL',
    kind: 'jail',
    group: 'special',
    color: '#F59E0B',
    icon: '⛓️',
  },
  {
    id: 11,
    name: 'Seremban',
    shortName: 'Seremban',
    kind: 'property',
    group: 'pink',
    color: GROUP_COLORS.pink,
    price: 1400,
    rentBase: 100,
    rentHouses: [500, 1500, 4500, 6250, 7500],
    houseCost: 1000,
  },
  {
    id: 12,
    name: 'TNB Power',
    shortName: 'TNB Power',
    kind: 'utility',
    group: 'utility',
    color: GROUP_COLORS.utility,
    price: 1500,
    rentBase: 40,
    icon: '⚡',
  },
  {
    id: 13,
    name: 'Jonker Street',
    shortName: 'Jonker St',
    kind: 'property',
    group: 'pink',
    color: GROUP_COLORS.pink,
    price: 1400,
    rentBase: 100,
    rentHouses: [500, 1500, 4500, 6250, 7500],
    houseCost: 1000,
  },
  {
    id: 14,
    name: 'Ipoh Old Town',
    shortName: 'Ipoh',
    kind: 'property',
    group: 'pink',
    color: GROUP_COLORS.pink,
    price: 1600,
    rentBase: 120,
    rentHouses: [600, 1800, 5000, 7000, 9000],
    houseCost: 1000,
  },
  {
    id: 15,
    name: 'Penang Bridge',
    shortName: 'Penang Brg',
    kind: 'station',
    group: 'station',
    color: GROUP_COLORS.station,
    price: 2000,
    rentBase: 250,
    icon: '🌉',
  },
  {
    id: 16,
    name: 'Georgetown',
    shortName: 'Georgetown',
    kind: 'property',
    group: 'orange',
    color: GROUP_COLORS.orange,
    price: 1800,
    rentBase: 140,
    rentHouses: [700, 2000, 5500, 7500, 9500],
    houseCost: 1000,
  },
  {
    id: 17,
    name: 'Community Chest',
    shortName: 'Chest',
    kind: 'chest',
    group: 'special',
    color: '#0EA5E9',
    icon: '📦',
  },
  {
    id: 18,
    name: 'Batu Ferringhi',
    shortName: 'Ferringhi',
    kind: 'property',
    group: 'orange',
    color: GROUP_COLORS.orange,
    price: 1800,
    rentBase: 140,
    rentHouses: [700, 2000, 5500, 7500, 9500],
    houseCost: 1000,
  },
  {
    id: 19,
    name: 'Langkawi',
    shortName: 'Langkawi',
    kind: 'property',
    group: 'orange',
    color: GROUP_COLORS.orange,
    price: 2000,
    rentBase: 160,
    rentHouses: [800, 2200, 6000, 8000, 10000],
    houseCost: 1000,
  },
  {
    id: 20,
    name: 'Free Parking',
    shortName: 'PARKING',
    kind: 'free-parking',
    group: 'special',
    color: '#10B981',
    icon: '🅿️',
  },
  {
    id: 21,
    name: 'Kuching',
    shortName: 'Kuching',
    kind: 'property',
    group: 'red',
    color: GROUP_COLORS.red,
    price: 2200,
    rentBase: 180,
    rentHouses: [900, 2500, 7000, 8750, 10500],
    houseCost: 1500,
  },
  {
    id: 22,
    name: 'Chance',
    shortName: 'Chance',
    kind: 'chance',
    group: 'special',
    color: '#FF7A1A',
    icon: '❓',
  },
  {
    id: 23,
    name: 'Miri',
    shortName: 'Miri',
    kind: 'property',
    group: 'red',
    color: GROUP_COLORS.red,
    price: 2200,
    rentBase: 180,
    rentHouses: [900, 2500, 7000, 8750, 10500],
    houseCost: 1500,
  },
  {
    id: 24,
    name: 'Kota Kinabalu',
    shortName: 'K. Kinabalu',
    kind: 'property',
    group: 'red',
    color: GROUP_COLORS.red,
    price: 2400,
    rentBase: 200,
    rentHouses: [1000, 3000, 7500, 9250, 11000],
    houseCost: 1500,
  },
  {
    id: 25,
    name: 'Port Klang',
    shortName: 'Port Klang',
    kind: 'station',
    group: 'station',
    color: GROUP_COLORS.station,
    price: 2000,
    rentBase: 250,
    icon: '🚢',
  },
  {
    id: 26,
    name: 'Johor Bahru',
    shortName: 'Johor Bahru',
    kind: 'property',
    group: 'yellow',
    color: GROUP_COLORS.yellow,
    price: 2600,
    rentBase: 220,
    rentHouses: [1100, 3300, 8000, 9750, 11500],
    houseCost: 1500,
  },
  {
    id: 27,
    name: 'Desaru Coast',
    shortName: 'Desaru',
    kind: 'property',
    group: 'yellow',
    color: GROUP_COLORS.yellow,
    price: 2600,
    rentBase: 220,
    rentHouses: [1100, 3300, 8000, 9750, 11500],
    houseCost: 1500,
  },
  {
    id: 28,
    name: 'Syabas Water',
    shortName: 'Water Co.',
    kind: 'utility',
    group: 'utility',
    color: GROUP_COLORS.utility,
    price: 1500,
    rentBase: 40,
    icon: '💧',
  },
  {
    id: 29,
    name: 'Cameron Highlands',
    shortName: 'Cameron',
    kind: 'property',
    group: 'yellow',
    color: GROUP_COLORS.yellow,
    price: 2800,
    rentBase: 240,
    rentHouses: [1200, 3600, 8500, 10250, 12000],
    houseCost: 1500,
  },
  {
    id: 30,
    name: 'Go To Jail',
    shortName: 'GO JAIL',
    kind: 'go-to-jail',
    group: 'special',
    color: '#EF4444',
    icon: '🚔',
  },
  {
    id: 31,
    name: 'Petaling Street',
    shortName: 'Petaling St',
    kind: 'property',
    group: 'green',
    color: GROUP_COLORS.green,
    price: 3000,
    rentBase: 260,
    rentHouses: [1300, 3900, 9000, 11000, 12750],
    houseCost: 2000,
  },
  {
    id: 32,
    name: 'Sunway City',
    shortName: 'Sunway',
    kind: 'property',
    group: 'green',
    color: GROUP_COLORS.green,
    price: 3000,
    rentBase: 260,
    rentHouses: [1300, 3900, 9000, 11000, 12750],
    houseCost: 2000,
  },
  {
    id: 33,
    name: 'Community Chest',
    shortName: 'Chest',
    kind: 'chest',
    group: 'special',
    color: '#0EA5E9',
    icon: '📦',
  },
  {
    id: 34,
    name: 'Genting Highlands',
    shortName: 'Genting',
    kind: 'property',
    group: 'green',
    color: GROUP_COLORS.green,
    price: 3200,
    rentBase: 280,
    rentHouses: [1500, 4500, 10000, 12000, 14000],
    houseCost: 2000,
  },
  {
    id: 35,
    name: 'KLIA Airport',
    shortName: 'KLIA',
    kind: 'station',
    group: 'station',
    color: GROUP_COLORS.station,
    price: 2000,
    rentBase: 250,
    icon: '✈️',
  },
  {
    id: 36,
    name: 'Chance',
    shortName: 'Chance',
    kind: 'chance',
    group: 'special',
    color: '#FF7A1A',
    icon: '❓',
  },
  {
    id: 37,
    name: 'Bukit Bintang',
    shortName: 'Bkt Bintang',
    kind: 'property',
    group: 'dark-blue',
    color: GROUP_COLORS['dark-blue'],
    price: 3500,
    rentBase: 350,
    rentHouses: [1750, 5000, 11000, 13000, 15000],
    houseCost: 2000,
  },
  {
    id: 38,
    name: 'Luxury Tax',
    shortName: 'Luxury Tax',
    kind: 'tax',
    group: 'special',
    color: '#DC2626',
    taxAmount: 1000,
    icon: '💎',
  },
  {
    id: 39,
    name: 'KLCC Twin Towers',
    shortName: 'KLCC',
    kind: 'property',
    group: 'dark-blue',
    color: GROUP_COLORS['dark-blue'],
    price: 4000,
    rentBase: 500,
    rentHouses: [2000, 6000, 14000, 17000, 20000],
    houseCost: 2000,
  },
];

export const GROUP_TILE_IDS: Record<string, number[]> = JUTARIA_TILES.reduce(
  (acc, tile) => {
    if (tile.group !== 'special') {
      acc[tile.group] = acc[tile.group] ?? [];
      acc[tile.group].push(tile.id);
    }
    return acc;
  },
  {} as Record<string, number[]>,
);

export type JutariaCardEffect =
  | { type: 'cash'; amount: number; toPot?: boolean }
  | { type: 'move'; targetTile: number; passGo?: boolean }
  | { type: 'move-rel'; steps: number }
  | { type: 'nearest-station' }
  | { type: 'jail' }
  | { type: 'jail-free' }
  | { type: 'collect-each'; amount: number }
  | { type: 'pay-each'; amount: number }
  | { type: 'repairs'; perHouse: number; perHotel: number };

export interface JutariaCard {
  id: string;
  deck: 'chance' | 'chest';
  title: string;
  text: string;
  effect: JutariaCardEffect;
}

export const CHANCE_CARDS: JutariaCard[] = [
  {
    id: 'ch-1',
    deck: 'chance',
    title: 'VIP Invite to KLCC!',
    text: 'Advance straight to KLCC Twin Towers!',
    effect: { type: 'move', targetTile: 39, passGo: true },
  },
  {
    id: 'ch-2',
    deck: 'chance',
    title: 'Express to GO!',
    text: 'Advance to GO and collect RM 2,000!',
    effect: { type: 'move', targetTile: 0, passGo: true },
  },
  {
    id: 'ch-3',
    deck: 'chance',
    title: 'PLUS Highway Speed Trap',
    text: 'Caught speeding near Seremban! Pay RM 500 to Free Parking Pot.',
    effect: { type: 'cash', amount: -500, toPot: true },
  },
  {
    id: 'ch-4',
    deck: 'chance',
    title: 'Grab Surge in Heavy Rain',
    text: 'KL thunderstorm surge pricing! Pay RM 400 to Free Parking Pot.',
    effect: { type: 'cash', amount: -400, toPot: true },
  },
  {
    id: 'ch-5',
    deck: 'chance',
    title: 'KL Sentral ETS Express',
    text: 'Take a trip to KL Sentral. Collect RM 2,000 if you pass GO!',
    effect: { type: 'move', targetTile: 5, passGo: true },
  },
  {
    id: 'ch-6',
    deck: 'chance',
    title: 'Island Getaway!',
    text: 'Fly to Langkawi! Collect RM 2,000 if you pass GO.',
    effect: { type: 'move', targetTile: 19, passGo: true },
  },
  {
    id: 'ch-7',
    deck: 'chance',
    title: 'Tech Startup Dividend',
    text: 'Your Cyberjaya investment pays out RM 1,500!',
    effect: { type: 'cash', amount: 1500 },
  },
  {
    id: 'ch-8',
    deck: 'chance',
    title: 'Wrong Highway Exit!',
    text: 'Missed the signboard—go back 3 spaces.',
    effect: { type: 'move-rel', steps: -3 },
  },
  {
    id: 'ch-9',
    deck: 'chance',
    title: 'Nearest Transport Hub',
    text: 'Hop to the nearest Station or Airport!',
    effect: { type: 'nearest-station' },
  },
  {
    id: 'ch-10',
    deck: 'chance',
    title: 'Get Out of Jail Free!',
    text: 'Keep this VIP pass to leave Jail free anytime.',
    effect: { type: 'jail-free' },
  },
  {
    id: 'ch-11',
    deck: 'chance',
    title: 'Double-Parked at Mamak!',
    text: 'Tow truck arrived—go directly to Jail without passing GO.',
    effect: { type: 'jail' },
  },
  {
    id: 'ch-12',
    deck: 'chance',
    title: 'Property Renovation',
    text: 'Pay RM 250 per House and RM 1,000 per Hotel.',
    effect: { type: 'repairs', perHouse: 250, perHotel: 1000 },
  },
  {
    id: 'ch-13',
    deck: 'chance',
    title: 'Mamak Supper Treat!',
    text: 'You insisted on paying roti canai for everyone! Pay RM 300 to each player.',
    effect: { type: 'pay-each', amount: 300 },
  },
  {
    id: 'ch-14',
    deck: 'chance',
    title: 'Lucky Draw Jackpot!',
    text: 'You won the mall lucky draw! Collect RM 2,000.',
    effect: { type: 'cash', amount: 2000 },
  },
  {
    id: 'ch-15',
    deck: 'chance',
    title: 'Weekend in Kuching',
    text: 'Advance to Kuching! Collect RM 2,000 if you pass GO.',
    effect: { type: 'move', targetTile: 21, passGo: true },
  },
  {
    id: 'ch-16',
    deck: 'chance',
    title: 'Cendol Food Blog Hit!',
    text: 'Your Jonker Street review went viral—collect RM 1,000!',
    effect: { type: 'cash', amount: 1000 },
  },
];

export const CHEST_CARDS: JutariaCard[] = [
  {
    id: 'cc-1',
    deck: 'chest',
    title: 'Raya Open House!',
    text: 'Guests brought Duit Raya! Collect RM 300 from every player.',
    effect: { type: 'collect-each', amount: 300 },
  },
  {
    id: 'cc-2',
    deck: 'chest',
    title: 'Bank Error in Your Favor',
    text: 'Collect RM 2,000 from the bank!',
    effect: { type: 'cash', amount: 2000 },
  },
  {
    id: 'cc-3',
    deck: 'chest',
    title: 'EPF Bonus Dividend',
    text: 'Annual dividend credited—collect RM 1,200!',
    effect: { type: 'cash', amount: 1200 },
  },
  {
    id: 'cc-4',
    deck: 'chest',
    title: 'Private Clinic Bill',
    text: 'Pay RM 500 to Free Parking Pot.',
    effect: { type: 'cash', amount: -500, toPot: true },
  },
  {
    id: 'cc-5',
    deck: 'chest',
    title: 'Advance to GO!',
    text: 'Head straight to GO and collect RM 2,000.',
    effect: { type: 'move', targetTile: 0, passGo: true },
  },
  {
    id: 'cc-6',
    deck: 'chest',
    title: 'Durian Orchard Harvest',
    text: 'Musang King sold out! Collect RM 1,500.',
    effect: { type: 'cash', amount: 1500 },
  },
  {
    id: 'cc-7',
    deck: 'chest',
    title: 'Tax Refund Arrived!',
    text: 'LHDN refunded RM 800 straight to your wallet.',
    effect: { type: 'cash', amount: 800 },
  },
  {
    id: 'cc-8',
    deck: 'chest',
    title: 'Road Tax & Insurance',
    text: 'Annual renewal due! Pay RM 750 to Free Parking Pot.',
    effect: { type: 'cash', amount: -750, toPot: true },
  },
  {
    id: 'cc-9',
    deck: 'chest',
    title: 'Get Out of Jail Free!',
    text: 'Keep this card until you need to leave Jail.',
    effect: { type: 'jail-free' },
  },
  {
    id: 'cc-10',
    deck: 'chest',
    title: 'Caught in Red-Light Cam!',
    text: 'Go straight to Jail without passing GO.',
    effect: { type: 'jail' },
  },
  {
    id: 'cc-11',
    deck: 'chest',
    title: 'Badminton Tournament Prize',
    text: 'You won 2nd place at the local hall! Collect RM 500.',
    effect: { type: 'cash', amount: 500 },
  },
  {
    id: 'cc-12',
    deck: 'chest',
    title: 'Condo Maintenance Fee',
    text: 'Pay RM 400 per House and RM 1,150 per Hotel.',
    effect: { type: 'repairs', perHouse: 400, perHotel: 1150 },
  },
  {
    id: 'cc-13',
    deck: 'chest',
    title: 'Bazaar Ramadhan Stall Profit',
    text: 'Murtabak sold out in 2 hours! Collect RM 1,000.',
    effect: { type: 'cash', amount: 1000 },
  },
  {
    id: 'cc-14',
    deck: 'chest',
    title: 'Touch n Go Auto-Reload Fail',
    text: 'Toll penalty! Pay RM 300 to Free Parking Pot.',
    effect: { type: 'cash', amount: -300, toPot: true },
  },
  {
    id: 'cc-15',
    deck: 'chest',
    title: 'Heritage Grant',
    text: 'Tourism Malaysia awards you RM 1,000!',
    effect: { type: 'cash', amount: 1000 },
  },
  {
    id: 'cc-16',
    deck: 'chest',
    title: 'Birthday Angpau!',
    text: 'Everyone chips in—collect RM 200 from every player!',
    effect: { type: 'collect-each', amount: 200 },
  },
];
