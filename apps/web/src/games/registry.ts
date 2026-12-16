import { lazy, type ComponentType } from 'react';
import type { GameId } from '@bilik-santai/shared';
import { BumpIslandHost } from './bump-island/BumpIslandHost';
import { CoinFrenzyHost } from './coin-frenzy/CoinFrenzyHost';
import { CupPongHost } from './cup-pong/CupPongHost';
import { DontFlinchHost } from './dont-flinch/DontFlinchHost';
import { MostLikelyHost } from './most-likely/MostLikelyHost';
import { PaintRiotHost } from './paint-riot/PaintRiotHost';
import { SpeedQuizHost } from './speed-quiz/SpeedQuizHost';
import { TapSprintHost } from './tap-sprint/TapSprintHost';
import type { HostGameProps } from './types';

const HexaFallHost = lazy(() =>
  import('./hexa-fall/HexaFallHost').then((m) => ({ default: m.HexaFallHost })),
);
const SantaiUnoHost = lazy(() =>
  import('./santai-uno/SantaiUnoHost').then((m) => ({
    default: m.SantaiUnoHost,
  })),
);
const SantaiChessHost = lazy(() =>
  import('./santai-chess/SantaiChessHost').then((m) => ({
    default: m.SantaiChessHost,
  })),
);
const SantaiBsHost = lazy(() =>
  import('./santai-bs/SantaiBsHost').then((m) => ({
    default: m.SantaiBsHost,
  })),
);
const HappyFamilyHost = lazy(() =>
  import('./happy-family/HappyFamilyHost').then((m) => ({
    default: m.HappyFamilyHost,
  })),
);
const SantaiPoolHost = lazy(() =>
  import('./santai-pool/SantaiPoolHost').then((m) => ({
    default: m.SantaiPoolHost,
  })),
);
const SantaiSoccerHost = lazy(() =>
  import('./santai-soccer/SantaiSoccerHost').then((m) => ({
    default: m.SantaiSoccerHost,
  })),
);
const SantaiFightHost = lazy(() =>
  import('./santai-fight/SantaiFightHost').then((m) => ({
    default: m.SantaiFightHost,
  })),
);
const SantaiBrawlHost = lazy(() =>
  import('./santai-brawl/SantaiBrawlHost').then((m) => ({
    default: m.SantaiBrawlHost,
  })),
);
const SantaiJutariaHost = lazy(() =>
  import('./santai-jutaria/SantaiJutariaHost').then((m) => ({
    default: m.SantaiJutariaHost,
  })),
);
const SantaiWordsHost = lazy(() =>
  import('./santai-words/SantaiWordsHost').then((m) => ({
    default: m.SantaiWordsHost,
  })),
);
const SantaiQuestHost = lazy(() =>
  import('./santai-quest/SantaiQuestHost').then((m) => ({
    default: m.SantaiQuestHost,
  })),
);
const MasaKembaraHost = lazy(() =>
  import('./masa-kembara/MasaKembaraHost').then((m) => ({
    default: m.MasaKembaraHost,
  })),
);
const SenjaHost = lazy(() =>
  import('./senja/SenjaHost').then((m) => ({
    default: m.SenjaHost,
  })),
);
const SantaiBingoHost = lazy(() =>
  import('./santai-bingo/SantaiBingoHost').then((m) => ({
    default: m.SantaiBingoHost,
  })),
);
const SantaiDonkeyHost = lazy(() =>
  import('./santai-donkey/SantaiDonkeyHost').then((m) => ({
    default: m.SantaiDonkeyHost,
  })),
);
const SantaiPianoHost = lazy(() =>
  import('./santai-piano/SantaiPianoHost').then((m) => ({
    default: m.SantaiPianoHost,
  })),
);
const LagendaRoyaleHost = lazy(() =>
  import('./lagenda-royale/LagendaRoyaleHost').then((m) => ({
    default: m.LagendaRoyaleHost,
  })),
);
const LumbaSantaiHost = lazy(() =>
  import('./lumba-santai/LumbaSantaiHost').then((m) => ({
    default: m.LumbaSantaiHost,
  })),
);

export const HOST_GAME_COMPONENTS: Record<GameId, ComponentType<HostGameProps>> =
  {
    'lumba-santai': LumbaSantaiHost,
    'lagenda-royale': LagendaRoyaleHost,
    'santai-piano': SantaiPianoHost,
    'santai-donkey': SantaiDonkeyHost,
    'santai-bingo': SantaiBingoHost,
    senja: SenjaHost,
    'masa-kembara': MasaKembaraHost,
    'santai-quest': SantaiQuestHost,
    'santai-words': SantaiWordsHost,
    'santai-jutaria': SantaiJutariaHost,
    'santai-brawl': SantaiBrawlHost,
    'santai-fight': SantaiFightHost,
    'santai-soccer': SantaiSoccerHost,
    'santai-pool': SantaiPoolHost,
    'happy-family': HappyFamilyHost,
    'santai-bs': SantaiBsHost,
    'santai-chess': SantaiChessHost,
    'santai-uno': SantaiUnoHost,
    'hexa-fall': HexaFallHost,
    'bump-island': BumpIslandHost,
    'coin-frenzy': CoinFrenzyHost,
    'paint-riot': PaintRiotHost,
    'cup-pong': CupPongHost,
    'tap-sprint': TapSprintHost,
    'dont-flinch': DontFlinchHost,
    'speed-quiz': SpeedQuizHost,
    'most-likely': MostLikelyHost,
  };
