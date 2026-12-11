import { describe, expect, it } from 'vitest';
import type { Personality } from '../../bots/bot';
import { createDeck, type Card } from '../../engine/cards';
import { nextRandom } from '../../engine/rng';
import type { PlayerId } from '../../engine/types';
import { chooseKryp } from './bot';
import {
  applyAction,
  createGame,
  currentPlayer,
  KrypkilleError,
  legalActions,
  nextAliveAfter,
  viewFor,
} from './engine';
import { krypkille } from './index';
import type { Action, Rules, State } from './types';

const P = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ id: String.fromCharCode(97 + i), name: `Spelare ${i + 1}` }));
const P3 = P(3);
const P4 = P(4);

/** Bestämd giv: varje spelares hand som rang-listor. Förhand = vänster om given. */
function rig(opts: {
  players?: { id: string; name: string }[];
  dealer: PlayerId;
  hands: Record<PlayerId, number[]>;
  rules?: Partial<Rules>;
  lives?: Record<PlayerId, number>;
}): State {
  const s = createGame(opts.players ?? P3, opts.rules, 1);
  for (const p of s.players) if (opts.lives?.[p.id] !== undefined) p.lives = opts.lives[p.id];
  const pool = createDeck();
  const take = (rank: number): Card => {
    const i = pool.findIndex((c) => c.rank === rank);
    if (i < 0) throw new Error(`Slut på rang ${rank}`);
    return pool.splice(i, 1)[0];
  };
  const r = s.round;
  for (const p of s.players) r.hands[p.id] = (opts.hands[p.id] ?? []).map(take);
  r.setAside = pool;
  r.dealer = opts.dealer;
  r.tricksTotal = Math.max(...Object.values(opts.hands).map((h) => h.length));
  r.trickNumber = 1;
  r.played = [];
  r.leader = r.turn = nextAliveAfter(s, opts.dealer);
  return s;
}

const play = (s: State, player: PlayerId, rank: number): State => {
  const card = s.round.hands[player].find((c) => c.rank === rank);
  if (!card) throw new Error(`${player} har inte rang ${rank}`);
  return applyAction(s, { type: 'play', player, card: card.id });
};
const legalRanks = (s: State, p: PlayerId) =>
  legalActions(s, p)
    .map((a) => s.round.hands[p].find((c) => c.id === a.card)!.rank)
    .sort((a, b) => a - b);

describe('giv', () => {
  it.each([3, 4, 5, 6, 7])('delar ut rätt antal kort till %i spelare', (n) => {
    const s = createGame(P(n), {}, `giv${n}`);
    const each = Math.floor(42 / n);
    for (const p of s.players) expect(s.round.hands[p.id]).toHaveLength(each);
    expect(s.round.setAside).toHaveLength(42 - each * n);
    expect(s.round.tricksTotal).toBe(each);
    const ids = [...Object.values(s.round.hands).flat(), ...s.round.setAside].map((c) => c.id);
    expect(new Set(ids).size).toBe(42);
  });

  it('förhand (vänster om given) spelar ut först', () => {
    const s = createGame(P4, {}, 42);
    const seat = s.players.findIndex((p) => p.id === s.round.dealer);
    expect(currentPlayer(s)).toBe(P4[(seat + 1) % 4].id);
  });

  it('vägrar fel antal spelare, dubbla id och liv < 1', () => {
    expect(() => createGame(P(2))).toThrow(KrypkilleError);
    expect(() => createGame(P(8))).toThrow(KrypkilleError);
    expect(() => createGame([P3[0], P3[0], P3[1]])).toThrow(KrypkilleError);
    expect(() => createGame(P3, { startingLives: 0 })).toThrow(KrypkilleError);
  });

  it('standardregler', () => {
    expect(krypkille.withDefaults()).toEqual({ startingLives: 1, mustHead: false });
    expect(krypkille.withDefaults({ mustHead: true }).mustHead).toBe(true);
  });

  it('är deterministisk med samma frö och muterar inte indata', () => {
    const a = createGame(P4, {}, 'samma');
    const b = createGame(P4, {}, 'samma');
    expect(a).toEqual(b);
    const snapshot = structuredClone(a);
    const p = currentPlayer(a)!;
    const act = legalActions(a, p)[0];
    const a2 = applyAction(a, act);
    expect(a).toEqual(snapshot);
    expect(a2).toEqual(applyAction(b, act));
    expect(a2).not.toEqual(a);
  });
});

describe('gå över eller krypa', () => {
  // Given c → förhand a, sedan b, sedan c.
  const base = () => rig({ dealer: 'c', hands: { a: [10, 2], b: [12, 10, 3], c: [8, 5, 1] } });

  it('den som spelar ut får lägga vilket kort som helst', () => {
    const s = rig({ dealer: 'c', hands: { a: [10, 2, 7], b: [12, 10, 3], c: [8, 5, 1] } });
    expect(legalRanks(s, 'a')).toEqual([2, 7, 10]);
    expect(legalRanks(s, 'b')).toEqual([]);
  });

  it('följande spelare: lika eller högre, eller lägsta kortet', () => {
    let s = rig({ dealer: 'c', hands: { a: [10, 2, 7], b: [12, 10, 3], c: [8, 5, 1] } });
    s = play(s, 'a', 10);
    expect(legalRanks(s, 'b')).toEqual([3, 10, 12]); // lika rang får gå över
    s = play(s, 'b', 10);
    expect(legalRanks(s, 'c')).toEqual([1]); // kan inte gå över → krypa
    expect(() => play(s, 'c', 5)).toThrow(KrypkilleError);
    s = play(s, 'c', 1);
    // Senare lika kort vinner: b leder nästa stick.
    expect(s.round.lastTrick!.winner).toBe('b');
    expect(currentPlayer(s)).toBe('b');
    expect(s.round.tricksWon.b).toBe(1);
  });

  it('krypa med vilket som helst av två lika låga kort', () => {
    let s = rig({ dealer: 'c', hands: { a: [10, 7], b: [3, 3, 5], c: [8, 1] } });
    s = play(s, 'a', 10);
    const ids = legalActions(s, 'b').map((a) => a.card);
    expect(ids).toHaveLength(2);
    expect(s.round.hands.b.filter((c) => ids.includes(c.id)).every((c) => c.rank === 3)).toBe(true);
  });

  it('mustHead: den som kan gå över måste göra det', () => {
    let s = rig({
      dealer: 'c',
      hands: { a: [10, 2, 7], b: [12, 10, 3], c: [8, 5, 1] },
      rules: { mustHead: true },
    });
    s = play(s, 'a', 10);
    expect(legalRanks(s, 'b')).toEqual([10, 12]);
    expect(() => play(s, 'b', 3)).toThrow(KrypkilleError);
    s = play(s, 'b', 12);
    expect(legalRanks(s, 'c')).toEqual([1]);
  });

  it('fel spelare eller okänt kort kastar', () => {
    const s = base();
    expect(() => play(s, 'b', 12)).toThrow(KrypkilleError);
    expect(() => applyAction(s, { type: 'play', player: 'a', card: 999 })).toThrow(KrypkilleError);
    expect(() => applyAction(s, { type: 'nextRound' })).toThrow(KrypkilleError);
  });
});

describe('sista sticket', () => {
  it('den som inte kan gå över måste krypa', () => {
    let s = rig({ players: P4, dealer: 'd', hands: { a: [5, 1], b: [6, 2], c: [7, 9], d: [8, 3] } });
    s = play(s, 'a', 5);
    s = play(s, 'b', 6);
    s = play(s, 'c', 9);
    expect(() => play(s, 'd', 8)).toThrow(KrypkilleError);
    s = play(s, 'd', 3);
    expect(currentPlayer(s)).toBe('c');
  });

  it('högsta kort i sista sticket förlorar, lika = alla förlorar', () => {
    let s = rig({
      players: P4,
      dealer: 'd',
      hands: { a: [9, 1], b: [4, 2], c: [3, 7], d: [8, 7] },
      lives: { a: 2, b: 2, c: 2, d: 2 },
    });
    s = play(s, 'a', 9);
    s = play(s, 'b', 2);
    s = play(s, 'c', 3);
    s = play(s, 'd', 7);
    expect(currentPlayer(s)).toBe('a');
    expect(s.round.trickNumber).toBe(2);
    s = play(s, 'a', 1);
    s = play(s, 'b', 4);
    s = play(s, 'c', 7);
    s = play(s, 'd', 8);
    // Sista sticket: d har 8 ensam högst.
    expect(s.phase).toBe('roundOver');
    expect(s.round.result!.losers).toEqual(['d']);
    expect(s.players.find((p) => p.id === 'd')!.lives).toBe(1);
    expect(s.round.lastTrick!.winner).toBeNull();
  });

  it('lika höga kort i sista sticket: alla med det kortet förlorar', () => {
    let s = rig({ dealer: 'c', hands: { a: [7], b: [7], c: [2] }, lives: { a: 2, b: 2, c: 2 } });
    s = play(s, 'a', 7);
    s = play(s, 'b', 7);
    s = play(s, 'c', 2);
    expect(s.round.result!.losers.sort()).toEqual(['a', 'b']);
    expect(s.round.result!.voided).toBe(false);
    expect(s.players.map((p) => p.lives)).toEqual([1, 1, 2]);
  });

  it('ogiltig giv om alla kvarvarande skulle åka ut', () => {
    let s = rig({ dealer: 'c', hands: { a: [7], b: [7], c: [] }, lives: { c: 0 } });
    s = play(s, 'a', 7);
    s = play(s, 'b', 7);
    expect(s.phase).toBe('roundOver');
    expect(s.round.result!.voided).toBe(true);
    expect(s.round.result!.losers).toEqual([]);
    expect(s.round.result!.highest).toEqual(['a', 'b']);
    expect(s.players.map((p) => p.lives)).toEqual([1, 1, 0]);
  });

  it('utslagning, givrotation som hoppar över utslagna och spelets slut', () => {
    let s = rig({ players: P4, dealer: 'a', hands: { a: [1], b: [9], c: [2], d: [3] } });
    s = play(s, 'b', 9);
    s = play(s, 'c', 2);
    s = play(s, 'd', 3);
    s = play(s, 'a', 1);
    expect(s.round.result!.eliminated).toEqual(['b']);
    expect(s.phase).toBe('roundOver');
    s = applyAction(s, { type: 'nextRound' });
    expect(s.round.dealer).toBe('c'); // b är ute
    expect(s.round.hands.b).toHaveLength(0);
    for (const id of ['a', 'c', 'd']) expect(s.round.hands[id]).toHaveLength(14);
    expect(currentPlayer(s)).toBe('d');
    expect(viewFor(s, 'a').players.find((p) => p.id === 'b')!.out).toBe(true);

    // Rigga en tvåkorts-giv för att avsluta spelet: a och c åker ut i tur och ordning.
    s = rig({ players: P4, dealer: 'a', hands: { a: [9], b: [], c: [2], d: [3] }, lives: { b: 0 } });
    s.players.find((p) => p.id === 'b')!.lives = 0;
    s.round.leader = s.round.turn = 'c';
    s = play(s, 'c', 2);
    s = play(s, 'd', 3);
    s = play(s, 'a', 9);
    expect(s.phase).toBe('roundOver');
    s = rig({ players: P4, dealer: 'a', hands: { c: [5], d: [4] }, lives: { a: 0, b: 0 } });
    s.round.leader = s.round.turn = 'c';
    s = play(s, 'c', 5);
    s = play(s, 'd', 4);
    expect(s.phase).toBe('gameOver');
    expect(s.winner).toBe('d');
    expect(krypkille.current(s)).toBeNull();
    expect(() => applyAction(s, { type: 'nextRound' })).toThrow(KrypkilleError);
  });
});

describe('vyer', () => {
  it('visar egen hand sorterad högt till lågt och inget annat', () => {
    const s = createGame(P4, {}, 'vy');
    const v = viewFor(s, 'a');
    expect(v.hand).toHaveLength(10);
    for (let i = 1; i < v.hand.length; i++) expect(v.hand[i - 1].rank).toBeGreaterThanOrEqual(v.hand[i].rank);
    expect(v.players.every((p) => p.cardCount === 10)).toBe(true);
    expect(v.tricksTotal).toBe(10);
    expect(v.isFinalTrick).toBe(false);
    const spec = viewFor(s, 'okänd');
    expect(spec.hand).toEqual([]);
    expect(spec.legalActions).toEqual([]);
    const cur = viewFor(s, currentPlayer(s)!);
    expect(cur.legalActions.every((a) => a.type === 'play' && !('player' in a))).toBe(true);
    expect(JSON.stringify(v)).not.toContain('setAside');
  });
});

// ── Fuzz ─────────────────────────────────────────────────────────────

function allowedIds(s: State, viewer: PlayerId, publicIds: Set<number>): Set<number> {
  const ok = new Set<number>(publicIds);
  for (const c of s.round.hands[viewer] ?? []) ok.add(c.id);
  for (const c of s.round.played) ok.add(c.id);
  return ok;
}

/** Samla alla kort-id som förekommer i en vy (objekt med id+rank+kind). */
function collectCardIds(x: unknown, out: number[]): void {
  if (Array.isArray(x)) {
    for (const v of x) collectCardIds(v, out);
  } else if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (typeof o.id === 'number' && typeof o.rank === 'number' && 'kind' in o) out.push(o.id);
    for (const v of Object.values(o)) collectCardIds(v, out);
  }
}

function checkViews(s: State, publicIds: Set<number>): void {
  const viewers = [...s.players.map((p) => p.id), 'åskådare'];
  for (const id of viewers) {
    const v = viewFor(s, id);
    const ok = allowedIds(s, id, publicIds);
    const ids: number[] = [];
    collectCardIds(v, ids);
    for (const cid of ids) if (!ok.has(cid)) throw new Error(`Läcka: ${id} ser kort ${cid}`);
    // legalActions refererar bara egna kort
    const own = new Set((s.round.hands[id] ?? []).map((c) => c.id));
    for (const a of v.legalActions) if (!own.has(a.card)) throw new Error('Otillåten handling i vy');
  }
}

describe('fuzz', () => {
  it('slumpade och bot-spelade partier läcker inga kort och tar slut', () => {
    const personalities: Personality[] = ['forsiktig', 'slumpartad', 'berakande'];
    let r = 12345;
    const rand = () => {
      const [v, n] = nextRandom(r);
      r = n;
      return v;
    };
    for (let g = 0; g < 150; g++) {
      const n = 3 + (g % 5);
      const useBots = g % 3 === 0;
      let s = createGame(P(n), { startingLives: g % 5 === 0 ? 2 : 1, mustHead: g % 4 === 1 }, `fuzz${g}`);
      let steps = 0;
      const publicIds = new Set<number>(); // alla kort som spelats öppet i partiet
      while (s.phase !== 'gameOver') {
        if (++steps > 5000) throw new Error('Partiet tar inte slut');
        if (g % 25 === 0 || steps % 11 === 0) checkViews(s, publicIds);
        if (s.phase === 'roundOver') {
          checkViews(s, publicIds);
          s = applyAction(s, { type: 'nextRound' });
          continue;
        }
        const p = currentPlayer(s)!;
        let action: Action;
        if (useBots) {
          const v = viewFor(s, p);
          const c = chooseKryp(v, personalities[(g + steps) % 3], rand);
          if (!v.legalActions.some((a) => a.card === c.card)) throw new Error('Boten valde otillåtet drag');
          action = { ...c, player: p };
        } else {
          const acts = legalActions(s, p);
          if (acts.length === 0) throw new Error('Inga drag');
          action = acts[Math.floor(rand() * acts.length)];
        }
        s = applyAction(s, action);
        publicIds.add(action.card);
      }
      checkViews(s, publicIds);
      if (s.winner === null || s.players.filter((p) => p.lives > 0).length !== 1) {
        throw new Error('Fel vinnare');
      }
    }
  }, 20000);
});
