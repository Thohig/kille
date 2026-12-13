// Esskille (Chase the Ace): Enkortskilles motor med vanlig kortlek, ess lägst och kung högst.
import { describe, expect, it } from 'vitest';
import { chooseAction, PERSONALITY_KEYS, swapScore, unseenCards } from '../bots/bot';
import { esskille } from '../games/kille';
import { createDeck, kindName, rankOf, sortKey, valueOf, type Card, type FrenchKind } from './cards';
import { applyAction, currentPlayer, legalActions, viewFor } from './game';
import { ESS_RULES } from './rules';
import { nextRandom, randomInt } from './rng';
import { P4, rigged } from './testUtils';
import type { Action, GameState, PlayerId } from './types';

const keep = (player: PlayerId): Action => ({ type: 'keep', player });
const swap = (player: PlayerId): Action => ({ type: 'swap', player });
const play = (s: GameState, ...actions: Action[]) => actions.reduce(applyAction, s);
const ess = (opts: Parameters<typeof rigged>[0]) => rigged({ ...opts, rules: { ...esskille.withDefaults(), ...opts.rules } });
const value = (s: GameState, id: PlayerId) => valueOf(s.round.hands[id]!.kind as FrenchKind);

describe('Esskille: leken och reglerna', () => {
  it('har 52 kort där ess är lägst och kung högst, oavsett färg', () => {
    const deck = createDeck('french');
    expect(deck).toHaveLength(52);
    expect(new Set(deck.map((c) => c.id)).size).toBe(52);
    for (const c of deck) {
      const v = valueOf(c.kind as FrenchKind);
      expect(c.rank).toBe(v === 14 ? 0 : v - 1);
    }
    expect(rankOf('french', 'sp-14')).toBe(0);
    expect(rankOf('french', 'hj-13')).toBe(12);
    expect(rankOf('french', 'kl-2')).toBeLessThan(rankOf('french', 'ru-3'));
    expect(sortKey('ru-13')).toBe('kung');
    expect(kindName('kung')).toBe('Kung');
  });

  it('standardvärden: 3 liv, kungen vägrar byte, lika lägsta förlorar, utslagna hoppas över', () => {
    const r = esskille.withDefaults();
    expect(r).toEqual(ESS_RULES);
    expect(r).toMatchObject({ deck: 'french', startingLives: 3, swapReactions: { kung: 'refuse' }, tieRule: 'allLose', swapWithEliminated: false });
    // Leken går inte att byta med husreglerna.
    expect(esskille.withDefaults({ deck: 'kille' } as never).deck).toBe('french');
    expect(esskille.create(P4, { ...r, deck: 'kille' }, 1).rules.deck).toBe('french');
    expect([esskille.minPlayers, esskille.maxPlayers]).toEqual([2, 10]);
  });

  it('ger ett kort var ur den vanliga leken', () => {
    const s = esskille.create(P4, esskille.withDefaults(), 'giv');
    expect(s.round.deck).toHaveLength(48);
    for (const p of P4) expect(s.round.hands[p.id]!.kind).toMatch(/^(kl|ru|sp|hj)-\d+$/);
  });
});

describe('Esskille: byten', () => {
  it('ett vanligt byte går igenom', () => {
    const s = play(ess({ dealer: 'd', hands: { a: 'sp-14', b: 'hj-9', c: 'kl-5', d: 'ru-7' } }), swap('a'));
    expect(value(s, 'a')).toBe(9);
    expect(value(s, 'b')).toBe(14);
  });

  it('kungen visas och vägrar bytet, oavsett färg', () => {
    for (const king of ['sp-13', 'hj-13', 'kl-13', 'ru-13'] as const) {
      const s = play(ess({ dealer: 'd', hands: { a: 'sp-2', b: king, c: 'kl-5', d: 'ru-7' } }), swap('a'));
      expect(value(s, 'a')).toBe(2);
      expect(value(s, 'b')).toBe(13);
      const reaction = s.log.find((e) => e.type === 'reaction');
      expect(reaction).toMatchObject({ player: 'a', target: 'b', reaction: 'refuse' });
      // Alla får se kungen.
      for (const p of ['a', 'c', 'd']) expect(viewFor(s, p).known.b.rank).toBe(12);
      expect(currentPlayer(s)).toBe('b');
    }
  });

  it('given byter med översta kortet i leken, även mot en kung', () => {
    const s = play(ess({ dealer: 'd', hands: { a: 'sp-9', b: 'hj-9', c: 'kl-9', d: 'ru-2' }, deckTop: 'sp-13' }), keep('a'), keep('b'), keep('c'), swap('d'));
    expect(value(s, 'd')).toBe(13);
    expect(s.round.result?.losers.sort()).toEqual(['a', 'b', 'c']);
  });

  it('alla med lägsta kortet förlorar ett liv', () => {
    const s = play(ess({ dealer: 'd', hands: { a: 'sp-14', b: 'hj-14', c: 'kl-5', d: 'ru-7' } }), keep('a'), keep('b'), keep('c'), keep('d'));
    expect(s.phase).toBe('roundOver');
    expect(s.round.result!.losers.sort()).toEqual(['a', 'b']);
    expect(s.players.find((p) => p.id === 'a')!.lives).toBe(2);
  });

  it('den som når 0 liv åker ut och hoppas över; sist kvar vinner', () => {
    let s = play(
      ess({ dealer: 'd', hands: { a: 'sp-14', b: 'hj-9', c: 'kl-5', d: 'ru-7' }, lives: { a: 1 } }),
      keep('a'),
      keep('b'),
      keep('c'),
      keep('d'),
    );
    expect(s.round.result!.eliminated).toEqual(['a']);
    s = applyAction(s, { type: 'nextRound' });
    expect(s.round.order).not.toContain('a');
    expect(s.round.hands.a).toBeNull();
    // c byter med d (grannen till vänster), a hoppas över.
    const two = play(
      ess({ dealer: 'c', hands: { b: 'hj-2', c: 'kl-5', d: 'ru-7' }, lives: { a: 0, b: 1, c: 1, d: 3 } }),
      keep('d'),
      keep('b'),
      keep('c'),
    );
    expect(two.phase).toBe('roundOver');
    expect(two.round.result!.losers).toEqual(['b']);
  });

  it('rundan räknas inte om alla kvarvarande skulle åka ut', () => {
    const s = play(
      ess({ players: P4.slice(0, 2), dealer: 'b', hands: { a: 'sp-5', b: 'hj-5' }, lives: { a: 1, b: 1 } }),
      keep('a'),
      keep('b'),
    );
    expect(s.round.result).toMatchObject({ voided: true, losers: [] });
    expect(s.phase).toBe('roundOver');
  });
});

describe('Esskille: vyn och botarna', () => {
  function cardsIn(value: unknown, out: Card[] = []): Card[] {
    if (Array.isArray(value)) value.forEach((v) => cardsIn(v, out));
    else if (value && typeof value === 'object') {
      const o = value as Record<string, unknown>;
      if (typeof o.id === 'number' && typeof o.rank === 'number') out.push(o as unknown as Card);
      else Object.values(o).forEach((v) => cardsIn(v, out));
    }
    return out;
  }

  it('vyn läcker aldrig andras kort, och botarnas drag är alltid tillåtna (200 slumpade partier)', () => {
    let rng = 77;
    for (let g = 0; g < 200; g++) {
      let n: number;
      [n, rng] = randomInt(rng, 9);
      const players = Array.from({ length: n + 2 }, (_, i) => ({ id: `p${i}`, name: `P${i}` }));
      let s = esskille.create(players, esskille.withDefaults(), g);
      for (let step = 0; step < 2000 && s.phase !== 'gameOver'; step++) {
        for (const viewer of [...players.map((p) => p.id), 'åskådare']) {
          const view = viewFor(s, viewer);
          const allowed = new Set<number>();
          const own = s.round.hands[viewer];
          if (own) allowed.add(own.id);
          for (const [owner, c] of Object.entries(view.known)) {
            expect(s.round.hands[owner]?.id).toBe(c.id);
            allowed.add(c.id);
          }
          for (const e of view.log) {
            if (e.type === 'reaction') allowed.add(e.card.id);
            if (e.type === 'showdown') Object.values(e.result.cards).forEach((c) => allowed.add(c.id));
          }
          for (const c of cardsIn(view)) if (!allowed.has(c.id)) throw new Error(`${viewer} ser kort ${c.id}`);
        }
        if (s.phase === 'roundOver') {
          s = applyAction(s, { type: 'nextRound' });
          continue;
        }
        const cur = currentPlayer(s)!;
        let r: number;
        [r, rng] = nextRandom(rng);
        const personality = PERSONALITY_KEYS[g % 3];
        const choice = esskille.bot(viewFor(s, cur), personality, () => r);
        expect(legalActions(s, cur).some((a) => a.type === choice.type)).toBe(true);
        s = esskille.apply(s, { ...choice, player: cur } as Action);
      }
      expect(s.phase).toBe('gameOver');
    }
  });

  it('botarna byter bort ess och behåller kung, och räknar med kungens reaktion', () => {
    const low = ess({ dealer: 'd', hands: { a: 'sp-14', b: 'hj-9', c: 'kl-5', d: 'ru-7' } });
    expect(unseenCards(viewFor(low, 'a'))).toHaveLength(51);
    for (const p of ['berakande', 'forsiktig'] as const) expect(chooseAction(viewFor(low, 'a'), p)).toBe('swap');
    const high = ess({ dealer: 'd', hands: { a: 'sp-13', b: 'hj-9', c: 'kl-5', d: 'ru-7' } });
    for (const p of ['berakande', 'forsiktig'] as const) expect(chooseAction(viewFor(high, 'a'), p)).toBe('keep');
    // Med en kung i handen lönar sig inget byte.
    expect(swapScore(viewFor(high, 'a'))).toBeLessThanOrEqual(0);
  });
});
