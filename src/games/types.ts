import type { Personality } from '../bots/bot';
import type { PlayerSetup } from '../engine/types';

export type GameId = 'enkortskille' | 'esskille' | 'vandatta' | 'chicago' | 'hjarter' | 'plump' | 'mahjong';
export type Phase = 'playing' | 'roundOver' | 'gameOver';

/** Alla drag har en typ och en spelare. Värden fyller i spelaren. */
export interface BaseAction {
  type: string;
  player: string;
}

/** Varje vy innehåller åtminstone detta (resten är spelspecifikt). */
export interface BaseView {
  you: string;
  phase: Phase;
  currentPlayer: string | null;
  winner: string | null;
}

/**
 * Ett spel som värden kan köra. Regelmotorn är rena funktioner; värden,
 * timern och AI-övertagandet fungerar likadant för alla spel.
 */
export interface GameDef<S = unknown, A extends BaseAction = BaseAction, V extends BaseView = BaseView, R = unknown> {
  id: GameId;
  name: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  /**
   * Parkerat spel: koden finns kvar och sparade partier går att spela klart, men spelet syns inte
   * i det byggda spelet och nya bord med det går inte att skapa där. Se `canCreateGame`.
   */
  parked?: boolean;
  withDefaults(partial?: Partial<R>): R;
  create(players: PlayerSetup[], rules: R, seed: number | string): S;
  /** Spelardrag eller { type: 'nextRound' } från värden. */
  apply(state: S, action: A | { type: 'nextRound' }): S;
  legal(state: S, player: string): A[];
  view(state: S, player: string): V;
  phase(state: S): Phase;
  /** Vems drag värden väntar på (för timer och AI). */
  current(state: S): string | null;
  /** Botens val, utan spelare. */
  bot(view: V, personality: Personality, random?: () => number): Omit<A, 'player'>;
  /**
   * Valfri egen tidsgräns för den aktuella fasen, som gäller oavsett tid per drag (Mahjong:
   * anropsfasen, 5 s). Så länge `key` är densamma har alla som får svara samma tidsgräns.
   * Null när fasen inte har någon egen tidsgräns.
   */
  turnLimit?(state: S): { ms: number; key: string } | null;
  /**
   * Draget som görs åt spelaren när tidsgränsen i `turnLimit` går ut (Mahjong: pass). Räknas inte
   * som en timeout för AI-övertagandet. Null: värden gör botens drag som vid vanliga timeouts.
   */
  timeoutAction?(state: S, player: string): Omit<A, 'player'> | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGameDef = GameDef<any, any, any, any>;
