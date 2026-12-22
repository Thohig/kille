import { describe, expect, it } from 'vitest';
import type { Card } from '../../engine/cards';
import {
  applyMove,
  autoTarget,
  canAutoFinish,
  canMove,
  createGame,
  hint,
  isState,
  legalMoves,
  nextFoundationMove,
  stuck,
} from './engine';
import type { State } from './types';

// Id som i createFrenchDeck: färg (kl, ru, sp, hj) * 13 + valör - 2. Ess är 14.
const SUIT = { kl: 0, ru: 1, sp: 2, hj: 3 } as const;
const c = (suit: keyof typeof SUIT, v: number): Card => ({ id: SUIT[suit] * 13 + (v - 2), rank: v, kind: `${suit}-${v}` as Card['kind'] });

/** Ett tomt bord att lägga egna kort på. */
function empty(): State {
  return {
    rules: { draw: 1 },
    seed: 0,
    stock: [],
    waste: [],
    foundations: [[], [], [], []],
    tableau: Array.from({ length: 7 }, () => ({ down: [], up: [] })),
    moves: 0,
    won: false,
  };
}

const allCards = (s: State) => [...s.stock, ...s.waste, ...s.foundations.flat(), ...s.tableau.flatMap((t) => [...t.down, ...t.up])];

/** Följ tipsen tills patiensen går ut, fastnar eller tar för lång tid. */
function playHints(s: State, limit = 2000): State {
  for (let i = 0; i < limit && !s.won; i++) {
    const m = hint(s);
    if (!m) break;
    s = applyMove(s, m);
  }
  return s;
}

describe('Harpan', () => {
  it('lägger ut 28 kort i sju högar och 24 i leken', () => {
    const s = createGame(1);
    expect(s.tableau.map((t) => t.down.length)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(s.tableau.every((t) => t.up.length === 1)).toBe(true);
    expect(s.stock).toHaveLength(24);
    const ids = allCards(s).map((x) => x.id);
    expect(new Set(ids).size).toBe(52);
  });

  it('ger samma giv för samma frö', () => {
    expect(createGame('2026-12-12')).toEqual(createGame('2026-12-12'));
    expect(createGame(1)).not.toEqual(createGame(2));
  });

  it('vänder ett eller tre kort och lägger tillbaka vändhögen när leken är slut', () => {
    let s = createGame(3);
    s = applyMove(s, { type: 'draw' });
    expect(s.waste).toHaveLength(1);
    let t = createGame(3, { draw: 3 });
    t = applyMove(t, { type: 'draw' });
    expect(t.waste).toHaveLength(3);
    expect(t.waste[2]).toEqual(createGame(3).stock[21]);
    for (let i = 0; i < 7; i++) t = applyMove(t, { type: 'draw' });
    expect(t.stock).toHaveLength(0);
    const order = t.waste.map((x) => x.id);
    t = applyMove(t, { type: 'draw' });
    expect(t.waste).toHaveLength(0);
    expect(t.stock.map((x) => x.id)).toEqual(order.reverse());
  });

  it('bygger nedåt i växlande färg och bara kung på tom hög', () => {
    const s = empty();
    s.tableau[0].up = [c('sp', 9)];
    s.waste = [c('hj', 8)];
    expect(canMove(s, c('hj', 8).id, { pile: 'tableau', index: 0 })).toBe(true);
    s.waste = [c('kl', 8)];
    expect(canMove(s, c('kl', 8).id, { pile: 'tableau', index: 0 })).toBe(false);
    expect(canMove(s, c('kl', 8).id, { pile: 'tableau', index: 1 })).toBe(false);
    s.waste = [c('kl', 13)];
    expect(canMove(s, c('kl', 13).id, { pile: 'tableau', index: 1 })).toBe(true);
  });

  it('bygger grundhögarna från ess till kung i samma färg', () => {
    const s = empty();
    s.waste = [c('hj', 2), c('hj', 14)];
    expect(canMove(s, c('hj', 14).id, { pile: 'foundation', index: SUIT.hj })).toBe(true);
    expect(canMove(s, c('hj', 14).id, { pile: 'foundation', index: SUIT.ru })).toBe(false);
    const t = applyMove(s, { type: 'move', card: c('hj', 14).id, to: { pile: 'foundation', index: SUIT.hj } });
    expect(canMove(t, c('hj', 2).id, { pile: 'foundation', index: SUIT.hj })).toBe(true);
  });

  it('flyttar en hel följd och vänder kortet under', () => {
    const s = empty();
    s.tableau[0] = { down: [c('kl', 4)], up: [c('sp', 8), c('hj', 7)] };
    s.tableau[1] = { down: [], up: [c('ru', 9)] };
    const t = applyMove(s, { type: 'move', card: c('sp', 8).id, to: { pile: 'tableau', index: 1 } });
    expect(t.tableau[1].up.map((x) => x.kind)).toEqual(['ru-9', 'sp-8', 'hj-7']);
    expect(t.tableau[0]).toEqual({ down: [], up: [c('kl', 4)] });
    expect(t.moves).toBe(1);
    expect(() => applyMove(s, { type: 'move', card: c('kl', 4).id, to: { pile: 'tableau', index: 1 } })).toThrow();
  });

  it('flyttar ett tryckt kort till grundhögen först, annars till en hög', () => {
    const s = empty();
    s.waste = [c('ru', 14)];
    expect(autoTarget(s, c('ru', 14).id)).toEqual({ pile: 'foundation', index: SUIT.ru });
    s.waste = [c('ru', 6)];
    s.tableau[3].up = [c('kl', 7)];
    expect(autoTarget(s, c('ru', 6).id)).toEqual({ pile: 'tableau', index: 3 });
    s.waste = [c('ru', 5)];
    expect(autoTarget(s, c('ru', 5).id)).toBeNull();
  });

  it('flyttar inte en kung fram och tillbaka mellan tomma högar', () => {
    const s = empty();
    s.tableau[0].up = [c('sp', 13)];
    expect(autoTarget(s, c('sp', 13).id)).toBeNull();
  });

  it('vinner när alla 52 kort ligger på grundhögarna, och lägger upp resten automatiskt', () => {
    let s = empty();
    for (const suit of ['kl', 'ru', 'sp', 'hj'] as const) {
      s.foundations[SUIT[suit]] = [14, ...Array.from({ length: 10 }, (_, i) => i + 2)].map((v) => c(suit, v));
    }
    s.tableau[0].up = [c('kl', 13), c('hj', 12)];
    s.tableau[1].up = [c('hj', 13), c('kl', 12)];
    s.tableau[2].up = [c('sp', 13), c('ru', 12)];
    s.tableau[3].up = [c('ru', 13), c('sp', 12)];
    expect(canAutoFinish(s)).toBe(true);
    for (let i = 0; i < 8; i++) s = applyMove(s, nextFoundationMove(s)!);
    expect(s.won).toBe(true);
    expect(() => applyMove(s, { type: 'draw' })).toThrow();
    expect(legalMoves(s)).toEqual([]);
  });

  it('säger att patiensen är fast när inget kort kan läggas någonstans', () => {
    const s = empty();
    s.tableau[0] = { down: [c('kl', 5)], up: [c('sp', 9)] };
    s.stock = [c('ru', 3)];
    expect(stuck(s)).toBe(true);
    expect(hint(s)).toBeNull();
    s.stock = [c('ru', 8)];
    expect(stuck(s)).toBe(false);
    expect(hint(s)).toEqual({ type: 'draw' });
  });

  it('med tre kort i taget hittar tipset varje spelbart kort som kan komma upp', () => {
    // Bara ett rött åtta passar (på spader nio). Övriga kort: inga ess, inga kungar, inga röda åttor.
    const fillers: Card[] = [];
    for (const suit of ['kl', 'ru', 'sp', 'hj'] as const) {
      for (let v = 2; v <= 12; v++) {
        if ((suit === 'ru' || suit === 'hj') && v === 8) continue;
        if ((suit === 'kl' && v === 5) || (suit === 'sp' && v === 9)) continue;
        fillers.push(c(suit, v));
      }
    }
    for (let pos = 0; pos < 8; pos++) {
      const s = empty();
      s.rules = { draw: 3 };
      s.tableau[0] = { down: [c('kl', 5)], up: [c('sp', 9)] };
      s.stock = fillers.slice(0, 7);
      s.stock.splice(pos, 0, c('ru', 8));
      s.waste = fillers.slice(7, 23);
      // Kommer kortet någonsin överst om man bara vänder? Med tre i taget gör inte alla det.
      let t = s;
      let reachable = false;
      for (let i = 0; i < 100 && !reachable; i++) {
        t = applyMove(t, { type: 'draw' });
        reachable = t.waste.at(-1)?.id === c('ru', 8).id;
      }
      expect(hint(s), `rött åtta på plats ${pos}`).toEqual(reachable ? { type: 'draw' } : null);
      if (pos === 3) expect(reachable).toBe(true);
    }
  });

  it('är inte fast när ett kort från en grundhög öppnar ett drag', () => {
    const s = empty();
    s.foundations[SUIT.kl] = [c('kl', 14), c('kl', 2), c('kl', 3)];
    s.tableau[0].up = [c('ru', 4)];
    s.tableau[1] = { down: [c('sp', 12)], up: [c('hj', 2)] };
    for (let i = 2; i < 7; i++) s.tableau[i].up = [c((['sp', 'kl', 'ru', 'hj', 'sp'] as const)[i - 2], [10, 10, 10, 10, 8][i - 2])];
    expect(hint(s)).toBeNull();
    // Klöver tre ner på ruter fyra, och sedan hjärter två på den.
    expect(stuck(s)).toBe(false);
    // Utan hjärter två finns inget att lägga på klöver tre.
    s.tableau[1].up = [c('hj', 8)];
    expect(stuck(s)).toBe(true);
  });

  it('föreslår att lägga upp ess före att vända kort', () => {
    const s = empty();
    s.tableau[0] = { down: [c('kl', 5)], up: [c('sp', 14)] };
    s.stock = [c('ru', 3)];
    expect(hint(s)).toEqual({ type: 'move', card: c('sp', 14).id, to: { pile: 'foundation', index: SUIT.sp } });
  });

  it('tipsen ger bara tillåtna drag, tappar inga kort och går ut i en del givar', () => {
    let wins = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const end = playHints(createGame(seed));
      expect(allCards(end).map((x) => x.id).sort((a, b) => a - b)).toEqual(Array.from({ length: 52 }, (_, i) => i));
      if (end.won) wins++;
    }
    expect(wins).toBeGreaterThan(3);
  });

  it('känner igen ett sparat parti', () => {
    const s = playHints(createGame(5), 30);
    expect(isState(JSON.parse(JSON.stringify(s)))).toBe(true);
    expect(isState({ ...s, tableau: [] })).toBe(false);
    expect(isState(null)).toBe(false);
  });
});
