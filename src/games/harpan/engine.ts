import { createFrenchDeck, isFrenchKind, RED_SUITS, suitOf, SUITS, valueOf, type Card, type FrenchKind } from '../../engine/cards';
import { seedFrom, shuffle } from '../../engine/rng';
import type { Column, Move, Pile, Rules, State } from './types';

export const DEFAULT_RULES: Rules = { draw: 1 };
export const COLUMNS = 7;

export class HarpanError extends Error {}

export function withDefaults(partial: Partial<Rules> = {}): Rules {
  return { draw: partial.draw === 3 ? 3 : 1 };
}

/** Valören med ess som 1 (i Hjärter är ess 14). */
export function pip(card: Card): number {
  const v = valueOf(card.kind as FrenchKind);
  return v === 14 ? 1 : v;
}
export function isRedCard(card: Card): boolean {
  return RED_SUITS.includes(suitOf(card.kind as FrenchKind));
}
export function suitIndex(card: Card): number {
  return SUITS.indexOf(suitOf(card.kind as FrenchKind));
}

export function createGame(seed: number | string, rules: Partial<Rules> = {}): State {
  const s = typeof seed === 'number' ? seed | 0 : seedFrom(seed);
  const [deck] = shuffle(createFrenchDeck(), s);
  const tableau: Column[] = [];
  let i = 0;
  for (let c = 0; c < COLUMNS; c++) {
    const cards = deck.slice(i, i + c + 1);
    i += c + 1;
    tableau.push({ down: cards.slice(0, -1), up: cards.slice(-1) });
  }
  return {
    rules: withDefaults(rules),
    seed: s,
    stock: deck.slice(i),
    waste: [],
    foundations: SUITS.map(() => []),
    tableau,
    moves: 0,
    won: false,
  };
}

const top = <T>(a: readonly T[]): T | undefined => a[a.length - 1];

/** Får kortet läggas på grundhögen? */
export function fitsFoundation(state: State, card: Card, index: number): boolean {
  if (suitIndex(card) !== index) return false;
  const t = top(state.foundations[index]);
  return t ? pip(card) === pip(t) + 1 : pip(card) === 1;
}

/** Får kortet läggas överst i högen (kung på tom hög, annars ett lägre i andra färgen)? */
export function fitsTableau(state: State, card: Card, index: number): boolean {
  const col = state.tableau[index];
  const t = top(col.up);
  if (!t) return col.down.length === 0 && pip(card) === 13;
  return pip(card) === pip(t) - 1 && isRedCard(card) !== isRedCard(t);
}

interface Found {
  from: Pile;
  /** Korten som flyttas (kortet och de ovanpå). */
  cards: Card[];
}

/** Var kortet ligger, om det går att flytta: överst i vändhögen eller på en grundhög, eller öppet i en hög. */
export function locate(state: State, cardId: number): Found | null {
  const w = top(state.waste);
  if (w?.id === cardId) return { from: { pile: 'waste' }, cards: [w] };
  for (let f = 0; f < state.foundations.length; f++) {
    const t = top(state.foundations[f]);
    if (t?.id === cardId) return { from: { pile: 'foundation', index: f }, cards: [t] };
  }
  for (let c = 0; c < state.tableau.length; c++) {
    const up = state.tableau[c].up;
    const i = up.findIndex((x) => x.id === cardId);
    if (i >= 0) return { from: { pile: 'tableau', index: c }, cards: up.slice(i) };
  }
  return null;
}

const samePile = (a: Pile, b: Pile) => a.pile === b.pile && (a.pile === 'waste' || a.index === (b as { index: number }).index);

export function canMove(state: State, cardId: number, to: Pile): boolean {
  if (state.won) return false;
  const found = locate(state, cardId);
  if (!found || samePile(found.from, to)) return false;
  const card = found.cards[0];
  if (to.pile === 'waste') return false;
  if (to.pile === 'foundation') return found.cards.length === 1 && fitsFoundation(state, card, to.index);
  return fitsTableau(state, card, to.index);
}

export function canDraw(state: State): boolean {
  return !state.won && (state.stock.length > 0 || state.waste.length > 0);
}

function cloneState(state: State): State {
  return {
    ...state,
    stock: state.stock.slice(),
    waste: state.waste.slice(),
    foundations: state.foundations.map((f) => f.slice()),
    tableau: state.tableau.map((c) => ({ down: c.down.slice(), up: c.up.slice() })),
  };
}

export function isWon(state: State): boolean {
  return state.foundations.every((f) => f.length === 13);
}

/** Gör draget och returnerar ett nytt state. Kastar HarpanError om draget inte är tillåtet. */
export function applyMove(state: State, move: Move): State {
  if (state.won) throw new HarpanError('Patiensen är redan klar.');
  const next = cloneState(state);
  if (move.type === 'draw') {
    if (next.stock.length > 0) {
      const n = Math.min(next.rules.draw, next.stock.length);
      for (let i = 0; i < n; i++) next.waste.push(next.stock.pop()!);
    } else if (next.waste.length > 0) {
      next.stock = next.waste.reverse();
      next.waste = [];
    } else {
      throw new HarpanError('Leken är slut.');
    }
    next.moves++;
    return next;
  }
  if (!canMove(state, move.card, move.to)) throw new HarpanError('Draget är inte tillåtet.');
  const { from, cards } = locate(state, move.card)!;
  // Ta bort från källan.
  if (from.pile === 'waste') next.waste.pop();
  else if (from.pile === 'foundation') next.foundations[from.index].pop();
  else {
    const col = next.tableau[from.index];
    col.up.splice(col.up.length - cards.length);
    if (col.up.length === 0 && col.down.length > 0) col.up.push(col.down.pop()!);
  }
  // Lägg på målet.
  if (move.to.pile === 'foundation') next.foundations[move.to.index].push(...cards);
  else if (move.to.pile === 'tableau') next.tableau[move.to.index].up.push(...cards);
  next.moves++;
  next.won = isWon(next);
  return next;
}

/** Alla flyttar (utan vändningar från leken). */
export function legalMoves(state: State): Extract<Move, { type: 'move' }>[] {
  if (state.won) return [];
  const sources: Card[] = [];
  const w = top(state.waste);
  if (w) sources.push(w);
  for (const f of state.foundations) {
    const t = top(f);
    if (t) sources.push(t);
  }
  for (const col of state.tableau) sources.push(...col.up);
  const targets: Pile[] = [
    ...state.foundations.map((_, index) => ({ pile: 'foundation' as const, index })),
    ...state.tableau.map((_, index) => ({ pile: 'tableau' as const, index })),
  ];
  const out: Extract<Move, { type: 'move' }>[] = [];
  for (const card of sources) {
    for (const to of targets) if (canMove(state, card.id, to)) out.push({ type: 'move', card: card.id, to });
  }
  return out;
}

/**
 * Vart ett tryck på kortet ska flytta det: grundhögen först (för ett ensamt kort),
 * sedan en hög med kort, sedan en tom hög. Null om kortet inte kan flyttas.
 */
export function autoTarget(state: State, cardId: number): Pile | null {
  const found = locate(state, cardId);
  if (!found) return null;
  if (found.from.pile !== 'foundation' && found.cards.length === 1) {
    const f = suitIndex(found.cards[0]);
    if (canMove(state, cardId, { pile: 'foundation', index: f })) return { pile: 'foundation', index: f };
  }
  let empty: Pile | null = null;
  for (let c = 0; c < state.tableau.length; c++) {
    const to: Pile = { pile: 'tableau', index: c };
    if (!canMove(state, cardId, to)) continue;
    if (state.tableau[c].up.length > 0) return to;
    // En kung som redan ligger överst i en hög utan dolda kort ska inte flytta runt mellan tomma högar.
    if (found.from.pile === 'tableau' && state.tableau[found.from.index].down.length === 0 && found.cards.length === state.tableau[found.from.index].up.length) continue;
    empty ??= to;
  }
  return empty;
}

/** Är alla kort öppna, så att resten kan läggas upp automatiskt? */
export function canAutoFinish(state: State): boolean {
  return !state.won && state.stock.length === 0 && state.waste.length === 0 && state.tableau.every((c) => c.down.length === 0);
}

/** Nästa kort som kan läggas på en grundhög (lägsta valören först), eller null. */
export function nextFoundationMove(state: State): Extract<Move, { type: 'move' }> | null {
  let best: { move: Extract<Move, { type: 'move' }>; pip: number } | null = null;
  const tops = [top(state.waste), ...state.tableau.map((c) => top(c.up))].filter((c): c is Card => !!c);
  for (const card of tops) {
    const index = suitIndex(card);
    if (fitsFoundation(state, card, index) && (!best || pip(card) < best.pip)) {
      best = { move: { type: 'move', card: card.id, to: { pile: 'foundation', index } }, pip: pip(card) };
    }
  }
  return best?.move ?? null;
}

/** Behövs kortet inte längre i raden? (Båda korten av andra färgen med en valör lägre ligger redan uppe.) */
function safeToFoundation(state: State, card: Card): boolean {
  const p = pip(card);
  if (p <= 2) return true;
  const red = isRedCard(card);
  return state.foundations.every((f, i) => {
    const suitRed = RED_SUITS.includes(SUITS[i]);
    return suitRed === red || f.length >= p - 1;
  });
}

/**
 * Ett bra drag att föreslå, eller null om inget finns. Vändningar föreslås bara
 * när inga flyttar som gör nytta finns.
 */
export function hint(state: State): Move | null {
  if (state.won) return null;
  const moves = legalMoves(state);
  let best: { move: Move; score: number } | null = null;
  const consider = (move: Move, score: number) => {
    if (score > 0 && (!best || score > best.score)) best = { move, score };
  };
  for (const m of moves) {
    const found = locate(state, m.card)!;
    const card = found.cards[0];
    const from = found.from;
    if (from.pile === 'foundation') continue; // att ta ner kort föreslås inte
    const fromCol = from.pile === 'tableau' ? state.tableau[from.index] : null;
    const reveals = !!fromCol && found.cards.length === fromCol.up.length && fromCol.down.length > 0;
    if (m.to.pile === 'foundation') {
      consider(m, (safeToFoundation(state, card) ? 100 : 40) + (reveals ? 20 : 0));
      continue;
    }
    if (m.to.pile !== 'tableau') continue;
    const toEmpty = state.tableau[m.to.index].up.length === 0;
    if (fromCol) {
      // Flytt mellan högar gör bara nytta om den vänder ett kort, eller tömmer en hög åt en kung.
      if (reveals) consider(m, 60 + fromCol.down.length);
      else if (found.cards.length === fromCol.up.length && !toEmpty && fromCol.down.length === 0 && hasKingWaiting(state)) consider(m, 30);
      else if (found.cards.length < fromCol.up.length && unlocksFoundation(state, fromCol, found.cards.length)) consider(m, 35);
    } else if (from.pile === 'waste') {
      consider(m, toEmpty ? 25 : 50);
    }
  }
  if (best) return (best as { move: Move }).move;
  return drawHelps(state) ? { type: 'draw' } : null;
}

/** Går kortet att lägga någonstans (grundhög eller hög)? */
function fitsAnywhere(state: State, card: Card): boolean {
  if (fitsFoundation(state, card, suitIndex(card))) return true;
  for (let c = 0; c < state.tableau.length; c++) if (fitsTableau(state, card, c)) return true;
  return false;
}

/**
 * Kommer ett kort som går att lägga någonstans upp överst i vändhögen om man
 * fortsätter vända? Provar ett helt varv genom leken.
 */
function drawHelps(state: State): boolean {
  if (!canDraw(state)) return false;
  let s = state;
  // Resten av högen, vändningen av vändhögen och sedan ett helt varv. Med tre kort i taget hamnar
  // korten i andra grupper efter vändningen, så först efter ett helt nytt varv har alla setts.
  const { draw } = state.rules;
  const rounds = Math.ceil(state.stock.length / draw) + 1 + Math.ceil((state.stock.length + state.waste.length) / draw) + 1;
  for (let i = 0; i < rounds; i++) {
    s = applyMove(s, { type: 'draw' });
    const w = top(s.waste);
    if (w && fitsAnywhere(s, w)) return true;
  }
  return false;
}

/** Finns en kung som inte ligger överst i en hög och väntar på en tom plats? */
function hasKingWaiting(state: State): boolean {
  const w = top(state.waste);
  if (w && pip(w) === 13) return true;
  return state.tableau.some((c) => c.down.length > 0 && c.up.length > 0 && pip(c.up[0]) === 13);
}

/** Blir kortet under de flyttade korten spelbart till en grundhög? */
function unlocksFoundation(state: State, col: Column, moving: number): boolean {
  const under = col.up[col.up.length - moving - 1];
  return !!under && fitsFoundation(state, under, suitIndex(under));
}

/** Så många lägen stuck provar högst innan den svarar att det kan finnas ett drag. */
const STUCK_LIMIT = 500;

/**
 * Sant när ingen flytt alls går och inget kort i leken eller vändhögen kan läggas någonstans, inte
 * heller efter att kort har tagits ner från grundhögarna. Räknar med alla kort i leken, så "fast"
 * är säkert fast.
 */
export function stuck(state: State): boolean {
  if (state.won) return false;
  const deck = [...state.stock, ...state.waste];
  const seen = new Set<string>();
  const queue: { s: State; down: ReadonlySet<number> }[] = [{ s: state, down: new Set() }];
  for (let at = 0; at < queue.length; at++) {
    if (at >= STUCK_LIMIT) return false;
    const { s, down } = queue[at];
    if (deck.some((card) => fitsAnywhere(s, card))) return false;
    for (const m of legalMoves(s)) {
      if (locate(s, m.card)!.from.pile !== 'foundation') {
        // Att flytta ett nedtaget kort en gång till ger inget nytt: det kunde ha lagts där direkt.
        if (!down.has(m.card)) return false;
        continue;
      }
      if (m.to.pile !== 'tableau') continue;
      const next = applyMove(s, m);
      const key = next.tableau.map((c) => c.up.map((x) => x.id).join()).join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ s: next, down: new Set([...down, m.card]) });
    }
  }
  return true;
}

/** Sant om staten ser ut som ett Harpan-parti (för att läsa in sparade partier). */
export function isState(x: unknown): x is State {
  if (!x || typeof x !== 'object') return false;
  const s = x as State;
  const cards = (a: unknown) => Array.isArray(a) && a.every((c) => c && typeof c.id === 'number' && isFrenchKind(String(c.kind)));
  return (
    cards(s.stock) &&
    cards(s.waste) &&
    Array.isArray(s.foundations) &&
    s.foundations.length === 4 &&
    s.foundations.every(cards) &&
    Array.isArray(s.tableau) &&
    s.tableau.length === COLUMNS &&
    s.tableau.every((c) => c && cards(c.down) && cards(c.up)) &&
    (s.rules?.draw === 1 || s.rules?.draw === 3) &&
    typeof s.moves === 'number'
  );
}
