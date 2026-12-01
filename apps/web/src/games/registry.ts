import type { ComponentType } from 'react';
import type { GameId } from '@bilik-santai/shared';
import { BumpIslandHost } from './bump-island/BumpIslandHost';
import { DontFlinchHost } from './dont-flinch/DontFlinchHost';
import { SpeedQuizHost } from './speed-quiz/SpeedQuizHost';
import type { HostGameProps } from './types';

export const HOST_GAME_COMPONENTS: Record<GameId, ComponentType<HostGameProps>> =
  {
    'bump-island': BumpIslandHost,
    'dont-flinch': DontFlinchHost,
    'speed-quiz': SpeedQuizHost,
  };
