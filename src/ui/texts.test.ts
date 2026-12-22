import { afterEach, describe, expect, it } from 'vitest';
import { applyAction, viewFor } from '../engine/game';
import { rigged } from '../engine/testUtils';
import { setLang } from '../i18n';
import { cardsText, describeResult, pointsText, tricksText, turnText } from './texts';

describe('texter', () => {
  afterEach(() => setLang('sv'));

  it('nämner den som åkte ut på ett hugg fast ingen förlorar på visningen', () => {
    let s = rigged({
      dealer: 'd',
      hands: { a: '9', b: 'husar', c: '2', d: '2' },
      rules: { swapReactions: { husar: 'penalty' }, tieRule: 'noneLose' },
      lives: { a: 1, b: 3, c: 3, d: 3 },
    });
    s = applyAction(s, { type: 'swap', player: 'a' });
    for (const player of ['b', 'c', 'd']) s = applyAction(s, { type: 'keep', player });
    expect(s.phase).toBe('roundOver');
    const view = viewFor(s, 'b');
    expect(describeResult(view.result!, view)).toBe('Delat lägsta kort – ingen förlorar ett liv. Anna är ute.');
  });

  it('böjer antal i engelskan', () => {
    setLang('en');
    expect([cardsText(1), cardsText(2), tricksText(1), tricksText(0), pointsText(1), pointsText(5)]).toEqual([
      '1 card', '2 cards', '1 trick', '0 tricks', '1 point', '5 points',
    ]);
  });

  it('ger svenska namn på s, x och z inget extra s', () => {
    expect(['Anna', 'Lars', 'Max', 'Liz'].map(turnText)).toEqual(['Annas tur', 'Lars tur', 'Max tur', 'Liz tur']);
    setLang('en');
    expect(turnText('Lars')).toBe("Lars's turn");
  });
});
