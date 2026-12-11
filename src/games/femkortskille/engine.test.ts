import { describe, expect, it } from 'vitest';
import { createDeck, type Card } from '../../engine/cards';
import { nextRandom } from '../../engine/rng';
import type { Personality } from '../../bots/bot';
import { chooseFemkort } from './bot';
import {
  applyAction,
  createGame,
  currentPlayer,
  FemkortError,
  legalActions,
  playableCards,
  trickWinner,
  viewFor,
} from './engine';
import { femkortskille } from './index';
import type { Action, PlayerId, Rules, State, View } from './types';

const P3 = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Bo' },
  { id: 'c', name: 'Cia' },
];
const P4 = [...P3, { id: 'd', name: 'Dan' }];

const knock = (player: PlayerId): Action => ({ type: 'knock', player });
const pass = (player: PlayerId): Action => ({ type: 'pass', player });
const check = (player: PlayerId): Action => ({ type: 'check', player });
const play = (player: PlayerId, card: number): Action => ({ type: 'play', player, card });
const run = (s: State, ...actions: Action[]) => actions.reduce(applyAction, s);

/**
 * Bestämd giv: given `dealer` (spelaren efter given är förhand), händer som
 * rang-listor och `extra` = rangerna som knackarna får (i knackarordning, två var).
 */
function rigged(opts: {
  players?: typeof P4;
  dealer: PlayerId;
  hands: Record<PlayerId, number[]>;
  extra?: Record<PlayerId, number[]>;
  rules?: Partial<Rules>;
}): State {
  const players = opts.players ?? P4;
  const s = createGame(players, opts.rules, 1);
  const pool = createDeck('kille');
  const take = (rank: number): Card => {
    const i = pool.findIndex((c) => c.rank === rank);
    if (i < 0) throw new Error(`Slut på rang ${rank}`);
    return pool.splice(i, 1)[0];
  };
  const n = players.length;
  const seat = players.findIndex((p) => p.id === opts.dealer);
  const order = Array.from({ length: n }, (_, k) => players[(seat + 1 + k) % n].id);
  const r = s.round;
  r.dealer = opts.dealer;
  r.eldest = order[0];
  r.order = order;
  r.decideQueue = order.slice();
  for (const id of order) r.hands[id] = (opts.hands[id] ?? []).map(take);
  // Extrakorten delas ett i taget i knackarordning, så lägg dem överst i rätt ordning.
  const extra = opts.extra ?? {};
  const top: Card[] = [];
  for (let c = 0; c < 2; c++) {
    for (const id of order) if (extra[id]) top.push(take(extra[id][c]));
  }
  r.deck = [...top, ...pool];
  return s;
}

const cardOf = (s: State, id: PlayerId, rank: number) => {
  const c = s.round.hands[id].find((x) => x.rank === rank);
  if (!c) throw new Error(`${id} har inte rang ${rank}`);
  return c.id;
};
const p = (s: State, id: PlayerId, rank: number) => play(id, cardOf(s, id, rank));
const chips = (s: State, id: PlayerId) => s.players.find((x) => x.id === id)!.chips;

describe('giv', () => {
  it('ger tre kort var och lägger insatserna i potten', () => {
    const s = createGame(P4, { startingChips: 10, ante: 2 }, 'giv');
    expect(s.pot).toBe(8);
    for (const pl of s.players) {
      expect(pl.chips).toBe(8);
      expect(s.round.hands[pl.id]).toHaveLength(3);
    }
    expect(s.round.deck).toHaveLength(42 - 12);
    const ids = [...Object.values(s.round.hands).flat(), ...s.round.deck].map((c) => c.id);
    expect(new Set(ids).size).toBe(42);
  });

  it('börjar med förhand och slutar med given', () => {
    const s = createGame(P4, {}, 42);
    const seat = P4.findIndex((x) => x.id === s.round.dealer);
    expect(s.round.eldest).toBe(P4[(seat + 1) % 4].id);
    expect(s.round.order.at(-1)).toBe(s.round.dealer);
    expect(currentPlayer(s)).toBe(s.round.eldest);
  });

  it('vägrar fel antal spelare och dubbla id', () => {
    expect(() => createGame(P4.slice(0, 2))).toThrow(FemkortError);
    expect(() => createGame([P4[0], P4[0], P4[1]])).toThrow(FemkortError);
  });

  it('är deterministisk med samma frö', () => {
    const playOut = (seed: string) => {
      let s = createGame(P4, {}, seed);
      let random = 7;
      for (let i = 0; i < 300 && s.phase !== 'gameOver'; i++) {
        if (s.phase === 'roundOver') {
          s = applyAction(s, { type: 'nextRound' });
          continue;
        }
        const legal = legalActions(s, currentPlayer(s)!);
        let v: number;
        [v, random] = nextRandom(random);
        s = applyAction(s, legal[Math.floor(v * legal.length)]);
      }
      return s;
    };
    expect(createGame(P4, {}, 'samma')).toEqual(createGame(P4, {}, 'samma'));
    expect(playOut('samma')).toEqual(playOut('samma'));
  });

  it('applyAction ändrar inte indata', () => {
    const s = createGame(P4, {}, 'ren');
    const copy = structuredClone(s);
    applyAction(s, knock(currentPlayer(s)!));
    expect(s).toEqual(copy);
  });
});

describe('beslut', () => {
  // Given d → förhand a, sedan b, c, d.
  const base = () => rigged({ dealer: 'd', hands: { a: [1, 2, 3], b: [4, 5, 6], c: [7, 8, 9], d: [10, 11, 12] } });

  it('går i ordning och tillåter inte drag i otur', () => {
    const s = base();
    expect(currentPlayer(s)).toBe('a');
    expect(() => applyAction(s, knock('b'))).toThrow('Det är inte din tur.');
    const s2 = run(s, pass('a'));
    expect(currentPlayer(s2)).toBe('b');
  });

  it('vänta är inte tillåtet efter en knack', () => {
    const s = run(base(), check('a'), knock('b'));
    expect(legalActions(s, 'c').map((a) => a.type)).toEqual(['knock', 'pass']);
    expect(() => applyAction(s, check('c'))).toThrow(FemkortError);
  });

  it('de som väntade beslutar igen, i samma ordning, utan att få vänta', () => {
    let s = run(base(), check('a'), check('b'), knock('c'), pass('d'));
    expect(s.round.stage).toBe('decide');
    expect(currentPlayer(s)).toBe('a');
    expect(legalActions(s, 'a').map((a) => a.type)).toEqual(['knock', 'pass']);
    s = run(s, knock('a'));
    expect(currentPlayer(s)).toBe('b');
    s = run(s, pass('b'));
    expect(s.round.stage).toBe('tricks');
    expect(s.round.knockers).toEqual(['a', 'c']);
  });

  it('besluten är offentliga i vyn', () => {
    const s = run(base(), check('a'), knock('b'));
    const v = viewFor(s, 'd');
    expect(v.players.map((x) => x.decision)).toEqual(['check', 'knock', null, null]);
  });

  it('ingen knackar: given blir ogiltig och potten står kvar', () => {
    let s = run(base(), check('a'), pass('b'), pass('c'), check('d'), pass('a'), pass('d'));
    expect(s.phase).toBe('roundOver');
    expect(s.round.result!.kind).toBe('void');
    expect(s.pot).toBe(4);
    s = applyAction(s, { type: 'nextRound' });
    expect(s.pot).toBe(8);
    expect(s.round.dealer).toBe('a');
    expect(s.round.eldest).toBe('b');
  });

  it('en ensam knackare vinner potten direkt', () => {
    const s = run(base(), pass('a'), knock('b'), pass('c'), pass('d'));
    expect(s.phase).toBe('roundOver');
    expect(s.round.result).toMatchObject({ kind: 'single', winner: 'b', potWon: 4, payments: [] });
    expect(chips(s, 'b')).toBe(19 + 4);
    expect(s.pot).toBe(0);
  });

  it('knackarna får två kort till, de andra lägger ner', () => {
    const s = run(base(), knock('a'), pass('b'), knock('c'), pass('d'));
    expect(s.round.hands.a).toHaveLength(5);
    expect(s.round.hands.c).toHaveLength(5);
    expect(s.round.hands.b).toHaveLength(0);
    expect(currentPlayer(s)).toBe('a');
    expect(viewFor(s, 'b').hand).toHaveLength(0);
  });
});

describe('stick', () => {
  it('måste gå över om möjligt, lika rang räknas som att gå över', () => {
    const hand = createDeck().filter((c) => [5, 10, 15].includes(c.rank) && c.id % 2 === 0);
    const led = { player: 'x', card: createDeck().find((c) => c.rank === 10 && c.id % 2 === 1)! };
    expect(playableCards(hand, [led]).map((c) => c.rank).sort()).toEqual([10, 15]);
    const high = { player: 'x', card: createDeck().find((c) => c.rank === 20)! };
    expect(playableCards(hand, [high])).toHaveLength(3);
    expect(playableCards(hand, [])).toHaveLength(3);
  });

  it('vid lika rang vinner det senare kortet', () => {
    const d = createDeck();
    const t = [
      { player: 'a', card: d[20] },
      { player: 'b', card: d[21] },
      { player: 'c', card: d[4] },
    ];
    expect(d[20].rank).toBe(d[21].rank);
    expect(trickWinner(t)).toBe('b');
  });

  it('sista sticket vinner potten och förlorarna betalar potten', () => {
    // Given d, förhand a. a, b, c knackar.
    let s = rigged({
      dealer: 'd',
      hands: { a: [20, 1, 2], b: [19, 3, 4], c: [18, 5, 6], d: [7, 8, 9] },
      extra: { a: [10, 11], b: [12, 13], c: [14, 15] },
    });
    s = run(s, knock('a'), knock('b'), knock('c'), pass('d'));
    expect(s.round.hands.a.map((c) => c.rank).sort((x, y) => x - y)).toEqual([1, 2, 10, 11, 20]);
    // Stick 1: a leder 1; b måste gå över (allt går över).
    s = run(s, p(s, 'a', 1));
    expect(legalActions(s, 'b')).toHaveLength(5);
    s = run(s, p(s, 'b', 3), p(s, 'c', 5)); // c vinner
    expect(s.round.lastTrick!.winner).toBe('c');
    expect(currentPlayer(s)).toBe('c');
    s = run(s, p(s, 'c', 6), p(s, 'a', 10), p(s, 'b', 12)); // b vinner
    expect(currentPlayer(s)).toBe('b');
    s = run(s, p(s, 'b', 4), p(s, 'c', 14));
    // a måste gå över 14 och har bara 20 som gör det (2 och 11 går inte).
    expect(legalActions(s, 'a')).toEqual([play('a', cardOf(s, 'a', 20))]);
    expect(() => applyAction(s, p(s, 'a', 2))).toThrow('Du måste gå över om du kan.');
    s = run(s, p(s, 'a', 20)); // a vinner
    expect(currentPlayer(s)).toBe('a');
    s = run(s, p(s, 'a', 2), p(s, 'b', 13), p(s, 'c', 15)); // c vinner
    s = run(s, p(s, 'c', 18), p(s, 'a', 11), p(s, 'b', 19)); // b tar sista sticket
    expect(s.phase).toBe('roundOver');
    const res = s.round.result!;
    expect(res.kind).toBe('tricks');
    expect(res.winner).toBe('b');
    expect(res.potWon).toBe(4);
    expect(res.payments).toEqual([
      { player: 'a', amount: 4 },
      { player: 'c', amount: 4 },
    ]);
    expect(chips(s, 'b')).toBe(19 + 4 + 8);
    expect(chips(s, 'a')).toBe(15);
    expect(chips(s, 'c')).toBe(15);
    expect(chips(s, 'd')).toBe(19);
    expect(s.pot).toBe(0);
    expect(viewFor(s, 'a').players.find((x) => x.id === 'c')!.tricksWon).toBe(2);
  });

  it('loserPaymentsTo nextPot lägger förlorarnas betalning i nästa pott', () => {
    let s = rigged({
      dealer: 'c',
      players: P3,
      hands: { a: [20, 1, 2], b: [19, 3, 4], c: [5, 6, 7] },
      extra: { a: [8, 9], b: [10, 11] },
      rules: { loserPaymentsTo: 'nextPot' },
    });
    s = run(s, knock('a'), knock('b'), pass('c'));
    while (s.phase === 'playing') {
      const cur = currentPlayer(s)!;
      s = applyAction(s, legalActions(s, cur)[0]);
    }
    const res = s.round.result!;
    expect(res.payments).toHaveLength(1);
    expect(res.potAfter).toBe(3);
    expect(s.pot).toBe(3);
  });
});

describe('utslagning', () => {
  it('spelare utan marker åker ut och sist kvar vinner', () => {
    let s = rigged({
      dealer: 'c',
      players: P3,
      hands: { a: [20, 1, 2], b: [19, 3, 4], c: [5, 6, 7] },
      extra: { a: [8, 9], b: [10, 11] },
      rules: { startingChips: 4 },
    });
    // c har 3 marker kvar efter insatsen; låt c bara ha 0 kvar.
    s.players[2].chips = 0;
    s = run(s, knock('a'), knock('b'), pass('c'));
    while (s.phase === 'playing') s = applyAction(s, legalActions(s, currentPlayer(s)!).at(-1)!);
    expect(s.round.result!.eliminated).toContain('c');
    expect(s.players[2].out).toBe(true);
    // Förloraren betalar 3 (potten) av sina 3 och åker ut, så spelet är slut.
    expect(s.phase).toBe('gameOver');
    expect(s.winner).toBe(s.round.result!.winner);
    expect(currentPlayer(s)).toBeNull();
    expect(() => applyAction(s, { type: 'nextRound' })).toThrow(FemkortError);
    expect(s.players.reduce((sum, x) => sum + x.chips, 0) + s.pot).toBe(9);
  });

  it('given hoppar över utslagna', () => {
    let s = rigged({ dealer: 'a', hands: { a: [1, 2, 3], b: [4, 5, 6], c: [7, 8, 9], d: [10, 11, 12] } });
    s.players[1].chips = 0;
    s.players[1].out = true;
    s.round.order = ['c', 'd', 'a'];
    s.round.decideQueue = ['c', 'd', 'a'];
    s.round.eldest = 'c';
    s = run(s, knock('c'), pass('d'), pass('a'));
    s = applyAction(s, { type: 'nextRound' });
    expect(s.round.dealer).toBe('c');
    expect(s.round.order).toEqual(['d', 'a', 'c']);
    expect(s.round.hands.b).toHaveLength(0);
  });
});

// ── Fuzz ─────────────────────────────────────────────────────────────

function collectCardIds(x: unknown, out: number[]): void {
  if (Array.isArray(x)) {
    for (const v of x) collectCardIds(v, out);
  } else if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (typeof o.id === 'number' && typeof o.rank === 'number' && 'kind' in o) out.push(o.id);
    for (const v of Object.values(o)) collectCardIds(v, out);
  }
}

function checkView(s: State, v: View, viewer: PlayerId, playedThisDeal: Set<number>, playedEver: Set<number>, checkLog: boolean) {
  const own = new Set((s.round.hands[viewer] ?? []).map((c) => c.id));
  const ids: number[] = [];
  collectCardIds({ ...v, log: [] }, ids);
  for (const id of ids) {
    if (!own.has(id) && !playedThisDeal.has(id)) throw new Error(`${viewer} ser dolt kort ${id}`);
  }
  // Loggen är densamma för alla; kontrollera den bara i åskådarvyn.
  if (checkLog) {
    const logIds: number[] = [];
    collectCardIds(v.log, logIds);
    for (const id of logIds) if (!playedEver.has(id)) throw new Error(`loggen visar ospelat kort ${id}`);
  }
  if ('deck' in v) throw new Error('vyn innehåller leken');
}

function fuzzGame(seed: number, players: typeof P4, useBot: boolean): void {
  let s = createGame(players, { startingChips: 3 }, seed);
  let rnd = seed;
  const random = () => {
    let v: number;
    [v, rnd] = nextRandom(rnd);
    return v;
  };
  const personalities: Personality[] = ['forsiktig', 'slumpartad', 'berakande'];
  let playedThisDeal = new Set<number>();
  const playedEver = new Set<number>();
  const viewers = [...players.map((x) => x.id), 'åskådare'];

  for (let step = 0; step < 20000; step++) {
    for (const id of viewers) checkView(s, viewFor(s, id), id, playedThisDeal, playedEver, id === 'åskådare');
    if (s.phase === 'gameOver') {
      const left = s.players.filter((x) => x.chips > 0);
      if (left.length > 1) throw new Error('slut med flera kvar');
      return;
    }
    if (s.phase === 'roundOver') {
      s = femkortskille.apply(s, { type: 'nextRound' });
      playedThisDeal = new Set();
      continue;
    }
    const cur = femkortskille.current(s);
    if (cur === null) throw new Error('ingen tur under spel');
    const legal = femkortskille.legal(s, cur);
    if (legal.length === 0) throw new Error('inga drag');
    let action: Action;
    if (useBot) {
      const v = femkortskille.view(s, cur);
      const choice = femkortskille.bot(v, personalities[seatIndex(players, cur) % 3], random);
      action = { ...choice, player: cur } as Action;
    } else {
      action = legal[Math.floor(random() * legal.length)];
    }
    if (action.type === 'play') {
      playedThisDeal.add(action.card);
      playedEver.add(action.card);
    }
    const before = s.players.reduce((sum, x) => sum + x.chips, 0) + s.pot;
    s = femkortskille.apply(s, action);
    const after = s.players.reduce((sum, x) => sum + x.chips, 0) + s.pot;
    if (before !== after) throw new Error('marker försvann');
  }
  throw new Error(`partiet tog inte slut (frö ${seed})`);
}

const seatIndex = (players: typeof P4, id: PlayerId) => players.findIndex((x) => x.id === id);

describe('fuzz', () => {
  const tables = [3, 4, 5, 3, 4, 6, 8].map((n) =>
    Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Spelare ${i}` })),
  );

  it('slumpdrag: inga dolda kort läcker och partier tar slut', () => {
    for (let i = 0; i < 100; i++) fuzzGame(1000 + i, tables[i % tables.length], false);
  }, 20000);

  it('botar: alltid tillåtna drag och partier tar slut', () => {
    for (let i = 0; i < 50; i++) fuzzGame(5000 + i, tables[i % tables.length], true);
  }, 20000);
});

describe('bot', () => {
  it('knackar med Kille och passar med svag hand', () => {
    const strong = rigged({ dealer: 'd', hands: { a: [20, 18, 3], b: [1, 2, 3], c: [4, 5, 6], d: [7, 8, 9] } });
    expect(chooseFemkort(viewFor(strong, 'a'), 'berakande', () => 0.5)).toEqual({ type: 'knock' });
    const weak = rigged({ dealer: 'd', hands: { a: [1, 2, 3], b: [4, 5, 6], c: [7, 8, 9], d: [10, 11, 12] } });
    expect(chooseFemkort(viewFor(weak, 'a'), 'forsiktig', () => 0.5)).toEqual({ type: 'pass' });
  });

  it('knackar när alla andra har passat', () => {
    const s = run(
      rigged({ dealer: 'd', hands: { a: [1, 2, 3], b: [4, 5, 6], c: [7, 8, 9], d: [10, 11, 12] } }),
      pass('a'),
      pass('b'),
      pass('c'),
    );
    expect(chooseFemkort(viewFor(s, 'd'), 'forsiktig', () => 0.5)).toEqual({ type: 'knock' });
  });

  it('går över billigt och sparar det bästa kortet', () => {
    let s = rigged({
      dealer: 'c',
      players: P3,
      hands: { a: [10, 1, 2], b: [20, 12, 15], c: [5, 6, 7] },
      extra: { a: [3, 4], b: [16, 17] },
    });
    s = run(s, knock('a'), knock('b'), pass('c'), p(s, 'a', 10));
    const choice = chooseFemkort(viewFor(s, 'b'), 'berakande', () => 0.5);
    expect(choice).toEqual({ type: 'play', card: cardOf(s, 'b', 12) });
  });
});
