import { chicago } from './chicago';
import { hjarter } from './hjarter';
import { mahjong } from './mahjong';
import { enkortskille, esskille } from './kille';
import { plump } from './plump';
import type { AnyGameDef, GameId } from './types';
import { vandatta } from './vandatta';

export type { AnyGameDef, GameDef, GameId, BaseView, BaseAction, Phase } from './types';

/**
 * Alla spel som värden kan köra, även de parkerade (allt utom Enkortskille och Esskille), så att sparade bord och
 * partier med dem läses in och går att spela klart. Vad som syns och får skapas avgör
 * `pickableGames` och `canCreateGame`.
 */
export const GAMES: AnyGameDef[] = [enkortskille, esskille, vandatta, chicago, hjarter, plump, mahjong];

/** Spelen med ett kort var och Enkortskilles motor och bord. */
export function isOneCardGame(id: GameId): id is 'enkortskille' | 'esskille' {
  return id === 'enkortskille' || id === 'esskille';
}

/** Är spelet parkerat? Ett okänt id räknas inte som parkerat. */
export function isParked(id: unknown): boolean {
  return GAMES.some((g) => g.id === id && g.parked === true);
}

/**
 * Spelen som går att välja. `showParked` är sant under utveckling (`npm run dev`, eller servern
 * med KILLE_PARKERADE=tillat); då syns de parkerade spelen också.
 */
export function pickableGames(showParked: boolean): AnyGameDef[] {
  return GAMES.filter((g) => showParked || !g.parked);
}

/** Får ett nytt bord eller parti med spelet skapas? Parkerade spel bara under utveckling. */
export function canCreateGame(id: unknown, showParked: boolean): id is GameId {
  return isGameId(id) && (showParked || !isParked(id));
}

/** Finns spelet? Gamla bord och sparningar kan ha spel som har tagits bort. */
export function isGameId(id: unknown): id is GameId {
  return GAMES.some((g) => g.id === id);
}

export function getGame(id: GameId | string | undefined): AnyGameDef {
  return GAMES.find((g) => g.id === id) ?? enkortskille;
}
