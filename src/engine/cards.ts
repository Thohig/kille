// Kortlekar. Varje lek har 21 sorter, två av varje = 42 kort.
// Rang är ett index inom leken (0 = lägst, 20 = högst) och hålls separat
// från hur kortet visas. Eventuella poängvärden hör inte hit.

const num = (n: number) => ({ key: String(n), name: String(n), figure: false });
const NUMBERS_LOW_TO_HIGH = Array.from({ length: 12 }, (_, i) => num(i + 1));

/** Killeleken, från lägst till högst. */
export const KINDS = [
  { key: 'blare', name: 'Blare', figure: true },
  { key: 'potta', name: 'Potta', figure: true },
  { key: 'krans', name: 'Krans', figure: true },
  ...NUMBERS_LOW_TO_HIGH,
  { key: 'vardshus', name: 'Värdshus', figure: true },
  { key: 'kavall', name: 'Kavall', figure: true },
  { key: 'gris', name: 'Gris', figure: true },
  { key: 'husar', name: 'Husar', figure: true },
  { key: 'gok', name: 'Gök', figure: true },
  { key: 'kille', name: 'Kille', figure: true },
] as const;

/** Gnavleken (Norge/Danmark), från lägst till högst. */
export const GNAV_KINDS = [
  { key: 'narr', name: 'Narr', figure: true },
  { key: 'ugle', name: 'Ugle', figure: true },
  { key: 'potte', name: 'Potte', figure: true },
  { key: '0', name: '0', figure: false },
  ...NUMBERS_LOW_TO_HIGH,
  { key: 'hus', name: 'Hus', figure: true },
  { key: 'hest', name: 'Hest', figure: true },
  { key: 'katt', name: 'Katt', figure: true },
  { key: 'dragon', name: 'Dragon', figure: true },
  { key: 'gjok', name: 'Gjøk', figure: true },
] as const;

export type DeckId = 'kille' | 'gnav';

export const DECKS: Record<DeckId, readonly { key: string; name: string; figure: boolean }[]> = {
  kille: KINDS,
  gnav: GNAV_KINDS,
};

export type KilleKind = (typeof KINDS)[number]['key'];
export type GnavKind = (typeof GNAV_KINDS)[number]['key'];
export type CardKind = KilleKind | GnavKind;
export type Rank = number;

export interface Card {
  /** Unikt id 0–41 inom leken. */
  id: number;
  /** 0 (lägst) … 20 (högst). */
  rank: Rank;
  kind: CardKind;
}

export const COPIES_PER_KIND = 2;
export const DECK_SIZE = KINDS.length * COPIES_PER_KIND;

/** Rang i Killeleken. */
export const RANK_OF: Record<KilleKind, Rank> = Object.fromEntries(
  KINDS.map((k, i) => [k.key, i]),
) as Record<KilleKind, Rank>;

export function rankOf(deck: DeckId, kind: CardKind): Rank {
  const i = DECKS[deck].findIndex((k) => k.key === kind);
  if (i < 0) throw new Error(`${kind} finns inte i ${deck}`);
  return i;
}

const NAMES = new Map<string, { name: string; figure: boolean }>(
  [...KINDS, ...GNAV_KINDS].map((k) => [k.key, { name: k.name, figure: k.figure }]),
);

export function kindOf(card: Card): CardKind {
  return card.kind;
}

export function kindName(kind: CardKind): string {
  return NAMES.get(kind)?.name ?? kind;
}

export function isFigure(kind: CardKind): boolean {
  return NAMES.get(kind)?.figure ?? false;
}

export function cardName(card: Card): string {
  return kindName(card.kind);
}

export function createDeck(deck: DeckId = 'kille'): Card[] {
  const kinds = DECKS[deck];
  const out: Card[] = [];
  for (let rank = 0; rank < kinds.length; rank++) {
    for (let c = 0; c < COPIES_PER_KIND; c++) {
      out.push({ id: rank * COPIES_PER_KIND + c, rank, kind: kinds[rank].key as CardKind });
    }
  }
  return out;
}

export function cardById(id: number, deck: DeckId = 'kille'): Card {
  const rank = Math.floor(id / COPIES_PER_KIND);
  return { id, rank, kind: DECKS[deck][rank].key as CardKind };
}
