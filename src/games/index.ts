import { chicago } from './chicago';
import { hjarter } from './hjarter';
import { enkortskille } from './kille';
import { plump } from './plump';
import type { AnyGameDef, GameId } from './types';
import { vandatta } from './vandatta';

export type { AnyGameDef, GameDef, GameId, BaseView, BaseAction, Phase } from './types';

export const GAMES: AnyGameDef[] = [enkortskille, vandatta, chicago, hjarter, plump];

/** Finns spelet? Gamla bord och sparningar kan ha spel som har tagits bort. */
export function isGameId(id: unknown): id is GameId {
  return GAMES.some((g) => g.id === id);
}

export function getGame(id: GameId | string | undefined): AnyGameDef {
  return GAMES.find((g) => g.id === id) ?? enkortskille;
}
