import { signal } from '@preact/signals';
import type { Personality } from '../bots/bot';
import type { Rules } from '../engine/rules';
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

export function startLocalGame(opts: { humans: string[]; bots: Personality[]; rules: Partial<Rules> }): LocalSession {
  endLocalGame();
  const host = new GameHost({ storageKey: LOCAL_KEY });
  host.clearSaved();
  opts.humans.forEach((n, i) => host.addHuman(n, i === 0));
  opts.bots.forEach((p) => host.addBot(p));
  host.setRules(opts.rules);
  const session = connectHumans(host);
  host.start();
  localSession.value = session;
  return session;
}

/** Återupptar ett sparat parti (om det finns ett som inte är slut). */
export function resumeLocalGame(): LocalSession | null {
  if (localSession.value) return localSession.value;
  const host = GameHost.restore({ storageKey: LOCAL_KEY });
  if (!host?.state || host.state.phase === 'gameOver') {
    host?.dispose();
    return null;
  }
  const session = connectHumans(host);
  localSession.value = session;
  return session;
}

export function hasSavedLocalGame(): boolean {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return false;
    const snap = JSON.parse(raw);
    return !!snap.state && snap.state.phase !== 'gameOver';
  } catch {
    return false;
  }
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
