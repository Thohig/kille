// Kortleken i Kille: 21 sorter, två av varje = 42 kort.
// Rang är ett index (0 = lägst, 20 = högst) och hålls separat från
// hur kortet visas. Eventuella poängvärden hör inte hit.

export const KINDS = [
  { key: 'blare', name: 'Blare', figure: true },
  { key: 'potta', name: 'Potta', figure: true },
  { key: 'krans', name: 'Krans', figure: true },
  { key: '1', name: '1', figure: false },
  { key: '2', name: '2', figure: false },
  { key: '3', name: '3', figure: false },
  { key: '4', name: '4', figure: false },
  { key: '5', name: '5', figure: false },
  { key: '6', name: '6', figure: false },
  { key: '7', name: '7', figure: false },
  { key: '8', name: '8', figure: false },
  { key: '9', name: '9', figure: false },
  { key: '10', name: '10', figure: false },
  { key: '11', name: '11', figure: false },
  { key: '12', name: '12', figure: false },
  { key: 'vardshus', name: 'Värdshus', figure: true },
  { key: 'kavall', name: 'Kavall', figure: true },
  { key: 'gris', name: 'Gris', figure: true },
  { key: 'husar', name: 'Husar', figure: true },
  { key: 'gok', name: 'Gök', figure: true },
  { key: 'kille', name: 'Kille', figure: true },
] as const;

export type CardKind = (typeof KINDS)[number]['key'];
export type Rank = number;

export interface Card {
  /** Unikt id 0–41. */
  id: number;
  /** 0 (Blare) … 20 (Kille). */
  rank: Rank;
}

export const COPIES_PER_KIND = 2;
export const DECK_SIZE = KINDS.length * COPIES_PER_KIND;

export const RANK_OF: Record<CardKind, Rank> = Object.fromEntries(
  KINDS.map((k, i) => [k.key, i]),
) as Record<CardKind, Rank>;

export function kindOf(card: Card): CardKind {
  return KINDS[card.rank].key;
}

export function cardName(card: Card): string {
  return KINDS[card.rank].name;
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (let rank = 0; rank < KINDS.length; rank++) {
    for (let c = 0; c < COPIES_PER_KIND; c++) {
      deck.push({ id: rank * COPIES_PER_KIND + c, rank });
    }
  }
  return deck;
}

export function cardById(id: number): Card {
  return { id, rank: Math.floor(id / COPIES_PER_KIND) };
}
