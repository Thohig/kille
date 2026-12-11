import { describe, expect, it } from 'vitest';
import type { GameState, PlayerView } from '../engine/types';
import { AUTO_NEXT_ROUND_MS, DISCONNECT_GRACE_MS, GameHost } from './host';
import { createLocalLink } from './local';
import type { HostMsg } from './protocol';
import { cardsVisibleIn } from './testHelpers';

const tick = () => new Promise((r) => setTimeout(r, 0));

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

function connect(host: GameHost, seatId?: string) {
  const { host: h, client } = createLocalLink();
  const inbox: HostMsg[] = [];
  client.onMessage((m) => inbox.push(m));
  host.attach(h, seatId);
  const lastView = () => {
    const m = [...inbox].reverse().find((x) => x.t === 'view');
    return m?.t === 'view' ? (m.view as PlayerView) : undefined;
  };
  return { client, inbox, lastView };
}

const st = (h: GameHost) => h.state as GameState;

function fakeClock() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe('värden', () => {
  it('skickar bara spelarens egen vy och avvisar otillåtna drag', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    const a = host.addHuman('Anna', true);
    const b = host.addHuman('Bo');
    const ca = connect(host, a.id);
    const cb = connect(host, b.id);
    host.start('test');
    await tick();
    const va = ca.lastView()!;
    expect(va.yourCard).toEqual(st(host).round.hands[a.id]);
    expect(cardsVisibleIn(va)).not.toContain(st(host).round.hands[b.id]!.id);
    expect(cb.lastView()).toBeDefined();
    const notMyTurn = st(host).round.order[1];
    const c = notMyTurn === a.id ? ca : cb;
    c.client.send({ t: 'act', action: { type: 'keep' } });
    await tick();
    expect(c.inbox.some((m) => m.t === 'error')).toBe(true);
  });

  it('botar spelar klart ett parti av sig själva', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    host.addBot('forsiktig');
    host.addBot('slumpartad');
    host.addBot('berakande');
    host.start(5);
    for (let i = 0; i < 3000 && host.phase() !== 'gameOver'; i++) {
      await tick();
      if (host.phase() === 'roundOver') host.nextRound();
    }
    expect(host.phase()).toBe('gameOver');
    host.dispose();
  });

  it('kan köra Gnav', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    host.setGame('gnav');
    host.addBot();
    host.addBot();
    host.addBot();
    host.start(3);
    expect(st(host).rules.deck).toBe('gnav');
    for (let i = 0; i < 3000 && host.phase() !== 'gameOver'; i++) {
      await tick();
      if (host.phase() === 'roundOver') host.nextRound();
    }
    expect(host.phase()).toBe('gameOver');
    host.dispose();
  });

  it('nya spelare får plats via hello och kan återansluta med token', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    host.addHuman('Värd', true);
    const first = connect(host);
    first.client.send({ t: 'hello', name: 'Cia' });
    await tick();
    const welcome = first.inbox.find((m) => m.t === 'welcome');
    if (welcome?.t !== 'welcome') throw new Error();
    expect(welcome.seat).toBe('s2');
    host.start(1);
    first.client.close();
    await tick();
    expect(host.lobby().seats[1].connected).toBe(false);

    const again = connect(host);
    again.client.send({ t: 'hello', name: 'Cia', token: welcome.token! });
    await tick();
    const w2 = again.inbox.find((m) => m.t === 'welcome');
    expect(w2?.t === 'welcome' && w2.seat).toBe('s2');
    expect(again.lastView()).toBeDefined();

    const late = connect(host);
    late.client.send({ t: 'hello', name: 'Sen' });
    await tick();
    const w3 = late.inbox.find((m) => m.t === 'welcome');
    expect(w3?.t === 'welcome' && w3.seat).toBe(null);
    expect(late.lastView()?.yourCard).toBe(null);
  });

  it('sparar och återställer partiet', () => {
    const storage = memoryStorage();
    const host = new GameHost({ storageKey: 'k', storage, botDelay: 0, manualClock: true });
    host.setGame('gnav');
    host.addHuman('Anna', true);
    host.addBot();
    host.setSettings({ turnSeconds: 30 });
    host.start(9);
    const restored = GameHost.restore({ storageKey: 'k', storage, botDelay: 0, manualClock: true })!;
    expect(restored.state).toEqual(host.state);
    expect(restored.seats).toEqual(host.seats);
    expect(restored.game).toBe('gnav');
    expect(restored.settings.turnSeconds).toBe(30);
    host.dispose();
    restored.dispose();
  });
});

describe('timer och AI-övertagande', () => {
  function setup(turnSeconds: number) {
    const clock = fakeClock();
    const host = new GameHost({ botDelay: 500, manualClock: true, now: clock.now });
    const a = host.addHuman('Anna', true);
    const b = host.addHuman('Bo');
    const ca = connect(host, a.id);
    const cb = connect(host, b.id);
    host.setSettings({ turnSeconds });
    host.start(1);
    return { host, clock, a, b, ca, cb };
  }

  it('gör ett automatiskt drag när tiden går ut', async () => {
    const { host, clock } = setup(15);
    const who = host.def.current(host.state)!;
    expect(host.clock().turn).toMatchObject({ seat: who, msLeft: 15_000, reason: 'timer' });
    clock.advance(14_000);
    host.tick();
    expect(host.def.current(host.state)).toBe(who);
    clock.advance(1_000);
    host.tick();
    expect(host.def.current(host.state)).not.toBe(who);
    expect(host.seats.find((s) => s.id === who)!.timeouts).toBe(1);
    expect(host.seats.find((s) => s.id === who)!.ai).toBe(false);
  });

  it('AI tar över efter två timeouts i rad och lämnar tillbaka vid takeBack', async () => {
    const { host, clock, a, ca } = setup(10);
    const seatA = () => host.seats.find((s) => s.id === a.id)!;
    let guard = 0;
    while (!seatA().ai && guard++ < 50) {
      if (host.phase() === 'roundOver') {
        clock.advance(AUTO_NEXT_ROUND_MS);
        host.tick();
        continue;
      }
      clock.advance(10_000);
      host.tick();
    }
    expect(seatA().ai).toBe(true);
    await tick();
    expect(ca.inbox.some((m) => m.t === 'auto')).toBe(true);
    expect(host.lobby().seats.find((s) => s.id === a.id)!.ai).toBe(true);
    host.takeBack(a.id);
    expect(seatA().ai).toBe(false);
  });

  it('eget drag nollställer timeouts', () => {
    const { host, clock } = setup(10);
    const who = host.def.current(host.state)!;
    clock.advance(10_000);
    host.tick();
    // Spela tills det är den spelarens tur igen och gör ett eget drag.
    let guard = 0;
    while (host.def.current(host.state) !== who && guard++ < 20) {
      if (host.phase() === 'roundOver') host.nextRound();
      else host.act(host.def.current(host.state)!, 'keep');
    }
    expect(host.act(who, 'keep')).toBeNull();
    expect(host.seats.find((s) => s.id === who)!.timeouts).toBe(0);
  });

  it('frånkopplad spelare får 10 s innan AI:n tar över', async () => {
    const { host, clock, ca, cb, a } = setup(0);
    const who = host.def.current(host.state)!;
    (who === a.id ? ca : cb).client.close();
    await tick();
    expect(host.clock().turn).toMatchObject({ seat: who, reason: 'disconnected' });
    clock.advance(DISCONNECT_GRACE_MS);
    host.tick();
    expect(host.seats.find((s) => s.id === who)!.ai).toBe(true);
    expect(host.def.current(host.state)).not.toBe(who);
  });

  it('utan timer och med alla anslutna väntar värden', () => {
    const { host, clock } = setup(0);
    const who = host.def.current(host.state);
    clock.advance(600_000);
    host.tick();
    expect(host.def.current(host.state)).toBe(who);
    expect(host.clock().turn).toBeNull();
  });

  it('nästa runda startar av sig själv när timern är på', () => {
    const { host, clock } = setup(15);
    let guard = 0;
    while (host.phase() === 'playing' && guard++ < 20) host.act(host.def.current(host.state)!, 'keep');
    if (host.phase() !== 'roundOver') return; // partiet kan ha tagit slut
    expect(host.clock().nextRoundMs).toBe(AUTO_NEXT_ROUND_MS);
    clock.advance(AUTO_NEXT_ROUND_MS);
    host.tick();
    expect(host.phase()).toBe('playing');
  });
});
