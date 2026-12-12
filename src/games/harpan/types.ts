import type { Card } from '../../engine/cards';

// Harpan: patiens för en spelare med den vanliga kortleken.
// Står utanför GAMES eftersom den inte har värd, botar eller rum.

export interface Rules {
  /** Hur många kort som vänds från leken åt gången. */
  draw: 1 | 3; // standard 1
}

/** En hög i raden: dolda kort under, öppna ovanpå (sista = överst). */
export interface Column {
  down: Card[];
  up: Card[];
}

export interface State {
  rules: Rules;
  seed: number;
  /** Leken med baksidan upp (sista = överst). */
  stock: Card[];
  /** Vända kort (sista = överst och spelbart). */
  waste: Card[];
  /** Fyra grundhögar, en per färg i ordningen SUITS. Byggs från ess till kung. */
  foundations: Card[][];
  /** Sju högar. */
  tableau: Column[];
  /** Antal gjorda drag (vändningar räknas). */
  moves: number;
  won: boolean;
}

/** Var ett kort ligger eller ska hamna. */
export type Pile =
  | { pile: 'waste' }
  | { pile: 'tableau'; index: number }
  | { pile: 'foundation'; index: number };

export type Move =
  /** Vänd kort från leken, eller lägg tillbaka vändhögen när leken är tom. */
  | { type: 'draw' }
  /** Flytta kortet (och korten ovanpå det i en hög) till en annan hög. */
  | { type: 'move'; card: number; to: Pile };
