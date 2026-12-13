// Brickorna i Mahjong och analys av händer: kombinationer, vinsthand, faan och shanten.
// Rena funktioner utan state, så att motorn, botarna och UI:t kan dela dem.
import type { FaanItem, Meld, MeldType, Rules, Tile, TileKind } from './types';

export const SUITS = ['b', 'c', 't'] as const;
export type Suit = (typeof SUITS)[number];

/** De 34 sorterna i ordning: bambu, cirklar, tecken, vindar (Ö S V N), drakar (röd, grön, vit). */
export const KINDS: TileKind[] = [
  ...SUITS.flatMap((s) => Array.from({ length: 9 }, (_, i) => `${s}${i + 1}`)),
  'w1',
  'w2',
  'w3',
  'w4',
  'd1',
  'd2',
  'd3',
];
export const FLOWER_KINDS: TileKind[] = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'];

const INDEX = new Map(KINDS.map((k, i) => [k, i]));

export function kindIndex(kind: TileKind): number {
  const i = INDEX.get(kind);
  if (i === undefined) throw new Error(`Okänd bricka: ${kind}`);
  return i;
}

export function isKind(kind: unknown): kind is TileKind {
  return typeof kind === 'string' && (INDEX.has(kind) || FLOWER_KINDS.includes(kind));
}
export const isSuit = (kind: TileKind): boolean => /^[bct][1-9]$/.test(kind);
export const isWind = (kind: TileKind): boolean => /^w[1-4]$/.test(kind);
export const isDragon = (kind: TileKind): boolean => /^d[1-3]$/.test(kind);
export const isHonor = (kind: TileKind): boolean => isWind(kind) || isDragon(kind);
export const isFlower = (kind: TileKind): boolean => /^f[1-8]$/.test(kind);
export const suitOf = (kind: TileKind): Suit => kind[0] as Suit;
export const numberOf = (kind: TileKind): number => Number(kind.slice(1));

/** Hela muren: 136 brickor, eller 144 med blommor och årstider. Ej blandad. */
export function createTiles(flowers: boolean): Tile[] {
  const out: Tile[] = [];
  for (const kind of KINDS) for (let c = 0; c < 4; c++) out.push({ id: out.length, kind });
  if (flowers) for (const kind of FLOWER_KINDS) out.push({ id: out.length, kind });
  return out;
}

/** Sorterar brickor i KINDS-ordning (blommor sist), och efter id inom samma sort. */
export function sortTiles(tiles: Tile[]): Tile[] {
  const order = (k: TileKind) => INDEX.get(k) ?? 100 + FLOWER_KINDS.indexOf(k);
  return [...tiles].sort((a, b) => order(a.kind) - order(b.kind) || a.id - b.id);
}

/** Antal av varje sort (34 platser). Blommor räknas inte. */
export function countKinds(tiles: readonly (Tile | TileKind)[]): number[] {
  const counts = new Array<number>(34).fill(0);
  for (const t of tiles) {
    const i = INDEX.get(typeof t === 'string' ? t : t.kind);
    if (i !== undefined) counts[i]++;
  }
  return counts;
}

/** Kan sorten i (index) börja en följd i, i+1, i+2 i samma färg? */
const chowStart = (i: number) => i < 27 && i % 9 <= 6;

/** Följderna (start-sorterna) som `kind` kan ingå i, med de två andra brickorna från `hand`. */
export function chowStarts(hand: readonly Tile[], kind: TileKind): TileKind[] {
  if (!isSuit(kind)) return [];
  const counts = countKinds(hand);
  const i = kindIndex(kind);
  const out: TileKind[] = [];
  for (const start of [i - 2, i - 1, i]) {
    if (start < 0 || !chowStart(start) || Math.floor(start / 9) !== Math.floor(i / 9)) continue;
    const others = [start, start + 1, start + 2].filter((x) => x !== i);
    if (others.every((x) => counts[x] > 0)) out.push(KINDS[start]);
  }
  return out;
}

// ── Vinsthand ────────────────────────────────────────────────────────

/** En uppdelning av de dolda brickorna i kombinationer och ett par. */
export interface Decomposition {
  sets: { type: 'chow' | 'pung'; kind: TileKind }[];
  pair: TileKind;
}

/**
 * Alla sätt att dela de dolda brickorna i `sets` kombinationer och ett par. Tom lista om
 * händerna inte går ihop.
 */
export function decompositions(concealed: readonly (Tile | TileKind)[], sets: number): Decomposition[] {
  const counts = countKinds(concealed);
  if (counts.reduce((a, b) => a + b, 0) !== sets * 3 + 2) return [];
  const out: Decomposition[] = [];
  for (let p = 0; p < 34; p++) {
    if (counts[p] < 2) continue;
    counts[p] -= 2;
    const found: Decomposition['sets'][] = [];
    splitSets(counts, 0, [], found);
    counts[p] += 2;
    for (const s of found) out.push({ sets: s, pair: KINDS[p] });
  }
  return out;
}

function splitSets(counts: number[], from: number, acc: Decomposition['sets'], out: Decomposition['sets'][]): void {
  let i = from;
  while (i < 34 && counts[i] === 0) i++;
  if (i === 34) {
    out.push([...acc]);
    return;
  }
  if (counts[i] >= 3) {
    counts[i] -= 3;
    acc.push({ type: 'pung', kind: KINDS[i] });
    splitSets(counts, i, acc, out);
    acc.pop();
    counts[i] += 3;
  }
  if (chowStart(i) && counts[i + 1] > 0 && counts[i + 2] > 0) {
    counts[i]--;
    counts[i + 1]--;
    counts[i + 2]--;
    acc.push({ type: 'chow', kind: KINDS[i] });
    splitSets(counts, i, acc, out);
    acc.pop();
    counts[i]++;
    counts[i + 1]++;
    counts[i + 2]++;
  }
}

/** Går handen ihop: 4 kombinationer (anropade räknas) och 1 par? */
export function isWinningHand(concealed: readonly (Tile | TileKind)[], melds: readonly Meld[]): boolean {
  return decompositions(concealed, 4 - melds.length).length > 0;
}

// ── Faan ─────────────────────────────────────────────────────────────

export interface ScoreContext {
  selfDrawn: boolean;
  /** 1–4: spelarens vind och varvets vind. */
  seatWind: number;
  roundWind: number;
  flowers: readonly Tile[];
  rules: Rules;
}

/** Faan för de bästa sättet att läsa handen. Null om handen inte går ihop. */
export function scoreHand(concealed: readonly Tile[], melds: readonly Meld[], ctx: ScoreContext): FaanItem[] | null {
  const options = decompositions(concealed, 4 - melds.length);
  if (!options.length) return null;
  let best: FaanItem[] | null = null;
  for (const d of options) {
    const items = faanFor(d, concealed, melds, ctx);
    if (!best || total(items) > total(best)) best = items;
  }
  return best;
}

export const total = (items: readonly FaanItem[]): number => items.reduce((n, i) => n + i.faan, 0);

function faanFor(d: Decomposition, concealed: readonly Tile[], melds: readonly Meld[], ctx: ScoreContext): FaanItem[] {
  const items: FaanItem[] = [];
  const sets: { type: MeldType; kind: TileKind }[] = [
    ...melds.map((m) => ({ type: m.type, kind: m.type === 'chow' ? lowest(m.tiles) : m.tiles[0].kind })),
    ...d.sets,
  ];
  if (ctx.selfDrawn) items.push({ key: 'selfDrawn', faan: 1 });
  if (melds.every((m) => m.concealed)) items.push({ key: 'concealed', faan: 1 });
  const pungs = sets.filter((s) => s.type !== 'chow');
  for (const s of pungs) {
    if (isDragon(s.kind)) items.push({ key: 'dragon', faan: 1 });
    if (s.kind === `w${ctx.seatWind}`) items.push({ key: 'seatWind', faan: 1 });
    if (s.kind === `w${ctx.roundWind}`) items.push({ key: 'roundWind', faan: 1 });
  }
  if (pungs.length === 4) items.push({ key: 'allPungs', faan: 3 });
  const kinds = [...concealed.map((t) => t.kind), ...melds.flatMap((m) => m.tiles.map((t) => t.kind))];
  const suits = new Set(kinds.filter(isSuit).map(suitOf));
  const honors = kinds.some(isHonor);
  if (suits.size === 1) items.push(honors ? { key: 'halfFlush', faan: 3 } : { key: 'fullFlush', faan: 6 });
  if (ctx.rules.flowers) {
    for (const f of ctx.flowers) {
      const n = numberOf(f.kind);
      if (n === ctx.seatWind || n === ctx.seatWind + 4) items.push({ key: 'flower', faan: 1 });
    }
  }
  return items;
}

function lowest(tiles: readonly Tile[]): TileKind {
  return tiles.map((t) => t.kind).sort((a, b) => kindIndex(a) - kindIndex(b))[0];
}

// ── Shanten (för botarna) ────────────────────────────────────────────

const shantenCache = new Map<string, number>();

/**
 * Hur många brickor handen är från att vara färdig (klar att vinna = 0, vunnen = −1), för den
 * vanliga formen med 4 kombinationer och 1 par. `meldCount` anropade kombinationer räknas som klara.
 */
export function shanten(concealed: readonly (Tile | TileKind)[], meldCount: number): number {
  const counts = countKinds(concealed);
  const key = `${meldCount}:${counts.join('')}`;
  const cached = shantenCache.get(key);
  if (cached !== undefined) return cached;
  const need = 4 - meldCount;
  let best = 8;
  const search = (i: number, sets: number, partials: number, pair: boolean): void => {
    while (i < 34 && counts[i] === 0) i++;
    if (i === 34) {
      const p = Math.min(partials, need - sets);
      best = Math.min(best, 2 * (need - sets) - p - (pair ? 1 : 0));
      return;
    }
    if (counts[i] >= 3 && sets < need) {
      counts[i] -= 3;
      search(i, sets + 1, partials, pair);
      counts[i] += 3;
    }
    if (chowStart(i) && counts[i + 1] > 0 && counts[i + 2] > 0 && sets < need) {
      counts[i]--, counts[i + 1]--, counts[i + 2]--;
      search(i, sets + 1, partials, pair);
      counts[i]++, counts[i + 1]++, counts[i + 2]++;
    }
    if (counts[i] >= 2) {
      counts[i] -= 2;
      if (!pair) search(i, sets, partials, true);
      if (sets + partials < need) search(i, sets, partials + 1, pair);
      counts[i] += 2;
    }
    if (sets + partials < need && i < 27) {
      if (i % 9 <= 7 && counts[i + 1] > 0) {
        counts[i]--, counts[i + 1]--;
        search(i, sets, partials + 1, pair);
        counts[i]++, counts[i + 1]++;
      }
      if (i % 9 <= 6 && counts[i + 2] > 0) {
        counts[i]--, counts[i + 2]--;
        search(i, sets, partials + 1, pair);
        counts[i]++, counts[i + 2]++;
      }
    }
    // Brickan blir över.
    counts[i]--;
    search(i, sets, partials, pair);
    counts[i]++;
  };
  search(0, 0, 0, false);
  if (shantenCache.size > 50_000) shantenCache.clear();
  shantenCache.set(key, best);
  return best;
}
