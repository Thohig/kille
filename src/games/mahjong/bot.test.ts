import { describe, expect, it } from 'vitest';
import { PERSONALITY_KEYS } from '../../bots/bot';
import { mahjong } from '.';
import { chooseMahjong } from './bot';
import { applyAction, createGame, currentPlayer, legalActions, sameAction, viewFor } from './engine';
import { meld, P4, rig } from './testUtils';
import type { Action, State } from './types';

const act = (s: State, ...actions: Action[]) => actions.reduce((x, a) => applyAction(x, a), s);

/** Spelar ett helt parti med fyra botar. Kontrollerar att varje drag är tillåtet. */
function playOut(seed: number, personalities = PERSONALITY_KEYS, rules = {}) {
  let s = createGame(P4, rules, seed);
  let r = seed;
  const random = () => {
    r = (Math.imul(r, 1103515245) + 12345) | 0;
    return (r >>> 0) / 4294967296;
  };
  let steps = 0;
  while (s.phase !== 'gameOver') {
    if (++steps > 5000) throw new Error('Partiet tog aldrig slut');
    if (s.phase === 'roundOver') {
      s = applyAction(s, { type: 'nextRound' });
      continue;
    }
    // Alla tillfrågade svarar, inte bara den som värden väntar på.
    const who = s.step === 'calls' ? s.calls!.asked.find((id) => !(id in s.calls!.answers))! : currentPlayer(s)!;
    const personality = personalities[P4.findIndex((p) => p.id === who) % personalities.length];
    const choice = { ...chooseMahjong(viewFor(s, who), personality, random), player: who } as Action;
    expect(legalActions(s, who).some((a) => sameAction(a, choice))).toBe(true);
    s = applyAction(s, choice);
  }
  return s;
}

describe('Mahjong: botarna', () => {
  it('gör bara tillåtna drag, och ett parti med fyra botar tar alltid slut', () => {
    for (let seed = 0; seed < 6; seed++) {
      const s = playOut(seed, seed % 2 ? PERSONALITY_KEYS : ['berakande'], { flowers: seed === 3 });
      expect(s.phase).toBe('gameOver');
    }
  });

  it('botarna vinner ibland', () => {
    let wins = 0;
    for (let seed = 10; seed < 14; seed++) {
      const s = playOut(seed, ['berakande']);
      wins += s.log.filter((e) => e.type === 'won').length;
    }
    expect(wins).toBeGreaterThan(0);
  });

  it('vinner när det går', () => {
    const s = rig({ hands: { a: 'b123 b456 c789 w11 t22' }, drawn: 'w1' });
    for (const p of PERSONALITY_KEYS.filter((k) => k !== 'slumpartad')) expect(chooseMahjong(viewFor(s, 'a'), p)).toEqual({ type: 'win' });
  });

  it('slänger en ensam bricka och behåller kombinationerna', () => {
    const s = rig({ hands: { a: 'b123 b456 c789 t2 t2 c55' }, drawn: 'w4' });
    expect(chooseMahjong(viewFor(s, 'a'), 'berakande')).toEqual({ type: 'discard', kind: 'w4' });
  });

  it('den beräknande anropar pung som sänker shanten, men inte en som inte hjälper', () => {
    const good = act(rig({ hands: { a: 'c9 w4', c: 'd1 d1 b123 b456 c78 t9 w3' }, drawn: 'd1' }), { type: 'discard', player: 'a', kind: 'd1' });
    expect(chooseMahjong(viewFor(good, 'c'), 'berakande')).toEqual({ type: 'pung' });
    const bad = act(rig({ hands: { a: 'c9 w4', c: 'b11 c123 c456 t123 t45' }, drawn: 'b1' }), { type: 'discard', player: 'a', kind: 'b1' });
    expect(chooseMahjong(viewFor(bad, 'c'), 'berakande')).toEqual({ type: 'pass' });
  });

  it('den försiktiga anropar sällan och slänger hellre brickor som redan har slängts', () => {
    const s0 = act(rig({ hands: { a: 'c9 w4', c: 'b5 b5 b1 b9 c13 c79 t28 w3' }, drawn: 'b5' }), { type: 'discard', player: 'a', kind: 'b5' });
    expect(chooseMahjong(viewFor(s0, 'c'), 'forsiktig')).toEqual({ type: 'pass' });
    // Bo har tre synliga kombinationer och har slängt t5. Anna slänger hellre t5 än en ny bricka.
    const s = rig({
      hands: { a: 'b123 c456 t5 t8 w2 w3 d1 c1 c9' },
      drawn: 'b9',
      melds: { b: [meld('pung', 'd222', 'c'), meld('pung', 'd333', 'c'), meld('chow', 'c789', 'a')] },
    });
    s.players[1].discards = [{ id: 7001, kind: 't5' }];
    expect(chooseMahjong(viewFor(s, 'a'), 'forsiktig')).toEqual({ type: 'discard', kind: 't5' });
    expect(chooseMahjong(viewFor(s, 'a'), 'berakande')).toEqual({ type: 'discard', kind: 't5' });
  });

  it('GameDef: fyra spelare, regler och bot', () => {
    expect([mahjong.minPlayers, mahjong.maxPlayers]).toEqual([4, 4]);
    expect(mahjong.withDefaults()).toEqual({ flowers: false, minFaan: 0, rounds: 1 });
    const s = mahjong.create(P4, mahjong.withDefaults(), 1);
    const who = mahjong.current(s)!;
    const choice = mahjong.bot(mahjong.view(s, who), 'berakande');
    expect(mahjong.legal(s, who).some((a) => sameAction(a, { ...choice, player: who } as Action))).toBe(true);
  });
});
