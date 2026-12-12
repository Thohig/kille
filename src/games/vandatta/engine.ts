import { createFrenchDeck, SUITS, suitOf, type Card, type FrenchKind, type Suit } from '../../engine/cards';
import { randomInt, seedFrom, shuffle } from '../../engine/rng';
import type { PlayerId, PlayerSetup } from '../../engine/types';
import type { Action, GameEvent, HostAction, PlayAction, RoundResult, Rules, State, View } from './types';

// Vändåtta: 2–6 spelare, 7 kort var. Lägg ett kort i samma färg eller valör som det översta
// i kasthögen. En åtta får läggas när som helst, och den som lägger den väljer färg. Kan eller
// vill man inte lägga drar man, högst tre kort, och passar sedan. Den som först blir av med
// sina kort vinner given; de andra får straffpoäng för korten de har kvar.

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
const LOG_LIMIT = 120;
const VIEW_LOG_LIMIT = 50;

export const DEFAULT_RULES: Rules = {
  handSize: 7,
  maxDraws: 3,
  endScore: 100,
};

export class VandattaError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VandattaError';
  }
}

const int = (v: unknown, min: number, max: number, fallback: number) =>
  Number.isInteger(v) ? Math.max(min, Math.min(max, v as number)) : fallback;

export function withDefaults(partial?: Partial<Rules>): Rules {
  const r = { ...DEFAULT_RULES, ...(partial ?? {}) };
  return {
    handSize: int(r.handSize, 3, 10, DEFAULT_RULES.handSize),
    maxDraws: int(r.maxDraws, 1, 10, DEFAULT_RULES.maxDraws),
    endScore: int(r.endScore, 25, 500, DEFAULT_RULES.endScore),
  };
}

export const suit = (c: Card): Suit => suitOf(c.kind as FrenchKind);
export const isEight = (c: Card): boolean => c.rank === 8;

/** Straffpoäng för ett kort som är kvar på hand: åtta 50, klädda 10, ess 1, annars valören. */
export function cardPenalty(c: Card): number {
  if (c.rank === 8) return 50;
  if (c.rank >= 11 && c.rank <= 13) return 10;
  if (c.rank === 14) return 1;
  return c.rank;
}

export function handPenalty(cards: Card[]): number {
  return cards.reduce((n, c) => n + cardPenalty(c), 0);
}

/** Kort per spelare: så många att det blir minst sju kort kvar i leken. */
export function handSizeFor(rules: Rules, players: number): number {
  return Math.max(1, Math.min(rules.handSize, Math.floor(45 / players)));
}

// ── Skapa parti ──────────────────────────────────────────────────────

export function createGame(players: PlayerSetup[], rules?: Partial<Rules>, seed: number | string = Date.now()): State {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) throw new VandattaError('Vändåtta spelas av 2–6 spelare.');
  if (new Set(players.map((p) => p.id)).size !== players.length) throw new VandattaError('Spelar-id måste vara unika.');
  const initialSeed = typeof seed === 'number' ? seed | 0 : seedFrom(seed);
  let rng = initialSeed;
  let dealerIndex: number;
  [dealerIndex, rng] = randomInt(rng, players.length);
  const state: State = {
    players: players.map((p) => ({ id: p.id, name: p.name, score: 0 })),
    rules: withDefaults(rules),
    seed: initialSeed,
    rng,
    phase: 'playing',
    round: undefined as never,
    winner: null,
    log: [],
  };
  startRound(state, players[dealerIndex].id, 1);
  return state;
}

// ── Frågor ───────────────────────────────────────────────────────────

export function seatOf(s: State, id: PlayerId): number {
  const i = s.players.findIndex((p) => p.id === id);
  if (i < 0) throw new VandattaError(`Okänd spelare: ${id}`);
  return i;
}

export function playerAfter(s: State, id: PlayerId, steps = 1): PlayerId {
  const n = s.players.length;
  return s.players[(((seatOf(s, id) + steps) % n) + n) % n].id;
}

export function currentPlayer(s: State): PlayerId | null {
  return s.phase === 'playing' ? s.round.turn : null;
}

export function topCard(s: State): Card {
  return s.round.discard[s.round.discard.length - 1];
}

/** Får kortet läggas på högen? */
export function fits(card: Card, top: Card, current: Suit): boolean {
  return isEight(card) || suit(card) === current || card.rank === top.rank;
}

/** Finns det kort att dra (i leken eller under det översta i kasthögen)? */
export function canDrawAny(s: State): boolean {
  return s.round.stock.length > 0 || s.round.discard.length > 1;
}

export function legalActions(s: State, player: PlayerId): Action[] {
  const { round } = s;
  if (s.phase !== 'playing' || round.turn !== player) return [];
  const top = topCard(s);
  const out: Action[] = [];
  for (const c of round.hands[player] ?? []) {
    if (!fits(c, top, round.suit)) continue;
    if (isEight(c)) for (const su of SUITS) out.push({ type: 'play', player, card: c.id, suit: su });
    else out.push({ type: 'play', player, card: c.id });
  }
  const mayDraw = round.drawn < s.rules.maxDraws && canDrawAny(s);
  if (mayDraw) out.push({ type: 'draw', player });
  else out.push({ type: 'pass', player });
  return out;
}

// ── Utföra drag ──────────────────────────────────────────────────────

export function applyAction(state: State, action: Action | HostAction): State {
  const s = structuredClone(state);
  if (action.type === 'nextRound') {
    if (s.phase !== 'roundOver') throw new VandattaError('Given är inte slut.');
    startRound(s, playerAfter(s, s.round.dealer), s.round.number + 1);
    return s;
  }
  if (s.phase !== 'playing') throw new VandattaError('Det går inte att spela nu.');
  if (s.round.turn !== action.player) throw new VandattaError('Det är inte din tur.');
  if (action.type === 'play') return applyPlay(s, action);
  if (action.type === 'draw') return applyDraw(s, action.player);
  if (action.type === 'pass') return applyPass(s, action.player);
  throw new VandattaError('Okänt drag.');
}

function applyPlay(s: State, action: PlayAction): State {
  const { round } = s;
  const hand = round.hands[action.player];
  const idx = hand.findIndex((c) => c.id === action.card);
  if (idx < 0) throw new VandattaError('Du har inte det kortet.');
  const card = hand[idx];
  if (!fits(card, topCard(s), round.suit)) throw new VandattaError('Kortet måste ha samma färg eller valör som det översta, eller vara en åtta.');
  let chosen: Suit | null = null;
  if (isEight(card)) {
    if (!action.suit || !SUITS.includes(action.suit)) throw new VandattaError('Välj en färg till åttan.');
    chosen = action.suit;
  } else if (action.suit !== undefined) {
    throw new VandattaError('Bara en åtta får byta färg.');
  }
  hand.splice(idx, 1);
  round.discard.push(card);
  round.suit = chosen ?? suit(card);
  round.passes = 0;
  log(s, { type: 'played', player: action.player, card: { ...card }, suit: chosen });
  if (hand.length === 0) {
    finishRound(s, action.player);
    return s;
  }
  nextTurn(s, action.player);
  return s;
}

function applyDraw(s: State, player: PlayerId): State {
  const { round } = s;
  if (round.drawn >= s.rules.maxDraws) throw new VandattaError('Du har dragit så många kort du får. Lägg ett kort eller passa.');
  if (round.stock.length === 0) {
    if (round.discard.length <= 1) throw new VandattaError('Det finns inga kort att dra.');
    const top = round.discard.pop()!;
    [round.stock, s.rng] = shuffle(round.discard, s.rng);
    round.discard = [top];
    log(s, { type: 'reshuffled' });
  }
  round.hands[player].push(round.stock.pop()!);
  round.drawn++;
  round.passes = 0;
  log(s, { type: 'drew', player });
  return s;
}

function applyPass(s: State, player: PlayerId): State {
  const { round } = s;
  if (round.drawn < s.rules.maxDraws && canDrawAny(s)) throw new VandattaError('Du måste dra innan du passar.');
  round.passes++;
  log(s, { type: 'passed', player });
  // Ingen kan lägga och det finns inget att dra: given är låst.
  if (round.passes >= s.players.length) {
    finishRound(s, null);
    return s;
  }
  nextTurn(s, player);
  return s;
}

// ── Vy ───────────────────────────────────────────────────────────────

const SUIT_ORDER: Record<Suit, number> = { kl: 0, ru: 1, sp: 2, hj: 3 };

export function sortHand(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => Number(isEight(a)) - Number(isEight(b)) || SUIT_ORDER[suit(a)] - SUIT_ORDER[suit(b)] || a.rank - b.rank);
}

/** Det spelaren får se: sin egen hand, aldrig andras eller lekens. */
export function viewFor(s: State, player: PlayerId): View {
  const { round } = s;
  const isPlayer = s.players.some((p) => p.id === player);
  return {
    you: player,
    phase: s.phase,
    currentPlayer: currentPlayer(s),
    winner: s.winner,
    dealer: round.dealer,
    roundNumber: round.number,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      cardCount: round.hands[p.id]?.length ?? 0,
      isDealer: p.id === round.dealer,
    })),
    hand: isPlayer ? sortHand(round.hands[player] ?? []).map((c) => ({ ...c })) : [],
    top: { ...topCard(s) },
    suit: round.suit,
    stockCount: round.stock.length,
    drawn: round.turn === player ? round.drawn : 0,
    legalActions: isPlayer ? legalActions(s, player).map(({ player: _p, ...a }) => a) : [],
    result: s.phase === 'playing' ? null : structuredClone(round.result),
    rules: structuredClone(s.rules),
    log: structuredClone(s.log.slice(-VIEW_LOG_LIMIT)),
  };
}

// ── Internt ──────────────────────────────────────────────────────────

function log(s: State, event: GameEvent): void {
  s.log.push(event);
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

function nextTurn(s: State, player: PlayerId): void {
  s.round.turn = playerAfter(s, player);
  s.round.drawn = 0;
}

function startRound(s: State, dealer: PlayerId, number: number): void {
  let deck: Card[];
  [deck, s.rng] = shuffle(createFrenchDeck(), s.rng);
  const size = handSizeFor(s.rules, s.players.length);
  const hands: Record<PlayerId, Card[]> = {};
  for (const p of s.players) hands[p.id] = [];
  let seat = playerAfter(s, dealer);
  for (let i = 0; i < size * s.players.length; i++) {
    hands[seat].push(deck.pop()!);
    seat = playerAfter(s, seat);
  }
  // Startkortet får inte vara en åtta: den stoppas tillbaka mitt i leken.
  let top = deck.pop()!;
  while (isEight(top)) {
    deck.splice(Math.floor(deck.length / 2), 0, top);
    top = deck.pop()!;
  }
  const first = playerAfter(s, dealer);
  s.round = {
    number,
    dealer,
    hands,
    stock: deck,
    discard: [top],
    suit: suit(top),
    turn: first,
    drawn: 0,
    passes: 0,
    result: null,
  };
  s.phase = 'playing';
  log(s, { type: 'roundStarted', round: number, dealer, top: { ...top } });
}

function finishRound(s: State, finisher: PlayerId | null): void {
  const { round } = s;
  const added: Record<PlayerId, number> = {};
  for (const p of s.players) {
    added[p.id] = handPenalty(round.hands[p.id]);
    p.score += added[p.id];
  }
  round.turn = null;
  const result: RoundResult = {
    finisher,
    added,
    scores: Object.fromEntries(s.players.map((p) => [p.id, p.score])),
    hands: structuredClone(round.hands),
  };
  round.result = result;
  log(s, { type: 'roundOver', result: structuredClone(result) });

  if (s.players.some((p) => p.score >= s.rules.endScore)) {
    const low = Math.min(...s.players.map((p) => p.score));
    const best = s.players.filter((p) => p.score === low);
    s.winner = best.length === 1 ? best[0].id : null;
    s.phase = 'gameOver';
    log(s, { type: 'gameOver', winner: s.winner });
  } else {
    s.phase = 'roundOver';
  }
}
