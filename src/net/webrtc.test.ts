import { afterEach, describe, expect, it, vi } from 'vitest';

/** Webbläsarna i ett låtsasrum. Meddelanden går direkt till `target`; `drop` kastar dem på vägen in. */
interface Peer {
  id: string;
  drop: (data: { k: string }) => boolean;
  join?: (e: { peerId: string }) => void;
  recv?: (data: unknown, ctx: { peerId: string }) => void;
}
const peers: Peer[] = vi.hoisted(() => []);

vi.mock('trystero', () => ({
  joinRoom: () => {
    const me: Peer = { id: `p${peers.length}`, drop: () => false };
    peers.push(me);
    return {
      makeAction: () => ({
        send: async (data: { k: string }, { target }: { target: string }) => {
          const to = peers.find((p) => p.id === target)!;
          const copy = structuredClone(data);
          queueMicrotask(() => to.drop(copy) || to.recv?.(copy, { peerId: me.id }));
        },
        onMessage: (cb: Peer['recv']) => (me.recv = cb),
      }),
      onPeerJoin: (cb: Peer['join']) => (me.join = cb),
      onPeerLeave: () => {},
      leave: async () => {},
    };
  },
}));

import type { PlayerView } from '../engine/types';
import { GameClient } from './client';
import { GameHost } from './host';
import { openClientRoom, openHostRoom } from './webrtc';

describe('rum i fliken', () => {
  afterEach(() => vi.useRealTimers());

  it('klienten får läget igen när hjärtslagen har varit borta en stund', async () => {
    vi.useFakeTimers();
    const host = new GameHost({ storage: undefined, manualClock: true, botDelay: 1e9 });
    const anna = host.addHuman('Anna', true);
    const room = openHostRoom('ABCDEF');
    room.onLink((l) => host.attach(l));
    const conn = openClientRoom('ABCDEF');
    let token: string | undefined;
    const client = new GameClient<PlayerView>(conn.link, (t) => (token = t));
    const statuses: string[] = [];
    conn.onStatus((s) => {
      statuses.push(s);
      if (s === 'ansluten') client.hello('Bo', token);
    });
    peers[0].join!({ peerId: 'p1' });
    await vi.advanceTimersByTimeAsync(100);
    for (let seed = 0; ; seed++) {
      host.start(seed);
      if (host.def.current(host.state) === anna.id) break;
      host.backToLobby();
    }
    await vi.advanceTimersByTimeAsync(100);

    // Hjärtslagen uteblir i mer än 8 s, och under tiden spelar Anna. Förbindelsen lever.
    peers[1].drop = (d) => d.k === 'host';
    await vi.advanceTimersByTimeAsync(10_000);
    host.act(anna.id, 'keep');
    await vi.advanceTimersByTimeAsync(100);
    peers[1].drop = () => false;
    await vi.advanceTimersByTimeAsync(5000);

    expect(statuses).toEqual(['ansluten', 'vard-borta', 'ansluten']);
    expect(client.view.value!.currentPlayer).toBe(host.def.current(host.state));
    expect(client.seat.value).toBe(host.seats[1].id);
    expect(host.seats).toHaveLength(2);
    client.close();
    conn.close();
    room.close();
    host.dispose();
  });
});
