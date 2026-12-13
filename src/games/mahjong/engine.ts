import { randomInt, seedFrom, shuffle } from '../../engine/rng';
import type { PlayerId, PlayerSetup } from '../../engine/types';
import { createTiles, isFlower } from './tiles';
import type { GameEvent, PlayerState, Rules, State, Tile } from './types';

// Mahjong för fyra spelare i förenklad Hongkong-stil. 136 brickor (144 med blommor och årstider).
// Alla får 13 brickor och given börjar. På sin tur drar man en bricka och slänger en. Efter varje
// kast kan de andra anropa brickan: vinst och pung/kong av alla, chow bara av nästa spelare.
// Vinsthand: fyra kombinationer och ett par. Ett östvarv med fyra givar som standard.

export const PLAYERS = 4;
export const HAND_SIZE = 13;
const LOG_LIMIT = 200;

export const DEFAULT_RULES: Rules = {
  flowers: false,
  minFaan: 0,
  rounds: 1,
};

export class MahjongError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MahjongError';
  }
}

const int = (v: unknown, min: number, max: number, fallback: number) =>
  Number.isInteger(v) ? Math.max(min, Math.min(max, v as number)) : fallback;

export function withDefaults(partial?: Partial<Rules>): Rules {
  const r = { ...DEFAULT_RULES, ...(partial ?? {}) };
  return {
    flowers: typeof r.flowers === 'boolean' ? r.flowers : DEFAULT_RULES.flowers,
    minFaan: int(r.minFaan, 0, 8, DEFAULT_RULES.minFaan),
    rounds: int(r.rounds, 1, 4, DEFAULT_RULES.rounds),
  };
}

// ── Platser och vindar ───────────────────────────────────────────────

export function seatOf(s: State, id: PlayerId): number {
  const i = s.players.findIndex((p) => p.id === id);
  if (i < 0) throw new MahjongError(`Okänd spelare: ${id}`);
  return i;
}

export function playerById(s: State, id: PlayerId): PlayerState {
  return s.players[seatOf(s, id)];
}

/** Platsen som ger i den här given: given flyttar ett steg efter varje giv. */
export function dealerSeat(s: State): number {
  return (s.firstDealer + s.hand) % PLAYERS;
}

/** Spelarens vind, 1–4 (öst, syd, väst, nord). Given är öst. */
export function seatWind(s: State, id: PlayerId): number {
  return ((seatOf(s, id) - dealerSeat(s) + PLAYERS) % PLAYERS) + 1;
}

/** Varvets vind, 1–4. Första varvet är öst. */
export function roundWind(s: State): number {
  return Math.floor(s.hand / PLAYERS) + 1;
}

export function totalHands(s: State): number {
  return s.rules.rounds * PLAYERS;
}

/** Spelaren efter `id` (motsols runt bordet, som turordningen). */
export function nextPlayer(s: State, id: PlayerId): PlayerId {
  return s.players[(seatOf(s, id) + 1) % PLAYERS].id;
}

// ── Skapa parti ──────────────────────────────────────────────────────

export function createGame(players: PlayerSetup[], rules?: Partial<Rules>, seed: number | string = Date.now()): State {
  if (players.length !== PLAYERS) throw new MahjongError('Mahjong spelas av fyra spelare.');
  if (new Set(players.map((p) => p.id)).size !== players.length) throw new MahjongError('Spelar-id måste vara unika.');
  const initialSeed = typeof seed === 'number' ? seed | 0 : seedFrom(seed);
  let rng = initialSeed;
  let firstDealer: number;
  [firstDealer, rng] = randomInt(rng, PLAYERS);
  const s: State = {
    players: players.map((p) => ({ id: p.id, name: p.name, score: 0, hand: [], melds: [], discards: [], flowers: [] })),
    rules: withDefaults(rules),
    seed: initialSeed,
    rng,
    phase: 'playing',
    hand: 0,
    firstDealer,
    wall: [],
    turn: players[firstDealer].id,
    step: 'discard',
    drawn: null,
    lastDiscard: null,
    calls: null,
    discardCount: 0,
    result: null,
    winner: null,
    log: [],
  };
  startHand(s);
  return s;
}

export function log(s: State, event: GameEvent): void {
  s.log.push(event);
  if (s.log.length > LOG_LIMIT) s.log.splice(0, s.log.length - LOG_LIMIT);
}

/** Blandar muren, ger 13 brickor var (blommor ersätts) och låter given dra sin fjortonde. */
export function startHand(s: State): void {
  [s.wall, s.rng] = shuffle(createTiles(s.rules.flowers), s.rng);
  for (const p of s.players) {
    p.hand = [];
    p.melds = [];
    p.discards = [];
    p.flowers = [];
  }
  const dealer = s.players[dealerSeat(s)];
  s.turn = dealer.id;
  s.step = 'discard';
  s.drawn = null;
  s.lastDiscard = null;
  s.calls = null;
  s.result = null;
  s.phase = 'playing';
  log(s, { type: 'handStarted', hand: s.hand + 1, dealer: dealer.id });
  // Utdelningen börjar hos given.
  for (let k = 0; k < PLAYERS; k++) {
    const p = s.players[(dealerSeat(s) + k) % PLAYERS];
    for (let i = 0; i < HAND_SIZE; i++) drawTile(s, p, false);
  }
  s.drawn = drawTile(s, dealer, false);
}

/**
 * Drar en bricka till spelarens hand: från murens början, eller från slutet som ersättning.
 * En blomma läggs fram och ersätts från slutet. Null när muren är slut.
 */
export function drawTile(s: State, p: PlayerState, fromEnd: boolean): Tile | null {
  let end = fromEnd;
  for (;;) {
    const tile = end ? s.wall.pop() : s.wall.shift();
    if (!tile) return null;
    if (isFlower(tile.kind)) {
      p.flowers.push(tile);
      log(s, { type: 'flower', player: p.id, tile: { ...tile } });
      end = true;
      continue;
    }
    p.hand.push(tile);
    return tile;
  }
}
