import { describe, expect, it } from 'vitest';
import { createDeck, DECK_SIZE, KINDS, RANK_OF, kindOf, type Card } from './cards';
import {
  applyAction,
  createGame,
  currentPlayer,
  KilleError,
  legalActions,
  replay,
  viewFor,
} from './game';
import { nextRandom, randomInt } from './rng';
import { P4, rigged } from './testUtils';
import type { Action, GameState, PlayerId } from './types';

const keep = (player: PlayerId): Action => ({ type: 'keep', player });
const swap = (player: PlayerId): Action => ({ type: 'swap', player });
const kind = (s: GameState, id: PlayerId) => kindOf(s.round.hands[id]!);
const play = (s: GameState, ...actions: Action[]) => actions.reduce(applyAction, s);

describe('kortleken', () => {
  it('har 42 kort, två av varje sort, i rätt rangordning', () => {
    const deck = createDeck();
    expect(deck).toHaveLength(42);
    expect(DECK_SIZE).toBe(42);
    expect(new Set(deck.map((c) => c.id)).size).toBe(42);
    for (let r = 0; r < KINDS.length; r++) {
      expect(deck.filter((c) => c.rank === r)).toHaveLength(2);
    }
    const highToLow = [...KINDS].reverse().map((k) => k.name);
    expect(highToLow.slice(0, 6)).toEqual(['Kille', 'Gök', 'Husar', 'Gris', 'Kavall', 'Värdshus']);
    expect(highToLow.slice(6, 18)).toEqual(['12', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1']);
    expect(highToLow.slice(18)).toEqual(['Krans', 'Potta', 'Blare']);
  });
});

describe('giv', () => {
  it('ger varje spelare ett kort och rätt antal liv', () => {
    const s = createGame(P4, { startingLives: 5 }, 'giv');
    for (const p of s.players) {
      expect(p.lives).toBe(5);
      expect(s.round.hands[p.id]).not.toBeNull();
    }
    expect(s.round.deck).toHaveLength(42 - 4);
    const ids = [...Object.values(s.round.hands).map((c) => c!.id), ...s.round.deck.map((c) => c.id)];
    expect(new Set(ids).size).toBe(42);
  });

  it('börjar till vänster om given och slutar med given', () => {
    const s = createGame(P4, {}, 42);
    const seat = s.players.findIndex((p) => p.id === s.round.dealer);
    expect(s.round.order[0]).toBe(P4[(seat + 1) % 4].id);
    expect(s.round.order.at(-1)).toBe(s.round.dealer);
    expect(currentPlayer(s)).toBe(s.round.order[0]);
  });

  it('är deterministisk med samma frö', () => {
    const a = createGame(P4, {}, 'samma');
    const b = createGame(P4, {}, 'samma');
    expect(a).toEqual(b);
    const actions = a.round.order.map((id) => keep(id));
    expect(replay(P4, {}, 'samma', actions)).toEqual(play(b, ...actions));
  });

  it('mulberry32 ger tal i [0,1)', () => {
    let s = 7;
    for (let i = 0; i < 1000; i++) {
      const [v, n] = nextRandom(s);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      s = n;
    }
    expect(randomInt(7, 10)[0]).toBe(randomInt(7, 10)[0]);
  });

  it('vägrar fel antal spelare och dubbla id', () => {
    expect(() => createGame(P4.slice(0, 1))).toThrow(KilleError);
    expect(() => createGame([P4[0], P4[0]])).toThrow(KilleError);
  });
});

describe('byte', () => {
  it('byter kort med grannen till vänster', () => {
    const s0 = rigged({ dealer: 'd', hands: { a: '3', b: '9', c: '5', d: '7' } });
    const s1 = applyAction(s0, swap('a'));
    expect(kind(s1, 'a')).toBe('9');
    expect(kind(s1, 'b')).toBe('3');
    expect(currentPlayer(s1)).toBe('b');
    // De som bytte vet vad den andra har, övriga vet ingenting.
    expect(viewFor(s1, 'a').known).toEqual({ b: s1.round.hands.b });
    expect(viewFor(s1, 'b').known).toEqual({ a: s1.round.hands.a });
    expect(viewFor(s1, 'c').known).toEqual({});
  });

  it('kunskap följer med kortet vid nästa byte', () => {
    const s = play(rigged({ dealer: 'd', hands: { a: '3', b: '9', c: '5', d: '7' } }), swap('a'), swap('b'));
    // a gav bort 3 till b, som gav det vidare till c.
    expect(kind(s, 'c')).toBe('3');
    expect(viewFor(s, 'a').known).toEqual({ c: s.round.hands.c });
  });

  it('behålla ändrar inga kort', () => {
    const s0 = rigged({ dealer: 'd', hands: { a: '3', b: '9', c: '5', d: '7' } });
    const s1 = applyAction(s0, keep('a'));
    expect(s1.round.hands).toEqual(s0.round.hands);
    expect(currentPlayer(s1)).toBe('b');
  });

  it('applyAction ändrar inte det gamla statet', () => {
    const s0 = rigged({ dealer: 'd', hands: { a: '3', b: '9', c: '5', d: '7' } });
    const copy = structuredClone(s0);
    applyAction(s0, swap('a'));
    expect(s0).toEqual(copy);
  });

  it('vägrar drag utanför tur', () => {
    const s = rigged({ dealer: 'd', hands: { a: '3', b: '9', c: '5', d: '7' } });
    expect(legalActions(s, 'b')).toEqual([]);
    expect(() => applyAction(s, keep('b'))).toThrow(KilleError);
    expect(() => applyAction(s, { type: 'nextRound' })).toThrow(KilleError);
  });

  it('given byter med översta kortet i leken', () => {
    const s0 = rigged({ dealer: 'd', hands: { a: '3', b: '9', c: '5', d: 'blare' }, deckTop: '12' });
    const deckBefore = s0.round.deck.length;
    const s = play(s0, keep('a'), keep('b'), keep('c'));
    expect(viewFor(s, 'd').swapTarget).toBe('deck');
    const end = applyAction(s, swap('d'));
    expect(end.round.hands.d).toBeDefined();
    expect(end.round.result!.cards.d.rank).toBe(RANK_OF['12']);
    expect(end.round.deck).toHaveLength(deckBefore - 1);
    expect(end.round.discard.map(kindOf)).toEqual(['blare']);
  });
});

describe('reaktioner (husregler)', () => {
  it('Kille vägrar byte och visas för alla', () => {
    const s = applyAction(rigged({ dealer: 'd', hands: { a: '3', b: 'kille', c: '5', d: '7' } }), swap('a'));
    expect(kind(s, 'a')).toBe('3');
    expect(kind(s, 'b')).toBe('kille');
    expect(viewFor(s, 'c').publicKnown.b.rank).toBe(RANK_OF.kille);
    expect(currentPlayer(s)).toBe('b');
  });

  it('Gök stoppar rundan direkt', () => {
    const s = applyAction(rigged({ dealer: 'd', hands: { a: '3', b: 'gok', c: '5', d: '7' } }), swap('a'));
    expect(s.phase).toBe('roundOver');
    expect(s.round.result!.losers).toEqual(['a']);
  });

  it('Husar ger frågaren ett straff', () => {
    const s = applyAction(
      rigged({ dealer: 'd', hands: { a: '3', b: 'husar', c: '5', d: '7' }, rules: { swapReactions: { husar: 'penalty' } } }),
      swap('a'),
    );
    expect(s.players[0].lives).toBe(2);
    expect(kind(s, 'a')).toBe('3');
    expect(currentPlayer(s)).toBe('b');
  });

  it('Värdshus skickar bytet vidare till nästa', () => {
    const s = applyAction(
      rigged({ dealer: 'd', hands: { a: '3', b: 'vardshus', c: '5', d: '7' }, rules: { swapReactions: { vardshus: 'skip' } } }),
      swap('a'),
    );
    expect(kind(s, 'a')).toBe('5');
    expect(kind(s, 'c')).toBe('3');
    expect(kind(s, 'b')).toBe('vardshus');
  });

  it('utan reaktioner går alla byten igenom', () => {
    const s = applyAction(rigged({ dealer: 'd', hands: { a: '3', b: 'kille', c: '5', d: '7' }, rules: { swapReactions: {} } }), swap('a'));
    expect(kind(s, 'a')).toBe('kille');
  });
});

describe('visning och utslagning', () => {
  const allKeep = (s: GameState) => play(s, ...s.round.order.map(keep));

  it('lägst kort förlorar ett liv', () => {
    const s = allKeep(rigged({ dealer: 'd', hands: { a: '3', b: '9', c: 'krans', d: '7' } }));
    expect(s.phase).toBe('roundOver');
    expect(s.round.result!.losers).toEqual(['c']);
    expect(s.players.map((p) => p.lives)).toEqual([3, 3, 2, 3]);
    expect(viewFor(s, 'a').result!.cards.c.rank).toBe(RANK_OF.krans);
  });

  it('lika lägsta: alla förlorar (allLose)', () => {
    const s = allKeep(rigged({ dealer: 'd', hands: { a: '2', b: '9', c: '2', d: '7' } }));
    expect(s.round.result!.losers.sort()).toEqual(['a', 'c']);
  });

  it('lika lägsta: ingen förlorar (noneLose)', () => {
    const s = allKeep(rigged({ dealer: 'd', hands: { a: '2', b: '9', c: '2', d: '7' }, rules: { tieRule: 'noneLose' } }));
    expect(s.round.result!.losers).toEqual([]);
  });

  it('den som når 0 liv åker ut och hoppas över', () => {
    let s = allKeep(rigged({ dealer: 'd', hands: { a: '3', b: '9', c: 'blare', d: '7' }, lives: { c: 1 } }));
    expect(s.round.result!.eliminated).toEqual(['c']);
    s = applyAction(s, { type: 'nextRound' });
    expect(s.round.dealer).toBe('a');
    expect(s.round.order).toEqual(['b', 'd', 'a']);
    expect(s.round.hands.c).toBeNull();
    // b byter med d, inte med den utslagna c.
    expect(viewFor(s, 'b').swapTarget).toBe('d');
  });

  it('given hoppar över utslagna när den flyttas', () => {
    let s = allKeep(rigged({ dealer: 'c', hands: { a: 'blare', b: '9', c: '3', d: '7' }, lives: { d: 0 } }));
    s = applyAction(s, { type: 'nextRound' });
    expect(s.round.dealer).toBe('a');
  });

  it('partiet slutar när en spelare är kvar', () => {
    const two = P4.slice(0, 2);
    const s = play(rigged({ players: two, dealer: 'b', hands: { a: 'potta', b: '5' }, lives: { a: 1 } }), keep('a'), keep('b'));
    expect(s.phase).toBe('gameOver');
    expect(s.winner).toBe('b');
    expect(() => applyAction(s, { type: 'nextRound' })).toThrow(KilleError);
  });

  it('rundan räknas inte om alla skulle åka ut', () => {
    const two = P4.slice(0, 2);
    const s = play(rigged({ players: two, dealer: 'b', hands: { a: '4', b: '4' }, lives: { a: 1, b: 1 } }), keep('a'), keep('b'));
    expect(s.round.result!.voided).toBe(true);
    expect(s.phase).toBe('roundOver');
  });

  it('byte med utslagen spelare när husregeln tillåter det', () => {
    let s = allKeep(rigged({ dealer: 'd', hands: { a: '3', b: '9', c: 'blare', d: '7' }, lives: { c: 1 }, rules: { swapWithEliminated: true } }));
    s = applyAction(s, { type: 'nextRound' });
    expect(s.round.hands.c).not.toBeNull();
    expect(s.round.order).not.toContain('c');
    expect(viewFor(s, 'b').swapTarget).toBe('c');
  });
});

describe('viewFor läcker aldrig andras kort', () => {
  function cardsIn(value: unknown, out: Card[] = []): Card[] {
    if (Array.isArray(value)) value.forEach((v) => cardsIn(v, out));
    else if (value && typeof value === 'object') {
      const o = value as Record<string, unknown>;
      if (typeof o.id === 'number' && typeof o.rank === 'number') out.push(o as unknown as Card);
      else Object.values(o).forEach((v) => cardsIn(v, out));
    }
    return out;
  }

  function fail(msg: string): never {
    throw new Error(msg);
  }

  function checkViews(s: GameState) {
    for (const p of [...s.players.map((p) => p.id), 'åskådare']) {
      const view = viewFor(s, p);
      const own = s.round.hands[p] ?? null;
      if (JSON.stringify(view.yourCard) !== JSON.stringify(own)) fail(`${p}: fel eget kort`);
      // Allt den vet ska stämma med verkligheten.
      for (const [owner, card] of Object.entries(view.known)) {
        if (s.round.hands[owner]?.id !== card.id) fail(`${p}: felaktig kunskap om ${owner}`);
      }
      const allowed = new Set<number>();
      if (view.yourCard) allowed.add(view.yourCard.id);
      for (const c of Object.values(view.known)) allowed.add(c.id);
      for (const e of view.log) {
        if (e.type === 'reaction') allowed.add(e.card.id);
        if (e.type === 'showdown') Object.values(e.result.cards).forEach((c) => allowed.add(c.id));
      }
      for (const c of cardsIn(view)) if (!allowed.has(c.id)) fail(`${p} ser kort ${c.id}`);
      // Kunskap om andra får bara komma från byten med en själv eller öppna reaktioner.
      if (s.phase === 'playing' && view.roundNumber === 1 && s.log.length === 1) {
        if (Object.keys(view.known).length) fail(`${p}: vet något innan första draget`);
      }
    }
  }

  it('i en färsk giv vet ingen något om de andra', () => {
    const s = createGame(P4, {}, 3);
    for (const p of P4) expect(viewFor(s, p.id).known).toEqual({});
  });

  it('håller i 200 slumpade partier', () => {
    const rulesets = [
      {},
      { swapReactions: { kille: 'refuse', gok: 'stop', husar: 'penalty', vardshus: 'skip' } as const },
      { tieRule: 'noneLose' as const, swapWithEliminated: true },
    ];
    for (let g = 0; g < 200; g++) {
      const n = 2 + (g % 7);
      const players = Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `S${i}` }));
      let s = createGame(players, rulesets[g % rulesets.length], g);
      let rng = g * 7919;
      for (let step = 0; step < 2000 && s.phase !== 'gameOver'; step++) {
        checkViews(s);
        if (s.phase === 'roundOver') {
          s = applyAction(s, { type: 'nextRound' });
          continue;
        }
        const actor = currentPlayer(s)!;
        const options = legalActions(s, actor);
        let i: number;
        [i, rng] = randomInt(rng, options.length);
        s = applyAction(s, options[i]);
      }
      checkViews(s);
      expect(s.phase).toBe('gameOver');
    }
  }, 60_000);
});
