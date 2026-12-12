import { createFrenchDeck, suitOf, type Card, type FrenchKind, type Suit } from '../../engine/cards';
import { randomInt, seedFrom, shuffle } from '../../engine/rng';
import type { PlayerId, PlayerSetup } from '../../engine/types';
import type { Action, CompletedTrick, GameEvent, HostAction, RoundResult, Rules, State, View } from './types';

// Plump: 3–7 spelare. Före varje giv säger alla hur många stick de ska ta.
// Den som får precis sitt bud får 10 + budet (5 för noll), alla andra plumpar
// och får 0. Korten per spelare minskar med ett för varje giv.

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 7;
const LOG_LIMIT = 120;
const VIEW_LOG_LIMIT = 50;

export const DEFAULT_RULES: Rules = {
  startCards: 10,
  order: 'ner',
  noEvenBids: true,
  trump: false,
};

export class PlumpError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PlumpError';
  }
}

export function withDefaults(partial?: Partial<Rules>): Rules {
  const r = { ...DEFAULT_RULES, ...(partial ?? {}) };
  return {
    startCards: Number.isInteger(r.startCards) ? Math.max(1, Math.min(13, r.startCards)) : DEFAULT_RULES.startCards,
    order: r.order === 'nerUpp' ? 'nerUpp' : 'ner',
    noEvenBids: r.noEvenBids !== false,
    trump: r.trump === true,
  };
}

export const suit = (c: Card): Suit => suitOf(c.kind as FrenchKind);

/** Kort per spelare i varje giv, i ordning. */
export function roundSizes(rules: Rules, players: number): number[] {
  const max = Math.max(1, Math.min(rules.startCards, Math.floor(52 / players)));
  const down = Array.from({ length: max }, (_, i) => max - i);
  if (rules.order === 'ner') return down;
  return [...down, ...down.slice(0, -1).reverse()];
}

/** Poäng för en giv: 10 + bud om det stämmer (5 för noll stick), annars 0. */
export function scoreFor(bid: number, tricks: number): number {
  if (bid !== tricks) return 0;
  return bid === 0 ? 5 : 10 + bid;
}

// ── Skapa parti ──────────────────────────────────────────────────────

export function createGame(players: PlayerSetup[], rules?: Partial<Rules>, seed: number | string = Date.now()): State {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) throw new PlumpError('Plump spelas av 3–7 spelare.');
  if (new Set(players.map((p) => p.id)).size !== players.length) throw new PlumpError('Spelar-id måste vara unika.');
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
  if (i < 0) throw new PlumpError(`Okänd spelare: ${id}`);
  return i;
}

export function playerAfter(s: State, id: PlayerId, steps = 1): PlayerId {
  const n = s.players.length;
  return s.players[(((seatOf(s, id) + steps) % n) + n) % n].id;
}

export function currentPlayer(s: State): PlayerId | null {
  return s.phase === 'playing' ? s.round.turn : null;
}

/** Budet spelaren inte får lägga, eller null. Gäller bara den som bjuder sist. */
export function forbiddenBid(s: State, player: PlayerId): number | null {
  const { round } = s;
  if (!s.rules.noEvenBids || round.stage !== 'bid') return null;
  const others = s.players.filter((p) => p.id !== player);
  if (others.some((p) => round.bids[p.id] === null)) return null;
  const sum = others.reduce((n, p) => n + (round.bids[p.id] ?? 0), 0);
  const f = round.cards - sum;
  return f >= 0 ? f : null;
}

export function legalBids(s: State, player: PlayerId): number[] {
  const { round } = s;
  if (s.phase !== 'playing' || round.stage !== 'bid' || round.turn !== player) return [];
  const f = forbiddenBid(s, player);
  return Array.from({ length: round.cards + 1 }, (_, i) => i).filter((b) => b !== f);
}

/** Korten spelaren får lägga nu: samma färg som utspelet om man kan. */
export function playableCards(s: State, player: PlayerId): Card[] {
  const { round } = s;
  if (s.phase !== 'playing' || round.stage !== 'play' || round.turn !== player) return [];
  const hand = round.hands[player] ?? [];
  if (round.trick.length === 0) return hand;
  const led = suit(round.trick[0].card);
  const follow = hand.filter((c) => suit(c) === led);
  return follow.length ? follow : hand;
}

export function legalActions(s: State, player: PlayerId): Action[] {
  if (s.phase !== 'playing') return [];
  if (s.round.stage === 'bid') return legalBids(s, player).map((bid) => ({ type: 'bid', player, bid }));
  return playableCards(s, player).map((c) => ({ type: 'play', player, card: c.id }));
}

/** Högst trumf tar sticket, annars högst kort i utspelad färg. */
export function trickWinner(plays: { player: PlayerId; card: Card }[], trump: Suit | null): PlayerId {
  const led = suit(plays[0].card);
  let best = plays[0];
  const power = (c: Card) => (trump && suit(c) === trump ? 100 : suit(c) === led ? 0 : -100) + c.rank;
  for (const p of plays) if (power(p.card) > power(best.card)) best = p;
  return best.player;
}

// ── Utföra drag ──────────────────────────────────────────────────────

export function applyAction(state: State, action: Action | HostAction): State {
  const s = structuredClone(state);
  if (action.type === 'nextRound') {
    if (s.phase !== 'roundOver') throw new PlumpError('Given är inte slut.');
    startRound(s, playerAfter(s, s.round.dealer), s.round.number + 1);
    return s;
  }
  if (s.phase !== 'playing') throw new PlumpError('Det går inte att spela nu.');
  if (action.type === 'bid') return applyBid(s, action.player, action.bid);
  if (action.type === 'play') return applyPlay(s, action.player, action.card);
  throw new PlumpError('Okänt drag.');
}

function applyBid(s: State, player: PlayerId, bid: number): State {
  const { round } = s;
  if (round.stage !== 'bid') throw new PlumpError('Budgivningen är över.');
  if (round.turn !== player) throw new PlumpError('Det är inte din tur.');
  if (!Number.isInteger(bid) || bid < 0 || bid > round.cards) throw new PlumpError(`Budet ska vara 0–${round.cards}.`);
  if (bid === forbiddenBid(s, player)) throw new PlumpError(`Budet får inte gå jämnt ut, så du får inte bjuda ${bid}.`);
  round.bids[player] = bid;
  log(s, { type: 'bid', player, bid });
  if (s.players.every((p) => round.bids[p.id] !== null)) {
    round.stage = 'play';
    round.leader = playerAfter(s, round.dealer);
    round.turn = round.leader;
  } else {
    round.turn = playerAfter(s, player);
  }
  return s;
}

function applyPlay(s: State, player: PlayerId, cardId: number): State {
  const { round } = s;
  if (round.stage !== 'play') throw new PlumpError('Alla har inte bjudit än.');
  if (round.turn !== player) throw new PlumpError('Det är inte din tur.');
  const hand = round.hands[player];
  const idx = hand.findIndex((c) => c.id === cardId);
  if (idx < 0) throw new PlumpError('Du har inte det kortet.');
  if (!playableCards(s, player).some((c) => c.id === cardId)) throw new PlumpError('Du måste bekänna färg om du kan.');
  const [card] = hand.splice(idx, 1);
  round.trick.push({ player, card });
  round.played.push({ ...card });
  log(s, { type: 'played', player, card: { ...card } });

  if (round.trick.length < s.players.length) {
    round.turn = playerAfter(s, player);
    return s;
  }
  const winner = trickWinner(round.trick, round.trump);
  const done: CompletedTrick = { plays: round.trick, winner, trickNumber: round.trickNumber };
  round.lastTrick = done;
  round.tricksWon[winner]++;
  log(s, { type: 'trickWon', player: winner, trickNumber: round.trickNumber });
  round.trick = [];
  if (round.trickNumber === round.cards) {
    finishRound(s);
    return s;
  }
  round.trickNumber++;
  round.leader = winner;
  round.turn = winner;
  return s;
}

// ── Vy ───────────────────────────────────────────────────────────────

const SUIT_ORDER: Record<Suit, number> = { kl: 0, ru: 1, sp: 2, hj: 3 };

export function sortHand(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => SUIT_ORDER[suit(a)] - SUIT_ORDER[suit(b)] || a.rank - b.rank);
}

/** Det spelaren får se: sin egen hand, aldrig andras. */
export function viewFor(s: State, player: PlayerId): View {
  const { round } = s;
  const isPlayer = s.players.some((p) => p.id === player);
  const bidding = round.stage === 'bid' && s.phase === 'playing' && round.turn === player && isPlayer;
  return {
    you: player,
    phase: s.phase,
    currentPlayer: currentPlayer(s),
    winner: s.winner,
    dealer: round.dealer,
    roundNumber: round.number,
    roundsTotal: roundSizes(s.rules, s.players.length).length,
    stage: round.stage,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      bid: round.bids[p.id] ?? null,
      isDealer: p.id === round.dealer,
      cardCount: round.hands[p.id]?.length ?? 0,
      tricksWon: round.tricksWon[p.id] ?? 0,
      out: false,
    })),
    hand: isPlayer ? sortHand(round.hands[player] ?? []).map((c) => ({ ...c })) : [],
    trumpCard: round.trumpCard ? { ...round.trumpCard } : null,
    trump: round.trump,
    trick: structuredClone(round.trick),
    lastTrick: structuredClone(round.lastTrick),
    trickNumber: round.trickNumber,
    tricksTotal: round.cards,
    ledSuit: round.trick.length ? suit(round.trick[0].card) : null,
    played: structuredClone(round.played),
    forbiddenBid: bidding ? forbiddenBid(s, player) : null,
    legalActions: bidding
      ? legalBids(s, player).map((bid) => ({ type: 'bid' as const, bid }))
      : playableCards(s, player).map((c) => ({ type: 'play' as const, card: c.id })),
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

function startRound(s: State, dealer: PlayerId, number: number): void {
  const cards = roundSizes(s.rules, s.players.length)[number - 1];
  let deck: Card[];
  [deck, s.rng] = shuffle(createFrenchDeck(), s.rng);
  const hands: Record<PlayerId, Card[]> = {};
  const bids: Record<PlayerId, number | null> = {};
  const zero: Record<PlayerId, number> = {};
  for (const p of s.players) {
    hands[p.id] = [];
    bids[p.id] = null;
    zero[p.id] = 0;
  }
  let seat = playerAfter(s, dealer);
  const dealt = cards * s.players.length;
  for (let i = 0; i < dealt; i++) {
    hands[seat].push(deck[i]);
    seat = playerAfter(s, seat);
  }
  const trumpCard = s.rules.trump && dealt < deck.length ? deck[dealt] : null;
  const first = playerAfter(s, dealer);
  s.round = {
    number,
    cards,
    dealer,
    stage: 'bid',
    hands,
    bids,
    trumpCard,
    trump: trumpCard ? suit(trumpCard) : null,
    trickNumber: 1,
    trick: [],
    leader: first,
    turn: first,
    tricksWon: { ...zero },
    lastTrick: null,
    played: [],
    result: null,
  };
  s.phase = 'playing';
  log(s, { type: 'roundStarted', round: number, dealer, cards, trump: s.round.trump });
}

function finishRound(s: State): void {
  const { round } = s;
  const bids = Object.fromEntries(s.players.map((p) => [p.id, round.bids[p.id] ?? 0]));
  const added: Record<PlayerId, number> = {};
  for (const p of s.players) {
    added[p.id] = scoreFor(bids[p.id], round.tricksWon[p.id]);
    p.score += added[p.id];
  }
  round.turn = null;
  const result: RoundResult = {
    bids,
    tricks: { ...round.tricksWon },
    added,
    scores: Object.fromEntries(s.players.map((p) => [p.id, p.score])),
  };
  round.result = result;
  log(s, { type: 'roundOver', result: structuredClone(result) });

  if (round.number >= roundSizes(s.rules, s.players.length).length) {
    const high = Math.max(...s.players.map((p) => p.score));
    const best = s.players.filter((p) => p.score === high);
    s.winner = best.length === 1 ? best[0].id : null;
    s.phase = 'gameOver';
    log(s, { type: 'gameOver', winner: s.winner });
  } else {
    s.phase = 'roundOver';
  }
}
