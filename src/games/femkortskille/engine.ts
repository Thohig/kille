// Femkortskille (Knackkille). Rena funktioner: applyAction klonar statet,
// kastar vid otillåtna drag och returnerar ett nytt state.

import { createDeck, type Card } from '../../engine/cards';
import { randomInt, seedFrom, shuffle } from '../../engine/rng';
import type { Phase } from '../types';
import type {
  Action,
  CompletedTrick,
  DealResult,
  Decision,
  GameEvent,
  LegalAction,
  PlayerId,
  PlayerSetup,
  PlayerState,
  Rules,
  State,
  TrickCard,
  View,
} from './types';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 8;
export const HAND_SIZE = 3;
export const EXTRA_CARDS = 2;
export const TRICKS = HAND_SIZE + EXTRA_CARDS;
const LOG_LIMIT = 100;
const VIEW_LOG_LIMIT = 50;

export const DEFAULT_RULES: Rules = {
  startingChips: 20,
  ante: 1,
  noKnockers: 'potStays', // BEKRÄFTA
  singleKnocker: 'winsPot', // BEKRÄFTA
  loserPays: 'potAmount', // BEKRÄFTA
  loserPaymentsTo: 'winner', // BEKRÄFTA
};

export class FemkortError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FemkortError';
  }
}

export function withDefaults(partial: Partial<Rules> = {}): Rules {
  return { ...DEFAULT_RULES, ...partial };
}

// ── Skapa parti ──────────────────────────────────────────────────────

export function createGame(
  players: PlayerSetup[],
  rules?: Partial<Rules>,
  seed: number | string = Date.now(),
): State {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new FemkortError(`Femkortskille spelas av ${MIN_PLAYERS}–${MAX_PLAYERS} spelare.`);
  }
  if (new Set(players.map((p) => p.id)).size !== players.length) {
    throw new FemkortError('Spelar-id måste vara unika.');
  }
  const full = withDefaults(rules);
  if (!Number.isInteger(full.startingChips) || full.startingChips < 1) {
    throw new FemkortError('Antal marker måste vara minst 1.');
  }
  if (!Number.isInteger(full.ante) || full.ante < 1) {
    throw new FemkortError('Insatsen måste vara minst 1.');
  }

  const initialSeed = typeof seed === 'number' ? seed | 0 : seedFrom(seed);
  let rng = initialSeed;
  let dealerIndex: number;
  [dealerIndex, rng] = randomInt(rng, players.length);

  const state: State = {
    players: players.map((p) => ({ id: p.id, name: p.name, chips: full.startingChips, out: false })),
    rules: full,
    seed: initialSeed,
    rng,
    phase: 'playing',
    pot: 0,
    round: undefined as never,
    winner: null,
    log: [],
  };
  startDeal(state, players[dealerIndex].id, 1);
  return state;
}

// ── Frågor ───────────────────────────────────────────────────────────

export function phaseOf(state: State): Phase {
  return state.phase;
}

export function currentPlayer(state: State): PlayerId | null {
  if (state.phase !== 'playing') return null;
  const r = state.round;
  if (r.stage === 'decide') return r.decideQueue[r.decideIndex] ?? null;
  if (r.stage === 'tricks') return r.trickTurn;
  return null;
}

/** Rangen på det kort som just nu vinner sticket (-1 om sticket är tomt). */
export function winningRank(trick: readonly TrickCard[]): number {
  let best = -1;
  for (const t of trick) if (t.card.rank >= best) best = t.card.rank;
  return best;
}

/** Vem som vinner sticket: högst rang, vid lika vinner det senare kortet. */
export function trickWinner(trick: readonly TrickCard[]): PlayerId {
  let best = trick[0];
  for (const t of trick) if (t.card.rank >= best.card.rank) best = t;
  return best.player;
}

/** Kort som får spelas: måste gå över (rang ≥ vinnande kort) om möjligt. */
export function playableCards(hand: readonly Card[], trick: readonly TrickCard[]): Card[] {
  if (trick.length === 0) return hand.slice();
  const w = winningRank(trick);
  const heading = hand.filter((c) => c.rank >= w);
  return heading.length > 0 ? heading : hand.slice();
}

export function legalActions(state: State, player: PlayerId): Action[] {
  if (currentPlayer(state) !== player) return [];
  const r = state.round;
  if (r.stage === 'decide') {
    const out: Action[] = [
      { type: 'knock', player },
      { type: 'pass', player },
    ];
    const someoneKnocked = Object.values(r.decisions).includes('knock');
    if (!r.secondCircle && !someoneKnocked) out.push({ type: 'check', player });
    return out;
  }
  return playableCards(r.hands[player], r.trick).map((c) => ({ type: 'play', player, card: c.id }));
}

// ── Utföra drag ──────────────────────────────────────────────────────

export function applyAction(state: State, action: Action | { type: 'nextRound' }): State {
  const s = structuredClone(state);

  if (action.type === 'nextRound') {
    if (s.phase !== 'roundOver') throw new FemkortError('Given är inte slut.');
    startDeal(s, nextWithChipsAfter(s, s.round.dealer), s.round.number + 1);
    return s;
  }

  const legal = legalActions(s, action.player);
  const ok = legal.some(
    (a) => a.type === action.type && (a.type !== 'play' || (action.type === 'play' && a.card === action.card)),
  );
  if (!ok) {
    if (currentPlayer(s) !== action.player) throw new FemkortError('Det är inte din tur.');
    if (action.type === 'check') throw new FemkortError('Du kan inte vänta när någon redan har knackat.');
    if (action.type === 'play') {
      const has = s.round.hands[action.player]?.some((c) => c.id === action.card);
      throw new FemkortError(has ? 'Du måste gå över om du kan.' : 'Du har inte det kortet.');
    }
    throw new FemkortError('Det draget är inte tillåtet nu.');
  }

  if (action.type === 'play') playCard(s, action.player, action.card);
  else decide(s, action.player, action.type);
  return s;
}

// ── Vy för en spelare ────────────────────────────────────────────────

export function viewFor(state: State, player: PlayerId): View {
  const r = state.round;
  const isPlayer = state.players.some((p) => p.id === player);
  const hand = isPlayer ? (r.hands[player] ?? []).map((c) => ({ ...c })) : [];
  hand.sort((a, b) => b.rank - a.rank || b.id - a.id);
  return {
    you: player,
    phase: state.phase,
    currentPlayer: currentPlayer(state),
    winner: state.winner,
    stage: r.stage,
    dealer: r.dealer,
    eldest: r.eldest,
    roundNumber: r.number,
    pot: state.pot,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      chips: p.chips,
      out: p.out,
      isDealer: p.id === r.dealer,
      decision: r.decisions[p.id] ?? null,
      cardCount: r.hands[p.id]?.length ?? 0,
      tricksWon: r.tricksWon[p.id] ?? 0,
    })),
    hand,
    trick: structuredClone(r.trick),
    lastTrick: structuredClone(r.lastTrick),
    trickNumber: r.trickNumber,
    legalActions: isPlayer ? legalActions(state, player).map(stripPlayer) : [],
    result: state.phase === 'playing' ? null : structuredClone(r.result),
    rules: structuredClone(state.rules),
    log: structuredClone(state.log.slice(-VIEW_LOG_LIMIT)),
  };
}

function stripPlayer(a: Action): LegalAction {
  return a.type === 'play' ? { type: 'play', card: a.card } : { type: a.type };
}

// ── Internt ──────────────────────────────────────────────────────────

function log(s: State, event: GameEvent): void {
  s.log.push(event);
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

function seatOf(s: State, id: PlayerId): number {
  const i = s.players.findIndex((p) => p.id === id);
  if (i < 0) throw new FemkortError(`Okänd spelare: ${id}`);
  return i;
}

function playerById(s: State, id: PlayerId): PlayerState {
  return s.players[seatOf(s, id)];
}

function nextWithChipsAfter(s: State, id: PlayerId): PlayerId {
  const n = s.players.length;
  const start = seatOf(s, id);
  for (let k = 1; k <= n; k++) {
    const p = s.players[(start + k) % n];
    if (p.chips > 0) return p.id;
  }
  throw new FemkortError('Inga spelare kvar.');
}

function startDeal(s: State, dealer: PlayerId, number: number): void {
  const n = s.players.length;
  const dealerSeat = seatOf(s, dealer);
  const order: PlayerId[] = [];
  for (let k = 1; k <= n; k++) {
    const p = s.players[(dealerSeat + k) % n];
    if (p.chips > 0) order.push(p.id);
  }

  for (const id of order) {
    const p = playerById(s, id);
    const paid = Math.min(s.rules.ante, p.chips);
    p.chips -= paid;
    s.pot += paid;
  }

  let deck: Card[];
  [deck, s.rng] = shuffle(createDeck('kille'), s.rng);
  const hands: Record<PlayerId, Card[]> = {};
  const decisions: Record<PlayerId, Decision | null> = {};
  const tricksWon: Record<PlayerId, number> = {};
  for (const p of s.players) {
    hands[p.id] = [];
    decisions[p.id] = null;
    tricksWon[p.id] = 0;
  }
  for (let c = 0; c < HAND_SIZE; c++) for (const id of order) hands[id].push(deck.shift()!);

  s.round = {
    number,
    dealer,
    eldest: order[0],
    stage: 'decide',
    order,
    decisions,
    decideQueue: order.slice(),
    decideIndex: 0,
    secondCircle: false,
    hands,
    deck,
    knockers: [],
    trick: [],
    trickTurn: null,
    trickNumber: 0,
    lastTrick: null,
    tricksWon,
    result: null,
  };
  s.phase = 'playing';
  log(s, { type: 'dealStarted', round: number, dealer, pot: s.pot });
}

function decide(s: State, player: PlayerId, decision: Decision): void {
  const r = s.round;
  r.decisions[player] = decision;
  log(s, { type: 'decision', player, decision });
  r.decideIndex++;
  if (r.decideIndex < r.decideQueue.length) return;

  const checkers = r.order.filter((id) => r.decisions[id] === 'check');
  if (!r.secondCircle && checkers.length > 0) {
    r.secondCircle = true;
    r.decideQueue = checkers;
    r.decideIndex = 0;
    return;
  }
  endDecisions(s);
}

function endDecisions(s: State): void {
  const r = s.round;
  r.knockers = r.order.filter((id) => r.decisions[id] === 'knock');
  if (r.knockers.length === 0) {
    resolve(s, { kind: 'void', winner: null });
    return;
  }
  if (r.knockers.length === 1) {
    resolve(s, { kind: 'single', winner: r.knockers[0] });
    return;
  }
  for (let c = 0; c < EXTRA_CARDS; c++) for (const id of r.knockers) r.hands[id].push(r.deck.shift()!);
  // De som inte knackade lägger ner sina kort.
  for (const id of r.order) if (!r.knockers.includes(id)) r.hands[id] = [];
  log(s, { type: 'extraCards', players: r.knockers.slice() });
  r.stage = 'tricks';
  r.trickNumber = 1;
  r.trickTurn = r.knockers[0];
}

function nextKnocker(s: State, id: PlayerId): PlayerId {
  const k = s.round.knockers;
  return k[(k.indexOf(id) + 1) % k.length];
}

function playCard(s: State, player: PlayerId, cardId: number): void {
  const r = s.round;
  const hand = r.hands[player];
  const i = hand.findIndex((c) => c.id === cardId);
  const card = hand.splice(i, 1)[0];
  r.trick.push({ player, card });
  log(s, { type: 'played', player, card: { ...card } });

  if (r.trick.length < r.knockers.length) {
    r.trickTurn = nextKnocker(s, player);
    return;
  }

  const winner = trickWinner(r.trick);
  const done: CompletedTrick = { number: r.trickNumber, cards: r.trick, winner };
  r.lastTrick = done;
  r.trick = [];
  r.tricksWon[winner]++;
  log(s, { type: 'trickWon', player: winner, trick: done.number });

  if (r.trickNumber >= TRICKS) {
    r.trickTurn = null;
    resolve(s, { kind: 'tricks', winner });
    return;
  }
  r.trickNumber++;
  r.trickTurn = winner;
}

function resolve(s: State, outcome: { kind: DealResult['kind']; winner: PlayerId | null }): void {
  const r = s.round;
  const pot = s.pot;
  const payments: DealResult['payments'] = [];
  let potWon = 0;

  if (outcome.winner !== null) {
    const w = playerById(s, outcome.winner);
    potWon = pot;
    w.chips += pot;
    s.pot = 0;
    if (outcome.kind === 'tricks') {
      for (const id of r.knockers) {
        if (id === outcome.winner) continue;
        const p = playerById(s, id);
        const amount = Math.min(pot, p.chips);
        p.chips -= amount;
        payments.push({ player: id, amount });
        if (s.rules.loserPaymentsTo === 'winner') w.chips += amount;
        else s.pot += amount;
      }
    }
  }

  const eliminated: PlayerId[] = [];
  for (const p of s.players) {
    if (!p.out && p.chips <= 0) {
      p.chips = 0;
      p.out = true;
      eliminated.push(p.id);
    }
  }

  const result: DealResult = {
    kind: outcome.kind,
    knockers: r.knockers.slice(),
    winner: outcome.winner,
    potWon,
    payments,
    potAfter: s.pot,
    eliminated,
  };
  r.result = result;
  r.stage = 'done';
  r.trickTurn = null;
  log(s, { type: 'dealResolved', result: structuredClone(result) });
  for (const id of eliminated) log(s, { type: 'eliminated', player: id });

  const left = s.players.filter((p) => p.chips > 0);
  if (left.length <= 1) {
    // Om ingen har marker kvar (bör inte hända) slutar partiet utan vinnare.
    s.winner = left.length === 1 ? left[0].id : null;
    if (s.winner !== null && s.pot > 0) {
      // Det som ligger kvar i potten går till vinnaren.
      playerById(s, s.winner).chips += s.pot;
      s.pot = 0;
    }
    s.phase = 'gameOver';
    log(s, { type: 'gameOver', winner: s.winner });
  } else {
    s.phase = 'roundOver';
  }
}
