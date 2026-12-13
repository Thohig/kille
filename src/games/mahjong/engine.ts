import { randomInt, seedFrom, shuffle } from '../../engine/rng';
import type { PlayerId, PlayerSetup } from '../../engine/types';
import { chowStarts, countKinds, createTiles, isFlower, KINDS, scoreHand, sortTiles, total, type ScoreContext } from './tiles';
import type { Action, CallAnswer, GameEvent, HostAction, Meld, PlayerState, Rules, State, Tile, TileKind, View } from './types';

// Mahjong för fyra spelare i förenklad Hongkong-stil. 136 brickor (144 med blommor och årstider).
// Alla får 13 brickor och given börjar. På sin tur drar man en bricka och slänger en. Efter varje
// kast kan de andra anropa brickan: vinst och pung/kong av alla, chow bara av nästa spelare.
// Vinsthand: fyra kombinationer och ett par. Ett östvarv med fyra givar som standard.

export const PLAYERS = 4;
export const HAND_SIZE = 13;
const LOG_LIMIT = 200;
const VIEW_LOG_LIMIT = 50;
/** Anropsfasens tidsgräns. När den går ut passar de som inte har svarat. */
export const CALL_MS = 5_000;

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

// ── Frågor ───────────────────────────────────────────────────────────

/**
 * Vems drag värden väntar på. Under anropsfasen den första tillfrågade (efter den som slängde)
 * som inte har svarat; de andra tillfrågade får svara samtidigt.
 */
export function currentPlayer(s: State): PlayerId | null {
  if (s.phase !== 'playing') return null;
  if (s.step === 'calls') return s.calls!.asked.find((id) => !(id in s.calls!.answers)) ?? null;
  return s.turn;
}

/** Vad spelaren kan göra med den slängda brickan (utan pass). */
export function callOptions(s: State, player: PlayerId, discarder: PlayerId, tile: Tile): CallAnswer[] {
  if (player === discarder) return [];
  const q = playerById(s, player);
  const out: CallAnswer[] = [];
  if (canWin(s, q, tile, false)) out.push({ type: 'win' });
  const n = countKinds(q.hand)[KINDS.indexOf(tile.kind)];
  if (n >= 3 && s.wall.length > 0) out.push({ type: 'kong' });
  if (n >= 2) out.push({ type: 'pung' });
  if (nextPlayer(s, discarder) === player) for (const start of chowStarts(q.hand, tile.kind)) out.push({ type: 'chow', start });
  return out;
}

/** Går handen ihop med brickan (eller utan, vid själv-dragen vinst) och når minsta antal faan? */
export function canWin(s: State, p: PlayerState, tile: Tile | null, selfDrawn: boolean): boolean {
  const faan = scoreHand(tile ? [...p.hand, tile] : p.hand, p.melds, scoreContext(s, p, selfDrawn));
  return faan !== null && total(faan) >= s.rules.minFaan;
}

export function scoreContext(s: State, p: PlayerState, selfDrawn: boolean): ScoreContext {
  return { selfDrawn, seatWind: seatWind(s, p.id), roundWind: roundWind(s), flowers: p.flowers, rules: s.rules };
}

const toAction = (player: PlayerId, a: CallAnswer, kind: TileKind): Action =>
  a.type === 'chow' ? { type: 'chow', player, start: a.start } : a.type === 'kong' ? { type: 'kong', player, kind } : { type: a.type, player };

export function legalActions(s: State, player: PlayerId): Action[] {
  if (s.phase !== 'playing') return [];
  if (s.step === 'calls') {
    const c = s.calls!;
    if (!c.asked.includes(player) || player in c.answers) return [];
    return [...callOptions(s, player, c.discarder, c.tile).map((a) => toAction(player, a, c.tile.kind)), { type: 'pass', player }];
  }
  if (s.turn !== player) return [];
  const p = playerById(s, player);
  const out: Action[] = [];
  if (s.drawn && canWin(s, p, null, true)) out.push({ type: 'win', player });
  if (s.wall.length > 0) {
    const counts = countKinds(p.hand);
    counts.forEach((n, i) => n === 4 && out.push({ type: 'kong', player, kind: KINDS[i] }));
    for (const m of p.melds) {
      if (m.type === 'pung' && counts[KINDS.indexOf(m.tiles[0].kind)] > 0) out.push({ type: 'kong', player, kind: m.tiles[0].kind });
    }
  }
  for (const kind of new Set(p.hand.map((t) => t.kind))) out.push({ type: 'discard', player, kind });
  return out;
}

export function sameAction(a: Action, b: Action): boolean {
  return (
    a.type === b.type &&
    a.player === b.player &&
    (a as { kind?: string }).kind === (b as { kind?: string }).kind &&
    (a as { start?: string }).start === (b as { start?: string }).start
  );
}

// ── Utföra drag ──────────────────────────────────────────────────────

export function applyAction(state: State, action: Action | HostAction): State {
  const s = structuredClone(state);
  if (action.type === 'nextRound') {
    if (s.phase !== 'roundOver') throw new MahjongError('Given är inte slut.');
    s.hand++;
    startHand(s);
    return s;
  }
  if (!legalActions(s, action.player).some((a) => sameAction(a, action))) throw new MahjongError('Det draget är inte tillåtet nu.');
  const p = playerById(s, action.player);

  if (s.step === 'calls') {
    const c = s.calls!;
    c.answers[p.id] =
      action.type === 'chow' ? { type: 'chow', start: action.start } : ({ type: action.type } as CallAnswer);
    if (c.asked.every((id) => id in c.answers)) resolveCalls(s);
    return s;
  }
  switch (action.type) {
    case 'discard':
      discard(s, p, action.kind);
      break;
    case 'win':
      finishWin(s, p, null);
      break;
    case 'kong':
      declareKong(s, p, action.kind);
      break;
    default:
      throw new MahjongError('Det draget är inte tillåtet nu.');
  }
  return s;
}

/** Tar en bricka av sorten ur handen (helst den nyss dragna, annars den sista). */
function takeFromHand(p: PlayerState, kind: TileKind, prefer?: Tile | null): Tile {
  let i = prefer && prefer.kind === kind ? p.hand.findIndex((t) => t.id === prefer.id) : -1;
  if (i < 0) i = p.hand.map((t) => t.kind).lastIndexOf(kind);
  if (i < 0) throw new MahjongError('Brickan finns inte på handen.');
  return p.hand.splice(i, 1)[0];
}

function discard(s: State, p: PlayerState, kind: TileKind): void {
  const tile = takeFromHand(p, kind, s.drawn);
  p.discards.push(tile);
  s.drawn = null;
  s.lastDiscard = { player: p.id, tile: { ...tile } };
  s.discardCount++;
  log(s, { type: 'discarded', player: p.id, tile: { ...tile } });
  const asked: PlayerId[] = [];
  for (let k = 1; k < PLAYERS; k++) {
    const q = s.players[(seatOf(s, p.id) + k) % PLAYERS];
    if (callOptions(s, q.id, p.id, tile).length) asked.push(q.id);
  }
  if (asked.length) {
    s.step = 'calls';
    s.calls = { discarder: p.id, tile: { ...tile }, asked, answers: {} };
  } else {
    nextTurn(s, p.id);
  }
}

/** Nästa spelare drar. Är muren slut blir given oavgjord. */
function nextTurn(s: State, after: PlayerId): void {
  s.calls = null;
  const p = playerById(s, nextPlayer(s, after));
  const tile = drawTile(s, p, false);
  if (!tile) return drawGame(s);
  s.turn = p.id;
  s.step = 'discard';
  s.drawn = tile;
}

/**
 * Alla tillfrågade har svarat. Vinst går före pung och kong, som går före chow. Vid flera
 * vinstanrop vinner den som sitter närmast efter den som slängde.
 */
function resolveCalls(s: State): void {
  const c = s.calls!;
  const answer = (types: CallAnswer['type'][]) => c.asked.find((id) => types.includes(c.answers[id].type));
  const winner = answer(['win']);
  if (winner) return finishWin(s, playerById(s, winner), c);
  const claimer = answer(['pung', 'kong']) ?? answer(['chow']);
  if (!claimer) return nextTurn(s, c.discarder);

  const p = playerById(s, claimer);
  const a = c.answers[claimer];
  const tile = takeDiscard(s, c);
  const kinds: TileKind[] =
    a.type === 'chow'
      ? [0, 1, 2].map((d) => KINDS[KINDS.indexOf(a.start) + d]).filter((k, i, all) => k !== tile.kind || all.indexOf(k) !== i)
      : Array(a.type === 'kong' ? 3 : 2).fill(tile.kind);
  const own = kinds.map((k) => takeFromHand(p, k));
  const type = a.type === 'chow' ? 'chow' : a.type === 'kong' ? 'kong' : 'pung';
  const meld: Meld = { type, tiles: [...own, tile].sort((x, y) => KINDS.indexOf(x.kind) - KINDS.indexOf(y.kind) || x.id - y.id), concealed: false, from: c.discarder };
  p.melds.push(meld);
  log(s, { type: 'called', player: p.id, call: type, tiles: meld.tiles.map((t) => ({ ...t })), from: c.discarder });
  s.calls = null;
  s.turn = p.id;
  s.step = 'discard';
  s.drawn = null;
  if (type === 'kong') {
    const replacement = drawTile(s, p, true);
    if (!replacement) return drawGame(s);
    s.drawn = replacement;
  }
}

/** Den slängda brickan flyttas från slänghögen till den som anropade. */
function takeDiscard(s: State, c: NonNullable<State['calls']>): Tile {
  const from = playerById(s, c.discarder);
  const tile = from.discards.pop();
  if (!tile || tile.id !== c.tile.id) throw new MahjongError('Den slängda brickan saknas.');
  return tile;
}

/** Dold kong (fyra på handen) eller tillägg till en synlig pung. Sedan en ersättningsbricka. */
function declareKong(s: State, p: PlayerState, kind: TileKind): void {
  const pung = p.melds.find((m) => m.type === 'pung' && m.tiles[0].kind === kind);
  if (pung) {
    pung.type = 'kong';
    pung.tiles.push(takeFromHand(p, kind, s.drawn));
    log(s, { type: 'kong', player: p.id, tiles: pung.tiles.map((t) => ({ ...t })), concealed: false, added: true });
  } else {
    const tiles = [0, 1, 2, 3].map(() => takeFromHand(p, kind));
    p.melds.push({ type: 'kong', tiles, concealed: true, from: null });
    log(s, { type: 'kong', player: p.id, tiles: tiles.map((t) => ({ ...t })), concealed: true, added: false });
  }
  const replacement = drawTile(s, p, true);
  if (!replacement) return drawGame(s);
  s.drawn = replacement;
}

/**
 * Vinst: på en slängd bricka (`c`) betalar den som slängde 2 × värdet; själv-dragen betalar var
 * och en av de tre andra värdet. Värdet är 1 + summan av faan.
 */
function finishWin(s: State, p: PlayerState, c: NonNullable<State['calls']> | null): void {
  const selfDrawn = c === null;
  if (c) p.hand.push(takeDiscard(s, c));
  const faan = scoreHand(p.hand, p.melds, scoreContext(s, p, selfDrawn));
  if (!faan) throw new MahjongError('Handen går inte ihop.');
  const value = 1 + total(faan);
  const payments: Record<PlayerId, number> = Object.fromEntries(s.players.map((q) => [q.id, 0]));
  if (c) {
    payments[c.discarder] = -2 * value;
    payments[p.id] = 2 * value;
  } else {
    for (const q of s.players) payments[q.id] = q.id === p.id ? 3 * value : -value;
  }
  for (const q of s.players) q.score += payments[q.id];
  s.result = {
    winner: p.id,
    from: c?.discarder ?? null,
    selfDrawn,
    faan,
    value,
    payments,
    scores: Object.fromEntries(s.players.map((q) => [q.id, q.score])),
    winningHand: { hand: structuredClone(p.hand), melds: structuredClone(p.melds) },
  };
  s.calls = null;
  s.drawn = null;
  log(s, { type: 'won', player: p.id, from: c?.discarder ?? null, selfDrawn, value });
  endHand(s);
}

/** Muren tog slut utan vinnare: oavgjort, inga poäng, given går vidare. */
function drawGame(s: State): void {
  s.calls = null;
  s.drawn = null;
  s.result = {
    winner: null,
    from: null,
    selfDrawn: false,
    faan: [],
    value: 0,
    payments: Object.fromEntries(s.players.map((p) => [p.id, 0])),
    scores: Object.fromEntries(s.players.map((p) => [p.id, p.score])),
    winningHand: null,
  };
  log(s, { type: 'drawGame' });
  endHand(s);
}

/** Efter sista given är partiet slut; flest poäng vinner (lika ger ingen vinnare). */
function endHand(s: State): void {
  if (s.hand + 1 < totalHands(s)) {
    s.phase = 'roundOver';
    return;
  }
  const best = Math.max(...s.players.map((p) => p.score));
  const top = s.players.filter((p) => p.score === best);
  s.winner = top.length === 1 ? top[0].id : null;
  s.phase = 'gameOver';
  log(s, { type: 'gameOver', winner: s.winner });
}

// ── Vy för en spelare ────────────────────────────────────────────────

/**
 * Det spelaren får se: sina egna dolda brickor, allas kombinationer, slänghögar och blommor, och
 * hur många dolda brickor var och en har. Aldrig muren, andras dolda brickor eller
 * ersättningsbrickor. Under anropsfasen ser bara de tillfrågade att de får svara; för dem är
 * `currentPlayer` de själva, så att alla tillfrågade kan svara samtidigt. Okänt id ger en åskådarvy.
 */
export function viewFor(s: State, viewer: PlayerId): View {
  const me = s.players.find((p) => p.id === viewer);
  const c = s.calls;
  const asked = !!me && s.phase === 'playing' && !!c && c.asked.includes(viewer);
  const answered = asked && viewer in c!.answers;
  const currentPlayer =
    s.phase !== 'playing' ? null : s.step === 'calls' ? (asked && !answered ? viewer : null) : s.turn;
  const dealer = s.players[dealerSeat(s)].id;
  return {
    you: viewer,
    phase: s.phase,
    currentPlayer,
    winner: s.winner,
    players: s.players.map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      seatWind: seatWind(s, p.id),
      isDealer: p.id === dealer,
      handCount: p.hand.length,
      melds: structuredClone(p.melds),
      discards: structuredClone(p.discards),
      flowers: structuredClone(p.flowers),
    })),
    hand: me ? sortTiles(me.hand).map((t) => ({ ...t })) : [],
    drawn: me && s.turn === viewer && s.drawn ? { ...s.drawn } : null,
    turn: s.turn,
    step: s.step,
    wallCount: s.wall.length,
    wallTotal: s.rules.flowers ? 144 : 136,
    roundWind: roundWind(s),
    handNumber: s.hand + 1,
    totalHands: totalHands(s),
    dealer,
    lastDiscard: s.lastDiscard ? structuredClone(s.lastDiscard) : null,
    calls: c && s.phase === 'playing' ? { discarder: c.discarder, tile: { ...c.tile }, youAreAsked: asked, youAnswered: answered } : null,
    legalActions: me ? legalActions(s, viewer).map(({ player: _, ...a }) => a) : [],
    result: s.phase === 'playing' ? null : structuredClone(s.result),
    rules: { ...s.rules },
    log: structuredClone(s.log.slice(-VIEW_LOG_LIMIT)),
  };
}

// ── Anropsfasens timer (läses av värden; motorn har ingen klocka) ──────

/** Anropsfasen har en egen, kort tidsgräns; nyckeln är kastet. */
export function turnLimit(s: State): { ms: number; key: string } | null {
  if (s.phase !== 'playing' || s.step !== 'calls') return null;
  return { ms: CALL_MS, key: `anrop-${s.hand}-${s.discardCount}` };
}

/** När anropstiden går ut passar spelaren. */
export function timeoutAction(s: State, player: PlayerId): { type: 'pass' } | null {
  return legalActions(s, player).some((a) => a.type === 'pass') ? { type: 'pass' } : null;
}
