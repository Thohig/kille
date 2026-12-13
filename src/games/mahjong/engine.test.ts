import { describe, expect, it } from 'vitest';
import { applyAction, createGame, currentPlayer, dealerSeat, legalActions, MahjongError, roundWind, seatWind, viewFor, withDefaults } from './engine';
import type { Action, State } from './types';
import { meld, P4, rig, tiles } from './testUtils';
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

const kinds = (ts: { kind: string }[]) => ts.map((t) => t.kind).sort();
const act = (s: State, ...actions: Action[]) => actions.reduce((x, a) => applyAction(x, a), s);

describe('Mahjong: drag, kast och anrop', () => {
  it('den som har turen slänger; kan ingen anropa drar nästa spelare', () => {
    const s0 = rig({ hands: { a: 'b1 b5 c9', b: 'c2', c: 't3', d: 'w4' }, drawn: 'd1', wall: 'b7 b8' });
    expect(currentPlayer(s0)).toBe('a');
    expect(legalActions(s0, 'b')).toEqual([]);
    expect(legalActions(s0, 'a').map((a) => a.type)).toEqual(['discard', 'discard', 'discard', 'discard']);
    const s = act(s0, { type: 'discard', player: 'a', kind: 'd1' });
    expect(s.players[0].discards.map((t) => t.kind)).toEqual(['d1']);
    expect(s.lastDiscard?.tile.kind).toBe('d1');
    expect(s.step).toBe('discard');
    expect(s.turn).toBe('b');
    expect(s.drawn?.kind).toBe('b7');
    expect(kinds(s.players[1].hand)).toEqual(['b7', 'c2']);
  });

  it('otillåtna drag kastar ett fel och ändrar inget', () => {
    const s = rig({ hands: { a: 'b1', b: 'c2' }, drawn: 'd1' });
    expect(() => applyAction(s, { type: 'discard', player: 'a', kind: 'c9' })).toThrow(MahjongError);
    expect(() => applyAction(s, { type: 'discard', player: 'b', kind: 'c2' })).toThrow(MahjongError);
  });

  it('bara de som kan anropa tillfrågas; pung får göras av alla, chow bara av nästa spelare', () => {
    const s = act(rig({ hands: { a: 'b5 c9', b: 'b3 b4 w1', c: 'b5 b5 t1', d: 'b6 b7 c1' }, drawn: 'w2' }), { type: 'discard', player: 'a', kind: 'b5' });
    expect(s.step).toBe('calls');
    expect(s.calls?.asked).toEqual(['b', 'c']);
    expect(currentPlayer(s)).toBe('b');
    expect(legalActions(s, 'b')).toEqual([
      { type: 'chow', player: 'b', start: 'b3' },
      { type: 'pass', player: 'b' },
    ]);
    expect(legalActions(s, 'c')).toEqual([
      { type: 'pung', player: 'c' },
      { type: 'pass', player: 'c' },
    ]);
    // d har b6 b7 men sitter inte närmast efter a.
    expect(legalActions(s, 'd')).toEqual([]);
  });

  it('svaren samlas in samtidigt; pung går före chow, och den som anropar slänger utan att dra', () => {
    let s = act(rig({ hands: { a: 'b5 c9', b: 'b3 b4 w1', c: 'b5 b5 t1', d: 'c1' }, drawn: 'w2' }), { type: 'discard', player: 'a', kind: 'b5' });
    // c svarar före b, fast b är först i tur.
    s = act(s, { type: 'pung', player: 'c' });
    expect(s.step).toBe('calls');
    expect(currentPlayer(s)).toBe('b');
    s = act(s, { type: 'chow', player: 'b', start: 'b3' });
    expect(s.turn).toBe('c');
    expect(s.step).toBe('discard');
    expect(s.drawn).toBeNull();
    expect(s.players[2].melds).toMatchObject([{ type: 'pung', concealed: false, from: 'a' }]);
    expect(kinds(s.players[2].melds[0].tiles)).toEqual(['b5', 'b5', 'b5']);
    expect(kinds(s.players[2].hand)).toEqual(['t1']);
    expect(s.players[0].discards).toEqual([]);
    expect(s.log.at(-1)).toMatchObject({ type: 'called', player: 'c', call: 'pung', from: 'a' });
  });

  it('chow när ingen annan anropar', () => {
    const s = act(rig({ hands: { a: 'b5 c9', b: 'b3 b4 b6 w1' }, drawn: 'w2' }), { type: 'discard', player: 'a', kind: 'b5' }, { type: 'chow', player: 'b', start: 'b4' });
    expect(kinds(s.players[1].melds[0].tiles)).toEqual(['b4', 'b5', 'b6']);
    expect(kinds(s.players[1].hand)).toEqual(['b3', 'w1']);
    expect(s.turn).toBe('b');
  });

  it('alla passar: nästa efter den som slängde drar', () => {
    const s = act(rig({ hands: { a: 'b5 c9', c: 'b5 b5 t1' }, drawn: 'w2', wall: 'c3 c4' }), { type: 'discard', player: 'a', kind: 'b5' }, { type: 'pass', player: 'c' });
    expect(s.turn).toBe('b');
    expect(s.drawn?.kind).toBe('c3');
    expect(s.players[0].discards.map((t) => t.kind)).toEqual(['b5']);
  });

  it('kong på en slängd bricka ger en ersättningsbricka från murens slut', () => {
    const s = act(rig({ hands: { a: 'd2 c9', d: 'd2 d2 d2 t1' }, drawn: 'w2', wall: 'c3 c4 c5' }), { type: 'discard', player: 'a', kind: 'd2' }, { type: 'kong', player: 'd', kind: 'd2' });
    expect(s.players[3].melds[0]).toMatchObject({ type: 'kong', concealed: false, from: 'a' });
    expect(s.turn).toBe('d');
    expect(s.drawn?.kind).toBe('c5');
    expect(s.wall.map((t) => t.kind)).toEqual(['c3', 'c4']);
  });

  it('dold kong och tillägg till en synlig pung på egen tur', () => {
    const s0 = rig({ hands: { a: 't4 t4 t4 c1' }, drawn: 't4', wall: 'c3 c4 c5', melds: { a: [meld('pung', 'w333')] } });
    expect(legalActions(s0, 'a').filter((x) => x.type === 'kong')).toEqual([{ type: 'kong', player: 'a', kind: 't4' }]);
    const s = act(s0, { type: 'kong', player: 'a', kind: 't4' });
    expect(s.players[0].melds[1]).toMatchObject({ type: 'kong', concealed: true, from: null });
    expect(s.drawn?.kind).toBe('c5');
    const added = act(rig({ hands: { a: 'c1' }, drawn: 'w3', melds: { a: [meld('pung', 'w333')] } }), { type: 'kong', player: 'a', kind: 'w3' });
    expect(added.players[0].melds[0].type).toBe('kong');
    expect(added.players[0].melds[0].tiles).toHaveLength(4);
    expect(added.log.some((e) => e.type === 'kong' && e.added)).toBe(true);
  });

  it('muren tar slut utan vinnare: oavgjort, inga poäng, given går vidare', () => {
    const s = act(rig({ hands: { a: 'b5 c9' }, drawn: 'w2', wall: '' }), { type: 'discard', player: 'a', kind: 'w2' });
    expect(s.phase).toBe('roundOver');
    expect(s.result).toMatchObject({ winner: null, value: 0, payments: { a: 0, b: 0, c: 0, d: 0 } });
    expect(s.log.at(-1)).toEqual({ type: 'drawGame' });
    const next = applyAction(s, { type: 'nextRound' });
    expect(next.hand).toBe(1);
    expect(next.turn).toBe('b');
    expect(seatWind(next, 'b')).toBe(1);
  });

  it('ingen kong när muren är tom', () => {
    const s = rig({ hands: { a: 't4 t4 t4' }, drawn: 't4', wall: '' });
    expect(legalActions(s, 'a').some((x) => x.type === 'kong')).toBe(false);
  });
});

describe('Mahjong: vinst och poäng', () => {
  const faanKeys = (s: State) => s.result!.faan.map((f) => f.key).sort();

  it('själv-dragen vinst: var och en av de tre andra betalar värdet', () => {
    // Anna (öst) har en dold hand: b123 b456 c789 t22 och drar w1 till w11 + w1 ... b123 b456 c789 w111 t22.
    const s0 = rig({ hands: { a: 'b123 b456 c789 w11 t22' }, drawn: 'w1' });
    expect(legalActions(s0, 'a')[0]).toEqual({ type: 'win', player: 'a' });
    const s = act(s0, { type: 'win', player: 'a' });
    expect(s.phase).toBe('roundOver');
    // Själv-dragen 1, dold hand 1, egen vind (öst) 1, varvets vind (öst) 1.
    expect(faanKeys(s)).toEqual(['concealed', 'roundWind', 'seatWind', 'selfDrawn']);
    expect(s.result).toMatchObject({ winner: 'a', from: null, selfDrawn: true, value: 5, payments: { a: 15, b: -5, c: -5, d: -5 } });
    expect(s.players.map((p) => p.score)).toEqual([15, -5, -5, -5]);
    expect(s.log.at(-1)).toMatchObject({ type: 'won', player: 'a', selfDrawn: true, value: 5 });
  });

  it('vinst på slängd bricka: den som slängde betalar 2 × värdet', () => {
    let s = rig({ hands: { a: 'c5 w4', b: 'b123 b456 c123 c789 t2' }, drawn: 'w3' });
    s = act(s, { type: 'discard', player: 'a', kind: 'w3' });
    expect(s.calls).toBeNull(); // ingen kan anropa w3
    s = rig({ hands: { a: 'c5 w4', b: 'b123 b456 c123 c789 t2' }, drawn: 't2' });
    s = act(s, { type: 'discard', player: 'a', kind: 't2' });
    expect(legalActions(s, 'b')).toContainEqual({ type: 'win', player: 'b' });
    s = act(s, { type: 'win', player: 'b' });
    // Dold hand 1.
    expect(faanKeys(s)).toEqual(['concealed']);
    expect(s.result).toMatchObject({ winner: 'b', from: 'a', selfDrawn: false, value: 2, payments: { a: -4, b: 4, c: 0, d: 0 } });
    expect(s.result!.winningHand!.hand).toHaveLength(14);
  });

  it('vinst går före pung; vid flera vinstanrop vinner den närmast efter den som slängde', () => {
    let s = rig({
      hands: { a: 'c5 w4', b: 'b123 b456 c123 c789 t2', c: 't2 t2 w1', d: 'b123 b456 c789 t13 w11' },
      drawn: 't2',
    });
    s = act(s, { type: 'discard', player: 'a', kind: 't2' });
    expect(s.calls?.asked).toEqual(['b', 'c', 'd']);
    s = act(s, { type: 'win', player: 'd' }, { type: 'pung', player: 'c' }, { type: 'win', player: 'b' });
    expect(s.result?.winner).toBe('b');
    // Passar b vinner d.
    let t = rig({ hands: { a: 'c5 w4', b: 'b123 b456 c123 c789 t2', c: 't2 t2 w1', d: 'b123 b456 c789 t13 w11' }, drawn: 't2' });
    t = act(t, { type: 'discard', player: 'a', kind: 't2' }, { type: 'pass', player: 'b' }, { type: 'pung', player: 'c' }, { type: 'win', player: 'd' });
    expect(t.result?.winner).toBe('d');
    expect(t.result?.payments.a).toBe(-2 * t.result!.value);
  });

  it('faan: drakpung, bara pungar, blandad och ren färg', () => {
    const pungs = act(rig({ hands: { a: 'b111 b555 b999 d11 b22' }, drawn: 'd1', melds: {} }), { type: 'win', player: 'a' });
    // Själv-dragen, dold, drakpung, bara pungar, blandad färg (bambu + drakar).
    expect(faanKeys(pungs)).toEqual(['allPungs', 'concealed', 'dragon', 'halfFlush', 'selfDrawn']);
    expect(pungs.result!.value).toBe(1 + 1 + 1 + 1 + 3 + 3);
    const pure = act(rig({ hands: { b: 'c123 c456 c789 c11 c55' }, turn: 'b', drawn: 'c5', melds: {} }), { type: 'win', player: 'b' });
    expect(faanKeys(pure)).toEqual(['concealed', 'fullFlush', 'selfDrawn']);
    expect(pure.result!.value).toBe(1 + 1 + 1 + 6);
  });

  it('anropade kombinationer: ingen dold hand; pung i egen vind räknas', () => {
    // Bo är syd (w2). Bo har anropat en pung i syd.
    const s = act(rig({ hands: { b: 'b123 c456 t789 t1' }, turn: 'b', drawn: 't1', melds: { b: [meld('pung', 'w222', 'a')] } }), { type: 'win', player: 'b' });
    expect(faanKeys(s)).toEqual(['seatWind', 'selfDrawn']);
  });

  it('minsta antal faan: en hand med för få faan får inte vinna', () => {
    const s = rig({ hands: { a: 'c5 w4', b: 'b123 b456 c123 c789 t2' }, drawn: 't2', rules: { minFaan: 3 } });
    const after = act(s, { type: 'discard', player: 'a', kind: 't2' });
    expect(after.step).toBe('discard');
    expect(after.turn).toBe('b');
  });

  it('ett östvarv är fyra givar; den med flest poäng vinner partiet', () => {
    const s = act(rig({ hands: { a: 'b123 b456 c789 w11 t22' }, drawn: 'w1', hand: 3 }), { type: 'win', player: 'a' });
    expect(s.phase).toBe('gameOver');
    expect(s.winner).toBe('a');
    expect(s.log.at(-1)).toEqual({ type: 'gameOver', winner: 'a' });
    expect(() => applyAction(s, { type: 'nextRound' })).toThrow(MahjongError);
  });

  it('blommor ger faan för den egna vinden när husregeln är på', () => {
    const s0 = rig({ hands: { a: 'b123 b456 c789 c11 t22' }, drawn: 't2', rules: { flowers: true } });
    s0.players[0].flowers = [{ id: 9001, kind: 'f1' }, { id: 9002, kind: 'f5' }, { id: 9003, kind: 'f2' }];
    const s = act(s0, { type: 'win', player: 'a' });
    expect(s.result!.faan.filter((f) => f.key === 'flower')).toHaveLength(2);
  });
});

describe('Mahjong: vyn läcker aldrig dolda brickor', () => {
  /** Alla brickor (id) i ett värde. */
  function tileIds(value: unknown, out: number[] = []): number[] {
    if (Array.isArray(value)) value.forEach((v) => tileIds(v, out));
    else if (value && typeof value === 'object') {
      const o = value as Record<string, unknown>;
      if (typeof o.id === 'number' && typeof o.kind === 'string') out.push(o.id);
      else Object.values(o).forEach((v) => tileIds(v, out));
    }
    return out;
  }

  /** Brickor som alla får se: kombinationer, slänghögar, blommor, loggen och vinnarens hand. */
  function publicIds(s: State): Set<number> {
    const ids = new Set<number>();
    for (const p of s.players) tileIds([p.melds, p.discards, p.flowers], []).forEach((i) => ids.add(i));
    if (s.lastDiscard) ids.add(s.lastDiscard.tile.id);
    if (s.calls) ids.add(s.calls.tile.id);
    tileIds(s.log).forEach((i) => ids.add(i));
    if (s.phase !== 'playing' && s.result?.winningHand) tileIds(s.result.winningHand).forEach((i) => ids.add(i));
    return ids;
  }

  function check(s: State) {
    const pub = publicIds(s);
    const wall = new Set(s.wall.map((t) => t.id));
    for (const viewer of ['a', 'b', 'c', 'd', 'åskådare']) {
      const v = viewFor(s, viewer);
      const me = s.players.find((p) => p.id === viewer);
      const own = new Set(me?.hand.map((t) => t.id) ?? []);
      // Loggen från tidigare givar har samma bricknummer som den nya muren men säger bara vad som hände då.
      const start = v.log.map((e) => e.type).lastIndexOf('handStarted');
      for (const id of tileIds({ ...v, log: v.log.slice(Math.max(0, start)) })) {
        if (wall.has(id)) throw new Error(`${viewer} ser en bricka i muren (${id})`);
        if (!pub.has(id) && !own.has(id)) throw new Error(`${viewer} ser en dold bricka (${id})`);
      }
      expect(v.wallCount).toBe(s.wall.length);
      for (const p of v.players) expect(p.handCount).toBe(s.players.find((q) => q.id === p.id)!.hand.length);
      if (!me) expect(v.hand).toEqual([]);
      if (s.step === 'calls' && v.calls) expect(v.calls.youAreAsked).toBe(!!me && s.calls!.asked.includes(viewer));
    }
  }

  it('i många slumpade partier med slumpade drag', () => {
    let rng = 12345;
    const rand = (n: number) => {
      rng = (Math.imul(rng, 1103515245) + 12345) | 0;
      return Math.abs(rng) % n;
    };
    for (let g = 0; g < 20; g++) {
      let s = createGame(P4, { flowers: g % 3 === 0 }, `läcka-${g}`);
      for (let step = 0; step < 3000 && s.phase !== 'gameOver'; step++) {
        // Varje anropsfas och var tredje drag i övrigt, så att testet går fort.
        if (s.step === 'calls' || s.phase !== 'playing' || step % 3 === 0) check(s);
        if (s.phase === 'roundOver') {
          s = applyAction(s, { type: 'nextRound' });
          continue;
        }
        const who = currentPlayer(s)!;
        const legal = legalActions(s, who);
        expect(legal.length).toBeGreaterThan(0);
        // Föredra vinst och anrop ibland, så att alla vägar provas.
        const special = legal.filter((a) => a.type !== 'discard' && a.type !== 'pass');
        const a = special.length && rand(3) === 0 ? special[rand(special.length)] : legal[rand(legal.length)];
        s = applyAction(s, a);
        // Alla brickor finns kvar någonstans, en gång.
        if (step % 10) continue;
        const all = [...s.wall, ...s.players.flatMap((p) => [...p.hand, ...p.melds.flatMap((m) => m.tiles), ...p.discards, ...p.flowers])];
        expect(new Set(all.map((t) => t.id)).size).toBe(s.rules.flowers ? 144 : 136);
        expect(all).toHaveLength(s.rules.flowers ? 144 : 136);
      }
      expect(s.phase).toBe('gameOver');
    }
  });

  it('under anropsfasen ser bara de tillfrågade att de får svara', () => {
    const s = act(rig({ hands: { a: 'b5 c9', b: 'b3 b4 w1', c: 'b5 b5 t1', d: 'c1' }, drawn: 'w2' }), { type: 'discard', player: 'a', kind: 'b5' });
    expect(viewFor(s, 'b')).toMatchObject({ currentPlayer: 'b', calls: { youAreAsked: true, youAnswered: false } });
    expect(viewFor(s, 'c')).toMatchObject({ currentPlayer: 'c', calls: { youAreAsked: true } });
    expect(viewFor(s, 'd')).toMatchObject({ currentPlayer: null, calls: { youAreAsked: false }, legalActions: [] });
    expect(viewFor(s, 'a').calls?.youAreAsked).toBe(false);
    expect(viewFor(s, 'b').legalActions).toEqual([{ type: 'chow', start: 'b3' }, { type: 'pass' }]);
    const after = act(s, { type: 'pass', player: 'c' });
    expect(viewFor(after, 'c')).toMatchObject({ currentPlayer: null, calls: { youAnswered: true } });
  });

  it('bara den som har turen ser sin dragna bricka', () => {
    const s = rig({ hands: { a: 'b1', b: 'c2' }, drawn: 'd1' });
    expect(viewFor(s, 'a').drawn?.kind).toBe('d1');
    expect(viewFor(s, 'b').drawn).toBeNull();
    expect(viewFor(s, 'åskådare').drawn).toBeNull();
  });
});
