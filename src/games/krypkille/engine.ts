import { createDeck, DECK_SIZE, type Card } from '../../engine/cards';
import { randomInt, seedFrom, shuffle } from '../../engine/rng';
import type { PlayerId, PlayerSetup } from '../../engine/types';
import type {
  Action,
  CompletedTrick,
  GameEvent,
  HostAction,
  PlayerState,
  RoundResult,
  Rules,
  State,
  View,
} from './types';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 7;
const LOG_LIMIT = 100;
const VIEW_LOG_LIMIT = 50;

export const DEFAULT_RULES: Rules = {
  startingLives: 1, // BEKRÄFTA
  mustHead: false, // BEKRÄFTA
};

export class KrypkilleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'KrypkilleError';
  }
}

export function withDefaults(partial?: Partial<Rules>): Rules {
  return { ...DEFAULT_RULES, ...(partial ?? {}) };
}

// ── Skapa parti ──────────────────────────────────────────────────────

export function createGame(
  players: PlayerSetup[],
  rules?: Partial<Rules>,
  seed: number | string = Date.now(),
): State {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new KrypkilleError(`Krypkille spelas av ${MIN_PLAYERS}–${MAX_PLAYERS} spelare.`);
  }
  if (new Set(players.map((p) => p.id)).size !== players.length) {
    throw new KrypkilleError('Spelar-id måste vara unika.');
  }
  const fullRules = withDefaults(rules);
  if (!Number.isInteger(fullRules.startingLives) || fullRules.startingLives < 1) {
    throw new KrypkilleError('Antal liv måste vara minst 1.');
  }

  const initialSeed = typeof seed === 'number' ? seed | 0 : seedFrom(seed);
  let rng = initialSeed;
  let dealerIndex: number;
  [dealerIndex, rng] = randomInt(rng, players.length);

  const state: State = {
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

// ── Frågor ───────────────────────────────────────────────────────────

export function isAlive(p: PlayerState): boolean {
  return p.lives > 0;
}

export function currentPlayer(state: State): PlayerId | null {
  return state.phase === 'playing' ? state.round.turn : null;
}

/** Rangen som måste nås för att gå över, eller null om spelaren spelar ut. */
export function rankToHead(state: State): number | null {
  const { trick } = state.round;
  if (trick.length === 0) return null;
  return Math.max(...trick.map((p) => p.card.rank));
}

export function legalActions(state: State, player: PlayerId): Action[] {
  if (currentPlayer(state) !== player) return [];
  const hand = state.round.hands[player] ?? [];
  if (hand.length === 0) return [];
  const toHead = rankToHead(state);
  let cards: Card[];
  if (toHead === null) {
    cards = hand;
  } else {
    const lowest = Math.min(...hand.map((c) => c.rank));
    const heads = hand.filter((c) => c.rank >= toHead);
    if (state.rules.mustHead && heads.length > 0) cards = heads;
    else cards = hand.filter((c) => c.rank >= toHead || c.rank === lowest);
  }
  return cards.map((c) => ({ type: 'play', player, card: c.id }));
}

// ── Utföra drag ──────────────────────────────────────────────────────

export function applyAction(state: State, action: Action | HostAction): State {
  const s = structuredClone(state);

  if (action.type === 'nextRound') {
    if (s.phase !== 'roundOver') throw new KrypkilleError('Given är inte slut.');
    startRound(s, nextAliveAfter(s, s.round.dealer), s.round.number + 1);
    return s;
  }

  if (action.type !== 'play') throw new KrypkilleError('Okänt drag.');
  if (s.phase !== 'playing') throw new KrypkilleError('Det går inte att spela nu.');
  if (currentPlayer(s) !== action.player) throw new KrypkilleError('Det är inte din tur.');
  const hand = s.round.hands[action.player];
  const idx = hand.findIndex((c) => c.id === action.card);
  if (idx < 0) throw new KrypkilleError('Du har inte det kortet.');
  if (!legalActions(s, action.player).some((a) => a.card === action.card)) {
    throw new KrypkilleError(
      s.rules.mustHead
        ? 'Du måste gå över om du kan.'
        : 'Du måste gå över (lika högt eller högre) eller krypa med ditt lägsta kort.',
    );
  }

  const { round } = s;
  const toHead = rankToHead(s);
  const [card] = hand.splice(idx, 1);
  round.trick.push({ player: action.player, card });
  round.played.push({ ...card });
  log(s, { type: 'played', player: action.player, card: { ...card }, headed: toHead === null || card.rank >= toHead });

  const alive = s.players.filter(isAlive).length;
  if (round.trick.length < alive) {
    round.turn = nextAliveAfter(s, action.player);
    return s;
  }

  // Sticket är klart.
  const isFinal = round.trickNumber === round.tricksTotal;
  if (isFinal) {
    finishDeal(s);
    return s;
  }
  const winner = trickWinner(round.trick);
  const done: CompletedTrick = { plays: round.trick, winner, trickNumber: round.trickNumber };
  round.lastTrick = done;
  round.tricksWon[winner] = (round.tricksWon[winner] ?? 0) + 1;
  log(s, { type: 'trickWon', player: winner, trickNumber: round.trickNumber });
  round.trick = [];
  round.trickNumber++;
  round.leader = winner;
  round.turn = winner;
  return s;
}

/** Högst rang vinner; vid lika rang vinner det senast lagda kortet. */
export function trickWinner(plays: { player: PlayerId; card: Card }[]): PlayerId {
  let best = plays[0];
  for (const p of plays) if (p.card.rank >= best.card.rank) best = p;
  return best.player;
}

// ── Vy för en spelare ────────────────────────────────────────────────

/**
 * Det spelaren får se: sin egen hand, spelade kort och allmän information.
 * Aldrig andras ospelade kort eller de undanlagda korten. Okänt id ger åskådarvy.
 */
export function viewFor(state: State, player: PlayerId): View {
  const { round } = state;
  const isPlayer = state.players.some((p) => p.id === player);
  const hand = isPlayer ? (round.hands[player] ?? []).map((c) => ({ ...c })) : [];
  hand.sort((a, b) => b.rank - a.rank || b.id - a.id);
  return {
    you: player,
    phase: state.phase,
    currentPlayer: currentPlayer(state),
    winner: state.winner,
    dealer: round.dealer,
    roundNumber: round.number,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      lives: p.lives,
      out: !isAlive(p),
      isDealer: p.id === round.dealer,
      cardCount: round.hands[p.id]?.length ?? 0,
      tricksWon: round.tricksWon[p.id] ?? 0,
    })),
    hand,
    trick: structuredClone(round.trick),
    lastTrick: structuredClone(round.lastTrick),
    trickNumber: round.trickNumber,
    tricksTotal: round.tricksTotal,
    isFinalTrick: round.trickNumber === round.tricksTotal,
    played: structuredClone(round.played),
    legalActions: legalActions(state, player).map((a) => ({ type: a.type, card: a.card })),
    result: state.phase === 'playing' ? null : structuredClone(round.result),
    rules: structuredClone(state.rules),
    log: structuredClone(state.log.slice(-VIEW_LOG_LIMIT)),
  };
}

// ── Internt ──────────────────────────────────────────────────────────

function log(s: State, event: GameEvent): void {
  s.log.push(event);
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

function seatOf(s: State, id: PlayerId): number {
  const i = s.players.findIndex((p) => p.id === id);
  if (i < 0) throw new KrypkilleError(`Okänd spelare: ${id}`);
  return i;
}

/** Nästa levande spelare medsols (högre platsnummer, runt). */
export function nextAliveAfter(s: State, id: PlayerId): PlayerId {
  const n = s.players.length;
  const start = seatOf(s, id);
  for (let k = 1; k <= n; k++) {
    const p = s.players[(start + k) % n];
    if (isAlive(p)) return p.id;
  }
  throw new KrypkilleError('Inga spelare kvar.');
}

function startRound(s: State, dealer: PlayerId, number: number): void {
  let deck: Card[];
  [deck, s.rng] = shuffle(createDeck('kille'), s.rng);

  const alive = s.players.filter(isAlive);
  const cardsEach = Math.floor(DECK_SIZE / alive.length);
  const hands: Record<PlayerId, Card[]> = {};
  const tricksWon: Record<PlayerId, number> = {};
  for (const p of s.players) {
    hands[p.id] = [];
    tricksWon[p.id] = 0;
  }
  // Ett kort i taget, medsols från förhand.
  const eldest = nextAliveAfter(s, dealer);
  let seat = eldest;
  for (let i = 0; i < cardsEach * alive.length; i++) {
    hands[seat].push(deck.shift()!);
    seat = nextAliveAfter(s, seat);
  }

  s.round = {
    number,
    dealer,
    hands,
    setAside: deck,
    tricksTotal: cardsEach,
    trickNumber: 1,
    trick: [],
    leader: eldest, // BEKRÄFTA: förhand spelar ut i första sticket
    turn: eldest,
    tricksWon,
    lastTrick: null,
    played: [],
    result: null,
  };
  s.phase = 'playing';
  log(s, { type: 'roundStarted', round: number, dealer, cardsEach });
}

function finishDeal(s: State): void {
  const { round } = s;
  const finalTrick = round.trick;
  // I sista sticket räknas lika kort som lika: alla med högsta kortet förlorar.
  const top = Math.max(...finalTrick.map((p) => p.card.rank));
  const highest = finalTrick.filter((p) => p.card.rank === top).map((p) => p.player);

  const alive = s.players.filter(isAlive);
  const survivors = alive.filter((p) => !(highest.includes(p.id) && p.lives === 1));
  const voided = survivors.length === 0;
  const losers = voided ? [] : highest;

  const eliminated: PlayerId[] = [];
  for (const id of losers) {
    const p = s.players[seatOf(s, id)];
    p.lives -= 1;
    log(s, { type: 'lifeLost', player: id });
    if (p.lives <= 0) {
      p.lives = 0;
      eliminated.push(id);
      log(s, { type: 'eliminated', player: id });
    }
  }

  round.lastTrick = { plays: finalTrick, winner: null, trickNumber: round.trickNumber };
  round.trick = [];
  round.turn = null;
  const result: RoundResult = {
    finalTrick: structuredClone(finalTrick),
    losers: [...losers],
    eliminated,
    voided,
    highest,
  };
  round.result = result;
  log(s, { type: 'roundOver', result: structuredClone(result) });

  const left = s.players.filter(isAlive);
  if (left.length <= 1) {
    s.winner = left.length === 1 ? left[0].id : null;
    s.phase = 'gameOver';
    log(s, { type: 'gameOver', winner: s.winner });
  } else {
    s.phase = 'roundOver';
  }
}
