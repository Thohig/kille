import { describe, expect, it } from 'vitest';
import type { Card } from '../../engine/cards';
import { applyMove, autoTarget, canDeal, canMove, createGame, hint, isState, legalMoves, stuck } from './engine';
import type { State } from './types';

let nextId = 1000;
const c = (suit: 'sp' | 'hj' | 'kl' | 'ru', v: number): Card => ({ id: nextId++, rank: v, kind: `${suit}-${v}` as Card['kind'] });
/** Kung till och med `low` i samma färg (ess skrivs 14). */
const run = (suit: 'sp' | 'hj', low = 1) => {
  const out: Card[] = [];
  for (let p = 13; p >= low; p--) out.push(c(suit, p === 1 ? 14 : p));
  return out;
};

function empty(): State {
  return {
    rules: { suits: 2 },
    seed: 0,
    stock: [],
    tableau: Array.from({ length: 10 }, () => ({ down: [], up: [] })),
    done: [],
    moves: 0,
    won: false,
  };
}

const allCards = (s: State) => [...s.stock, ...s.done.flat(), ...s.tableau.flatMap((t) => [...t.down, ...t.up])];

function playHints(s: State, limit = 3000): State {
  for (let i = 0; i < limit && !s.won; i++) {
    const m = hint(s);
    if (!m) break;
    s = applyMove(s, m);
  }
  return s;
}

describe('Spindelharpan', () => {
  it('lägger ut 54 kort i tio högar och 50 i leken', () => {
    for (const suits of [1, 2, 4] as const) {
      const s = createGame(1, { suits });
      expect(s.tableau.map((t) => t.down.length + t.up.length)).toEqual([6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
      expect(s.tableau.every((t) => t.up.length === 1)).toBe(true);
      expect(s.stock).toHaveLength(50);
      const cards = allCards(s);
      expect(new Set(cards.map((x) => x.id)).size).toBe(104);
      expect(new Set(cards.map((x) => x.kind.slice(0, 2))).size).toBe(suits);
    }
  });

  it('ger samma giv för samma frö', () => {
    expect(createGame('x')).toEqual(createGame('x'));
    expect(createGame(1)).not.toEqual(createGame(2));
  });

  it('bygger nedåt oavsett färg men flyttar bara följder i samma färg', () => {
    const s = empty();
    const h9 = c('hj', 9);
    const s8 = c('sp', 8);
    const h7 = c('hj', 7);
    const s6 = c('sp', 6);
    const s5 = c('sp', 5);
    s.tableau[0].up = [h9];
    s.tableau[1].up = [s8, h7];
    s.tableau[2].up = [s6, s5];
    s.tableau[3].up = [c('kl', 7)];
    expect(canMove(s, h7.id, 2)).toBe(false);
    expect(canMove(s, s8.id, 0)).toBe(false); // s8 h7 är inte samma färg
    expect(canMove(s, h7.id, 0)).toBe(false); // 7 på 9
    expect(canMove(s, s6.id, 1)).toBe(true); // 6–5 i spader på hjärter 7
    expect(canMove(s, s5.id, 1)).toBe(false);
    expect(canMove(s, s6.id, 4)).toBe(true); // tom hög
    expect(autoTarget(s, s6.id)).toBe(1);
  });

  it('vänder ett dolt kort som blir överst', () => {
    const s = empty();
    const d = c('sp', 2);
    const k = c('hj', 13);
    s.tableau[0] = { down: [d], up: [k] };
    s.tableau[1].up = [c('sp', 3)];
    const next = applyMove(s, { type: 'move', card: k.id, to: 2 });
    expect(next.tableau[0].up).toEqual([d]);
    expect(next.tableau[0].down).toEqual([]);
  });

  it('lägger undan en hel följd och vinner med åtta', () => {
    const s = empty();
    for (let i = 0; i < 7; i++) s.done.push(run('sp'));
    const r = run('hj');
    const ace = r.pop()!;
    const under = c('sp', 4);
    s.tableau[0] = { down: [under], up: r };
    s.tableau[1].up = [ace];
    const next = applyMove(s, { type: 'move', card: ace.id, to: 0 });
    expect(next.done).toHaveLength(8);
    expect(next.tableau[0].up).toEqual([under]);
    expect(next.won).toBe(true);
  });

  it('ger tio kort men inte när en hög är tom', () => {
    let s = createGame(5);
    expect(canDeal(s)).toBe(true);
    s = applyMove(s, { type: 'deal' });
    expect(s.stock).toHaveLength(40);
    expect(s.tableau.every((t) => t.up.length === 2)).toBe(true);
    const e = empty();
    e.stock = [c('sp', 2)];
    for (let i = 0; i < 9; i++) e.tableau[i].up = [c('sp', 13), c('hj', 12)];
    expect(canDeal(e)).toBe(false);
    expect(() => applyMove(e, { type: 'deal' })).toThrow();
  });

  it('tipsen leder till att många givar med en färg går ut och fastnar aldrig i en slinga', () => {
    let won = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = playHints(createGame(seed, { suits: 1 }));
      if (s.won) won++;
      else expect(hint(s)).toBeNull();
    }
    expect(won).toBeGreaterThanOrEqual(4);
  });

  it('tipsen slutar alltid i fyra färger', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const s = playHints(createGame(seed, { suits: 4 }));
      expect(s.won || hint(s) === null).toBe(true);
    }
  });

  it('föreslår att fylla en tom hög när det är det som hindrar nästa giv', () => {
    for (const suits of [1, 2, 4] as const) {
      for (let seed = 1; seed <= 10; seed++) {
        const s = playHints(createGame(seed, { suits }));
        // Tipsen tar aldrig slut medan det finns kort kvar att ge.
        expect(s.won || s.stock.length === 0, `${suits} färger, frö ${seed}`).toBe(true);
      }
    }
    const e = empty();
    e.stock = Array.from({ length: 10 }, () => c('sp', 2));
    for (let i = 0; i < 9; i++) e.tableau[i].up = [c('sp', 13), c('sp', 12)];
    expect(canDeal(e)).toBe(false);
    const m = hint(e)!;
    expect(m).toMatchObject({ type: 'move', to: 9 });
    expect(hint(applyMove(e, m))).toEqual({ type: 'deal' });
  });

  it('är fast när inget går', () => {
    const s = empty();
    for (let i = 0; i < 10; i++) s.tableau[i].up = [c('sp', 13), c('hj', 11)];
    expect(legalMoves(s)).toEqual([]);
    expect(stuck(s)).toBe(true);
  });

  it('känner igen sparade partier', () => {
    expect(isState(createGame(1))).toBe(true);
    expect(isState(JSON.parse(JSON.stringify(createGame(1, { suits: 4 }))))).toBe(true);
    expect(isState({ ...createGame(1), tableau: [] })).toBe(false);
  });
});
