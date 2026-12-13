import { describe, expect, it } from 'vitest';
import { createGame, dealerSeat, MahjongError, roundWind, seatWind, withDefaults } from './engine';
import { P4, tiles } from './testUtils';
import { chowStarts, countKinds, createTiles, decompositions, isWinningHand, KINDS, shanten, sortTiles } from './tiles';

describe('Mahjong: brickor, mur och giv', () => {
  it('har 136 brickor, fyra av varje av de 34 sorterna; 144 med blommor', () => {
    const all = createTiles(false);
    expect(all).toHaveLength(136);
    expect(KINDS).toHaveLength(34);
    expect(countKinds(all).every((n) => n === 4)).toBe(true);
    expect(new Set(all.map((t) => t.id)).size).toBe(136);
    const flowers = createTiles(true);
    expect(flowers).toHaveLength(144);
    expect(flowers.filter((t) => t.kind.startsWith('f'))).toHaveLength(8);
  });

  it('standardregler: blommor av, minst 0 faan, ett varv', () => {
    expect(withDefaults()).toEqual({ flowers: false, minFaan: 0, rounds: 1 });
    expect(withDefaults({ rounds: 9, minFaan: -2 })).toEqual({ flowers: false, minFaan: 0, rounds: 4 });
  });

  it('kräver exakt fyra spelare', () => {
    expect(() => createGame(P4.slice(0, 3), {}, 1)).toThrow(MahjongError);
  });

  it('ger 13 brickor var, och given drar den fjortonde', () => {
    const s = createGame(P4, {}, 'giv');
    const dealer = s.players[dealerSeat(s)];
    expect(s.turn).toBe(dealer.id);
    expect(s.step).toBe('discard');
    for (const p of s.players) expect(p.hand).toHaveLength(p === dealer ? 14 : 13);
    expect(s.drawn).not.toBeNull();
    expect(s.wall).toHaveLength(136 - 53);
    const ids = [...s.wall, ...s.players.flatMap((p) => p.hand)].map((t) => t.id);
    expect(new Set(ids).size).toBe(136);
  });

  it('är deterministisk med samma frö, och olika frön ger olika murar', () => {
    expect(createGame(P4, {}, 'x')).toEqual(createGame(P4, {}, 'x'));
    expect(createGame(P4, {}, 'x').wall).not.toEqual(createGame(P4, {}, 'y').wall);
  });

  it('given är öst; vindarna följer platserna; första varvet är öst', () => {
    const s = createGame(P4, {}, 5);
    const d = dealerSeat(s);
    expect(seatWind(s, s.players[d].id)).toBe(1);
    expect(seatWind(s, s.players[(d + 1) % 4].id)).toBe(2);
    expect(seatWind(s, s.players[(d + 3) % 4].id)).toBe(4);
    expect(roundWind(s)).toBe(1);
  });

  it('med blommor läggs blommorna fram och ersätts', () => {
    for (let seed = 0; seed < 20; seed++) {
      const s = createGame(P4, { flowers: true }, seed);
      const flowers = s.players.flatMap((p) => p.flowers);
      for (const p of s.players) {
        expect(p.hand.some((t) => t.kind.startsWith('f'))).toBe(false);
        expect(p.hand).toHaveLength(s.players[dealerSeat(s)] === p ? 14 : 13);
      }
      expect(s.wall.length + flowers.length + 53).toBe(144);
    }
  });
});

describe('Mahjong: handanalys', () => {
  it('sorterar och hittar följder', () => {
    expect(sortTiles(tiles('d1 b3 w2 b1')).map((t) => t.kind)).toEqual(['b1', 'b3', 'w2', 'd1']);
    expect(chowStarts(tiles('b2 b3 b5'), 'b4').sort()).toEqual(['b2', 'b3']);
    expect(chowStarts(tiles('b8 b9'), 'b7')).toEqual(['b7']);
    expect(chowStarts(tiles('b8 c9'), 'b7')).toEqual([]);
    expect(chowStarts(tiles('w1 w2'), 'w3')).toEqual([]);
  });

  it('känner igen en vinsthand: 4 kombinationer och 1 par', () => {
    expect(isWinningHand(tiles('b123 b456 c777 t99 w111'), [])).toBe(true);
    expect(isWinningHand(tiles('b123 b456 c777 t99 w112'), [])).toBe(false);
    expect(decompositions(tiles('b111222333 c55'), 3).length).toBe(2);
  });

  it('räknar shanten', () => {
    expect(shanten(tiles('b123 b456 c777 t99 w111'), 0)).toBe(-1);
    expect(shanten(tiles('b123 b456 c777 t99 w11'), 0)).toBe(0);
    expect(shanten(tiles('b123 b456 c77 t99 w11'), 1)).toBe(0);
    expect(shanten(tiles('b159 c159 t159 w1234'), 0)).toBeGreaterThanOrEqual(6);
  });
});
