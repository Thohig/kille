import { femkortskille } from './femkortskille';
import { enkortskille, gnav } from './kille';
import { krypkille } from './krypkille';
import type { AnyGameDef, GameId } from './types';

export type { AnyGameDef, GameDef, GameId, BaseView, BaseAction, Phase } from './types';

export const GAMES: AnyGameDef[] = [enkortskille, gnav, femkortskille, krypkille];

export function getGame(id: GameId | string | undefined): AnyGameDef {
  return GAMES.find((g) => g.id === id) ?? enkortskille;
}
