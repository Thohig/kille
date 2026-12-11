import { chooseAction, PERSONALITIES, PERSONALITY_KEYS, type Personality } from '../bots/bot';
import { applyAction, createGame, KilleError, legalActions, MAX_PLAYERS, viewFor } from '../engine/game';
import { withDefaults, type Rules } from '../engine/rules';
import type { GameState, PlayerView } from '../engine/types';
import { Emitter } from './emitter';
import { createLocalLink } from './local';
import type { ClientLink, ClientMsg, HostLink, LobbyInfo } from './protocol';

export interface Seat {
  id: string;
  name: string;
  kind: 'human' | 'bot';
  personality?: Personality;
  token?: string;
  isHost?: boolean;
}

interface Snapshot {
  version: 1;
  seats: Seat[];
  rules: Rules;
  state: GameState | null;
  nextSeat: number;
}

export const SPECTATOR = '__åskådare';

const BOT_NAMES = ['Greta', 'Sixten', 'Majken', 'Ture', 'Elvira', 'Harald', 'Signe', 'Valdemar', 'Ingrid', 'Folke'];

export function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export interface HostOptions {
  /** Nyckel i localStorage där partiet sparas. */
  storageKey?: string;
  /** Hur länge botar "tänker" (ms). */
  botDelay?: number;
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
}

/**
 * Värden håller det fullständiga statet. Klienter skickar förfrågningar,
 * värden validerar med legalActions och skickar tillbaka varje spelares egen vy.
 * Värden vet inte vilken transport en klient använder.
 */
export class GameHost {
  seats: Seat[] = [];
  rules: Rules = withDefaults();
  state: GameState | null = null;
  private nextSeat = 1;
  private links = new Map<string, Set<HostLink>>();
  private spectators = new Set<HostLink>();
  private botStops = new Map<string, () => void>();
  private changed = new Emitter<void>();
  private botDelay: number;
  private storage: HostOptions['storage'];

  constructor(private opts: HostOptions = {}) {
    this.botDelay = opts.botDelay ?? 900;
    this.storage = opts.storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  }

  static restore(opts: HostOptions & { storageKey: string }): GameHost | null {
    const host = new GameHost(opts);
    const raw = host.storage?.getItem(opts.storageKey);
    if (!raw) return null;
    try {
      const snap = JSON.parse(raw) as Snapshot;
      if (snap.version !== 1) return null;
      host.seats = snap.seats;
      host.rules = withDefaults(snap.rules);
      host.state = snap.state;
      host.nextSeat = snap.nextSeat;
    } catch {
      return null;
    }
    for (const seat of host.seats) if (seat.kind === 'bot') host.spawnBot(seat);
    return host;
  }

  onChange(cb: () => void): () => void {
    return this.changed.on(cb);
  }

  // ── Lobby ──────────────────────────────────────────────────────────

  lobby(): LobbyInfo {
    return {
      seats: this.seats.map((s) => ({
        id: s.id,
        name: s.name,
        kind: s.kind,
        personality: s.personality,
        connected: s.kind === 'bot' || (this.links.get(s.id)?.size ?? 0) > 0,
        isHost: !!s.isHost,
      })),
      rules: structuredClone(this.rules),
      started: this.state !== null,
    };
  }

  addHuman(name: string, isHost = false): Seat {
    this.assertLobby();
    const seat: Seat = { id: `s${this.nextSeat++}`, name: cleanName(name), kind: 'human', token: randomToken(), isHost };
    this.seats.push(seat);
    this.broadcast();
    return seat;
  }

  addBot(personality?: Personality): Seat {
    this.assertLobby();
    const p = personality ?? PERSONALITY_KEYS[this.seats.filter((s) => s.kind === 'bot').length % PERSONALITY_KEYS.length];
    const used = new Set(this.seats.map((s) => s.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) ?? `Bot ${this.nextSeat}`;
    const seat: Seat = { id: `s${this.nextSeat++}`, name, kind: 'bot', personality: p };
    this.seats.push(seat);
    this.spawnBot(seat);
    this.broadcast();
    return seat;
  }

  removeSeat(id: string): void {
    this.assertLobby();
    const seat = this.seats.find((s) => s.id === id);
    if (!seat || seat.isHost) return;
    this.botStops.get(id)?.();
    this.botStops.delete(id);
    for (const link of this.links.get(id) ?? []) {
      link.send({ t: 'welcome', seat: null, token: null });
      link.send({ t: 'error', message: 'Värden tog bort dig från rummet.' });
    }
    this.links.delete(id);
    this.seats = this.seats.filter((s) => s.id !== id);
    this.broadcast();
  }

  setRules(rules: Partial<Rules>): void {
    this.assertLobby();
    this.rules = withDefaults({ ...this.rules, ...rules });
    this.broadcast();
  }

  canStart(): boolean {
    return this.state === null && this.seats.length >= 2 && this.seats.length <= MAX_PLAYERS;
  }

  start(seed: number | string = Date.now()): void {
    if (this.seats.length < 2) throw new KilleError('Det behövs minst två spelare.');
    this.state = createGame(
      this.seats.map((s) => ({ id: s.id, name: s.name })),
      this.rules,
      seed,
    );
    this.broadcast();
  }

  /** Nytt parti med samma spelare och regler. */
  restart(): void {
    this.state = null;
    this.start();
  }

  /** Tillbaka till lobbyn (behåller platserna). */
  backToLobby(): void {
    this.state = null;
    this.broadcast();
  }

  nextRound(): void {
    if (this.state?.phase !== 'roundOver') return;
    this.state = applyAction(this.state, { type: 'nextRound' });
    this.broadcast();
  }

  viewFor(seatId: string): PlayerView | null {
    return this.state ? viewFor(this.state, seatId) : null;
  }

  // ── Förbindelser ───────────────────────────────────────────────────

  /**
   * Kopplar in en klient. Med `seatId` binds den direkt till platsen (lokalt);
   * annars väntar värden på ett hello med namn och ev. token.
   */
  attach(link: HostLink, seatId?: string): void {
    let bound: string | null = null;
    let spectator = false;

    const bind = (id: string) => {
      bound = id;
      if (!this.links.has(id)) this.links.set(id, new Set());
      this.links.get(id)!.add(link);
      const seat = this.seats.find((s) => s.id === id)!;
      link.send({ t: 'welcome', seat: id, token: seat.token ?? null });
      this.broadcast();
    };

    link.onMessage((msg: ClientMsg) => {
      if (msg.t === 'hello') {
        if (bound || spectator) return;
        const known = msg.token ? this.seats.find((s) => s.token === msg.token) : undefined;
        // Samma token från en annan flik medan platsen är ansluten räknas som ny spelare.
        if (known && known.kind === 'human' && !(this.links.get(known.id)?.size)) {
          bind(known.id);
        } else if (this.state === null && this.seats.length < MAX_PLAYERS) {
          bind(this.addHuman(msg.name).id);
        } else {
          spectator = true;
          this.spectators.add(link);
          link.send({ t: 'welcome', seat: null, token: null });
          link.send({ t: 'lobby', lobby: this.lobby() });
          link.send({
            t: 'error',
            message: this.state ? 'Partiet har redan börjat. Du tittar på.' : 'Rummet är fullt.',
          });
          if (this.state) link.send({ t: 'view', view: viewFor(this.state, SPECTATOR) });
        }
        return;
      }
      if (msg.t === 'act') {
        if (!bound) return;
        const error = this.act(bound, msg.action);
        if (error) link.send({ t: 'error', message: error });
      }
    });

    link.onClose(() => {
      if (bound) this.links.get(bound)?.delete(link);
      this.spectators.delete(link);
      this.broadcast();
    });

    if (seatId) bind(seatId);
  }

  /** Utför ett drag åt en plats. Returnerar ett felmeddelande om draget inte är tillåtet. */
  act(seatId: string, action: 'keep' | 'swap'): string | null {
    if (!this.state) return 'Partiet har inte börjat.';
    if (!legalActions(this.state, seatId).some((a) => a.type === action)) {
      return 'Det draget är inte tillåtet nu.';
    }
    this.state = applyAction(this.state, { type: action, player: seatId });
    this.broadcast();
    return null;
  }

  dispose(): void {
    for (const stop of this.botStops.values()) stop();
    this.botStops.clear();
    for (const set of this.links.values()) for (const l of set) l.close();
    for (const l of this.spectators) l.close();
    this.links.clear();
    this.spectators.clear();
    this.changed.clear();
  }

  clearSaved(): void {
    if (this.opts.storageKey) this.storage?.removeItem(this.opts.storageKey);
  }

  // ── Internt ────────────────────────────────────────────────────────

  private assertLobby(): void {
    if (this.state) throw new KilleError('Partiet har redan börjat.');
  }

  private broadcast(): void {
    const lobby = this.lobby();
    for (const [seatId, set] of this.links) {
      for (const link of set) {
        link.send({ t: 'lobby', lobby });
        if (this.state) link.send({ t: 'view', view: viewFor(this.state, seatId) });
      }
    }
    for (const link of this.spectators) {
      link.send({ t: 'lobby', lobby });
      if (this.state) link.send({ t: 'view', view: viewFor(this.state, SPECTATOR) });
    }
    this.save();
    this.changed.emit();
  }

  private save(): void {
    if (!this.opts.storageKey || !this.storage) return;
    const snap: Snapshot = {
      version: 1,
      seats: this.seats,
      rules: this.rules,
      state: this.state,
      nextSeat: this.nextSeat,
    };
    try {
      this.storage.setItem(this.opts.storageKey, JSON.stringify(snap));
    } catch {
      // Fullt eller blockerat lagringsutrymme: spelet fortsätter utan sparning.
    }
  }

  private spawnBot(seat: Seat): void {
    const { host, client } = createLocalLink();
    this.botStops.set(seat.id, runBot(client, seat.personality ?? 'berakande', this.botDelay));
    this.attach(host, seat.id);
  }
}

/** En bot är en vanlig klient som svarar på sina vyer. */
export function runBot(link: ClientLink, personality: Personality, delay: number): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastTurnKey = '';
  const unsub = link.onMessage((msg) => {
    if (msg.t !== 'view') return;
    const view = msg.view;
    if (view.currentPlayer !== view.you || view.legalActions.length === 0) return;
    const key = `${view.roundNumber}:${view.log.length}:${JSON.stringify(view.log.at(-1))}`;
    if (key === lastTurnKey) return;
    lastTurnKey = key;
    clearTimeout(timer);
    const wait = delay === 0 ? 0 : delay * (0.6 + Math.random() * 0.8);
    timer = setTimeout(() => link.send({ t: 'act', action: chooseAction(view, personality) }), wait);
  });
  return () => {
    clearTimeout(timer);
    unsub();
    link.close();
  };
}

function cleanName(name: string): string {
  const n = name.trim().replace(/\s+/g, ' ').slice(0, 20);
  return n || 'Spelare';
}

export function personalityLabel(p?: Personality): string {
  return p ? PERSONALITIES[p].label : '';
}
