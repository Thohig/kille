import type { Card } from '../../engine/cards';

// Spindelharpan: patiens för en spelare med två vanliga kortlekar (104 kort).
// Står utanför GAMES eftersom den inte har värd, botar eller rum.

export interface Rules {
  /** Hur många färger leken har: 1 (åtta spader), 2 (spader och hjärter) eller 4. */
  suits: 1 | 2 | 4; // standard 2
}

/** En hög: dolda kort under, öppna ovanpå (sista = överst). */
export interface Column {
  down: Card[];
  up: Card[];
}

export interface State {
  rules: Rules;
  seed: number;
  /** Korten som ges ut tio åt gången (sista = överst). */
  stock: Card[];
  /** Tio högar. */
  tableau: Column[];
  /** Färdiga följder, kung till ess i samma färg, som har lagts undan. */
  done: Card[][];
  /** Antal gjorda drag (givar räknas). */
  moves: number;
  won: boolean;
}

export type Move =
  /** Ge ett kort till varje hög. */
  | { type: 'deal' }
  /** Flytta kortet och korten ovanpå det till hög `to`. */
  | { type: 'move'; card: number; to: number };
