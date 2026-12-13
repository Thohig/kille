import { createDeck, sortKey, type Card } from './cards';
import { randomInt, seedFrom, shuffle } from './rng';
import { withDefaults, type Rules } from './rules';
import {
  PUBLIC,
  type Action,
  type GameEvent,
  type GameState,
  type PlayerAction,
  type PlayerId,
  type PlayerSetup,
  type PlayerState,
  type PlayerView,
  type RoundResult,
} from './types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 10;
const LOG_LIMIT = 200;
const VIEW_LOG_LIMIT = 50;

export class KilleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KilleError';
  }
}

// ── Skapa parti ──────────────────────────────────────────────────────

export function createGame(
  players: PlayerSetup[],
  rules?: Partial<Rules>,
  seed: number | string = Date.now(),
): GameState {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new KilleError(`Kille spelas av ${MIN_PLAYERS}–${MAX_PLAYERS} spelare.`);
  }
  if (new Set(players.map((p) => p.id)).size !== players.length) {
    throw new KilleError('Spelar-id måste vara unika.');
  }
  if (players.some((p) => p.id === PUBLIC)) {
    throw new KilleError(`Spelar-id får inte vara "${PUBLIC}".`);
  }
  const fullRules = withDefaults(rules);
  if (!Number.isInteger(fullRules.startingLives) || fullRules.startingLives < 1) {
    throw new KilleError('Antal liv måste vara minst 1.');
  }

  const initialSeed = typeof seed === 'number' ? seed | 0 : seedFrom(seed);
  let rng = initialSeed;
  let dealerIndex: number;
  [dealerIndex, rng] = randomInt(rng, players.length);

  const state: GameState = {
    players: players.map((p) => ({ id: p.id, name: p.name, lives: fullRules.startingLives })),
    rules: fullRules,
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

/** Spelar upp ett parti från början. Användbart för felsökning och tester. */
export function replay(
  players: PlayerSetup[],
  rules: Partial<Rules> | undefined,
  seed: number | string,
  actions: Action[],
): GameState {
  return actions.reduce(applyAction, createGame(players, rules, seed));
}

// ── Frågor ───────────────────────────────────────────────────────────

export function isAlive(p: PlayerState): boolean {
  return p.lives > 0;
}

export function currentPlayer(state: GameState): PlayerId | null {
  if (state.phase !== 'playing') return null;
  return state.round.order[state.round.turnIndex] ?? null;
}

/** Vem spelaren skulle byta med: grannen till vänster, leken (given) eller ingen. */
export function swapTargetFor(state: GameState, player: PlayerId): PlayerId | 'deck' | null {
  const { round } = state;
  if (round.hands[player] == null) return null;
  if (player === round.dealer) return round.deck.length > 0 ? 'deck' : null;
  return leftNeighbor(state, player, player);
}

export function legalActions(state: GameState, player: PlayerId): PlayerAction[] {
  if (currentPlayer(state) !== player) return [];
  const actions: PlayerAction[] = [{ type: 'keep', player }];
  if (swapTargetFor(state, player) !== null) actions.push({ type: 'swap', player });
  return actions;
}

// ── Utföra drag ──────────────────────────────────────────────────────

export function applyAction(state: GameState, action: Action): GameState {
  const s = structuredClone(state);

  if (action.type === 'nextRound') {
    if (s.phase !== 'roundOver') throw new KilleError('Rundan är inte slut.');
    startRound(s, nextAliveAfter(s, s.round.dealer), s.round.number + 1);
    return s;
  }

  if (!legalActions(s, action.player).some((a) => a.type === action.type)) {
    throw new KilleError('Det draget är inte tillåtet nu.');
  }

  if (action.type === 'keep') {
    log(s, { type: 'kept', player: action.player });
  } else {
    const target = swapTargetFor(s, action.player)!;
    if (target === 'deck') swapWithDeck(s, action.player);
    else resolveSwap(s, action.player, target, new Set([action.player]));
  }

  if (s.phase === 'playing') advanceTurn(s);
  return s;
}

// ── Vy för en spelare ────────────────────────────────────────────────

/**
 * Det spelaren får se. Innehåller aldrig andras kort utom de spelaren
 * själv känner till (via byte eller öppen reaktion) och visningens resultat.
 * Okänt id ger en åskådarvy med bara allmän information.
 */
export function viewFor(state: GameState, player: PlayerId): PlayerView {
  const { round } = state;
  const isPlayer = state.players.some((p) => p.id === player);
  const knowledge = round.knowledge[isPlayer ? player : PUBLIC] ?? {};

  const pick = (k: Record<PlayerId, Card>) => {
    const out: Record<PlayerId, Card> = {};
    for (const [id, card] of Object.entries(k)) {
      if (id !== player && round.hands[id] != null) out[id] = { ...card };
    }
    return out;
  };

  const yourCard = isPlayer ? round.hands[player] ?? null : null;
  return {
    you: player,
    phase: state.phase,
    roundNumber: round.number,
    dealer: round.dealer,
    currentPlayer: currentPlayer(state),
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      lives: p.lives,
      eliminated: !isAlive(p),
      isDealer: p.id === round.dealer,
      hasCard: round.hands[p.id] != null,
    })),
    yourCard: yourCard ? { ...yourCard } : null,
    known: pick(knowledge),
    publicKnown: pick(round.knowledge[PUBLIC]),
    swapTarget: isPlayer && state.phase === 'playing' ? swapTargetFor(state, player) : null,
    legalActions: legalActions(state, player).map((a) => a.type),
    deckCount: round.deck.length,
    result: state.phase === 'playing' ? null : structuredClone(round.result),
    winner: state.winner,
    rules: structuredClone(state.rules),
    log: structuredClone(state.log.slice(-VIEW_LOG_LIMIT)),
  };
}

// ── Internt ──────────────────────────────────────────────────────────

function log(s: GameState, event: GameEvent): void {
  s.log.push(event);
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

function seatOf(s: GameState, id: PlayerId): number {
  const i = s.players.findIndex((p) => p.id === id);
  if (i < 0) throw new KilleError(`Okänd spelare: ${id}`);
  return i;
}

function playerById(s: GameState, id: PlayerId): PlayerState {
  return s.players[seatOf(s, id)];
}

function nextAliveAfter(s: GameState, id: PlayerId): PlayerId {
  const n = s.players.length;
  const start = seatOf(s, id);
  for (let k = 1; k <= n; k++) {
    const p = s.players[(start + k) % n];
    if (isAlive(p)) return p.id;
  }
  throw new KilleError('Inga spelare kvar.');
}

/** Närmaste spelare till vänster (nästa plats) som har ett kort. */
function leftNeighbor(s: GameState, from: PlayerId, exclude: PlayerId): PlayerId | null {
  const n = s.players.length;
  const start = seatOf(s, from);
  for (let k = 1; k < n; k++) {
    const p = s.players[(start + k) % n];
    if (p.id !== exclude && p.id !== from && s.round.hands[p.id] != null) return p.id;
  }
  return null;
}

function startRound(s: GameState, dealer: PlayerId, number: number): void {
  let deck: Card[];
  [deck, s.rng] = shuffle(createDeck(s.rules.deck), s.rng);

  const hands: Record<PlayerId, Card | null> = {};
  for (const p of s.players) {
    hands[p.id] = isAlive(p) || s.rules.swapWithEliminated ? deck.shift()! : null;
  }

  const n = s.players.length;
  const dealerSeat = seatOf(s, dealer);
  const order: PlayerId[] = [];
  for (let k = 1; k <= n; k++) {
    const p = s.players[(dealerSeat + k) % n];
    if (isAlive(p)) order.push(p.id);
  }

  const knowledge: GameState['round']['knowledge'] = { [PUBLIC]: {} };
  for (const p of s.players) knowledge[p.id] = {};

  s.round = {
    number,
    dealer,
    hands,
    deck,
    discard: [],
    order,
    turnIndex: 0,
    eliminatedDuringRound: [],
    swaps: [],
    knowledge,
    result: null,
  };
  s.phase = 'playing';
  log(s, { type: 'roundStarted', round: number, dealer });
  for (const p of s.players) {
    const card = hands[p.id];
    if (card && s.rules.revealOnDeal.includes(card.kind)) {
      reveal(s, p.id, card);
      log(s, { type: 'revealedOnDeal', player: p.id, card: { ...card } });
    }
  }
}

function advanceTurn(s: GameState): void {
  const { round } = s;
  round.turnIndex++;
  while (
    round.turnIndex < round.order.length &&
    !isAlive(playerById(s, round.order[round.turnIndex]))
  ) {
    round.turnIndex++;
  }
  if (round.turnIndex >= round.order.length) showdown(s);
}

/** Alla får veta att `owner` håller `card`. */
function reveal(s: GameState, owner: PlayerId, card: Card): void {
  for (const [observer, k] of Object.entries(s.round.knowledge)) {
    if (observer !== owner) k[owner] = { ...card };
  }
}

/** Byter kort mellan a och b. Bytet är öppet; korten är dolda. */
function exchange(s: GameState, a: PlayerId, b: PlayerId, record = true): void {
  const { hands, knowledge } = s.round;
  if (record) s.round.swaps.push([a, b]);
  const cardA = hands[a]!;
  const cardB = hands[b]!;
  hands[a] = cardB;
  hands[b] = cardA;

  // Alla som visste något om a:s eller b:s kort vet nu var det kortet finns.
  for (const k of Object.values(knowledge)) {
    const ka = k[a];
    const kb = k[b];
    delete k[a];
    delete k[b];
    if (kb) k[a] = kb;
    if (ka) k[b] = ka;
  }
  // De två som bytte vet vad de lämnade ifrån sig.
  delete knowledge[a][a];
  delete knowledge[b][b];
  knowledge[a][b] = { ...cardA };
  knowledge[b][a] = { ...cardB };
}

function swapWithDeck(s: GameState, dealer: PlayerId): void {
  const { round } = s;
  const old = round.hands[dealer]!;
  let drawn = round.deck.shift()!;
  // Gnav: drar given Hest eller Hus dras ett nytt kort.
  while (s.rules.dealerRedraw.includes(drawn.kind) && round.deck.length > 0) {
    round.discard.push(drawn);
    log(s, { type: 'dealerRedrew', player: dealer, card: { ...drawn } });
    drawn = round.deck.shift()!;
  }
  round.hands[dealer] = drawn;
  round.discard.push(old);
  for (const [observer, k] of Object.entries(round.knowledge)) {
    if (observer !== dealer) delete k[dealer];
  }
  log(s, { type: 'swappedWithDeck', player: dealer });
}

function resolveSwap(s: GameState, asker: PlayerId, target: PlayerId, visited: Set<PlayerId>): void {
  visited.add(target);
  const card = s.round.hands[target]!;
  const reaction = s.rules.swapReactions[sortKey(card)];

  if (!reaction) {
    exchange(s, asker, target);
    log(s, { type: 'swapped', player: asker, target });
    return;
  }

  reveal(s, target, card);
  log(s, { type: 'reaction', player: asker, target, reaction, card: { ...card } });

  switch (reaction) {
    case 'refuse':
      return;
    case 'stop':
      showdown(s);
      return;
    case 'penalty':
      loseLife(s, asker, 'penalty');
      if (s.players.filter(isAlive).length <= 1) endGame(s);
      return;
    case 'undo': {
      const swaps = s.round.swaps.splice(0);
      for (const [a, b] of swaps.reverse()) {
        if (s.round.hands[a] && s.round.hands[b]) exchange(s, b, a, false);
      }
      log(s, { type: 'swapsUndone', count: swaps.length });
      loseLife(s, asker, 'penalty');
      if (s.players.filter(isAlive).length <= 1) endGame(s);
      return;
    }
    case 'skip': {
      const next = leftNeighbor(s, target, asker);
      if (next !== null && !visited.has(next)) resolveSwap(s, asker, next, visited);
      return;
    }
  }
}

function loseLife(s: GameState, id: PlayerId, reason: 'showdown' | 'penalty'): void {
  const p = playerById(s, id);
  if (!isAlive(p)) return;
  p.lives -= 1;
  log(s, { type: 'lifeLost', player: id, reason });
  if (p.lives <= 0) {
    p.lives = 0;
    log(s, { type: 'eliminated', player: id });
    if (reason === 'penalty') s.round.eliminatedDuringRound.push(id);
    if (!s.rules.swapWithEliminated) {
      const card = s.round.hands[id];
      if (card) s.round.discard.push(card);
      s.round.hands[id] = null;
      for (const k of Object.values(s.round.knowledge)) delete k[id];
    }
  }
}

function showdown(s: GameState): void {
  const { round } = s;
  const contenders = s.players.filter((p) => isAlive(p) && round.hands[p.id] != null);
  const cards: Record<PlayerId, Card> = {};
  for (const p of contenders) cards[p.id] = { ...round.hands[p.id]! };

  const minRank = Math.min(...contenders.map((p) => cards[p.id].rank));
  const lowest = contenders.filter((p) => cards[p.id].rank === minRank);
  let losers = s.rules.tieRule === 'noneLose' && lowest.length > 1 ? [] : lowest;
  // Gnav: är lägsta kortet Narren förlorar även den/de med näst lägsta kortet.
  if (s.rules.foolKind && cards[lowest[0].id].kind === s.rules.foolKind) {
    const rest = contenders.filter((p) => cards[p.id].rank !== minRank);
    if (rest.length) {
      const next = Math.min(...rest.map((p) => cards[p.id].rank));
      losers = [...lowest, ...rest.filter((p) => cards[p.id].rank === next)];
    } else losers = lowest;
  }

  // Om alla som är kvar skulle åka ut räknas inte rundan.
  const voided =
    losers.length > 0 && losers.length === contenders.length && losers.every((p) => p.lives === 1);
  if (voided) losers = [];

  const eliminated = [...round.eliminatedDuringRound];
  for (const p of losers) {
    loseLife(s, p.id, 'showdown');
    if (!isAlive(p)) eliminated.push(p.id);
  }

  const result: RoundResult = { cards, losers: losers.map((p) => p.id), eliminated, voided };
  round.result = result;
  log(s, { type: 'showdown', result: structuredClone(result) });

  if (s.players.filter(isAlive).length <= 1) endGame(s);
  else s.phase = 'roundOver';
}

function endGame(s: GameState): void {
  const alive = s.players.filter(isAlive);
  s.winner = alive.length === 1 ? alive[0].id : null;
  s.phase = 'gameOver';
  log(s, { type: 'gameOver', winner: s.winner });
}
