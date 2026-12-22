import { describe, expect, it } from 'vitest';
import { applyAction, currentPlayer, legalActions, viewFor } from '../engine/game';
import { createGame } from '../engine/game';
import { GNAV_RULES } from '../engine/rules';
import { P4, rigged } from '../engine/testUtils';
import { chooseAction, PERSONALITY_KEYS, swapScore, unseenCards } from './bot';

describe('botar', () => {
  it('byter bort ett lågt kort och behåller ett högt', () => {
    const s = rigged({ dealer: 'd', hands: { a: 'blare', b: '9', c: '5', d: '7' } });
    expect(swapScore(viewFor(s, 'a'))).toBeGreaterThan(0);
    for (const p of PERSONALITY_KEYS.filter((k) => k !== 'slumpartad')) {
      expect(chooseAction(viewFor(s, 'a'), p)).toBe('swap');
    }
    const high = rigged({ dealer: 'd', hands: { a: 'husar', b: '9', c: '5', d: '7' } });
    for (const p of PERSONALITY_KEYS.filter((k) => k !== 'slumpartad')) {
      expect(chooseAction(viewFor(high, 'a'), p)).toBe('keep');
    }
  });

  it('räknar inte med kort den redan vet var de finns', () => {
    const s = applyAction(rigged({ dealer: 'd', hands: { a: '3', b: '9', c: '5', d: '7' } }), { type: 'swap', player: 'a' });
    const view = viewFor(s, 'b');
    expect(unseenCards(view)).toHaveLength(42 - 2);
    // b vet att a har 9:an (som b fick bort) – och att den är bättre än 3:an b har nu.
    expect(view.known.a.rank).toBeGreaterThan(view.yourCard!.rank);
  });

  it('behåller ett kort som är säkert mot ett känt lägre kort', () => {
    // a byter med given b: a får 3:an och b 5:an. b vet det och kan inte förlora genom att behålla.
    const s = applyAction(rigged({ players: P4.slice(0, 2), dealer: 'b', hands: { a: '5', b: '3' } }), { type: 'swap', player: 'a' });
    // a fick det lägre kortet, så vyn för b visar ett känt lägre kort hos den som redan har spelat.
    const view = viewFor(s, 'b');
    expect(view.known.a.rank).toBeLessThan(view.yourCard!.rank);
    expect(swapScore(view)).toBeLessThan(0);
    for (const p of ['berakande', 'forsiktig'] as const) expect(chooseAction(view, p)).toBe('keep');
  });

  it('tror inte att en känd Narr skyddar det näst lägsta kortet', () => {
    let s = rigged({ dealer: 'd', hands: { a: 'narr', b: '10', c: '9', d: 'ugle' }, rules: GNAV_RULES });
    for (const player of ['a', 'b', 'c']) s = applyAction(s, { type: 'keep', player });
    const view = viewFor(s, 'd');
    view.publicKnown = view.known = { a: s.round.hands.a! };
    expect(chooseAction(view, 'berakande')).toBe('swap');
    expect(chooseAction(view, 'forsiktig')).toBe('swap');
  });

  it('byter bort ett kort som säkert förlorar mot ett känt högre kort', () => {
    const s = applyAction(rigged({ players: P4.slice(0, 2), dealer: 'b', hands: { a: '9', b: '11' } }), { type: 'swap', player: 'a' });
    const view = viewFor(s, 'b');
    expect(view.known.a.rank).toBeGreaterThan(view.yourCard!.rank);
    expect(chooseAction(view, 'berakande')).toBe('swap');
  });

  it('räknar ett känt kort som okänt när spelaren kan byta bort det senare', () => {
    const view = viewFor(rigged({ dealer: 'd', hands: { a: '5', b: '9', c: '2', d: '7' } }), 'a');
    const before = swapScore(view);
    view.publicKnown = { c: { id: 999, rank: 0, kind: 'blare' } };
    expect(swapScore(view)).toBeCloseTo(before, 1);
  });

  it('undviker ett känt hugg', () => {
    const s = rigged({
      dealer: 'd',
      hands: { a: 'blare', b: 'husar', c: '2', d: '7' },
      rules: { swapReactions: { husar: 'penalty' } },
    });
    const view = viewFor(s, 'a');
    view.known = { b: s.round.hands.b! };
    expect(swapScore(view)).toBe(-1);
    expect(chooseAction(view, 'berakande')).toBe('keep');
  });

  it('spelar hela partier utan otillåtna drag', () => {
    for (let g = 0; g < 50; g++) {
      const players = Array.from({ length: 2 + (g % 6) }, (_, i) => ({ id: `p${i}`, name: `B${i}` }));
      let s = createGame(players, {}, g);
      let guard = 0;
      while (s.phase !== 'gameOver' && guard++ < 5000) {
        if (s.phase === 'roundOver') {
          s = applyAction(s, { type: 'nextRound' });
          continue;
        }
        const id = currentPlayer(s)!;
        const type = chooseAction(viewFor(s, id), PERSONALITY_KEYS[g % 3]);
        expect(legalActions(s, id).some((a) => a.type === type)).toBe(true);
        s = applyAction(s, { type, player: id });
      }
      expect(s.phase).toBe('gameOver');
    }
  });
});
