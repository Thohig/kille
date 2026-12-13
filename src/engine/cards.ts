import { t } from '../i18n';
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

/**
 * Valörerna i den vanliga kortleken som den används i Esskille, från lägst till högst: ess lägst
 * och kung högst. Färgen spelar ingen roll. Husreglernas reaktioner vid byte gäller en valör
 * (`kung`), så att alla fyra kungar reagerar likadant.
 */
export const FRENCH_SORTS = [
  { key: 'ess', name: t('Ess'), figure: false },
  ...Array.from({ length: 9 }, (_, i) => num(i + 2)),
  { key: 'knekt', name: t('Knekt'), figure: true },
  { key: 'dam', name: t('Dam'), figure: true },
  { key: 'kung', name: t('Kung'), figure: true },
] as const;

export type FrenchSort = (typeof FRENCH_SORTS)[number]['key'];

/** Killeleken, Gnavleken eller den vanliga kortleken med ess lägst (Esskille). */
export type DeckId = 'kille' | 'gnav' | 'french';

export const DECKS: Record<DeckId, readonly { key: string; name: string; figure: boolean }[]> = {
  kille: KINDS,
  gnav: GNAV_KINDS,
  french: FRENCH_SORTS,
};

export type KilleKind = (typeof KINDS)[number]['key'];
export type GnavKind = (typeof GNAV_KINDS)[number]['key'];
export type CardKind = KilleKind | GnavKind | FrenchKind;
/** Nyckeln som husreglernas reaktioner och rangordningen använder: sorten, eller valören i den vanliga leken. */
export type SortKey = KilleKind | GnavKind | FrenchSort;

// ── Vanlig kortlek (52 kort, fyra färger) för Hjärter ────────────────
// Varje kort finns en gång. Rang = valören, 2 (lägst) … 14 (ess, högst).

export const SUITS = ['kl', 'ru', 'sp', 'hj'] as const;
export type Suit = (typeof SUITS)[number];
export type FrenchValue = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
export type FrenchKind = `${Suit}-${FrenchValue}`;

export const SUIT_NAME: Record<Suit, string> = { kl: t('Klöver'), ru: t('Ruter'), sp: t('Spader'), hj: t('Hjärter') };
export const SUIT_SYMBOL: Record<Suit, string> = { kl: '♣', ru: '♦', sp: '♠', hj: '♥' };
export const RED_SUITS: readonly Suit[] = ['ru', 'hj'];
const VALUE_NAME: Record<number, string> = { 11: t('knekt'), 12: t('dam'), 13: t('kung'), 14: t('ess') };
const VALUE_SHORT: Record<number, string> = { 11: 'Kn', 12: 'D', 13: 'K', 14: 'E' };

export function isFrenchKind(kind: string): kind is FrenchKind {
  return /^(kl|ru|sp|hj)-\d{1,2}$/.test(kind);
}
export function suitOf(kind: FrenchKind): Suit {
  return kind.slice(0, 2) as Suit;
}
export function valueOf(kind: FrenchKind): FrenchValue {
  return Number(kind.slice(3)) as FrenchValue;
}
/** Kort text för hörnet, t.ex. "D" eller "7". */
export function frenchShort(kind: FrenchKind): string {
  const v = valueOf(kind);
  return VALUE_SHORT[v] ?? String(v);
}
/** "Hjärter dam", "Spader 7". */
export function frenchName(kind: FrenchKind): string {
  const v = valueOf(kind);
  return t('{suit} {value}', { suit: SUIT_NAME[suitOf(kind)], value: VALUE_NAME[v] ?? v });
}

export function createFrenchDeck(): Card[] {
  const out: Card[] = [];
  SUITS.forEach((suit, si) => {
    for (let v = 2; v <= 14; v++) out.push({ id: si * 13 + (v - 2), rank: v, kind: `${suit}-${v}` as FrenchKind });
  });
  return out;
}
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

export function rankOf(deck: DeckId, kind: CardKind | SortKey): Rank {
  const key = isFrenchKind(kind) ? frenchSort(kind) : kind;
  const i = DECKS[deck].findIndex((k) => k.key === key);
  if (i < 0) throw new Error(`${kind} finns inte i ${deck}`);
  return i;
}

const NAMES = new Map<string, { name: string; figure: boolean }>(
  [...KINDS, ...GNAV_KINDS].map((k) => [k.key, { name: k.name, figure: k.figure }]),
);

export function kindOf(card: Card): CardKind {
  return card.kind;
}

/** Valören i Esskille: ess, 2–10, knekt, dam eller kung. */
export function frenchSort(kind: FrenchKind): FrenchSort {
  const v = valueOf(kind);
  return FRENCH_SORTS[v === 14 ? 0 : v - 1].key;
}

/** Nyckeln för husreglernas reaktioner: sorten, eller valören för kort ur den vanliga leken. */
export function sortKey(card: Card | CardKind): SortKey {
  const kind = typeof card === 'string' ? card : card.kind;
  return isFrenchKind(kind) ? frenchSort(kind) : (kind as SortKey);
}

const FRENCH_SORT_NAMES = new Map<string, string>(FRENCH_SORTS.map((k) => [k.key, k.name]));

/**
 * Finns sorten i någon lek? Vyer från en annan webbläsare (rum i fliken) kan innehålla vad som
 * helst, och korten ritas som HTML, så bara kända sorter får ritas.
 */
export function isKnownKind(kind: unknown): kind is CardKind {
  if (typeof kind !== 'string') return false;
  if (NAMES.has(kind)) return true;
  return isFrenchKind(kind) && valueOf(kind) >= 2 && valueOf(kind) <= 14;
}

export function kindName(kind: CardKind | SortKey): string {
  if (isFrenchKind(kind)) return frenchName(kind);
  return NAMES.get(kind)?.name ?? FRENCH_SORT_NAMES.get(kind) ?? kind;
}

export function isFigure(kind: CardKind): boolean {
  if (isFrenchKind(kind)) return valueOf(kind) >= 11 && valueOf(kind) <= 13;
  return NAMES.get(kind)?.figure ?? false;
}

export function cardName(card: Card): string {
  return kindName(card.kind);
}

export function createDeck(deck: DeckId = 'kille'): Card[] {
  // Esskille: 52 kort, ess lägst (rang 0) och kung högst (rang 12).
  if (deck === 'french') return createFrenchDeck().map((c) => ({ ...c, rank: rankOf('french', c.kind) }));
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
  if (deck === 'french') return createDeck('french')[id];
  const rank = Math.floor(id / COPIES_PER_KIND);
  return { id, rank, kind: DECKS[deck][rank].key as CardKind };
}
