import { createFrenchDeck, isFrenchKind, valueOf, type Card, type FrenchKind } from '../../engine/cards';
import { seedFrom, shuffle } from '../../engine/rng';
import type { Move, State } from './types';

export const ROWS = 7;
export const SIZE = (ROWS * (ROWS + 1)) / 2;
/** Hur många gånger man får gå igenom leken. */
export const ROUNDS = 3;

export class PyramidError extends Error {}

/** Valören med ess som 1, knekt 11, dam 12 och kung 13. */
export function pip(card: Card): number {
  const v = valueOf(card.kind as FrenchKind);
  return v === 14 ? 1 : v;
}

export const place = (row: number, i: number) => (row * (row + 1)) / 2 + i;
export function rowOf(index: number): number {
  let r = 0;
  while (place(r + 1, 0) <= index) r++;
  return r;
}

export function createGame(seed: number | string): State {
  const s = typeof seed === 'number' ? seed | 0 : seedFrom(seed);
  const [deck] = shuffle(createFrenchDeck(), s);
  return { seed: s, pyramid: deck.slice(0, SIZE), stock: deck.slice(SIZE), waste: [], round: 1, moves: 0, won: false };
}

const top = <T>(a: readonly T[]): T | undefined => a[a.length - 1];

/** Är kortet på platsen fritt (inte täckt av något av de två korten under)? */
export function isFree(state: State, index: number): boolean {
  if (!state.pyramid[index]) return false;
  const r = rowOf(index);
  if (r === ROWS - 1) return true;
  const i = index - place(r, 0);
  return !state.pyramid[place(r + 1, i)] && !state.pyramid[place(r + 1, i + 1)];
}

/** Korten som går att spela: fria kort i pyramiden och det översta i vändhögen. */
export function available(state: State): Card[] {
  const out: Card[] = [];
  state.pyramid.forEach((c, i) => {
    if (c && isFree(state, i)) out.push(c);
  });
  const w = top(state.waste);
  if (w) out.push(w);
  return out;
}

export function isAvailable(state: State, cardId: number): boolean {
  return available(state).some((c) => c.id === cardId);
}

const cardById = (state: State, id: number) => available(state).find((c) => c.id === id);

export function canRemove(state: State, ids: readonly number[]): boolean {
  if (state.won) return false;
  if (ids.length === 1) {
    const c = cardById(state, ids[0]);
    return !!c && pip(c) === 13;
  }
  if (ids.length === 2 && ids[0] !== ids[1]) {
    const a = cardById(state, ids[0]);
    const b = cardById(state, ids[1]);
    return !!a && !!b && pip(a) + pip(b) === 13;
  }
  return false;
}

export function canDraw(state: State): boolean {
  return !state.won && (state.stock.length > 0 || (state.waste.length > 0 && state.round < ROUNDS));
}

/** Gör draget och returnerar ett nytt state. Kastar PyramidError om draget inte är tillåtet. */
export function applyMove(state: State, move: Move): State {
  if (state.won) throw new PyramidError('Patiensen är redan klar.');
  const next: State = { ...state, pyramid: state.pyramid.slice(), stock: state.stock.slice(), waste: state.waste.slice() };
  if (move.type === 'draw') {
    if (next.stock.length > 0) next.waste.push(next.stock.pop()!);
    else if (next.waste.length > 0 && next.round < ROUNDS) {
      next.stock = next.waste.reverse();
      next.waste = [];
      next.round++;
    } else throw new PyramidError('Leken är slut.');
  } else {
    if (!canRemove(state, move.cards)) throw new PyramidError('Korten blir inte 13.');
    for (const id of move.cards) {
      const i = next.pyramid.findIndex((c) => c?.id === id);
      if (i >= 0) next.pyramid[i] = null;
      else next.waste.pop();
    }
  }
  next.moves++;
  next.won = next.pyramid.every((c) => !c);
  return next;
}

/** Alla sätt att ta bort kort just nu. */
export function legalRemoves(state: State): Extract<Move, { type: 'remove' }>[] {
  if (state.won) return [];
  const cards = available(state);
  const out: Extract<Move, { type: 'remove' }>[] = [];
  cards.forEach((a, i) => {
    if (pip(a) === 13) out.push({ type: 'remove', cards: [a.id] });
    for (let j = i + 1; j < cards.length; j++) {
      if (pip(a) + pip(cards[j]) === 13) out.push({ type: 'remove', cards: [a.id, cards[j].id] });
    }
  });
  return out;
}

/** Ett drag att föreslå: helst kort långt ner i pyramiden, annars att vända. */
export function hint(state: State): Move | null {
  if (state.won) return null;
  let best: { move: Move; score: number } | null = null;
  for (const m of legalRemoves(state)) {
    let score = 0;
    for (const id of m.cards) {
      const i = state.pyramid.findIndex((c) => c?.id === id);
      score += i >= 0 ? 10 + rowOf(i) : 1;
    }
    if (!best || score > best.score) best = { move: m, score };
  }
  if (best) return best.move;
  return canDraw(state) ? { type: 'draw' } : null;
}

/** Sant när inga kort går att ta bort och leken inte går att vända mer. */
export function stuck(state: State): boolean {
  return !state.won && legalRemoves(state).length === 0 && !canDraw(state);
}

/** Sant om staten ser ut som ett Pyramiden-parti (för att läsa in sparade partier). */
export function isState(x: unknown): x is State {
  if (!x || typeof x !== 'object') return false;
  const s = x as State;
  const card = (c: unknown) => !!c && typeof (c as Card).id === 'number' && isFrenchKind(String((c as Card).kind));
  const cards = (a: unknown) => Array.isArray(a) && a.every(card);
  return (
    Array.isArray(s.pyramid) &&
    s.pyramid.length === SIZE &&
    s.pyramid.every((c) => c === null || card(c)) &&
    cards(s.stock) &&
    cards(s.waste) &&
    typeof s.round === 'number' &&
    typeof s.moves === 'number'
  );
}
