import { femkortskille } from './femkortskille';
import { hjarter } from './hjarter';
import { enkortskille, gnav } from './kille';
import { krypkille } from './krypkille';
import { plump } from './plump';
import type { AnyGameDef, GameId } from './types';

export type { AnyGameDef, GameDef, GameId, BaseView, BaseAction, Phase } from './types';

export const GAMES: AnyGameDef[] = [enkortskille, gnav, femkortskille, krypkille, hjarter, plump];

export function getGame(id: GameId | string | undefined): AnyGameDef {
  return GAMES.find((g) => g.id === id) ?? enkortskille;
}
