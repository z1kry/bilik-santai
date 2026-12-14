import type { DonkeyCardView } from '@bilik-santai/shared';

export interface DonkeyAnimalDef {
  animalId: string;
  name: string;
  subtitle: string;
  number: string;
  accent: string;
  bgTint: string;
  isDonkey: boolean;
}

export const DONKEY_CARD_DEF: DonkeyAnimalDef = {
  animalId: 'donkey',
  name: 'THE DONKEY',
  subtitle: 'HEE-HAW! AVOID ME!',
  number: '★',
  accent: '#B45309',
  bgTint: '#FEF3C7',
  isDonkey: true,
};

export const ANIMAL_PAIR_DEFS: DonkeyAnimalDef[] = [
  {
    animalId: 'elephant',
    name: 'Mr. Elephant',
    subtitle: 'Gentle Giant',
    number: '01',
    accent: '#2563EB',
    bgTint: '#DBEAFE',
    isDonkey: false,
  },
  {
    animalId: 'tiger',
    name: 'Capt. Tiger',
    subtitle: 'Harimau Malaya',
    number: '02',
    accent: '#EA580C',
    bgTint: '#FFEDD5',
    isDonkey: false,
  },
  {
    animalId: 'tapir',
    name: 'Cik Tapir',
    subtitle: 'Kampung Sweetheart',
    number: '03',
    accent: '#334155',
    bgTint: '#E2E8F0',
    isDonkey: false,
  },
  {
    animalId: 'monkey',
    name: 'Cheeky Monkey',
    subtitle: 'Banana Bandit',
    number: '04',
    accent: '#92400E',
    bgTint: '#FEF3C7',
    isDonkey: false,
  },
  {
    animalId: 'croc',
    name: 'Grumpy Croc',
    subtitle: 'Sungai Snapper',
    number: '05',
    accent: '#15803D',
    bgTint: '#DCFCE7',
    isDonkey: false,
  },
  {
    animalId: 'owl',
    name: 'Prof. Owl',
    subtitle: 'Night Scholar',
    number: '06',
    accent: '#6D28D9',
    bgTint: '#EDE9FE',
    isDonkey: false,
  },
  {
    animalId: 'giraffe',
    name: 'Sir Giraffe',
    subtitle: 'Tall & Dapper',
    number: '07',
    accent: '#CA8A04',
    bgTint: '#FEF9C3',
    isDonkey: false,
  },
  {
    animalId: 'panda',
    name: 'Madam Panda',
    subtitle: 'Bamboo Royal',
    number: '08',
    accent: '#0F766E',
    bgTint: '#CCFBF1',
    isDonkey: false,
  },
  {
    animalId: 'otter',
    name: 'Uncle Otter',
    subtitle: 'River Rascal',
    number: '09',
    accent: '#0284C7',
    bgTint: '#E0F2FE',
    isDonkey: false,
  },
  {
    animalId: 'toucan',
    name: 'Sunny Toucan',
    subtitle: 'Tropical Singer',
    number: '10',
    accent: '#DC2626',
    bgTint: '#FEE2E2',
    isDonkey: false,
  },
  {
    animalId: 'hippo',
    name: 'Chubby Hippo',
    subtitle: 'Mud Spa Fan',
    number: '11',
    accent: '#7E22CE',
    bgTint: '#F3E8FF',
    isDonkey: false,
  },
  {
    animalId: 'fox',
    name: 'Swift Fox',
    subtitle: 'Sly Trickster',
    number: '12',
    accent: '#C2410C',
    bgTint: '#FFEDD5',
    isDonkey: false,
  },
  {
    animalId: 'koala',
    name: 'Sleepy Koala',
    subtitle: 'Nap Champion',
    number: '13',
    accent: '#475569',
    bgTint: '#F1F5F9',
    isDonkey: false,
  },
  {
    animalId: 'penguin',
    name: 'Dapper Penguin',
    subtitle: 'Tuxedo Gent',
    number: '14',
    accent: '#1D4ED8',
    bgTint: '#DBEAFE',
    isDonkey: false,
  },
  {
    animalId: 'cat',
    name: 'Sneaky Cat',
    subtitle: 'Oyen Boss',
    number: '15',
    accent: '#D97706',
    bgTint: '#FEF3C7',
    isDonkey: false,
  },
  {
    animalId: 'frog',
    name: 'Bouncy Frog',
    subtitle: 'Monsoon Croaker',
    number: '16',
    accent: '#16A34A',
    bgTint: '#DCFCE7',
    isDonkey: false,
  },
  {
    animalId: 'bear',
    name: 'Jolly Bear',
    subtitle: 'Honey Lover',
    number: '17',
    accent: '#78350F',
    bgTint: '#FDE68A',
    isDonkey: false,
  },
  {
    animalId: 'peacock',
    name: 'Proud Peacock',
    subtitle: 'Fancy Feathers',
    number: '18',
    accent: '#0891B2',
    bgTint: '#CFFAFE',
    isDonkey: false,
  },
];

export const ANIMALS_BY_ID: Record<string, DonkeyAnimalDef> = Object.fromEntries(
  [DONKEY_CARD_DEF, ...ANIMAL_PAIR_DEFS].map((d) => [d.animalId, d]),
);

export function getPairCountForPlayers(playerCount: number): number {
  if (playerCount <= 3) return 12;
  if (playerCount <= 5) return 15;
  return 18;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildDonkeyDeck(playerCount: number): DonkeyCardView[] {
  const pairCount = getPairCountForPlayers(playerCount);
  const chosen = shuffleArray(ANIMAL_PAIR_DEFS).slice(0, pairCount);
  const cards: DonkeyCardView[] = [];

  for (const def of chosen) {
    for (const copy of ['a', 'b'] as const) {
      cards.push({
        id: `${def.animalId}-${copy}`,
        animalId: def.animalId,
        name: def.name,
        isDonkey: false,
        accent: def.accent,
        bgTint: def.bgTint,
      });
    }
  }

  cards.push({
    id: 'donkey-king',
    animalId: DONKEY_CARD_DEF.animalId,
    name: DONKEY_CARD_DEF.name,
    isDonkey: true,
    accent: DONKEY_CARD_DEF.accent,
    bgTint: DONKEY_CARD_DEF.bgTint,
  });

  return shuffleArray(cards);
}
