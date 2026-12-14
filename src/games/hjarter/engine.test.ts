import { describe, expect, it } from 'vitest';
import { chooseHjarter, moonThreat } from './bot';
import { LIMITS } from './montecarlo';
import {
  applyAction,
  cardPoints,
  createGame,
  currentPlayer,
  legalActions,
  passTarget,
  playableCards,
  trickWinner,
  viewFor,
} from './engine';
import type { Card } from '../../engine/cards';
import type { State, TrickPlay, View } from './types';

const PLAYERS = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase() }));
const card = (kind: string, id = 0): Card => ({ id, rank: Number(kind.slice(3)), kind: kind as Card['kind'] });

/** Låt botar spela tills villkoret uppfylls eller partiet tar slut. */
function playUntil(s: State, stop: (s: State) => boolean, random = () => 0.42): State {
  let guard = 0;
  while (!stop(s) && guard++ < 5000) {
    if (s.phase === 'roundOver') {
      s = applyAction(s, { type: 'nextRound' });
      continue;
    }
    if (s.phase === 'gameOver') break;
    const p = currentPlayer(s)!;
    const choice = chooseHjarter(viewFor(s, p), 'forsiktig', random);
    s = applyAction(s, { ...choice, player: p } as never);
  }
  return s;
}

describe('Hjärter', () => {
  it('ger 13 kort var av 52 och börjar med att ge kort till vänster', () => {
    const s = createGame(PLAYERS, {}, 1);
    const all = PLAYERS.flatMap((p) => s.round.hands[p.id]);
    expect(all).toHaveLength(52);
    expect(new Set(all.map((c) => c.id)).size).toBe(52);
    for (const p of PLAYERS) expect(s.round.hands[p.id]).toHaveLength(13);
    expect(s.round.stage).toBe('pass');
    expect(s.round.passDirection).toBe('left');
    expect(passTarget(s, 'a')).toBe('b');
  });

  it('kräver fyra spelare', () => {
    expect(() => createGame(PLAYERS.slice(0, 3), {}, 1)).toThrow();
  });

  it('byter tre kort samtidigt och bytesriktningen roterar', () => {
    let s = createGame(PLAYERS, {}, 2);
    const given: Record<string, number[]> = {};
    for (const p of PLAYERS) {
      given[p.id] = s.round.hands[p.id].slice(0, 3).map((c) => c.id).sort((x, y) => x - y);
      s = applyAction(s, { type: 'pass', player: p.id, cards: given[p.id] });
    }
    expect(s.round.stage).toBe('play');
    // B fick A:s kort (vänster).
    const bIds = s.round.hands.b.map((c) => c.id);
    for (const id of given.a) expect(bIds).toContain(id);
    expect(viewFor(s, 'b').received.map((c) => c.id).sort((x, y) => x - y)).toEqual(given.a);
    for (const p of PLAYERS) expect(s.round.hands[p.id]).toHaveLength(13);
    // Klöver 2 spelar ut.
    expect(s.round.hands[s.round.turn!].some((c) => c.kind === 'kl-2')).toBe(true);

    const dirs = [];
    s = createGame(PLAYERS, {}, 3);
    for (let r = 0; r < 5; r++) {
      dirs.push(s.round.passDirection);
      const round = s.round.number;
      s = playUntil(s, (x) => x.round.number > round || x.phase === 'gameOver');
    }
    expect(dirs).toEqual(['left', 'right', 'across', 'none', 'left']);
  });

  it('avvisar ett byte med fel antal kort eller kort man inte har', () => {
    const s = createGame(PLAYERS, {}, 4);
    const a = s.round.hands.a.map((c) => c.id);
    expect(() => applyAction(s, { type: 'pass', player: 'a', cards: a.slice(0, 2) })).toThrow();
    expect(() => applyAction(s, { type: 'pass', player: 'a', cards: [a[0], a[0], a[1]] })).toThrow();
    const other = s.round.hands.b[0].id;
    expect(() => applyAction(s, { type: 'pass', player: 'a', cards: [a[0], a[1], other] })).toThrow();
  });

  it('utan byte börjar spelet direkt', () => {
    const s = createGame(PLAYERS, { passing: false }, 5);
    expect(s.round.stage).toBe('play');
    expect(s.round.passDirection).toBe('none');
  });

  it('första sticket: klöver 2 först, och inga poängkort om det går att undvika', () => {
    let s = createGame(PLAYERS, { passing: false }, 6);
    const p = s.round.turn!;
    expect(playableCards(s, p).map((c) => c.kind)).toEqual(['kl-2']);
    s = applyAction(s, { type: 'play', player: p, card: s.round.hands[p].find((c) => c.kind === 'kl-2')!.id });
    // Ge nästa spelare en hand helt utan klöver.
    const next = s.round.turn!;
    s.round.hands[next] = [card('hj-5', 101), card('sp-12', 102), card('ru-9', 103)];
    expect(playableCards(s, next).map((c) => c.kind)).toEqual(['ru-9']);
    s.round.hands[next] = [card('hj-5', 101), card('sp-12', 102)];
    expect(playableCards(s, next)).toHaveLength(2);
  });

  it('måste bekänna färg, och hjärter får inte spelas ut förrän det är brutet', () => {
    const s = createGame(PLAYERS, { passing: false }, 7);
    s.round.trickNumber = 2;
    s.round.turn = 'a';
    s.round.trick = [];
    s.round.hands.a = [card('hj-5', 101), card('kl-9', 102)];
    expect(playableCards(s, 'a').map((c) => c.kind)).toEqual(['kl-9']);
    s.round.heartsBroken = true;
    expect(playableCards(s, 'a')).toHaveLength(2);
    s.round.heartsBroken = false;
    s.round.hands.a = [card('hj-5', 101), card('hj-9', 102)];
    expect(playableCards(s, 'a')).toHaveLength(2); // bara hjärter kvar
    s.round.trick = [{ player: 'd', card: card('kl-3', 103) }];
    s.round.hands.a = [card('kl-5', 104), card('hj-9', 105)];
    expect(playableCards(s, 'a').map((c) => c.kind)).toEqual(['kl-5']);
    expect(() => applyAction(s, { type: 'play', player: 'a', card: 105 })).toThrow();
  });

  it('högst kort i utspelad färg tar sticket', () => {
    expect(
      trickWinner([
        { player: 'a', card: card('kl-5') },
        { player: 'b', card: card('hj-14') },
        { player: 'c', card: card('kl-11') },
        { player: 'd', card: card('sp-13') },
      ]),
    ).toBe('c');
  });

  it('poäng: hjärter 1, spader dam 13, totalt 26 per giv', () => {
    expect(cardPoints(card('hj-2'))).toBe(1);
    expect(cardPoints(card('sp-12'))).toBe(13);
    expect(cardPoints(card('sp-13'))).toBe(0);
    let s = createGame(PLAYERS, {}, 8);
    s = playUntil(s, (x) => x.phase !== 'playing');
    const r = s.round.result!;
    expect(Object.values(r.taken).reduce((a, b) => a + b, 0)).toBe(26);
    const total = Object.values(r.added).reduce((a, b) => a + b, 0);
    expect(r.moonShooter ? total === 78 : total === 26).toBe(true);
  });

  it('den som tar alla 26 får 0 och de andra 26', () => {
    let s = createGame(PLAYERS, { passing: false }, 9);
    // Lägg alla poängkort hos A och låt A ta varje stick (alla andra har bara låga kort i samma färg).
    s = playUntil(s, (x) => x.round.trickNumber === 13 && x.round.trick.length === 0);
    s.round.points = { a: 25, b: 0, c: 0, d: 0 };
    s.round.turn = 'a';
    s.round.hands = { a: [card('hj-14', 201)], b: [card('hj-2', 202)], c: [card('kl-2', 203)], d: [card('kl-3', 204)] };
    s.round.points.a = 24; // 24 + 2 hjärter i sista sticket = 26
    for (const p of ['a', 'b', 'c', 'd']) s = applyAction(s, { type: 'play', player: p, card: s.round.hands[p][0].id });
    const r = s.round.result!;
    expect(r.moonShooter).toBe('a');
    expect(r.added).toEqual({ a: 0, b: 26, c: 26, d: 26 });
  });

  it('partiet slutar när någon når slutpoängen, och lägst vinner', () => {
    let s = createGame(PLAYERS, { endScore: 30 }, 10);
    s = playUntil(s, (x) => x.phase === 'gameOver');
    expect(s.phase).toBe('gameOver');
    expect(s.players.some((p) => p.score >= 30)).toBe(true);
    const low = Math.min(...s.players.map((p) => p.score));
    if (s.winner) expect(s.players.find((p) => p.id === s.winner)!.score).toBe(low);
  });

  it('vyn visar aldrig andras kort eller vad de ger', () => {
    for (let seed = 0; seed < 40; seed++) {
      let s = createGame(PLAYERS, {}, seed);
      let steps = 0;
      while (s.phase !== 'gameOver' && steps++ < 400) {
        for (const p of PLAYERS) {
          const v = viewFor(s, p.id);
          const visible = new Set([
            ...v.hand.map((c) => c.id),
            ...v.received.map((c) => c.id),
            ...(v.yourPass ?? []).map((c) => c.id),
            ...v.played.map((c) => c.id),
            ...v.trick.map((t) => t.card.id),
            ...(v.lastTrick?.plays.map((t) => t.card.id) ?? []),
          ]);
          const own = new Set(s.round.hands[p.id].map((c) => c.id));
          for (const q of PLAYERS) {
            if (q.id === p.id) continue;
            for (const c of s.round.hands[q.id]) {
              const legit = own.has(c.id) || s.round.played.some((x) => x.id === c.id) || v.received.some((x) => x.id === c.id) || (v.yourPass ?? []).some((x) => x.id === c.id);
              if (!legit) expect(visible.has(c.id), `${p.id} ser ${q.id}s ${c.kind}`).toBe(false);
            }
          }
          // Andras val vid bytet syns aldrig.
          for (const q of PLAYERS) if (q.id !== p.id) expect(JSON.stringify(v.players)).not.toContain('"cards"');
        }
        if (s.phase === 'roundOver') {
          s = applyAction(s, { type: 'nextRound' });
          continue;
        }
        const cur = currentPlayer(s);
        if (!cur) break;
        const choice = chooseHjarter(viewFor(s, cur), 'slumpartad', () => ((seed * 13 + steps) % 10) / 10);
        s = applyAction(s, { ...choice, player: cur } as never);
      }
    }
  });

  it('botarnas drag är alltid tillåtna', () => {
    for (const personality of ['forsiktig', 'slumpartad', 'berakande'] as const) {
      // Den beräknande boten (Monte Carlo) tar längre tid per drag: färre partier.
      for (let seed = 0; seed < (personality === 'berakande' ? 2 : 15); seed++) {
        let s = createGame(PLAYERS, { endScore: personality === 'berakande' ? 30 : 60 }, seed * 31 + 7);
        let r = seed;
        const random = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
        let guard = 0;
        while (s.phase !== 'gameOver' && guard++ < 3000) {
          if (s.phase === 'roundOver') {
            s = applyAction(s, { type: 'nextRound' });
            continue;
          }
          const p = currentPlayer(s)!;
          const choice = chooseHjarter(viewFor(s, p), personality, random);
          const legal = legalActions(s, p).map((a) => JSON.stringify({ ...a, player: undefined }));
          expect(legal, `${personality} ${seed}`).toContain(JSON.stringify({ ...choice, player: undefined }));
          s = applyAction(s, { ...choice, player: p } as never);
        }
        expect(s.phase).toBe('gameOver');
      }
    }
  });
});

describe('Hjärter-botens månförsvar och renonser', () => {
  let nextId = 100;
  const c = (kind: string): Card => ({ ...card(kind), id: nextId++ });
  /** En vy för 'a' med bara det boten läser. */
  function view(opts: { hand: Card[]; trick?: TrickPlay[]; points?: Record<string, number>; played?: Card[]; voids?: View['voids']; playable?: Card[] }): View {
    const playable = opts.playable ?? opts.hand;
    return {
      you: 'a',
      stage: 'play',
      hand: opts.hand,
      trick: opts.trick ?? [],
      played: opts.played ?? [],
      voids: opts.voids ?? {},
      players: PLAYERS.map((p) => ({ id: p.id, roundPoints: opts.points?.[p.id] ?? 0 })),
      legalActions: playable.map((x) => ({ type: 'play' as const, card: x.id })),
    } as unknown as View;
  }
  const play = (v: View) => {
    // Den vanliga boten (försiktig); den beräknande använder Monte Carlo och behöver hela vyn.
    const choice = chooseHjarter(v, 'forsiktig', () => 0.9) as { card: number };
    return v.hand.find((x) => x.id === choice.card)!.kind;
  };

  it('renonser syns i vyn när någon inte bekänner', () => {
    const s = playUntil(createGame(PLAYERS, {}, 3), (x) => Object.keys(x.round.voids ?? {}).length > 0);
    const [who, suits] = Object.entries(s.round.voids!)[0];
    expect(suits.length).toBeGreaterThan(0);
    expect(viewFor(s, 'a').voids[who]).toEqual(suits);
  });

  it('hotet räknas bara när en ensam motspelare har minst 4 poäng', () => {
    expect(moonThreat(view({ hand: [], points: { b: 9 } }))).toBe('b');
    expect(moonThreat(view({ hand: [], points: { b: 3 } }))).toBeNull();
    expect(moonThreat(view({ hand: [], points: { b: 9, c: 1 } }))).toBeNull();
    expect(moonThreat(view({ hand: [], points: { a: 9 } }))).toBeNull();
  });

  it('spelar ut ett hjärter som ingen kan slå när någon är på väg att ta hem allt', () => {
    const higher = ['hj-14', 'hj-13'].map(c);
    const hand = [c('kl-3'), c('hj-12'), c('ru-4')];
    expect(play(view({ hand, points: { b: 10 }, played: higher }))).toBe('hj-12');
    // Utan hot spelas lägsta kortet som vanligt.
    expect(play(view({ hand, played: higher }))).toBe('kl-3');
  });

  it('kastar inte poäng på ett stick som skytten vinner, men gärna på någon annans', () => {
    const hand = [c('hj-9'), c('kl-8')];
    const playable = hand;
    const shooterWins = [{ player: 'b', card: c('ru-13') }, { player: 'c', card: c('ru-4') }];
    expect(play(view({ hand, playable, trick: shooterWins, points: { b: 12 } }))).toBe('kl-8');
    const otherWins = [{ player: 'b', card: c('ru-4') }, { player: 'c', card: c('ru-13') }];
    expect(play(view({ hand, playable, trick: otherWins, points: { b: 12 } }))).toBe('hj-9');
  });

  it('tar ett hjärterstick själv när skytten annars får det', () => {
    const hand = [c('hj-3'), c('hj-11')];
    const trick = [{ player: 'b', card: c('hj-10') }];
    expect(play(view({ hand, trick, points: { b: 9 } }))).toBe('hj-11');
    // Utan hot duckar boten under tian.
    expect(play(view({ hand, trick }))).toBe('hj-3');
  });

  it('spelar helst ut i en färg som ingen motspelare saknar', () => {
    const hand = [c('kl-3'), c('ru-5')];
    expect(play(view({ hand, voids: { c: ['kl'] } }))).toBe('ru-5');
    expect(play(view({ hand }))).toBe('kl-3');
  });

  it('botar med månförsvar låter sällan någon ta hem allt', () => {
    let moons = 0;
    for (let seed = 0; seed < 40; seed++) {
      const s = playUntil(createGame(PLAYERS, {}, seed), (x) => x.phase !== 'playing');
      if (s.round.result?.moonShooter) moons++;
    }
    expect(moons).toBeLessThanOrEqual(2);
  });
});

describe('Hjärter-botens Monte Carlo (beräknande)', () => {
  it('tar färre poäng än de vanliga botarna', () => {
    LIMITS.maxMs = Infinity; // samma utspelningar varje gång
    // a är beräknande, b–d försiktiga. Över 400 givar: ungefär 3,8 mot 7,5 poäng per giv.
    let r = 7;
    const random = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const taken: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 };
    for (let seed = 0; seed < 24; seed++) {
      let s = createGame(PLAYERS, {}, seed * 7 + 1);
      while (s.phase === 'playing') {
        const p = currentPlayer(s)!;
        const choice = chooseHjarter(viewFor(s, p), p === 'a' ? 'berakande' : 'forsiktig', random);
        s = applyAction(s, { ...choice, player: p } as never);
      }
      for (const id of Object.keys(taken)) taken[id] += s.round.result!.added[id];
    }
    LIMITS.maxMs = 80;
    const others = (taken.b + taken.c + taken.d) / 3;
    expect(taken.a).toBeLessThan(others);
  }, 60_000);
});
