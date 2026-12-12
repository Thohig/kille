import type { Card } from '../../engine/cards';

// Pyramiden: patiens för en spelare med den vanliga kortleken.
// Står utanför GAMES eftersom den inte har värd, botar eller rum.

export interface State {
  seed: number;
  /**
   * 28 platser i sju rader, rad r har r + 1 kort. Plats = r * (r + 1) / 2 + i.
   * Null när kortet är borttaget.
   */
  pyramid: (Card | null)[];
  /** Leken med baksidan upp (sista = överst). */
  stock: Card[];
  /** Vända kort (sista = överst och spelbart). */
  waste: Card[];
  /** Vilket varv genom leken man är på, 1 till ROUNDS. */
  round: number;
  /** Antal gjorda drag (vändningar räknas). */
  moves: number;
  won: boolean;
}

export type Move =
  /** Vänd ett kort från leken, eller lägg tillbaka vändhögen när leken är slut. */
  | { type: 'draw' }
  /** Ta bort en kung, eller två kort som tillsammans blir 13. */
  | { type: 'remove'; cards: number[] };
