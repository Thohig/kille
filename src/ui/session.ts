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

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function safeStore(get: () => Store): Store | undefined {
  try {
    return get();
  } catch {
    return undefined; // blockerad lagring
  }
}

/**
 * Partiet sparas både i fliken (sessionStorage) och i webbläsaren (localStorage).
 * En omladdning läser flikens eget parti först, så två flikar med var sitt parti
 * inte tar över varandras. localStorage har det senaste partiet, för en ny flik.
 */
export function tabStorage(): Store | undefined {
  const tab = typeof sessionStorage !== 'undefined' ? safeStore(() => sessionStorage) : undefined;
  const shared = typeof localStorage !== 'undefined' ? safeStore(() => localStorage) : undefined;
  const stores = [tab, shared].filter((s): s is Store => !!s);
  if (!stores.length) return undefined;
  return {
    getItem: (k) => {
      for (const s of stores) {
        const v = s.getItem(k);
        if (v != null) return v;
      }
      return null;
    },
    setItem: (k, v) => {
      let ok = false;
      for (const s of stores) {
        try {
          s.setItem(k, v);
          ok = true;
        } catch {
          // fullt i den ena: den andra kan ändå räcka
        }
      }
      if (!ok) throw new Error('Kunde inte spara');
    },
    removeItem: (k) => stores.forEach((s) => s.removeItem(k)),
  };
}

const store = () => ({ storageKey: LOCAL_KEY, storage: tabStorage() });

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
  const host = new GameHost(store());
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
  const host = GameHost.restore(store());
  if (!host?.state || host.phase() === 'gameOver') {
    host?.dispose();
    return null;
  }
  const session = connectHumans(host);
  localSession.value = session;
  return session;
}

export function hasSavedLocalGame(): boolean {
  const host = GameHost.restore({ ...store(), manualClock: true });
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
