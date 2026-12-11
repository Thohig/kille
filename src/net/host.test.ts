import { describe, expect, it } from 'vitest';
import { cardsVisibleIn } from './testHelpers';
import { createLocalLink } from './local';
import { GameHost } from './host';
import type { HostMsg } from './protocol';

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
  return { client, inbox, lastView: () => [...inbox].reverse().find((m) => m.t === 'view') };
}

describe('värden', () => {
  it('skickar bara spelarens egen vy och avvisar otillåtna drag', async () => {
    const host = new GameHost({ botDelay: 0 });
    const a = host.addHuman('Anna', true);
    const b = host.addHuman('Bo');
    const ca = connect(host, a.id);
    const cb = connect(host, b.id);
    host.start('test');
    await tick();
    const va = ca.lastView()!;
    const vb = cb.lastView()!;
    if (va.t !== 'view' || vb.t !== 'view') throw new Error();
    expect(va.view.yourCard).toEqual(host.state!.round.hands[a.id]);
    expect(cardsVisibleIn(va.view)).not.toContain(host.state!.round.hands[b.id]!.id);
    const notMyTurn = host.state!.round.order[1];
    const c = notMyTurn === a.id ? ca : cb;
    c.client.send({ t: 'act', action: 'keep' });
    await tick();
    expect(c.inbox.some((m) => m.t === 'error')).toBe(true);
  });

  it('botar spelar klart ett parti av sig själva', async () => {
    const host = new GameHost({ botDelay: 0 });
    host.addBot('forsiktig');
    host.addBot('slumpartad');
    host.addBot('berakande');
    host.start(5);
    for (let i = 0; i < 2000 && host.state!.phase !== 'gameOver'; i++) {
      await tick();
      if (host.state!.phase === 'roundOver') host.nextRound();
    }
    expect(host.state!.phase).toBe('gameOver');
    host.dispose();
  });

  it('nya spelare får plats via hello och kan återansluta med token', async () => {
    const host = new GameHost({ botDelay: 0 });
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

    // Den som kommer in efter start blir åskådare.
    const late = connect(host);
    late.client.send({ t: 'hello', name: 'Sen' });
    await tick();
    const w3 = late.inbox.find((m) => m.t === 'welcome');
    expect(w3?.t === 'welcome' && w3.seat).toBe(null);
    const v = late.lastView();
    expect(v?.t === 'view' && v.view.yourCard).toBe(null);
  });

  it('sparar och återställer partiet', async () => {
    const storage = memoryStorage();
    const host = new GameHost({ storageKey: 'k', storage, botDelay: 0 });
    host.addHuman('Anna', true);
    host.addBot();
    host.start(9);
    const restored = GameHost.restore({ storageKey: 'k', storage, botDelay: 0 })!;
    expect(restored.state).toEqual(host.state);
    expect(restored.seats).toEqual(host.seats);
    host.dispose();
    restored.dispose();
  });
});
