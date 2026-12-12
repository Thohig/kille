import { describe, expect, it } from 'vitest';
import type { Card } from '../../engine/cards';
import { choosePlump } from './bot';
import {
  applyAction,
  createGame,
  currentPlayer,
  forbiddenBid,
  legalActions,
  playableCards,
  roundSizes,
  scoreFor,
  trickWinner,
  viewFor,
  withDefaults,
} from './engine';
import type { State } from './types';

const players = (n: number) => 'abcdefgh'.slice(0, n).split('').map((id) => ({ id, name: id.toUpperCase() }));
const PLAYERS = players(4);
const card = (kind: string, id = 0): Card => ({ id, rank: Number(kind.slice(3)), kind: kind as Card['kind'] });

/** Alla bjuder 0 utom där det är förbjudet (då 1). */
function bidAll(s: State): State {
  while (s.round.stage === 'bid') {
    const p = currentPlayer(s)!;
    s = applyAction(s, { type: 'bid', player: p, bid: forbiddenBid(s, p) === 0 ? 1 : 0 });
  }
  return s;
}

function botStep(s: State, personality: 'forsiktig' | 'slumpartad' | 'berakande' = 'berakande', random = () => 0.42): State {
  if (s.phase === 'roundOver') return applyAction(s, { type: 'nextRound' });
  const p = currentPlayer(s)!;
  return applyAction(s, { ...choosePlump(viewFor(s, p), personality, random), player: p } as never);
}

describe('Plump', () => {
  it('ger 10 kort var och den till vänster om given bjuder först', () => {
    const s = createGame(PLAYERS, {}, 1);
    for (const p of PLAYERS) expect(s.round.hands[p.id]).toHaveLength(10);
    expect(s.round.stage).toBe('bid');
    expect(s.round.turn).toBe(PLAYERS[(PLAYERS.findIndex((p) => p.id === s.round.dealer) + 1) % 4].id);
    expect(s.round.trump).toBeNull();
  });

  it('kräver 3–7 spelare', () => {
    expect(() => createGame(players(2), {}, 1)).toThrow();
    expect(() => createGame(players(8), {}, 1)).toThrow();
    expect(createGame(players(7), {}, 1).round.cards).toBe(7);
  });

  it('antalet kort minskar för varje giv, och kan gå upp igen', () => {
    expect(roundSizes(withDefaults(), 4)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(roundSizes(withDefaults({ startCards: 3, order: 'nerUpp' }), 4)).toEqual([3, 2, 1, 2, 3]);
    expect(roundSizes(withDefaults({ startCards: 13 }), 5)[0]).toBe(10);
  });

  it('poäng: 10 + bud när det stämmer, 5 för noll, annars 0', () => {
    expect(scoreFor(3, 3)).toBe(13);
    expect(scoreFor(0, 0)).toBe(5);
    expect(scoreFor(2, 3)).toBe(0);
    expect(scoreFor(0, 1)).toBe(0);
  });

  it('det får inte gå jämnt ut för den som bjuder sist', () => {
    let s = createGame(PLAYERS, { startCards: 3 }, 2);
    for (let i = 0; i < 3; i++) {
      const p = currentPlayer(s)!;
      expect(forbiddenBid(s, p)).toBeNull();
      s = applyAction(s, { type: 'bid', player: p, bid: 1 });
    }
    const last = currentPlayer(s)!;
    expect(last).toBe(s.round.dealer);
    expect(forbiddenBid(s, last)).toBe(0);
    expect(() => applyAction(s, { type: 'bid', player: last, bid: 0 })).toThrow(/jämnt/);
    expect(legalActions(s, last).map((a) => (a as { bid: number }).bid)).toEqual([1, 2, 3]);
    s = applyAction(s, { type: 'bid', player: last, bid: 2 });
    expect(s.round.stage).toBe('play');
    // Utan husregeln går alla bud.
    let t = createGame(PLAYERS, { startCards: 3, noEvenBids: false }, 2);
    for (let i = 0; i < 3; i++) t = applyAction(t, { type: 'bid', player: currentPlayer(t)!, bid: 1 });
    expect(forbiddenBid(t, currentPlayer(t)!)).toBeNull();
  });

  it('måste bekänna färg, och högst i utspelad färg eller trumf tar sticket', () => {
    let s = bidAll(createGame(PLAYERS, {}, 3));
    const leader = currentPlayer(s)!;
    const led = s.round.hands[leader][0];
    s = applyAction(s, { type: 'play', player: leader, card: led.id });
    const next = currentPlayer(s)!;
    const hand = s.round.hands[next];
    const same = hand.filter((c) => c.kind.slice(0, 2) === led.kind.slice(0, 2));
    expect(playableCards(s, next)).toEqual(same.length ? same : hand);

    const plays = [
      { player: 'a', card: card('hj-5', 1) },
      { player: 'b', card: card('hj-12', 2) },
      { player: 'c', card: card('sp-14', 3) },
      { player: 'd', card: card('kl-2', 4) },
    ];
    expect(trickWinner(plays, null)).toBe('b');
    expect(trickWinner(plays, 'kl')).toBe('d');
  });

  it('med trumf vänds kortet efter utdelningen', () => {
    const s = createGame(PLAYERS, { trump: true }, 4);
    expect(s.round.trumpCard).not.toBeNull();
    expect(s.round.trump).toBe(s.round.trumpCard!.kind.slice(0, 2));
    // 13 kort var åt fyra: inget kort kvar att vända.
    expect(createGame(PLAYERS, { trump: true, startCards: 13 }, 4).round.trump).toBeNull();
  });

  it('räknar poäng efter given och slutar efter sista given med högst poäng som vinnare', () => {
    let s = createGame(PLAYERS, { startCards: 2 }, 5);
    let guard = 0;
    while (s.phase !== 'gameOver' && guard++ < 500) {
      if (s.phase === 'roundOver') {
        const r = s.round.result!;
        for (const p of PLAYERS) expect(r.added[p.id]).toBe(scoreFor(r.bids[p.id], r.tricks[p.id]));
        expect(Object.values(r.tricks).reduce((a, b) => a + b, 0)).toBe(s.round.cards);
      }
      s = botStep(s);
    }
    expect(s.phase).toBe('gameOver');
    expect(s.round.number).toBe(2);
    const high = Math.max(...s.players.map((p) => p.score));
    const best = s.players.filter((p) => p.score === high);
    expect(s.winner).toBe(best.length === 1 ? best[0].id : null);
  });

  it('vyn visar aldrig andras kort', () => {
    for (let seed = 0; seed < 6; seed++) {
      let s = createGame(players(5), { trump: true }, seed);
      let steps = 0;
      while (s.phase !== 'gameOver' && steps++ < 2000) {
        for (const p of s.players) {
          const v = viewFor(s, p.id);
          const visible = new Set([
            ...v.hand.map((c) => c.id),
            ...v.played.map((c) => c.id),
            ...v.trick.map((t) => t.card.id),
            ...(v.lastTrick?.plays.map((t) => t.card.id) ?? []),
            ...(v.trumpCard ? [v.trumpCard.id] : []),
          ]);
          const own = new Set(s.round.hands[p.id].map((c) => c.id));
          for (const q of s.players) {
            if (q.id === p.id) continue;
            for (const c of s.round.hands[q.id]) if (!own.has(c.id)) expect(visible.has(c.id), `${p.id} ser ${q.id}s ${c.kind}`).toBe(false);
          }
        }
        s = botStep(s, 'slumpartad', () => ((seed * 13 + steps) % 10) / 10);
      }
      expect(s.phase).toBe('gameOver');
    }
  });

  it('botarnas drag är alltid tillåtna och de får ofta sitt bud', () => {
    let exact = 0;
    let total = 0;
    for (const personality of ['forsiktig', 'slumpartad', 'berakande'] as const) {
      for (let seed = 0; seed < 8; seed++) {
        const n = 3 + (seed % 5);
        let s = createGame(players(n), { trump: seed % 2 === 0 }, seed * 31 + 7);
        let r = seed;
        const random = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
        let guard = 0;
        while (s.phase !== 'gameOver' && guard++ < 3000) {
          if (s.phase === 'roundOver') {
            const res = s.round.result!;
            for (const p of s.players) {
              total++;
              if (res.bids[p.id] === res.tricks[p.id]) exact++;
            }
            s = applyAction(s, { type: 'nextRound' });
            continue;
          }
          const p = currentPlayer(s)!;
          const choice = choosePlump(viewFor(s, p), personality, random);
          const legal = legalActions(s, p).map((a) => JSON.stringify({ ...a, player: undefined }));
          expect(legal, `${personality} ${seed}`).toContain(JSON.stringify({ ...choice, player: undefined }));
          s = applyAction(s, { ...choice, player: p } as never);
        }
        expect(s.phase).toBe('gameOver');
      }
    }
    expect(exact / total).toBeGreaterThan(0.4);
  });
});
