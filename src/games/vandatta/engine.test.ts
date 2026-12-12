import { describe, expect, it } from 'vitest';
import type { Card } from '../../engine/cards';
import { chooseVandatta } from './bot';
import { applyAction, cardPenalty, createGame, currentPlayer, fits, handPenalty, legalActions, topCard, viewFor, withDefaults } from './engine';
import type { State } from './types';

const players = (n: number) => 'abcdefgh'.slice(0, n).split('').map((id) => ({ id, name: id.toUpperCase() }));
const card = (kind: string, id = 0): Card => ({ id, rank: Number(kind.slice(3)), kind: kind as Card['kind'] });

function botStep(s: State, personality: 'forsiktig' | 'slumpartad' | 'berakande' = 'berakande', random = () => 0.42): State {
  if (s.phase === 'roundOver') return applyAction(s, { type: 'nextRound' });
  const p = currentPlayer(s)!;
  return applyAction(s, { ...chooseVandatta(viewFor(s, p), personality, random), player: p } as never);
}

/** Sätter händer och kasthög för ett test. */
function rig(s: State, hands: Record<string, string[]>, top: string, stock: string[] = []): State {
  let id = 100;
  const make = (k: string) => card(k, id++);
  for (const [p, kinds] of Object.entries(hands)) s.round.hands[p] = kinds.map(make);
  s.round.discard = [make(top)];
  s.round.suit = top.slice(0, 2) as never;
  s.round.stock = stock.map(make);
  return s;
}

describe('Vändåtta', () => {
  it('ger 7 kort var, vänder ett kort som inte är en åtta och låter den efter given börja', () => {
    for (let seed = 0; seed < 30; seed++) {
      const s = createGame(players(4), {}, seed);
      for (const p of s.players) expect(s.round.hands[p.id]).toHaveLength(7);
      expect(topCard(s).rank).not.toBe(8);
      expect(s.round.stock).toHaveLength(52 - 28 - 1);
      const dealer = s.players.findIndex((p) => p.id === s.round.dealer);
      expect(currentPlayer(s)).toBe(s.players[(dealer + 1) % 4].id);
    }
  });

  it('färre kort per spelare när leken inte räcker', () => {
    const s = createGame(players(6), { handSize: 10 }, 1);
    expect(s.round.hands.a).toHaveLength(7);
  });

  it('kortet måste ha samma färg eller valör, utom åttan', () => {
    const top = card('hj-5');
    expect(fits(card('hj-12'), top, 'hj')).toBe(true);
    expect(fits(card('sp-5'), top, 'hj')).toBe(true);
    expect(fits(card('sp-6'), top, 'hj')).toBe(false);
    expect(fits(card('sp-8'), top, 'hj')).toBe(true);
    // Efter en åtta gäller den valda färgen.
    expect(fits(card('kl-3'), card('hj-8'), 'kl')).toBe(true);
    expect(fits(card('hj-3'), card('hj-8'), 'kl')).toBe(false);
  });

  it('åttan byter färg och kräver att man väljer en', () => {
    let s = createGame(players(2), {}, 1);
    const p = currentPlayer(s)!;
    const other = p === 'a' ? 'b' : 'a';
    s = rig(s, { [p]: ['sp-8', 'kl-3'], [other]: ['hj-4', 'ru-9'] }, 'hj-5', ['ru-2', 'ru-3']);
    const eight = s.round.hands[p][0].id;
    expect(legalActions(s, p).filter((a) => a.type === 'play')).toHaveLength(4);
    expect(() => applyAction(s, { type: 'play', player: p, card: eight })).toThrow('Välj en färg');
    s = applyAction(s, { type: 'play', player: p, card: eight, suit: 'kl' });
    expect(s.round.suit).toBe('kl');
    expect(currentPlayer(s)).toBe(other);
    expect(legalActions(s, other).some((a) => a.type === 'play')).toBe(false);
  });

  it('man drar högst tre kort och passar sedan', () => {
    let s = createGame(players(2), {}, 1);
    const p = currentPlayer(s)!;
    const other = p === 'a' ? 'b' : 'a';
    s = rig(s, { [p]: ['kl-3'], [other]: ['hj-4'] }, 'hj-5', ['ru-2', 'ru-3', 'ru-4', 'ru-6']);
    expect(() => applyAction(s, { type: 'pass', player: p })).toThrow('Du måste dra');
    for (let i = 0; i < 3; i++) s = applyAction(s, { type: 'draw', player: p });
    expect(s.round.hands[p]).toHaveLength(4);
    expect(legalActions(s, p).map((a) => a.type)).toEqual(['pass']);
    s = applyAction(s, { type: 'pass', player: p });
    expect(currentPlayer(s)).toBe(other);
    expect(s.round.drawn).toBe(0);
  });

  it('blandar kasthögen till ny lek när leken är slut', () => {
    let s = createGame(players(2), {}, 1);
    const p = currentPlayer(s)!;
    s = rig(s, { [p]: ['kl-3'], [p === 'a' ? 'b' : 'a']: ['hj-4'] }, 'hj-5');
    s.round.discard = [card('sp-2', 90), card('sp-3', 91), card('hj-5', 92)];
    s = applyAction(s, { type: 'draw', player: p });
    expect(s.round.discard.map((c) => c.id)).toEqual([92]);
    expect(s.round.stock).toHaveLength(1);
    expect(s.log.some((e) => e.type === 'reshuffled')).toBe(true);
  });

  it('den som blir av med sina kort vinner given och de andra får straffpoäng', () => {
    let s = createGame(players(3), {}, 1);
    const p = currentPlayer(s)!;
    const [x, y] = s.players.map((q) => q.id).filter((q) => q !== p);
    s = rig(s, { [p]: ['hj-9'], [x]: ['sp-8', 'kl-13'], [y]: ['ru-14', 'ru-7'] }, 'hj-5', ['ru-2']);
    s = applyAction(s, { type: 'play', player: p, card: s.round.hands[p][0].id });
    expect(s.phase).toBe('roundOver');
    expect(s.round.result!.finisher).toBe(p);
    expect(s.round.result!.added).toEqual({ [p]: 0, [x]: 60, [y]: 8 });
    expect(cardPenalty(card('sp-8'))).toBe(50);
    expect(handPenalty([card('kl-11'), card('kl-14'), card('kl-10')])).toBe(21);
  });

  it('en låst giv slutar när alla har passat utan att kunna dra', () => {
    let s = createGame(players(2), {}, 1);
    const p = currentPlayer(s)!;
    const other = p === 'a' ? 'b' : 'a';
    s = rig(s, { [p]: ['kl-3'], [other]: ['sp-4'] }, 'hj-5');
    s = applyAction(s, { type: 'pass', player: p });
    s = applyAction(s, { type: 'pass', player: other });
    expect(s.phase).toBe('roundOver');
    expect(s.round.result!.finisher).toBeNull();
    expect(s.round.result!.added).toEqual({ [p]: 3, [other]: 4 });
  });

  it('vyn visar bara den egna handen', () => {
    const s = createGame(players(3), {}, 4);
    const v = viewFor(s, 'a');
    expect(v.hand).toHaveLength(7);
    expect(JSON.stringify(v)).not.toContain('"stock"');
    expect(viewFor(s, 'åskådare').hand).toEqual([]);
    expect(viewFor(s, 'åskådare').legalActions).toEqual([]);
  });

  it('husreglerna hålls inom rimliga gränser', () => {
    expect(withDefaults({ handSize: 99, maxDraws: 0, endScore: 'x' as never })).toEqual({ handSize: 10, maxDraws: 1, endScore: 100 });
  });

  it('botar spelar klart partier med alla personligheter', () => {
    for (const personality of ['forsiktig', 'slumpartad', 'berakande'] as const) {
      for (let seed = 0; seed < 15; seed++) {
        let s = createGame(players(2 + (seed % 5)), {}, seed);
        let random = seed;
        const rnd = () => ((random = (random * 9301 + 49297) % 233280) / 233280);
        for (let i = 0; i < 20000 && s.phase !== 'gameOver'; i++) s = botStep(s, personality, rnd);
        expect(s.phase).toBe('gameOver');
        const total = Object.values(s.round.hands).flat().length + s.round.stock.length + s.round.discard.length;
        expect(total).toBe(52);
      }
    }
  });
});
