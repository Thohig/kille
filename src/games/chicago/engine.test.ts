import { describe, expect, it } from 'vitest';
import type { Card } from '../../engine/cards';
import { cardsToKeep, chooseChicago } from './bot';
import { applyAction, bestHand, compareHands, createGame, currentPlayer, evaluate, legalActions, viewFor, withDefaults } from './engine';
import type { State } from './types';

const players = (n: number) => 'abcdefgh'.slice(0, n).split('').map((id) => ({ id, name: id.toUpperCase() }));
let nextId = 200;
const card = (kind: string): Card => ({ id: nextId++, rank: Number(kind.slice(3)), kind: kind as Card['kind'] });
const hand = (...kinds: string[]) => kinds.map(card);

function botStep(s: State, personality: 'forsiktig' | 'slumpartad' | 'berakande' = 'berakande', random = () => 0.42): State {
  if (s.phase === 'roundOver') return applyAction(s, { type: 'nextRound' });
  const p = currentPlayer(s)!;
  return applyAction(s, { ...chooseChicago(viewFor(s, p), personality, random), player: p } as never);
}

/** Alla behåller sina kort tills stickspelet (och säger nej till Chicago). */
function keepAll(s: State): State {
  while (s.phase === 'playing' && s.round.stage !== 'play') {
    const p = currentPlayer(s)!;
    s = applyAction(s, s.round.stage === 'exchange' ? { type: 'exchange', player: p, cards: [] } : { type: 'noChicago', player: p });
  }
  return s;
}

describe('Chicago: pokerhänder', () => {
  it('känner igen alla händer', () => {
    expect(evaluate(hand('hj-2', 'sp-5', 'kl-9', 'ru-11', 'hj-13')).category).toBe('high');
    expect(evaluate(hand('hj-2', 'sp-2', 'kl-9', 'ru-11', 'hj-13')).category).toBe('pair');
    expect(evaluate(hand('hj-2', 'sp-2', 'kl-9', 'ru-9', 'hj-13')).category).toBe('twoPair');
    expect(evaluate(hand('hj-2', 'sp-2', 'kl-2', 'ru-9', 'hj-13')).category).toBe('trips');
    expect(evaluate(hand('hj-5', 'sp-6', 'kl-7', 'ru-8', 'hj-9')).category).toBe('straight');
    expect(evaluate(hand('hj-14', 'sp-2', 'kl-3', 'ru-4', 'hj-5')).category).toBe('straight');
    expect(evaluate(hand('hj-2', 'hj-6', 'hj-9', 'hj-11', 'hj-13')).category).toBe('flush');
    expect(evaluate(hand('hj-2', 'sp-2', 'kl-2', 'ru-9', 'hj-9')).category).toBe('fullHouse');
    expect(evaluate(hand('hj-2', 'sp-2', 'kl-2', 'ru-2', 'hj-9')).category).toBe('quads');
    expect(evaluate(hand('sp-5', 'sp-6', 'sp-7', 'sp-8', 'sp-9')).category).toBe('straightFlush');
    expect(evaluate(hand('sp-10', 'sp-11', 'sp-12', 'sp-13', 'sp-14')).category).toBe('royal');
  });

  it('jämför händer i samma kategori', () => {
    const kings = evaluate(hand('hj-13', 'sp-13', 'kl-2', 'ru-3', 'hj-4'));
    const queens = evaluate(hand('hj-12', 'sp-12', 'kl-14', 'ru-10', 'hj-9'));
    expect(compareHands(kings, queens)).toBeGreaterThan(0);
    const wheel = evaluate(hand('hj-14', 'sp-2', 'kl-3', 'ru-4', 'hj-5'));
    const six = evaluate(hand('hj-2', 'sp-3', 'kl-4', 'ru-5', 'hj-6'));
    expect(compareHands(six, wheel)).toBeGreaterThan(0);
  });

  it('ingen får poäng utan par eller vid exakt lika händer', () => {
    expect(bestHand({ a: hand('hj-2', 'sp-5', 'kl-9', 'ru-11', 'hj-13'), b: hand('kl-3', 'sp-6', 'kl-10', 'ru-12', 'sp-14') }).player).toBeNull();
    expect(bestHand({ a: hand('hj-2', 'sp-2', 'kl-9', 'ru-11', 'hj-13'), b: hand('kl-2', 'ru-2', 'sp-9', 'kl-11', 'sp-13') }).player).toBeNull();
    expect(bestHand({ a: hand('hj-2', 'sp-2', 'kl-9', 'ru-11', 'hj-13'), b: hand('kl-3', 'ru-3', 'sp-9', 'kl-11', 'sp-13') })).toEqual({ player: 'b', category: 'pair' });
  });
});

describe('Chicago: given', () => {
  it('ger 5 kort var och låter den efter given byta först', () => {
    const s = createGame(players(4), {}, 3);
    for (const p of s.players) expect(s.round.hands[p.id]).toHaveLength(5);
    const dealer = s.players.findIndex((p) => p.id === s.round.dealer);
    expect(currentPlayer(s)).toBe(s.players[(dealer + 1) % 4].id);
    expect(s.round.stage).toBe('exchange');
    expect(legalActions(s, currentPlayer(s)!)).toHaveLength(32);
  });

  it('byte ger nya kort och lägger de gamla åt sidan', () => {
    let s = createGame(players(3), {}, 3);
    const p = currentPlayer(s)!;
    const away = s.round.hands[p].slice(0, 2).map((c) => c.id).sort((a, b) => a - b);
    s = applyAction(s, { type: 'exchange', player: p, cards: away });
    expect(s.round.hands[p]).toHaveLength(5);
    expect(s.round.hands[p].some((c) => away.includes(c.id))).toBe(false);
    expect(s.round.discards.map((c) => c.id).sort()).toEqual(away.sort());
    expect(s.round.exchanged[p]).toBe(2);
  });

  it('pokerpoäng efter första och andra bytet, sedan Chicago-frågan och stickspelet', () => {
    let s = createGame(players(3), {}, 5);
    s = keepAll(s);
    const poker = s.round.scorings.filter((x) => x.kind === 'poker');
    expect(poker.map((x) => x.kind === 'poker' && x.after)).toEqual([1, 2]);
    expect(s.round.stage).toBe('play');
    expect(s.round.playHands[s.players[0].id]).toHaveLength(5);
  });

  it('sista sticket ger 5 poäng och sedan räknas händerna igen', () => {
    let s = keepAll(createGame(players(2), {}, 7));
    while (s.phase === 'playing') {
      const p = currentPlayer(s)!;
      s = applyAction(s, legalActions(s, p)[0]);
    }
    const kinds = s.round.result!.scorings.map((x) => x.kind);
    expect(kinds.slice(-2)).toEqual(['lastTrick', 'poker']);
    const last = s.round.result!.scorings.find((x) => x.kind === 'lastTrick')!;
    expect(last.player).toBe(s.round.lastTrick!.winner);
    expect(Object.keys(s.round.result!.hands)).toHaveLength(2);
  });

  it('Chicago: alla fem stick ger 15, annars −15', () => {
    let s = createGame(players(2), {}, 1);
    s = keepAll(s);
    // Rigga om: a ropar med fem ess-kungar, b har små kort.
    s.round.stage = 'chicago';
    s.round.hands.a = hand('sp-14', 'hj-14', 'kl-14', 'ru-14', 'sp-13');
    s.round.hands.b = hand('sp-2', 'hj-3', 'kl-4', 'ru-5', 'sp-7');
    s.round.turn = 'a';
    s = applyAction(s, { type: 'chicago', player: 'a' });
    expect(s.round.turn).toBe('a');
    const before = s.players[0].score;
    while (s.phase === 'playing') s = botStep(s);
    expect(s.round.result!.scorings.find((x) => x.kind === 'chicago')).toMatchObject({ player: 'a', points: 15 });
    expect(s.round.result!.scorings.some((x) => x.kind === 'lastTrick')).toBe(false);
    expect(s.players[0].score).toBeGreaterThanOrEqual(before + 15);
  });

  it('den som har 46 poäng eller mer får inte byta', () => {
    let s = createGame(players(3), {}, 2);
    const next = s.players.find((p) => p.id !== currentPlayer(s))!;
    next.score = 46;
    const p = currentPlayer(s)!;
    s = applyAction(s, { type: 'exchange', player: p, cards: [] });
    // Spelaren efter hoppas över om det var den låsta.
    expect(currentPlayer(s)).not.toBe(next.id);
    expect(viewFor(s, next.id).players.find((x) => x.id === next.id)!.locked).toBe(true);
  });

  it('partiet slutar när någon når 52', () => {
    let s = createGame(players(2), {}, 1);
    s.players[0].score = 51;
    s.round.hands.a = hand('sp-14', 'hj-14', 'kl-3', 'ru-5', 'sp-7');
    s.round.hands.b = hand('sp-2', 'hj-4', 'kl-6', 'ru-9', 'sp-11');
    s = keepAll(s);
    expect(s.phase).toBe('gameOver');
    expect(s.winner).toBe('a');
  });

  it('vyn visar inte andras kort och ger byte som ett drag med största antal', () => {
    const s = createGame(players(3), {}, 9);
    const p = currentPlayer(s)!;
    const v = viewFor(s, p);
    expect(v.legalActions).toEqual([{ type: 'exchange', max: 5 }]);
    expect(v.hand).toHaveLength(5);
    expect(viewFor(s, 'åskådare').hand).toEqual([]);
  });

  it('boten behåller par och färgdrag', () => {
    const pair = hand('hj-9', 'sp-9', 'kl-2', 'ru-5', 'hj-12');
    expect(cardsToKeep(pair, 1).map((c) => c.rank).sort()).toEqual([9, 9]);
    const flush = hand('hj-2', 'hj-6', 'hj-9', 'hj-11', 'sp-4');
    expect(cardsToKeep(flush, 1)).toHaveLength(4);
  });

  it('husreglerna hålls inom rimliga gränser', () => {
    expect(withDefaults({ targetScore: 5000, chicago: false })).toEqual({ targetScore: 200, chicago: false, lockAt46: true });
  });

  it('botar spelar klart partier med 2–8 spelare', () => {
    for (const personality of ['forsiktig', 'slumpartad', 'berakande'] as const) {
      for (let n = 2; n <= 8; n++) {
        let s = createGame(players(n), {}, n * 13);
        let r = n;
        const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
        for (let i = 0; i < 20000 && s.phase !== 'gameOver'; i++) s = botStep(s, personality, rnd);
        expect(s.phase).toBe('gameOver');
        expect(Math.max(...s.players.map((p) => p.score))).toBeGreaterThanOrEqual(52);
      }
    }
  });
});
