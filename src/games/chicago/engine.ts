import { createFrenchDeck, suitOf, type Card, type FrenchKind, type Suit } from '../../engine/cards';
import { randomInt, seedFrom, shuffle } from '../../engine/rng';
import type { PlayerId, PlayerSetup } from '../../engine/types';
import type {
  Action,
  CompletedTrick,
  GameEvent,
  HandCategory,
  HostAction,
  RoundResult,
  Rules,
  Scoring,
  State,
  View,
  ViewAction,
} from './types';

// Chicago: 2–8 spelare, 5 kort var. Varje giv har tre byten där man får byta hur många kort
// man vill. Efter första och andra bytet får den med bäst pokerhand poäng. Efter tredje bytet
// spelas fem stick: den som tar sista sticket får 5 poäng, och sedan får den med bäst
// pokerhand poäng igen. Den som ropar Chicago och tar alla fem stick får 15 (annars −15).
// Först till 52 poäng vinner.

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const HAND_SIZE = 5;
export const LAST_TRICK_POINTS = 5;
export const CHICAGO_POINTS = 15;
export const LOCK_SCORE = 46;
const LOG_LIMIT = 120;
const VIEW_LOG_LIMIT = 50;

export const DEFAULT_RULES: Rules = {
  targetScore: 52,
  chicago: true,
  lockAt46: true,
};

export class ChicagoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ChicagoError';
  }
}

export function withDefaults(partial?: Partial<Rules>): Rules {
  const r = { ...DEFAULT_RULES, ...(partial ?? {}) };
  return {
    targetScore: Number.isInteger(r.targetScore) ? Math.max(12, Math.min(200, r.targetScore)) : DEFAULT_RULES.targetScore,
    chicago: r.chicago !== false,
    lockAt46: r.lockAt46 !== false,
  };
}

export const suit = (c: Card): Suit => suitOf(c.kind as FrenchKind);

// ── Pokerhänder ──────────────────────────────────────────────────────

export const CATEGORY_ORDER: HandCategory[] = ['high', 'pair', 'twoPair', 'trips', 'straight', 'flush', 'fullHouse', 'quads', 'straightFlush', 'royal'];

export const HAND_POINTS: Record<HandCategory, number> = {
  high: 0,
  pair: 1,
  twoPair: 2,
  trips: 3,
  straight: 4,
  flush: 5,
  fullHouse: 6,
  quads: 7,
  straightFlush: 8,
  royal: 52,
};

export interface HandValue {
  category: HandCategory;
  /** Jämförs element för element: kategorin först, sedan valörerna i den ordning de räknas. */
  key: number[];
}

/** Värderar en hand med fem kort. Ess kan vara lägst i stegen ess–5. */
export function evaluate(cards: Card[]): HandValue {
  const ranks = cards.map((c) => c.rank).sort((a, b) => b - a);
  const counts = new Map<number, number>();
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1);
  // Valörerna ordnade efter hur många det finns av dem, sedan efter valör.
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const byGroup = groups.map(([r]) => r);
  const flush = cards.length === 5 && cards.every((c) => suit(c) === suit(cards[0]));
  let straightHigh = 0;
  if (counts.size === 5) {
    if (ranks[0] - ranks[4] === 4) straightHigh = ranks[0];
    else if (ranks.join() === '14,5,4,3,2') straightHigh = 5;
  }
  const value = (category: HandCategory, rest: number[]): HandValue => ({ category, key: [CATEGORY_ORDER.indexOf(category), ...rest] });
  if (straightHigh && flush) return value(straightHigh === 14 ? 'royal' : 'straightFlush', [straightHigh]);
  if (groups[0][1] === 4) return value('quads', byGroup);
  if (groups[0][1] === 3 && groups[1]?.[1] === 2) return value('fullHouse', byGroup);
  if (flush) return value('flush', ranks);
  if (straightHigh) return value('straight', [straightHigh]);
  if (groups[0][1] === 3) return value('trips', byGroup);
  if (groups[0][1] === 2 && groups[1]?.[1] === 2) return value('twoPair', byGroup);
  if (groups[0][1] === 2) return value('pair', byGroup);
  return value('high', ranks);
}

export function compareHands(a: HandValue, b: HandValue): number {
  for (let i = 0; i < Math.max(a.key.length, b.key.length); i++) {
    const d = (a.key[i] ?? 0) - (b.key[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** Vem som har bäst hand, eller null om ingen har par eller bättre eller om de bästa är lika. */
export function bestHand(hands: Record<PlayerId, Card[]>): { player: PlayerId | null; category: HandCategory } {
  let best: { player: PlayerId; value: HandValue } | null = null;
  let tied = false;
  for (const [player, cards] of Object.entries(hands)) {
    if (cards.length !== HAND_SIZE) continue;
    const value = evaluate(cards);
    const d = best ? compareHands(value, best.value) : 1;
    if (d > 0) {
      best = { player, value };
      tied = false;
    } else if (d === 0) {
      tied = true;
    }
  }
  if (!best) return { player: null, category: 'high' };
  if (tied || best.value.category === 'high') return { player: null, category: best.value.category };
  return { player: best.player, category: best.value.category };
}

// ── Skapa parti ──────────────────────────────────────────────────────

export function createGame(players: PlayerSetup[], rules?: Partial<Rules>, seed: number | string = Date.now()): State {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) throw new ChicagoError('Chicago spelas av 2–8 spelare.');
  if (new Set(players.map((p) => p.id)).size !== players.length) throw new ChicagoError('Spelar-id måste vara unika.');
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
  if (i < 0) throw new ChicagoError(`Okänd spelare: ${id}`);
  return i;
}

export function playerAfter(s: State, id: PlayerId, steps = 1): PlayerId {
  const n = s.players.length;
  return s.players[(((seatOf(s, id) + steps) % n) + n) % n].id;
}

export function currentPlayer(s: State): PlayerId | null {
  return s.phase === 'playing' ? s.round.turn : null;
}

export function isLocked(s: State, id: PlayerId): boolean {
  return s.rules.lockAt46 && (s.players[seatOf(s, id)]?.score ?? 0) >= LOCK_SCORE;
}

/** Hur många kort som finns att byta till: leken och korten som redan lagts bort. */
export function available(s: State): number {
  return s.round.stock.length + s.round.discards.length;
}

export function maxExchange(s: State, player: PlayerId): number {
  return Math.min(HAND_SIZE, s.round.hands[player]?.length ?? 0, available(s));
}

export function playableCards(s: State, player: PlayerId): Card[] {
  const { round } = s;
  if (s.phase !== 'playing' || round.stage !== 'play' || round.turn !== player) return [];
  const hand = round.hands[player] ?? [];
  if (round.trick.length === 0) return hand;
  const led = suit(round.trick[0].card);
  const follow = hand.filter((c) => suit(c) === led);
  return follow.length ? follow : hand;
}

/** Alla delmängder av id:n med högst `max` element, var och en i stigande ordning. */
function subsets(ids: number[], max: number): number[][] {
  const out: number[][] = [];
  for (let mask = 0; mask < 1 << ids.length; mask++) {
    const pick = ids.filter((_, i) => mask & (1 << i));
    if (pick.length <= max) out.push(pick);
  }
  return out;
}

export function legalActions(s: State, player: PlayerId): Action[] {
  const { round } = s;
  if (s.phase !== 'playing' || round.turn !== player) return [];
  if (round.stage === 'exchange') {
    const ids = round.hands[player].map((c) => c.id).sort((a, b) => a - b);
    return subsets(ids, maxExchange(s, player)).map((cards) => ({ type: 'exchange', player, cards }));
  }
  if (round.stage === 'chicago') return [{ type: 'chicago', player }, { type: 'noChicago', player }];
  return playableCards(s, player).map((c) => ({ type: 'play', player, card: c.id }));
}

export function trickWinner(plays: { player: PlayerId; card: Card }[]): PlayerId {
  const led = suit(plays[0].card);
  let best = plays[0];
  for (const p of plays) if (suit(p.card) === led && p.card.rank > best.card.rank) best = p;
  return best.player;
}

// ── Utföra drag ──────────────────────────────────────────────────────

export function applyAction(state: State, action: Action | HostAction): State {
  const s = structuredClone(state);
  if (action.type === 'nextRound') {
    if (s.phase !== 'roundOver') throw new ChicagoError('Given är inte slut.');
    startRound(s, playerAfter(s, s.round.dealer), s.round.number + 1);
    return s;
  }
  if (s.phase !== 'playing') throw new ChicagoError('Det går inte att spela nu.');
  if (s.round.turn !== action.player) throw new ChicagoError('Det är inte din tur.');
  switch (action.type) {
    case 'exchange':
      return applyExchange(s, action.player, action.cards);
    case 'chicago':
    case 'noChicago':
      return applyChicago(s, action.player, action.type === 'chicago');
    case 'play':
      return applyPlay(s, action.player, action.card);
  }
  throw new ChicagoError('Okänt drag.');
}

function applyExchange(s: State, player: PlayerId, cards: number[]): State {
  const { round } = s;
  if (round.stage !== 'exchange') throw new ChicagoError('Det är inte dags att byta.');
  if (!Array.isArray(cards) || new Set(cards).size !== cards.length) throw new ChicagoError('Ogiltiga kort.');
  if (cards.length > maxExchange(s, player)) throw new ChicagoError('Du kan inte byta så många kort.');
  const hand = round.hands[player];
  if (!cards.every((id) => hand.some((c) => c.id === id))) throw new ChicagoError('Du har inte de korten.');
  if (round.stock.length < cards.length) {
    let more: Card[];
    [more, s.rng] = shuffle(round.discards, s.rng);
    round.stock = [...more, ...round.stock];
    round.discards = [];
  }
  const away = hand.filter((c) => cards.includes(c.id));
  const drawn = cards.length ? round.stock.splice(round.stock.length - cards.length) : [];
  round.hands[player] = [...hand.filter((c) => !cards.includes(c.id)), ...drawn];
  round.discards.push(...away);
  round.exchanged[player] = cards.length;
  log(s, { type: 'exchanged', player, count: cards.length });
  advanceExchange(s, player);
  return s;
}

function applyChicago(s: State, player: PlayerId, call: boolean): State {
  const { round } = s;
  if (round.stage !== 'chicago') throw new ChicagoError('Det är inte dags att ropa Chicago.');
  if (call) {
    round.chicagoBy = player;
    log(s, { type: 'chicago', player });
    startPlay(s, player);
    return s;
  }
  const next = playerAfter(s, player);
  if (next === playerAfter(s, round.dealer)) startPlay(s, next);
  else round.turn = next;
  return s;
}

function applyPlay(s: State, player: PlayerId, cardId: number): State {
  const { round } = s;
  if (round.stage !== 'play') throw new ChicagoError('Stickspelet har inte börjat.');
  const hand = round.hands[player];
  const idx = hand.findIndex((c) => c.id === cardId);
  if (idx < 0) throw new ChicagoError('Du har inte det kortet.');
  if (!playableCards(s, player).some((c) => c.id === cardId)) throw new ChicagoError('Du måste bekänna färg om du kan.');
  const [card] = hand.splice(idx, 1);
  round.trick.push({ player, card });
  log(s, { type: 'played', player, card: { ...card } });
  if (round.trick.length < s.players.length) {
    round.turn = playerAfter(s, player);
    return s;
  }
  const winner = trickWinner(round.trick);
  round.lastTrick = { plays: round.trick, winner, trickNumber: round.trickNumber } satisfies CompletedTrick;
  round.tricksWon[winner]++;
  log(s, { type: 'trickWon', player: winner, trickNumber: round.trickNumber });
  round.trick = [];
  if (round.trickNumber === HAND_SIZE) {
    finishPlay(s, winner);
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

/** Det spelaren får se: sin egen hand, aldrig andras förrän stickspelet är slut. */
export function viewFor(s: State, player: PlayerId): View {
  const { round } = s;
  const isPlayer = s.players.some((p) => p.id === player);
  const mine = isPlayer && round.turn === player && s.phase === 'playing';
  let legal: ViewAction[] = [];
  if (mine && round.stage === 'exchange') legal = [{ type: 'exchange', max: maxExchange(s, player) }];
  else if (mine) legal = legalActions(s, player).map(({ player: _p, ...a }) => a as ViewAction);
  const hand = isPlayer ? round.hands[player] ?? [] : [];
  return {
    you: player,
    phase: s.phase,
    currentPlayer: currentPlayer(s),
    winner: s.winner,
    dealer: round.dealer,
    roundNumber: round.number,
    stage: round.stage,
    exchange: round.exchange,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      cardCount: round.hands[p.id]?.length ?? 0,
      isDealer: p.id === round.dealer,
      tricksWon: round.tricksWon[p.id] ?? 0,
      exchanged: round.exchanged[p.id] ?? null,
      locked: isLocked(s, p.id),
    })),
    hand: sortHand(hand).map((c) => ({ ...c })),
    handCategory: hand.length === HAND_SIZE ? evaluate(hand).category : null,
    chicagoBy: round.chicagoBy,
    trick: structuredClone(round.trick),
    lastTrick: structuredClone(round.lastTrick),
    trickNumber: round.trickNumber,
    ledSuit: round.trick.length ? suit(round.trick[0].card) : null,
    scorings: structuredClone(round.scorings),
    legalActions: legal,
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
  let deck: Card[];
  [deck, s.rng] = shuffle(createFrenchDeck(), s.rng);
  const hands: Record<PlayerId, Card[]> = {};
  const zero: Record<PlayerId, number> = {};
  const exchanged: Record<PlayerId, number | null> = {};
  for (const p of s.players) {
    hands[p.id] = [];
    zero[p.id] = 0;
    exchanged[p.id] = null;
  }
  let seat = playerAfter(s, dealer);
  for (let i = 0; i < HAND_SIZE * s.players.length; i++) {
    hands[seat].push(deck.pop()!);
    seat = playerAfter(s, seat);
  }
  const first = playerAfter(s, dealer);
  s.round = {
    number,
    dealer,
    stage: 'exchange',
    exchange: 1,
    hands,
    stock: deck,
    discards: [],
    exchanged,
    turn: first,
    chicagoBy: null,
    playHands: {},
    trickNumber: 1,
    trick: [],
    leader: first,
    tricksWon: { ...zero },
    lastTrick: null,
    scorings: [],
    result: null,
  };
  s.phase = 'playing';
  log(s, { type: 'roundStarted', round: number, dealer });
  skipLocked(s);
}

/** Går vidare efter ett byte: nästa spelare, eller pokerpoäng och nästa byte. */
function advanceExchange(s: State, player: PlayerId): void {
  const next = playerAfter(s, player);
  if (next !== playerAfter(s, s.round.dealer)) {
    s.round.turn = next;
    skipLocked(s);
    return;
  }
  finishExchange(s);
}

/** Den som inte får byta hoppar över sin tur. */
function skipLocked(s: State): void {
  const { round } = s;
  while (s.phase === 'playing' && round.stage === 'exchange' && round.turn && isLocked(s, round.turn)) {
    const p = round.turn;
    round.exchanged[p] = 0;
    log(s, { type: 'locked', player: p });
    const next = playerAfter(s, p);
    if (next === playerAfter(s, round.dealer)) {
      finishExchange(s);
      return;
    }
    round.turn = next;
  }
}

function finishExchange(s: State): void {
  const { round } = s;
  if (round.exchange < 3) {
    if (scorePoker(s, round.exchange as 1 | 2, round.hands)) return;
    round.exchange = (round.exchange + 1) as 2 | 3;
    for (const p of s.players) round.exchanged[p.id] = null;
    round.turn = playerAfter(s, round.dealer);
    skipLocked(s);
    return;
  }
  if (s.rules.chicago) {
    round.stage = 'chicago';
    round.turn = playerAfter(s, round.dealer);
  } else {
    startPlay(s, playerAfter(s, round.dealer));
  }
}

function startPlay(s: State, leader: PlayerId): void {
  const { round } = s;
  round.stage = 'play';
  round.playHands = structuredClone(round.hands);
  round.leader = leader;
  round.turn = leader;
}

/** Ger pokerpoäng. Returnerar true om partiet tog slut. */
function scorePoker(s: State, after: 1 | 2 | 3, hands: Record<PlayerId, Card[]>): boolean {
  const best = bestHand(hands);
  const scoring: Scoring = { kind: 'poker', after, player: best.player, hand: best.category, points: best.player ? HAND_POINTS[best.category] : 0 };
  return addScoring(s, scoring);
}

function addScoring(s: State, scoring: Scoring): boolean {
  s.round.scorings.push(scoring);
  log(s, { type: 'scored', scoring: structuredClone(scoring) });
  if (scoring.player && scoring.points) s.players[seatOf(s, scoring.player)].score += scoring.points;
  if (!s.players.some((p) => p.score >= s.rules.targetScore)) return false;
  endRound(s, true);
  return true;
}

function finishPlay(s: State, lastWinner: PlayerId): void {
  const { round } = s;
  round.turn = null;
  if (round.chicagoBy) {
    const all = round.tricksWon[round.chicagoBy] === HAND_SIZE;
    if (addScoring(s, { kind: 'chicago', player: round.chicagoBy, points: all ? CHICAGO_POINTS : -CHICAGO_POINTS })) return;
  } else if (addScoring(s, { kind: 'lastTrick', player: lastWinner, points: LAST_TRICK_POINTS })) {
    return;
  }
  if (scorePoker(s, 3, round.playHands)) return;
  endRound(s, false);
}

function endRound(s: State, gameOver: boolean): void {
  const { round } = s;
  round.turn = null;
  const result: RoundResult = {
    scorings: structuredClone(round.scorings),
    scores: Object.fromEntries(s.players.map((p) => [p.id, p.score])),
    hands: round.stage === 'play' ? structuredClone(round.playHands) : {},
  };
  round.result = result;
  log(s, { type: 'roundOver', result: structuredClone(result) });
  if (gameOver) {
    const high = Math.max(...s.players.map((p) => p.score));
    const best = s.players.filter((p) => p.score === high);
    s.winner = best.length === 1 ? best[0].id : null;
    s.phase = 'gameOver';
    log(s, { type: 'gameOver', winner: s.winner });
  } else {
    s.phase = 'roundOver';
  }
}
