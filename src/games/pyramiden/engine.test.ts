import { describe, expect, it } from 'vitest';
import type { Card } from '../../engine/cards';
import { applyMove, available, canDraw, canRemove, createGame, hint, isFree, isState, place, ROUNDS, rowOf, SIZE, stuck } from './engine';
import type { State } from './types';

let nextId = 500;
const c = (v: number): Card => ({ id: nextId++, rank: v, kind: `sp-${v}` as Card['kind'] });

function play(s: State, limit = 1000): State {
  for (let i = 0; i < limit && !s.won; i++) {
    const m = hint(s);
    if (!m) break;
    s = applyMove(s, m);
  }
  return s;
}

describe('Pyramiden', () => {
  it('lägger 28 kort i pyramiden och 24 i leken', () => {
    const s = createGame(1);
    expect(s.pyramid).toHaveLength(28);
    expect(s.stock).toHaveLength(24);
    expect(new Set([...s.pyramid, ...s.stock].map((x) => x!.id)).size).toBe(52);
    expect(available(s)).toHaveLength(7);
  });

  it('räknar rader och platser', () => {
    expect(rowOf(0)).toBe(0);
    expect(rowOf(2)).toBe(1);
    expect(rowOf(27)).toBe(6);
    expect(place(6, 6)).toBe(SIZE - 1);
  });

  it('ett kort blir fritt när båda korten under är borta', () => {
    const s = createGame(2);
    const i = place(5, 0);
    expect(isFree(s, i)).toBe(false);
    s.pyramid[place(6, 0)] = null;
    expect(isFree(s, i)).toBe(false);
    s.pyramid[place(6, 1)] = null;
    expect(isFree(s, i)).toBe(true);
  });

  it('tar bort kungar ensamma och par som blir 13', () => {
    const s = createGame(3);
    const k = c(13);
    const d = c(12);
    const e = c(14);
    const t = c(10);
    s.pyramid[place(6, 0)] = k;
    s.pyramid[place(6, 1)] = d;
    s.pyramid[place(6, 2)] = t;
    s.waste = [e];
    expect(canRemove(s, [k.id])).toBe(true);
    expect(canRemove(s, [d.id])).toBe(false);
    expect(canRemove(s, [d.id, e.id])).toBe(true);
    expect(canRemove(s, [d.id, t.id])).toBe(false);
    const next = applyMove(s, { type: 'remove', cards: [d.id, e.id] });
    expect(next.pyramid[place(6, 1)]).toBeNull();
    expect(next.waste).toEqual([]);
  });

  it('går igenom leken tre gånger', () => {
    let s = createGame(4);
    for (let r = 1; r <= ROUNDS; r++) {
      for (let i = 0; i < 24; i++) s = applyMove(s, { type: 'draw' });
      expect(s.stock).toHaveLength(0);
      if (r < ROUNDS) {
        expect(canDraw(s)).toBe(true);
        s = applyMove(s, { type: 'draw' });
        expect(s.round).toBe(r + 1);
      }
    }
    expect(canDraw(s)).toBe(false);
  });

  it('vinner när pyramiden är tom', () => {
    const s = createGame(5);
    s.pyramid = Array(SIZE).fill(null);
    const k = c(13);
    s.pyramid[0] = k;
    const next = applyMove(s, { type: 'remove', cards: [k.id] });
    expect(next.won).toBe(true);
  });

  it('tipsen slutar alltid och vinner ibland', () => {
    let won = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = play(createGame(seed));
      if (s.won) won++;
      else expect(stuck(s)).toBe(true);
    }
    expect(won).toBeGreaterThan(0);
  });

  it('känner igen sparade partier', () => {
    expect(isState(JSON.parse(JSON.stringify(createGame(1))))).toBe(true);
    expect(isState({ ...createGame(1), pyramid: [] })).toBe(false);
  });
});
