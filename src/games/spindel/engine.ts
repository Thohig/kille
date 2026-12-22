import { isFrenchKind, suitOf, SUITS, valueOf, type Card, type FrenchKind, type Suit } from '../../engine/cards';
import { seedFrom, shuffle } from '../../engine/rng';
import { t } from '../../i18n';
import type { Column, Move, Rules, State } from './types';

export const DEFAULT_RULES: Rules = { suits: 2 };
export const COLUMNS = 10;
export const RUNS = 8;

export class SpindelError extends Error {}

export function withDefaults(partial: Partial<Rules> = {}): Rules {
  const s = partial.suits;
  return { suits: s === 1 || s === 4 ? s : 2 };
}

const SUIT_SETS: Record<Rules['suits'], readonly Suit[]> = { 1: ['sp'], 2: ['sp', 'hj'], 4: SUITS };

/** 104 kort: åtta följder ess–kung fördelade på färgerna. Id = plats i leken. */
export function createDeck(suits: Rules['suits']): Card[] {
  const set = SUIT_SETS[suits];
  const out: Card[] = [];
  for (let copy = 0; copy < RUNS / set.length; copy++) {
    for (const suit of set) {
      for (let v = 2; v <= 14; v++) out.push({ id: out.length, rank: v, kind: `${suit}-${v}` as FrenchKind });
    }
  }
  return out;
}

/** Valören med ess som 1. */
export function pip(card: Card): number {
  const v = valueOf(card.kind as FrenchKind);
  return v === 14 ? 1 : v;
}
export const suit = (card: Card): Suit => suitOf(card.kind as FrenchKind);

/** Ligger b direkt på a i en följd i samma färg? */
export const follows = (a: Card, b: Card) => suit(a) === suit(b) && pip(a) === pip(b) + 1;

export function createGame(seed: number | string, rules: Partial<Rules> = {}): State {
  const r = withDefaults(rules);
  const s = typeof seed === 'number' ? seed | 0 : seedFrom(seed);
  const [deck] = shuffle(createDeck(r.suits), s);
  const tableau: Column[] = [];
  let i = 0;
  for (let c = 0; c < COLUMNS; c++) {
    const n = c < 4 ? 6 : 5;
    const cards = deck.slice(i, i + n);
    i += n;
    tableau.push({ down: cards.slice(0, -1), up: cards.slice(-1) });
  }
  return { rules: r, seed: s, stock: deck.slice(i), tableau, done: [], moves: 0, won: false };
}

const top = <T>(a: readonly T[]): T | undefined => a[a.length - 1];

/** Var i de öppna korten den flyttbara följden (samma färg, nedåt) börjar. */
export function runStart(col: Column): number {
  let i = col.up.length - 1;
  if (i < 0) return 0;
  while (i > 0 && follows(col.up[i - 1], col.up[i])) i--;
  return i;
}

export function locate(state: State, cardId: number): { col: number; index: number } | null {
  for (let c = 0; c < state.tableau.length; c++) {
    const index = state.tableau[c].up.findIndex((x) => x.id === cardId);
    if (index >= 0) return { col: c, index };
  }
  return null;
}

/** Får kortet läggas överst i högen? Allt får läggas på en tom hög, annars ett kort som är ett lägre. */
export function fits(state: State, card: Card, to: number): boolean {
  const t = top(state.tableau[to].up);
  return t ? pip(t) === pip(card) + 1 : state.tableau[to].down.length === 0;
}

export function canMove(state: State, cardId: number, to: number): boolean {
  if (state.won || to < 0 || to >= COLUMNS) return false;
  const loc = locate(state, cardId);
  if (!loc || loc.col === to) return false;
  const col = state.tableau[loc.col];
  return loc.index >= runStart(col) && fits(state, col.up[loc.index], to);
}

const tableauCount = (state: State) => state.tableau.reduce((n, c) => n + c.down.length + c.up.length, 0);

/** Man får ge när ingen hög är tom (eller när det inte finns kort nog att fylla dem). */
export function canDeal(state: State): boolean {
  if (state.won || state.stock.length === 0) return false;
  return state.tableau.every((c) => c.up.length > 0) || tableauCount(state) < COLUMNS;
}

/** Varför det inte går att ge, eller null. */
export function dealBlocked(state: State): string | null {
  if (state.stock.length === 0) return t('Alla kort är utgivna.');
  if (!canDeal(state)) return t('Fyll de tomma högarna innan du ger.');
  return null;
}

function cloneState(state: State): State {
  return {
    ...state,
    stock: state.stock.slice(),
    tableau: state.tableau.map((c) => ({ down: c.down.slice(), up: c.up.slice() })),
    done: state.done.map((d) => d.slice()),
  };
}

function flip(col: Column) {
  if (col.up.length === 0 && col.down.length > 0) col.up.push(col.down.pop()!);
}

/** Lägg undan en färdig följd (kung till ess i samma färg) överst i högen. */
function collect(col: Column, done: Card[][]) {
  const n = col.up.length;
  if (n < 13) return;
  const run = col.up.slice(n - 13);
  if (pip(run[0]) !== 13) return;
  for (let i = 1; i < 13; i++) if (!follows(run[i - 1], run[i])) return;
  col.up.splice(n - 13);
  done.push(run);
  flip(col);
}

/** Gör draget och returnerar ett nytt state. Kastar SpindelError om draget inte är tillåtet. */
export function applyMove(state: State, move: Move): State {
  if (state.won) throw new SpindelError('Patiensen är redan klar.');
  const next = cloneState(state);
  if (move.type === 'deal') {
    if (!canDeal(state)) throw new SpindelError(dealBlocked(state) ?? 'Det går inte att ge.');
    for (const col of next.tableau) if (next.stock.length) col.up.push(next.stock.pop()!);
    for (const col of next.tableau) collect(col, next.done);
  } else {
    if (!canMove(state, move.card, move.to)) throw new SpindelError('Draget är inte tillåtet.');
    const loc = locate(state, move.card)!;
    const from = next.tableau[loc.col];
    const cards = from.up.splice(loc.index);
    flip(from);
    next.tableau[move.to].up.push(...cards);
    collect(next.tableau[move.to], next.done);
  }
  next.moves++;
  next.won = next.done.length === RUNS;
  return next;
}

export type MoveTo = Extract<Move, { type: 'move' }>;

export function legalMoves(state: State): MoveTo[] {
  if (state.won) return [];
  const out: MoveTo[] = [];
  state.tableau.forEach((col) => {
    for (let i = runStart(col); i < col.up.length; i++) {
      for (let to = 0; to < COLUMNS; to++) if (canMove(state, col.up[i].id, to)) out.push({ type: 'move', card: col.up[i].id, to });
    }
  });
  return out;
}

/**
 * Vart ett tryck på kortet ska flytta det: på ett kort i samma färg först, sedan på
 * ett annat kort, sist på en tom hög. Null om kortet inte kan flyttas.
 */
export function autoTarget(state: State, cardId: number): number | null {
  const loc = locate(state, cardId);
  if (!loc) return null;
  const card = state.tableau[loc.col].up[loc.index];
  let other: number | null = null;
  let empty: number | null = null;
  for (let to = 0; to < COLUMNS; to++) {
    if (!canMove(state, cardId, to)) continue;
    const t = top(state.tableau[to].up);
    if (t && suit(t) === suit(card)) return to;
    if (t) other ??= to;
    else empty ??= to;
  }
  if (other !== null) return other;
  // Att flytta en hel hög utan dolda kort till en tom hög gör ingenting.
  const col = state.tableau[loc.col];
  if (loc.index === 0 && col.down.length === 0) return null;
  return empty;
}

/**
 * Ett drag att föreslå, eller null om inget gör nytta. Att ge föreslås när inga flyttar hjälper, och
 * att fylla en tom hög när det är det som hindrar nästa giv.
 */
export function hint(state: State): Move | null {
  if (state.won) return null;
  const best = bestMove(state);
  if (state.stock.length === 0) return best?.move ?? null;
  if (best && (!best.empties || leadsOn(state, best))) return best.move;
  return canDeal(state) ? { type: 'deal' } : fillMove(state);
}

interface Scored {
  move: MoveTo;
  score: number;
  /** Lämnar flytten en tom hög efter sig? */
  empties: boolean;
}

/**
 * Leder en flytt som tömmer en hög till något mer än att högen måste fyllas igen före nästa giv?
 * Annars skulle tipsen kunna tömma och fylla samma hög om och om igen.
 */
function leadsOn(state: State, first: Scored): boolean {
  let s = state;
  for (let m: Scored | null = first; m; m = bestMove(s)) {
    if (!m.empties) return true;
    s = applyMove(s, m.move);
    if (s.done.length > state.done.length) return true;
  }
  return false;
}

/** Ett kort till en tom hög, helst utan att bryta en följd i samma färg. */
function fillMove(state: State): MoveTo | null {
  const to = state.tableau.findIndex((c) => c.up.length === 0);
  if (to < 0) return null;
  let best: { card: Card; score: number } | null = null;
  for (const col of state.tableau) {
    if (col.up.length < 2) continue;
    const start = runStart(col);
    // En hel följd med ett kort i annan färg under, annars bara det översta kortet i den längsta högen.
    const card = col.up[start > 0 ? start : col.up.length - 1];
    const score = (start > 0 ? 100 : 0) + col.up.length;
    if (!best || score > best.score) best = { card, score };
  }
  return best && { type: 'move', card: best.card.id, to };
}

/** Flytten som gör mest nytta, eller null. */
function bestMove(state: State): Scored | null {
  let best: Scored | null = null;
  for (const m of legalMoves(state)) {
    const loc = locate(state, m.card)!;
    const from = state.tableau[loc.col];
    const card = from.up[loc.index];
    const beneath = from.up[loc.index - 1];
    // Att bryta en följd i samma färg gör ingen nytta (och kan gå fram och tillbaka).
    if (beneath && follows(beneath, card)) continue;
    const reveals = loc.index === 0 && from.down.length > 0;
    const empties = loc.index === 0 && from.down.length === 0;
    const consider = (move: MoveTo, score: number) => {
      if (!best || score > best.score) best = { move, score, empties };
    };
    // Ligger kortet redan på ett kort som är ett högre (i annan färg)?
    const linked = !!beneath && pip(beneath) === pip(card) + 1;
    const target = top(state.tableau[m.to].up);
    if (!target) {
      if (reveals) consider(m, 50 + from.down.length);
      else if (beneath && !linked) consider(m, 5);
      continue;
    }
    const sameSuit = suit(target) === suit(card);
    if (reveals) consider(m, 100 + (sameSuit ? 20 : 0) + from.down.length);
    else if (sameSuit) consider(m, empties ? 70 : 80 + (from.up.length - loc.index));
    else if (empties) consider(m, 30);
    else if (!linked) consider(m, 15);
  }
  return best;
}

/** Sant när ingen flytt går och det inte går att ge. */
export function stuck(state: State): boolean {
  return !state.won && legalMoves(state).length === 0 && !canDeal(state);
}

/** Sant om staten ser ut som ett Spindelharpan-parti (för att läsa in sparade partier). */
export function isState(x: unknown): x is State {
  if (!x || typeof x !== 'object') return false;
  const s = x as State;
  const cards = (a: unknown) => Array.isArray(a) && a.every((c) => c && typeof c.id === 'number' && isFrenchKind(String(c.kind)));
  return (
    cards(s.stock) &&
    Array.isArray(s.tableau) &&
    s.tableau.length === COLUMNS &&
    s.tableau.every((c) => c && cards(c.down) && cards(c.up)) &&
    Array.isArray(s.done) &&
    s.done.every(cards) &&
    (s.rules?.suits === 1 || s.rules?.suits === 2 || s.rules?.suits === 4) &&
    typeof s.moves === 'number'
  );
}
