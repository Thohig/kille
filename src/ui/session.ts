import { signal } from '@preact/signals';
import type { Personality } from '../bots/bot';
import type { GameId } from '../games';
import type { HostSettings } from '../net/protocol';
import { GameClient } from '../net/client';
import { GameHost } from '../net/host';
import { createLocalLink } from '../net/local';

/** Ett parti på den här enheten: mot botar och/eller pass-and-play. */
export interface LocalSession {
  host: GameHost;
  clients: Map<string, GameClient>;
  humans: string[];
}

export const LOCAL_KEY = 'kille.parti.lokalt';
export const localSession = signal<LocalSession | null>(null);

function connectHumans(host: GameHost): LocalSession {
  const clients = new Map<string, GameClient>();
  for (const seat of host.seats.filter((s) => s.kind === 'human')) {
    const { host: h, client } = createLocalLink();
    clients.set(seat.id, new GameClient(client));
    host.attach(h, seat.id);
  }
  return { host, clients, humans: [...clients.keys()] };
}

export function startLocalGame(opts: {
  game: GameId;
  humans: string[];
  bots: Personality[];
  rules: Record<string, unknown>;
  settings: Partial<HostSettings>;
}): LocalSession {
  endLocalGame();
  const host = new GameHost({ storageKey: LOCAL_KEY });
  host.clearSaved();
  host.setGame(opts.game);
  opts.humans.forEach((n, i) => host.addHuman(n, i === 0));
  opts.bots.forEach((p) => host.addBot(p));
  host.setRules(opts.rules);
  // På samma enhet finns ingen att ta över åt.
  host.setSettings({ ...opts.settings, takeover: false });
  const session = connectHumans(host);
  host.start();
  localSession.value = session;
  return session;
}

/** Återupptar ett sparat parti (om det finns ett som inte är slut). */
export function resumeLocalGame(): LocalSession | null {
  if (localSession.value) return localSession.value;
  const host = GameHost.restore({ storageKey: LOCAL_KEY });
  if (!host?.state || host.phase() === 'gameOver') {
    host?.dispose();
    return null;
  }
  const session = connectHumans(host);
  localSession.value = session;
  return session;
}

export function hasSavedLocalGame(): boolean {
  const host = GameHost.restore({ storageKey: LOCAL_KEY, manualClock: true });
  if (!host) return false;
  const ongoing = host.state !== null && host.phase() !== 'gameOver';
  host.dispose();
  return ongoing;
}

export function endLocalGame(clear = false): void {
  const s = localSession.value;
  if (s) {
    if (clear) s.host.clearSaved();
    s.clients.forEach((c) => c.close());
    s.host.dispose();
  }
  localSession.value = null;
}
