import { createFrenchDeck, suitOf, type Card, type FrenchKind, type Suit } from '../../engine/cards';
import { randomInt, seedFrom, shuffle } from '../../engine/rng';
import type { PlayerId, PlayerSetup } from '../../engine/types';
import type {
  Action,
  CompletedTrick,
  GameEvent,
  HostAction,
  PassDirection,
  RoundResult,
  Rules,
  State,
  View,
} from './types';

// Hjärter: fyra spelare, 13 kort var. Varje hjärter ger 1 poäng och spader dam 13.
// Den som tar alla 26 får 0 och de andra 26. Partiet slutar när någon når
// endScore; lägst poäng vinner.

export const PLAYERS = 4;
export const TRICKS = 13;
export const MOON = 26;
const LOG_LIMIT = 120;
const VIEW_LOG_LIMIT = 50;
const PASS_CYCLE: PassDirection[] = ['left', 'right', 'across', 'none'];

export const DEFAULT_RULES: Rules = {
  endScore: 100,
  passing: true,
};

export class HjarterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HjarterError';
  }
}

export function withDefaults(partial?: Partial<Rules>): Rules {
  return { ...DEFAULT_RULES, ...(partial ?? {}) };
}

export const suit = (c: Card): Suit => suitOf(c.kind as FrenchKind);
export const isQueenOfSpades = (c: Card): boolean => c.kind === 'sp-12';
export const isTwoOfClubs = (c: Card): boolean => c.kind === 'kl-2';
export function cardPoints(c: Card): number {
  if (suit(c) === 'hj') return 1;
  return isQueenOfSpades(c) ? 13 : 0;
}

// ── Skapa parti ──────────────────────────────────────────────────────

export function createGame(players: PlayerSetup[], rules?: Partial<Rules>, seed: number | string = Date.now()): State {
  if (players.length !== PLAYERS) throw new HjarterError('Hjärter spelas av fyra spelare.');
  if (new Set(players.map((p) => p.id)).size !== players.length) throw new HjarterError('Spelar-id måste vara unika.');
  const fullRules = withDefaults(rules);
  if (!Number.isInteger(fullRules.endScore) || fullRules.endScore < 1) throw new HjarterError('Slutpoängen måste vara minst 1.');

  const initialSeed = typeof seed === 'number' ? seed | 0 : seedFrom(seed);
  let rng = initialSeed;
  let dealerIndex: number;
  [dealerIndex, rng] = randomInt(rng, players.length);
  const state: State = {
    players: players.map((p) => ({ id: p.id, name: p.name, score: 0 })),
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

export function seatOf(s: State, id: PlayerId): number {
  const i = s.players.findIndex((p) => p.id === id);
  if (i < 0) throw new HjarterError(`Okänd spelare: ${id}`);
  return i;
}

/** Spelaren `steps` platser medsols (till vänster). */
export function playerAfter(s: State, id: PlayerId, steps = 1): PlayerId {
  const n = s.players.length;
  return s.players[(((seatOf(s, id) + steps) % n) + n) % n].id;
}

export function passTarget(s: State, from: PlayerId): PlayerId | null {
  switch (s.round.passDirection) {
    case 'left':
      return playerAfter(s, from, 1);
    case 'right':
      return playerAfter(s, from, -1);
    case 'across':
      return playerAfter(s, from, 2);
    default:
      return null;
  }
}

export function currentPlayer(s: State): PlayerId | null {
  if (s.phase !== 'playing') return null;
  const { round } = s;
  if (round.stage === 'pass') {
    // Alla ger samtidigt; värden väntar på den första (från förhand) som inte gett.
    let id = playerAfter(s, round.dealer);
    for (let k = 0; k < s.players.length; k++, id = playerAfter(s, id)) {
      if (!round.passing[id]) return id;
    }
    return null;
  }
  return round.turn;
}

/** Korten spelaren får lägga nu (i spelordning), eller [] om det inte är dennes tur. */
export function playableCards(s: State, player: PlayerId): Card[] {
  const { round } = s;
  if (s.phase !== 'playing' || round.stage !== 'play' || round.turn !== player) return [];
  const hand = round.hands[player] ?? [];
  const firstTrick = round.trickNumber === 1;

  if (round.trick.length === 0) {
    if (firstTrick) return hand.filter(isTwoOfClubs);
    if (round.heartsBroken) return hand;
    const nonHearts = hand.filter((c) => suit(c) !== 'hj');
    return nonHearts.length ? nonHearts : hand;
  }

  const led = suit(round.trick[0].card);
  const follow = hand.filter((c) => suit(c) === led);
  if (follow.length) return follow;
  // Renons: valfritt kort, utom poängkort i första sticket om det går att undvika.
  if (firstTrick) {
    const safe = hand.filter((c) => cardPoints(c) === 0);
    if (safe.length) return safe;
  }
  return hand;
}

function combinations3(ids: number[]): number[][] {
  const out: number[][] = [];
  for (let a = 0; a < ids.length; a++)
    for (let b = a + 1; b < ids.length; b++) for (let c = b + 1; c < ids.length; c++) out.push([ids[a], ids[b], ids[c]]);
  return out;
}

export function legalActions(s: State, player: PlayerId): Action[] {
  if (s.phase !== 'playing') return [];
  const { round } = s;
  if (round.stage === 'pass') {
    if (!(player in round.passing) || round.passing[player]) return [];
    const ids = (round.hands[player] ?? []).map((c) => c.id).sort((a, b) => a - b);
    return combinations3(ids).map((cards) => ({ type: 'pass', player, cards }));
  }
  return playableCards(s, player).map((c) => ({ type: 'play', player, card: c.id }));
}

// ── Utföra drag ──────────────────────────────────────────────────────

export function applyAction(state: State, action: Action | HostAction): State {
  const s = structuredClone(state);
  if (action.type === 'nextRound') {
    if (s.phase !== 'roundOver') throw new HjarterError('Given är inte slut.');
    startRound(s, playerAfter(s, s.round.dealer), s.round.number + 1);
    return s;
  }
  if (s.phase !== 'playing') throw new HjarterError('Det går inte att spela nu.');
  if (action.type === 'pass') return applyPass(s, action.player, action.cards);
  if (action.type === 'play') return applyPlay(s, action.player, action.card);
  throw new HjarterError('Okänt drag.');
}

function applyPass(s: State, player: PlayerId, cards: number[]): State {
  const { round } = s;
  if (round.stage !== 'pass') throw new HjarterError('Det är inte dags att ge kort.');
  if (!(player in round.passing)) throw new HjarterError(`Okänd spelare: ${player}`);
  if (round.passing[player]) throw new HjarterError('Du har redan gett dina kort.');
  const unique = new Set(cards);
  if (cards.length !== 3 || unique.size !== 3) throw new HjarterError('Välj exakt tre kort.');
  const hand = round.hands[player];
  const chosen = cards.map((id) => hand.find((c) => c.id === id));
  if (chosen.some((c) => !c)) throw new HjarterError('Du har inte de korten.');
  round.passing[player] = chosen as Card[];

  if (s.players.every((p) => round.passing[p.id])) {
    // Alla har gett: flytta korten samtidigt.
    for (const p of s.players) {
      const out = round.passing[p.id]!;
      round.hands[p.id] = round.hands[p.id].filter((c) => !out.some((o) => o.id === c.id));
    }
    for (const p of s.players) {
      const to = passTarget(s, p.id)!;
      const given = round.passing[p.id]!;
      round.hands[to].push(...given.map((c) => ({ ...c })));
      round.received[to] = given.map((c) => ({ ...c }));
    }
    log(s, { type: 'cardsPassed', passDirection: round.passDirection });
    beginPlay(s);
  }
  return s;
}

function applyPlay(s: State, player: PlayerId, cardId: number): State {
  const { round } = s;
  if (round.stage !== 'play') throw new HjarterError('Korten har inte getts än.');
  if (round.turn !== player) throw new HjarterError('Det är inte din tur.');
  const hand = round.hands[player];
  const idx = hand.findIndex((c) => c.id === cardId);
  if (idx < 0) throw new HjarterError('Du har inte det kortet.');
  if (!playableCards(s, player).some((c) => c.id === cardId)) {
    if (round.trickNumber === 1 && round.trick.length === 0) throw new HjarterError('Klöver 2 spelar ut i första sticket.');
    if (round.trick.length === 0) throw new HjarterError('Hjärter får inte spelas ut förrän hjärter är brutet.');
    throw new HjarterError('Du måste bekänna färg om du kan.');
  }
  const [card] = hand.splice(idx, 1);
  if (round.trick.length > 0) {
    const led = suit(round.trick[0].card);
    if (suit(card) !== led) {
      // Sparade partier från före renonserna saknar fältet.
      const voids = (round.voids ??= {});
      const mine = (voids[player] ??= []);
      if (!mine.includes(led)) mine.push(led);
    }
  }
  round.trick.push({ player, card });
  round.played.push({ ...card });
  log(s, { type: 'played', player, card: { ...card } });
  if (suit(card) === 'hj' && !round.heartsBroken) {
    round.heartsBroken = true;
    log(s, { type: 'heartsBroken', player });
  }

  if (round.trick.length < s.players.length) {
    round.turn = playerAfter(s, player);
    return s;
  }

  const winner = trickWinner(round.trick);
  const points = round.trick.reduce((n, p) => n + cardPoints(p.card), 0);
  const done: CompletedTrick = { plays: round.trick, winner, trickNumber: round.trickNumber, points };
  round.lastTrick = done;
  round.tricksWon[winner]++;
  round.points[winner] += points;
  log(s, { type: 'trickWon', player: winner, trickNumber: round.trickNumber, points });
  round.trick = [];
  if (round.trickNumber === TRICKS) {
    finishRound(s);
    return s;
  }
  round.trickNumber++;
  round.leader = winner;
  round.turn = winner;
  return s;
}

/** Högst kort i utspelad färg tar sticket. */
export function trickWinner(plays: { player: PlayerId; card: Card }[]): PlayerId {
  const led = suit(plays[0].card);
  let best = plays[0];
  for (const p of plays) if (suit(p.card) === led && p.card.rank > best.card.rank) best = p;
  return best.player;
}

// ── Vy ───────────────────────────────────────────────────────────────

const SUIT_ORDER: Record<Suit, number> = { kl: 0, ru: 1, sp: 2, hj: 3 };

/** Handen sorterad efter färg (klöver, ruter, spader, hjärter) och valör. */
export function sortHand(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => SUIT_ORDER[suit(a)] - SUIT_ORDER[suit(b)] || a.rank - b.rank);
}

/** Det spelaren får se: sin egen hand och sina egna bytta kort, aldrig andras. */
export function viewFor(s: State, player: PlayerId): View {
  const { round } = s;
  const isPlayer = s.players.some((p) => p.id === player);
  const hand = isPlayer ? sortHand(round.hands[player] ?? []).map((c) => ({ ...c })) : [];
  const passing = round.stage === 'pass' && isPlayer && !round.passing[player];
  return {
    you: player,
    phase: s.phase,
    currentPlayer: currentPlayer(s),
    winner: s.winner,
    dealer: round.dealer,
    roundNumber: round.number,
    stage: round.stage,
    passDirection: round.passDirection,
    passTo: isPlayer ? passTarget(s, player) : null,
    yourPass: isPlayer && round.passing[player] ? structuredClone(round.passing[player]) : null,
    received: isPlayer ? structuredClone(round.received[player] ?? []) : [],
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      roundPoints: round.points[p.id] ?? 0,
      isDealer: p.id === round.dealer,
      cardCount: round.hands[p.id]?.length ?? 0,
      tricksWon: round.tricksWon[p.id] ?? 0,
      hasPassed: !!round.passing[p.id],
      out: false,
    })),
    hand,
    trick: structuredClone(round.trick),
    lastTrick: structuredClone(round.lastTrick),
    trickNumber: round.trickNumber,
    tricksTotal: TRICKS,
    heartsBroken: round.heartsBroken,
    ledSuit: round.trick.length ? suit(round.trick[0].card) : null,
    played: structuredClone(round.played),
    voids: structuredClone(round.voids ?? {}),
    legalActions: passing
      ? [{ type: 'pass', cards: [] }]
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
  let deck: Card[];
  [deck, s.rng] = shuffle(createFrenchDeck(), s.rng);
  const hands: Record<PlayerId, Card[]> = {};
  const zero: Record<PlayerId, number> = {};
  const passing: Record<PlayerId, Card[] | null> = {};
  const received: Record<PlayerId, Card[]> = {};
  for (const p of s.players) {
    hands[p.id] = [];
    zero[p.id] = 0;
    passing[p.id] = null;
    received[p.id] = [];
  }
  let seat = playerAfter(s, dealer);
  for (let i = 0; i < 52; i++) {
    hands[seat].push(deck[i]);
    seat = playerAfter(s, seat);
  }
  const passDirection: PassDirection = s.rules.passing ? PASS_CYCLE[(number - 1) % PASS_CYCLE.length] : 'none';
  s.round = {
    number,
    dealer,
    passDirection,
    stage: 'pass',
    hands,
    passing,
    received,
    trickNumber: 1,
    trick: [],
    leader: dealer,
    turn: null,
    tricksWon: { ...zero },
    points: { ...zero },
    heartsBroken: false,
    lastTrick: null,
    played: [],
    voids: {},
    result: null,
  };
  s.phase = 'playing';
  log(s, { type: 'roundStarted', round: number, dealer, passDirection });
  if (passDirection === 'none') beginPlay(s);
}

function beginPlay(s: State): void {
  const { round } = s;
  round.stage = 'play';
  const starter = s.players.find((p) => round.hands[p.id].some(isTwoOfClubs))!.id;
  round.leader = starter;
  round.turn = starter;
}

function finishRound(s: State): void {
  const { round } = s;
  const taken = { ...round.points };
  const shooter = s.players.find((p) => taken[p.id] === MOON)?.id ?? null;
  const added: Record<PlayerId, number> = {};
  for (const p of s.players) {
    added[p.id] = shooter ? (p.id === shooter ? 0 : MOON) : taken[p.id];
    p.score += added[p.id];
  }
  round.turn = null;
  const result: RoundResult = {
    taken,
    added,
    moonShooter: shooter,
    scores: Object.fromEntries(s.players.map((p) => [p.id, p.score])),
  };
  round.result = result;
  log(s, { type: 'roundOver', result: structuredClone(result) });

  if (s.players.some((p) => p.score >= s.rules.endScore)) {
    const low = Math.min(...s.players.map((p) => p.score));
    const lowest = s.players.filter((p) => p.score === low);
    s.winner = lowest.length === 1 ? lowest[0].id : null;
    s.phase = 'gameOver';
    log(s, { type: 'gameOver', winner: s.winner });
  } else {
    s.phase = 'roundOver';
  }
}
