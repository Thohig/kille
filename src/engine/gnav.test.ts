import { describe, expect, it } from 'vitest';
import { applyAction, createGame, currentPlayer, legalActions, viewFor } from './game';
import { GNAV_RULES } from './rules';
import { rigged } from './testUtils';
import type { Action, GameState, PlayerId } from './types';

const keep = (player: PlayerId): Action => ({ type: 'keep', player });
const swap = (player: PlayerId): Action => ({ type: 'swap', player });
const kind = (s: GameState, id: PlayerId) => s.round.hands[id]!.kind;
const play = (s: GameState, ...actions: Action[]) => actions.reduce(applyAction, s);
const G = { rules: GNAV_RULES };

describe('Gnav', () => {
  it('använder Gnavleken med Gjøk högst och Narr lägst', () => {
    const s = createGame([{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], GNAV_RULES, 1);
    const all = [...s.round.deck, ...Object.values(s.round.hands).map((c) => c!)];
    expect(all).toHaveLength(42);
    expect(all.find((c) => c.rank === 20)!.kind).toBe('gjok');
    expect(all.find((c) => c.rank === 0)!.kind).toBe('narr');
  });

  it('Gjøk stoppar rundan', () => {
    const s = applyAction(rigged({ ...G, dealer: 'd', hands: { a: '3', b: 'gjok', c: '5', d: '7' } }), swap('a'));
    expect(s.phase).toBe('roundOver');
  });

  it('Dragon hugger: frågaren förlorar ett liv och behåller kortet', () => {
    const s = applyAction(rigged({ ...G, dealer: 'd', hands: { a: '3', b: 'dragon', c: '5', d: '7' } }), swap('a'));
    expect(s.players[0].lives).toBe(2);
    expect(kind(s, 'a')).toBe('3');
    expect(currentPlayer(s)).toBe('b');
  });

  it('Hest och Hus: "förbi" – bytet går till nästa', () => {
    const s = applyAction(rigged({ ...G, dealer: 'd', hands: { a: '3', b: 'hest', c: '9', d: '7' } }), swap('a'));
    expect(kind(s, 'a')).toBe('9');
    expect(kind(s, 'c')).toBe('3');
  });

  it('Katt: alla byten går tillbaka och frågaren förlorar ett liv', () => {
    let s = rigged({ ...G, dealer: 'd', hands: { a: '3', b: '9', c: 'katt', d: '7' } });
    s = play(s, swap('a')); // a: 9, b: 3
    expect(kind(s, 'b')).toBe('3');
    s = applyAction(s, swap('b')); // b frågar c som har Katt
    expect(kind(s, 'a')).toBe('3');
    expect(kind(s, 'b')).toBe('9');
    expect(kind(s, 'c')).toBe('katt');
    expect(s.players[1].lives).toBe(2);
    expect(s.log.some((e) => e.type === 'swapsUndone')).toBe(true);
    // Kunskapen stämmer efter återställningen.
    for (const p of ['a', 'b', 'c', 'd']) {
      for (const [owner, card] of Object.entries(viewFor(s, p).known)) {
        expect(s.round.hands[owner]).toEqual(card);
      }
    }
  });

  it('Narren visas direkt när den delas ut', () => {
    // Hitta ett frö där någon får Narren.
    for (let seed = 0; seed < 200; seed++) {
      const s = createGame(
        ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, name: id })),
        GNAV_RULES,
        seed,
      );
      const holder = Object.entries(s.round.hands).find(([, c]) => c?.kind === 'narr');
      if (!holder) continue;
      expect(viewFor(s, 'åskådare').publicKnown[holder[0]]?.kind).toBe('narr');
      return;
    }
    throw new Error('Inget frö gav Narren');
  });

  it('Narren lägst: både Narren och näst lägsta förlorar', () => {
    const s = play(rigged({ ...G, dealer: 'd', hands: { a: 'narr', b: '9', c: 'ugle', d: '7' } }), keep('a'), keep('b'), keep('c'), keep('d'));
    expect(s.round.result!.losers.sort()).toEqual(['a', 'c']);
  });

  it('given drar om när han får Hest eller Hus ur leken', () => {
    let s = rigged({ ...G, dealer: 'd', hands: { a: '3', b: '9', c: '5', d: 'narr' }, deckTop: 'hus' });
    // Lägg Hest som andra kort och 8 som tredje.
    const hest = s.round.deck.findIndex((c) => c.kind === 'hest');
    const eight = s.round.deck.findIndex((c) => c.kind === '8');
    const [h] = s.round.deck.splice(hest, 1);
    s.round.deck.splice(1, 0, h);
    const e = s.round.deck.findIndex((c) => c.kind === '8');
    const [ec] = s.round.deck.splice(e, 1);
    s.round.deck.splice(2, 0, ec);
    void eight;
    s = play(s, keep('a'), keep('b'), keep('c'));
    expect(legalActions(s, 'd').map((x) => x.type)).toContain('swap');
    s = applyAction(s, swap('d'));
    expect(s.round.result!.cards.d.kind).toBe('8');
    expect(s.log.filter((x) => x.type === 'dealerRedrew')).toHaveLength(2);
  });
});
