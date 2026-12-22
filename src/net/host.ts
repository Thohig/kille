import { PERSONALITIES, PERSONALITY_KEYS, type Personality } from '../bots/bot';
import { GAMES, getGame, isGameId, type AnyGameDef, type BaseView, type GameId } from '../games';
import { Emitter } from './emitter';
import { createLocalLink } from './local';
import type { ActionMsg, ClientLink, ClientMsg, ClockInfo, HostCommand, HostLink, HostMsg, HostSettings, LobbyInfo, QuickVote } from './protocol';
import { sanitizeRules } from './sanitize';

export interface Seat {
  id: string;
  name: string;
  kind: 'human' | 'bot';
  personality?: Personality;
  token?: string;
  isHost?: boolean;
  /** AI spelar åt en frånvarande människa. */
  ai?: boolean;
  /** Människan har lämnat partiet; AI:n spelar resten och token gäller inte längre. */
  left?: boolean;
  /** Timeouts i rad. */
  timeouts?: number;
  /** Snabbbord i lobbyn: människan har röstat för att börja. */
  ready?: boolean;
  /** Snabbbord: hur många botar människan vill ha. Saknas = fyll alla tomma platser. */
  wantBots?: number;
}

interface Snapshot {
  version: 4;
  /** När partiet (bordet) skapades, ms sedan 1970. */
  createdAt: number;
  game: GameId;
  seats: Seat[];
  rules: unknown;
  settings: HostSettings;
  state: unknown | null;
  nextSeat: number;
  /** Öppet bord: syns i listan och tar emot högst spelets antal spelare. */
  open: boolean;
  /** Snabbbord: fasta regler, startar självt. */
  quick: boolean;
  /** Bordets namn (en ort) på servern. Saknas i sparningar från före namnen. */
  tableName?: string;
}

export const SPECTATOR = '__åskådare';
export const MAX_SEATS = 10;
/** Hur länge en frånkopplad spelare får på sig innan AI:n tar över. */
export const DISCONNECT_GRACE_MS = 10_000;
/** Timeouts i rad innan AI:n tar över. */
export const TIMEOUTS_BEFORE_TAKEOVER = 2;
/** Paus innan nästa runda startar av sig själv (när timern är på). */
export const AUTO_NEXT_ROUND_MS = 8_000;
/** Hur länge värden får vara frånkopplad innan värdskapet flyttar (med hostTransfer). */
export const HOST_AWAY_MS = 60_000;

/** Platser vid ett snabbbord. Människorna röstar om hur många av de tomma som fylls med botar. */
export const QUICK_SIZE: Record<GameId, number> = { enkortskille: 5, esskille: 5, hjarter: 4 };
/**
 * Reserv: så länge ett snabbbord väntar på att en majoritet röstar för att börja. Därefter startar
 * partiet ändå, med det antal botar som rösterna ger.
 */
export const QUICK_WAIT_MS = 120_000;
/** Med dropAbsent: så länge en plats i lobbyn får vänta på att någon ansluter första gången. */
export const CLAIM_MS = 15_000;
/** Med dropAbsent: så länge en spelare i lobbyn får vara frånkopplad innan platsen tas bort. */
export const LOBBY_AWAY_MS = 60_000;

export const DEFAULT_SETTINGS: HostSettings = { turnSeconds: 0, takeover: true };
/** Tillåtna val för tid per drag (sekunder). */
export const TURN_SECONDS = [0, 15, 30, 60];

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
  /** Klocka (för tester). */
  now?: () => number;
  /** Starta inte den inbyggda klockan (tester anropar tick själva). */
  manualClock?: boolean;
  /** Alla spelare får gå vidare till nästa runda och spela igen, inte bara värden. */
  anyoneAdvances?: boolean;
  /** När bordet skapades (standard: nu). Sparas och återställs. */
  createdAt?: number;
  /**
   * Värdskapet flyttar till nästa anslutna människa när värden är borta i
   * HOST_AWAY_MS eller lämnar. Av i rum i fliken, där värden håller partiet.
   */
  hostTransfer?: boolean;
  /** Öppet bord (bara på servern). Sparas och återställs. */
  open?: boolean;
  /** Snabbbord (bara på servern). Sparas och återställs. */
  quick?: boolean;
  /** Bordets namn, en ort som "Gränna" (bara på servern). Sparas och återställs. */
  tableName?: string;
  /**
   * Ger namn åt nya människor vid öppna bord, så att ingen kan skriva fritext till främlingar.
   * Får namnen som redan finns vid bordet. Namnet spelaren skickar används då inte.
   */
  nameFor?: (taken: ReadonlySet<string>) => string;
  /**
   * Platser i lobbyn som ingen är ansluten till tas bort: efter CLAIM_MS om ingen någonsin
   * anslutit, annars efter LOBBY_AWAY_MS. Gäller inte värden. Bara på servern, där vem som helst
   * kan ta platser vid öppna bord och snabbbord utan att sedan använda dem.
   */
  dropAbsent?: boolean;
  /**
   * Vid öppna bord: högst så här många platser per ägare (på servern IP-adressen som förbindelsen
   * eller snabbspelet kom från). Den som har nått gränsen blir åskådare. Platser som återställts
   * efter en omstart har ingen ägare.
   */
  seatsPerOwner?: number;
  /**
   * Får värden byta till spelet i lobbyn (kommandot setGame)? Används för parkerade spel: i det
   * byggda spelet och i bordstjänsten utan KILLE_PARKERADE går de inte att välja. Utan värde är
   * alla spel tillåtna. Sparade partier läses in oavsett.
   */
  allowGame?: (id: GameId) => boolean;
}

/** Webbläsarens lagring. Är den blockerad kastar redan läsningen av `localStorage`. */
function browserStorage(): HostOptions['storage'] {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : undefined;
  } catch {
    return undefined;
  }
}

type Pending = { seat: string; at: number; totalMs: number; kind: 'timer' | 'disconnected' | 'ai' };

/**
 * Värden håller det fullständiga statet för valfritt spel. Klienter skickar
 * förfrågningar, värden validerar mot spelets legal() och skickar varje spelares
 * egen vy. Värden äger även timern och AI-övertagandet.
 * Värden vet inte vilken transport en klient använder.
 */
export class GameHost {
  game: GameId = 'enkortskille';
  seats: Seat[] = [];
  rules: unknown = getGame('enkortskille').withDefaults();
  settings: HostSettings = { ...DEFAULT_SETTINGS };
  state: unknown | null = null;
  /** När bordet skapades. */
  createdAt: number;
  /** Öppet bord: syns i listan, och lobbyn tar emot högst spelets maxPlayers. */
  open: boolean;
  /** Bordets namn (en ort) på servern, eller null i rum i fliken. */
  tableName: string | null;
  /** Snabbbord: fasta regler, startar självt. Alltid öppet. */
  quick: boolean;
  /** Senast en människa gjorde något: ett drag, ett kommando, en röst eller tog en ny plats. */
  lastActiveAt: number;
  private seq = 0;
  /** Vem som tog varje plats (bara i minnet, för seatsPerOwner). */
  private owners = new Map<string, string>();
  private nextSeat = 1;
  private links = new Map<string, Set<HostLink>>();
  private spectators = new Set<HostLink>();
  /** Människor utan förbindelse: sedan när, och om någon någonsin har anslutit till platsen. */
  private absent = new Map<string, { since: number; claimed: boolean }>();
  private botStops = new Map<string, () => void>();
  private changed = new Emitter<void>();
  private botDelay: number;
  private storage: HostOptions['storage'];
  private now: () => number;
  private pending: Pending | null = null;
  private nextRoundAt: number | null = null;
  private interval: ReturnType<typeof setInterval> | undefined;
  private onVisible = () => this.tick();

  constructor(private opts: HostOptions = {}) {
    this.botDelay = opts.botDelay ?? 900;
    // `storage: undefined` uttryckligen betyder ingen lagring (Node 25+ har ett eget localStorage).
    this.storage = 'storage' in opts ? opts.storage : browserStorage();
    this.now = opts.now ?? Date.now;
    this.createdAt = opts.createdAt ?? this.now();
    this.lastActiveAt = this.now();
    this.quick = !!opts.quick;
    this.open = !!opts.open || this.quick;
    this.tableName = opts.tableName ?? null;
    if (!opts.manualClock) {
      // Tidsstämplar i stället för långa setTimeout: tål att webbläsaren bromsar bakgrundsflikar.
      this.interval = setInterval(() => this.tick(), 500);
      if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisible);
    }
  }

  get def(): AnyGameDef {
    return getGame(this.game);
  }

  /** Högst så här många platser i lobbyn: spelets maxPlayers vid öppna bord, annars MAX_SEATS. */
  get maxSeats(): number {
    if (this.quick) return Math.min(QUICK_SIZE[this.game], this.def.maxPlayers);
    return this.open ? Math.min(this.def.maxPlayers, MAX_SEATS) : MAX_SEATS;
  }

  /** När ett snabbbord startar (null när ingen väntar eller partiet pågår). */
  private quickStartsAt: number | null = null;

  static restore(opts: HostOptions & { storageKey: string }): GameHost | null {
    const host = new GameHost(opts);
    const raw = host.storage?.getItem(opts.storageKey);
    if (!raw) {
      host.dispose();
      return null;
    }
    try {
      const snap = JSON.parse(raw) as
        | Snapshot
        | Omit<Snapshot, 'version' | 'open' | 'quick'> & { version: 3 }
        | Omit<Snapshot, 'version' | 'createdAt' | 'open' | 'quick'> & { version: 2 }
        | { version: 1; seats: Seat[]; rules: unknown; state: unknown; nextSeat: number };
      if (!Array.isArray(snap.seats)) throw new Error('Trasig sparning');
      host.seats = snap.seats;
      host.nextSeat = snap.nextSeat;
      host.state = snap.state;
      if (snap.version === 2 || snap.version === 3 || snap.version === 4) {
        // Ett spel som har tagits bort (Gnav, Femkortskille, Krypkille) går inte att fortsätta.
        if (!isGameId(snap.game)) throw new Error('Spelet finns inte längre');
        host.game = snap.game;
        host.settings = { ...DEFAULT_SETTINGS, ...snap.settings };
      }
      if ((snap.version === 3 || snap.version === 4) && Number.isFinite(snap.createdAt)) host.createdAt = snap.createdAt;
      if (snap.version === 4) {
        host.quick = snap.quick === true;
        host.open = snap.open === true || host.quick;
        if (typeof snap.tableName === 'string') host.tableName = snap.tableName;
      }
      host.rules = host.def.withDefaults(snap.rules as never);
      // Också ett state som spelet inte kan läsa är en trasig sparning; annars stoppar ett enda
      // sådant bord hela bordstjänsten vid start.
      host.viewFor(SPECTATOR);
      host.schedule();
      for (const seat of host.seats) if (seat.kind === 'bot') host.spawnBot(seat);
      return host;
    } catch {
      host.dispose();
      return null;
    }
  }

  onChange(cb: () => void): () => void {
    return this.changed.on(cb);
  }

  // ── Lobby ──────────────────────────────────────────────────────────

  lobby(): LobbyInfo {
    return {
      game: this.game,
      seats: this.seats.map((s) => ({
        id: s.id,
        name: s.name,
        kind: s.kind,
        personality: s.personality,
        connected: s.kind === 'bot' || this.isConnected(s.id),
        isHost: !!s.isHost,
        ai: !!s.ai,
        left: !!s.left,
        ...(this.quick && s.kind === 'human' ? { ready: !!s.ready, wantBots: s.wantBots ?? null } : {}),
      })),
      rules: structuredClone(this.rules),
      settings: { ...this.settings },
      started: this.state !== null,
      open: this.open,
      quick: this.quick,
      ...(this.tableName ? { tableName: this.tableName } : {}),
      maxSeats: this.maxSeats,
      startsInMs: this.state === null && this.quickStartsAt !== null ? Math.max(0, this.quickStartsAt - this.now()) : null,
      vote: this.quickVote(),
    };
  }

  /**
   * Rösterna vid ett snabbbord i lobbyn. Bara anslutna människor röstar; botar har ingen röst.
   * Antalet botar är medianen av rösterna (den lägre vid jämnt antal), så att en majoritet kan
   * godta det, och rättas så att partiet går att spela.
   */
  quickVote(): QuickVote | null {
    if (!this.quick || this.state !== null) return null;
    const humans = this.seats.filter((s) => s.kind === 'human' && !s.left);
    const voters = humans.filter((s) => this.isConnected(s.id));
    const maxBots = Math.max(0, this.maxSeats - humans.length);
    const minBots = Math.min(maxBots, Math.max(0, this.def.minPlayers - humans.length));
    const wants = voters.map((s) => s.wantBots ?? maxBots).sort((a, b) => a - b);
    const median = wants.length ? wants[Math.floor((wants.length - 1) / 2)] : maxBots;
    return {
      ready: voters.filter((s) => s.ready).length,
      voters: voters.length,
      needed: Math.floor(voters.length / 2) + 1,
      bots: Math.min(maxBots, Math.max(minBots, median)),
      minBots,
      maxBots,
    };
  }

  /** En människas röst vid ett snabbbord: redo att börja, och hur många botar. */
  vote(seatId: string, vote: { ready?: boolean; bots?: number }): string | null {
    if (!this.quick) return 'Bara vid snabbbord.';
    if (this.state !== null) return 'Partiet har redan börjat.';
    const seat = this.seats.find((s) => s.id === seatId);
    if (!seat || seat.kind !== 'human' || seat.left) return 'Bara spelare vid bordet kan rösta.';
    const before = `${seat.ready}|${seat.wantBots}`;
    if (vote.ready !== undefined) seat.ready = vote.ready;
    if (vote.bots !== undefined) seat.wantBots = vote.bots;
    // En röst som inte ändrar något skickas inte ut till alla igen.
    if (`${seat.ready}|${seat.wantBots}` === before) return null;
    this.broadcast();
    this.checkQuickStart();
    return null;
  }

  setGame(id: GameId): void {
    this.assertLobby();
    this.game = id;
    this.rules = this.def.withDefaults();
    this.broadcast();
  }

  addHuman(name: string, isHost = false, owner?: string): Seat {
    this.assertLobby();
    const given = this.open && this.opts.nameFor ? this.opts.nameFor(new Set(this.seats.map((s) => s.name))) : null;
    const seat: Seat = { id: `s${this.nextSeat++}`, name: given ?? cleanName(name), kind: 'human', token: randomToken(), isHost };
    this.seats.push(seat);
    if (owner) this.owners.set(seat.id, owner);
    this.lastActiveAt = this.now();
    this.absent.set(seat.id, { since: this.now(), claimed: false });
    this.broadcast();
    return seat;
  }

  addBot(personality?: Personality): Seat {
    this.assertLobby();
    if (this.seats.length >= this.maxSeats) throw new Error('Det finns inga lediga platser.');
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
    this.owners.delete(id);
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

  setRules(rules: Record<string, unknown>): void {
    this.assertLobby();
    this.rules = this.def.withDefaults({ ...(this.rules as object), ...rules } as never);
    this.broadcast();
  }

  setSettings(settings: Partial<HostSettings>): void {
    this.settings = { ...this.settings, ...settings };
    this.schedule();
    this.broadcast();
  }

  canStart(): boolean {
    const d = this.def;
    return this.state === null && this.seats.length >= d.minPlayers && this.seats.length <= d.maxPlayers;
  }

  start(seed: number | string = Date.now()): void {
    const d = this.def;
    if (this.seats.length < d.minPlayers) throw new Error(`${d.name} kräver minst ${d.minPlayers} spelare.`);
    if (this.seats.length > d.maxPlayers) throw new Error(`${d.name} kan spelas av högst ${d.maxPlayers} spelare.`);
    for (const s of this.seats) {
      s.ai = !!s.left;
      s.timeouts = 0;
    }
    this.newTurn();
    this.state = d.create(
      this.seats.map((s) => ({ id: s.id, name: s.name })),
      this.rules,
      seed,
    );
    this.changedState();
  }

  /** Nytt parti med samma spelare och regler. Vid snabbbord tillbaka till lobbyn för en ny omröstning. */
  restart(): void {
    if (this.quick) return this.toQuickLobby();
    this.state = null;
    this.start();
  }

  /** Snabbbord efter ett parti: botarna och de som lämnat går, och människorna röstar på nytt. */
  private toQuickLobby(): void {
    for (const seat of this.seats) {
      if (seat.kind !== 'bot') continue;
      this.botStops.get(seat.id)?.();
      this.botStops.delete(seat.id);
      this.links.delete(seat.id);
      this.absent.delete(seat.id);
    }
    this.seats = this.seats.filter((s) => s.kind === 'human' && !s.left);
    for (const s of this.seats) {
      s.ready = false;
      s.ai = false;
    }
    this.state = null;
    this.pending = null;
    this.nextRoundAt = null;
    this.quickStartsAt = null;
    this.newTurn();
    this.changedState();
    this.checkQuickStart();
  }

  /** Tillbaka till lobbyn (behåller platserna utom för dem som har lämnat). */
  backToLobby(): void {
    this.state = null;
    this.pending = null;
    this.nextRoundAt = null;
    this.seats = this.seats.filter((s) => !s.left);
    this.newTurn();
    this.changedState();
  }

  phase(): 'playing' | 'roundOver' | 'gameOver' | null {
    return this.state ? this.def.phase(this.state) : null;
  }

  nextRound(): void {
    if (this.phase() !== 'roundOver') return;
    this.state = this.def.apply(this.state, { type: 'nextRound' });
    this.newTurn();
    this.changedState();
  }

  viewFor<V extends BaseView = BaseView>(seatId: string): V | null {
    return this.state ? (this.def.view(this.state, seatId) as V) : null;
  }

  clock(): ClockInfo {
    const now = this.now();
    const p = this.pending;
    return {
      turn:
        p && (p.kind === 'timer' || p.kind === 'disconnected')
          ? { seat: p.seat, msLeft: Math.max(0, p.at - now), totalMs: p.totalMs, reason: p.kind }
          : null,
      nextRoundMs: this.nextRoundAt === null ? null : Math.max(0, this.nextRoundAt - now),
    };
  }

  /**
   * Får ägaren ta en plats till? Gränsen seatsPerOwner gäller bara öppna bord; utan ägare finns
   * ingen gräns.
   */
  hasRoomFor(owner?: string): boolean {
    const max = this.opts.seatsPerOwner;
    if (!owner || !this.open || !max) return true;
    return this.seats.filter((s) => s.kind === 'human' && !s.left && this.owners.get(s.id) === owner).length < max;
  }

  // ── Förbindelser ───────────────────────────────────────────────────

  /**
   * Kopplar in en klient. Med `seatId` binds den direkt till platsen (lokalt);
   * annars väntar värden på ett hello med namn och ev. token. `owner` (på servern IP-adressen)
   * räknas för gränsen seatsPerOwner.
   */
  attach(link: HostLink, seatId?: string, owner?: string): void {
    let bound: string | null = null;
    let spectator = false;
    let helloName = '';

    const bind = (id: string) => {
      bound = id;
      this.absent.delete(id);
      if (!this.links.has(id)) this.links.set(id, new Set());
      this.links.get(id)!.add(link);
      const seat = this.seats.find((s) => s.id === id)!;
      link.send({ t: 'welcome', seat: id, token: seat.token ?? null });
      this.schedule();
      this.broadcast();
    };

    link.onMessage((msg: ClientMsg) => {
      if (msg.t === 'hello') {
        if (bound || spectator) {
          // I ett rum kan klienten ha tappat meddelanden fast förbindelsen lever (den trodde att
          // värden var borta). Då säger den hello igen och ska få hela läget på nytt.
          const seat = this.seats.find((s) => s.id === bound);
          if (bound && (!seat || !this.links.get(bound)?.has(link))) return;
          link.send({ t: 'welcome', seat: bound, token: seat?.token ?? null });
          this.sentKey.delete(link);
          this.broadcast();
          return;
        }
        helloName = msg.name;
        const known = msg.token ? this.seats.find((s) => s.token === msg.token) : undefined;
        // Samma token från en annan flik medan platsen är ansluten räknas som ny spelare. Men en flik
        // som haft platsen förut (resume) får den tillbaka: dess gamla förbindelse kan vara bruten
        // utan att någon märkt det än (t.ex. byte från wifi till mobilnät).
        if (known && known.kind === 'human' && (msg.resume === true || !this.isConnected(known.id))) {
          bind(known.id);
        } else if (this.state === null && this.seats.length < this.maxSeats && this.hasRoomFor(owner)) {
          bind(this.addHuman(msg.name, false, owner).id);
        } else {
          spectator = true;
          this.spectators.add(link);
          link.send({ t: 'welcome', seat: null, token: null });
          // Läget först: klienten tar bort ett fel när en ny vy kommer.
          this.broadcast();
          link.send({
            t: 'error',
            message: this.state
              ? 'Partiet har redan börjat. Du tittar på.'
              : this.seats.length < this.maxSeats
                ? `Du har redan ${this.opts.seatsPerOwner} platser vid bordet. Du tittar på.`
                : 'Rummet är fullt.',
          });
        }
        return;
      }
      if (msg.t === 'takeSeat' && spectator) {
        const result = this.takeSeat(helloName, owner);
        if (typeof result === 'string') return link.send({ t: 'error', message: result });
        spectator = false;
        this.spectators.delete(link);
        bind(result.id);
        return;
      }
      if (!bound) return;
      const id = bound;
      const active = () => {
        if (this.seats.find((s) => s.id === id)?.kind === 'human') this.lastActiveAt = this.now();
      };
      if (msg.t === 'act') {
        const error = this.act(bound, msg.action);
        if (error) link.send({ t: 'error', message: error });
        else active();
      } else if (msg.t === 'takeBack') {
        this.takeBack(bound);
      } else if (msg.t === 'cmd') {
        const error = this.command(bound, msg.cmd);
        if (error) link.send({ t: 'error', message: error });
        else active();
      } else if (msg.t === 'leave') {
        const error = this.leave(bound);
        if (error) link.send({ t: 'error', message: error });
      }
    });

    link.onClose(() => {
      if (bound) {
        this.links.get(bound)?.delete(link);
        if (!this.isConnected(bound)) this.absent.set(bound, { since: this.now(), claimed: true });
      }
      this.spectators.delete(link);
      this.schedule();
      this.broadcast();
    });

    if (seatId) bind(seatId);
  }

  /** Utför ett drag åt en plats. Returnerar ett felmeddelande om draget inte är tillåtet. */
  act(seatId: string, action: ActionMsg | string): string | null {
    const msg: ActionMsg = typeof action === 'string' ? { type: action } : action;
    const error = this.applyFor(seatId, msg);
    if (error) return error;
    const seat = this.seats.find((s) => s.id === seatId);
    if (seat && seat.kind === 'human') {
      seat.timeouts = 0;
      seat.ai = false;
    }
    this.changedState();
    return null;
  }

  /**
   * Ett värdkommando från en klient. Kontrollerar rättigheter och varje fält,
   * eftersom kommandot kommer över nätverket. Returnerar ett felmeddelande
   * om kommandot inte får eller kan utföras.
   */
  command(seatId: string, cmd: unknown): string | null {
    const seat = this.seats.find((s) => s.id === seatId);
    if (!seat || seat.kind !== 'human') return 'Bara värden kan göra det.';
    if (!isPlainObject(cmd) || typeof cmd.type !== 'string') return 'Okänt kommando.';
    const c = cmd as HostCommand;
    if (c.type === 'vote') {
      const ready = (c as { ready?: unknown }).ready;
      const bots = (c as { bots?: unknown }).bots;
      if (ready !== undefined && typeof ready !== 'boolean') return 'Ogiltig röst.';
      if (bots !== undefined && !(Number.isInteger(bots) && (bots as number) >= 0 && (bots as number) < MAX_SEATS)) return 'Ogiltig röst.';
      return this.vote(seatId, { ready: ready as boolean | undefined, bots: bots as number | undefined });
    }
    const advance = c.type === 'nextRound' || c.type === 'restart';
    if (this.quick && !advance) return 'Snabbbordet har fasta regler.';
    if (!seat.isHost && !(advance && this.opts.anyoneAdvances)) return 'Bara värden kan göra det.';
    try {
      switch (c.type) {
        case 'setGame':
          if (!GAMES.some((g) => g.id === c.game)) return 'Okänt spel.';
          if (this.opts.allowGame && !this.opts.allowGame(c.game) && c.game !== this.game) return 'Spelet är parkerat.';
          this.setGame(c.game);
          return null;
        case 'addBot':
          if (c.personality !== undefined && !PERSONALITY_KEYS.includes(c.personality)) return 'Okänd personlighet.';
          this.addBot(c.personality);
          return null;
        case 'removeSeat':
          if (typeof c.seat !== 'string') return 'Okänd plats.';
          this.removeSeat(c.seat);
          return null;
        case 'setRules': {
          const rules = sanitizeRules(this.rules, c.rules);
          if (!rules) return 'Ogiltiga husregler.';
          this.setRules(rules);
          return null;
        }
        case 'setSettings': {
          const s = c.settings as unknown;
          if (!isPlainObject(s)) return 'Ogiltiga inställningar.';
          const next: Partial<HostSettings> = {};
          for (const [key, value] of Object.entries(s)) {
            if (key === 'turnSeconds' && TURN_SECONDS.includes(value as number)) next.turnSeconds = value as number;
            else if (key === 'takeover' && typeof value === 'boolean') next.takeover = value;
            else return 'Ogiltiga inställningar.';
          }
          this.setSettings(next);
          return null;
        }
        case 'start':
          if (this.state) return 'Partiet har redan börjat.';
          this.start();
          return null;
        case 'restart':
          if (this.phase() !== 'gameOver') return 'Partiet är inte slut.';
          this.restart();
          return null;
        case 'backToLobby':
          if (!this.state) return null;
          this.backToLobby();
          return null;
        case 'nextRound':
          if (this.phase() !== 'roundOver') return 'Rundan är inte slut.';
          this.nextRound();
          return null;
        default:
          return 'Okänt kommando.';
      }
    } catch (e) {
      return e instanceof Error ? e.message : 'Kommandot gick inte att utföra.';
    }
  }

  /**
   * En människa lämnar sin plats för gott. I lobbyn tas platsen bort; under
   * partiet blir den kvar och AI:n spelar resten. Token slutar gälla.
   * Värden lämnar bara om värdskapet kan flytta.
   */
  leave(seatId: string): string | null {
    const seat = this.seats.find((s) => s.id === seatId);
    if (!seat || seat.kind !== 'human' || seat.left) return null;
    if (seat.isHost) {
      if (!this.opts.hostTransfer) return 'Värden kan inte lämna rummet.';
      seat.isHost = false;
      this.assignHost(seatId);
    }
    for (const link of this.links.get(seatId) ?? []) {
      link.send({ t: 'welcome', seat: null, token: null });
      // Stäng efter att meddelandet har levererats (den lokala länken släpper köade meddelanden vid close).
      queueMicrotask(() => link.close());
    }
    this.links.delete(seatId);
    delete seat.token;
    if (this.state) {
      seat.left = true;
      seat.ai = true;
    } else {
      this.seats = this.seats.filter((s) => s.id !== seatId);
    }
    this.changedState();
    return null;
  }

  /**
   * En åskådare tar en bots plats (eller platsen efter någon som lämnat) vid ett öppet bord
   * när partiet är slut. Platsen blir en människa och spelar från nästa parti. Returnerar
   * platsen, eller ett felmeddelande.
   */
  takeSeat(name: string, owner?: string): Seat | string {
    if (!this.open) return 'Bara vid öppna bord.';
    if (!this.hasRoomFor(owner)) return `Du har redan ${this.opts.seatsPerOwner} platser vid bordet.`;
    // I lobbyn (snabbbord efter ett parti) finns en plats om bordet inte är fullt.
    if (this.state === null) return this.seats.length < this.maxSeats ? this.addHuman(name, false, owner) : 'Bordet är fullt.';
    if (this.phase() !== 'gameOver') return 'Vänta tills partiet är slut.';
    const seat = this.seats.find((s) => s.kind === 'bot') ?? this.seats.find((s) => s.kind === 'human' && s.left);
    if (!seat) return 'Det finns ingen ledig plats.';
    if (seat.kind === 'bot') {
      this.botStops.get(seat.id)?.();
      this.botStops.delete(seat.id);
      for (const link of this.links.get(seat.id) ?? []) link.close();
      this.links.delete(seat.id);
    }
    const taken = new Set(this.seats.filter((s) => s !== seat).map((s) => s.name));
    seat.kind = 'human';
    seat.name = this.opts.nameFor ? this.opts.nameFor(taken) : cleanName(name);
    seat.token = randomToken();
    if (owner) this.owners.set(seat.id, owner);
    else this.owners.delete(seat.id);
    this.lastActiveAt = this.now();
    // Den förra spelarens röst vid ett snabbbord gäller inte den nya.
    delete seat.ready;
    delete seat.wantBots;
    delete seat.personality;
    delete seat.left;
    seat.ai = false;
    seat.timeouts = 0;
    this.changedState();
    return seat;
  }

  /** Spelaren tar tillbaka kontrollen från AI:n. */
  takeBack(seatId: string): void {
    const seat = this.seats.find((s) => s.id === seatId);
    if (!seat?.ai || seat.left) return;
    seat.ai = false;
    seat.timeouts = 0;
    this.schedule();
    this.broadcast();
  }

  /** Kontrollerar klockan. Anropas av den inbyggda intervallet, vid visibilitychange, eller av tester. */
  tick(): void {
    this.dropAbsentSeats();
    this.checkQuickStart();
    this.checkHost();
    if (!this.state) return;
    const now = this.now();
    if (this.nextRoundAt !== null && now >= this.nextRoundAt) {
      this.nextRoundAt = null;
      this.nextRound();
      return;
    }
    const p = this.pending;
    if (!p || now < p.at) return;
    this.pending = null;
    const seat = this.seats.find((s) => s.id === p.seat);
    if (!seat || this.def.current(this.state) !== seat.id) return this.schedule();

    if (p.kind === 'timer') {
      seat.timeouts = (seat.timeouts ?? 0) + 1;
      if (this.settings.takeover && seat.timeouts >= TIMEOUTS_BEFORE_TAKEOVER) seat.ai = true;
    } else if (p.kind === 'disconnected') {
      seat.ai = true;
    }
    const reason = p.kind === 'timer' ? 'timeout' : p.kind === 'disconnected' ? 'disconnected' : 'ai';
    this.autoMove(seat.id, reason);
  }

  dispose(): void {
    clearInterval(this.interval);
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onVisible);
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

  private isConnected(seatId: string): boolean {
    return (this.links.get(seatId)?.size ?? 0) > 0;
  }

  private hostAwaySince: number | null = null;

  /**
   * Snabbbord: partiet startar när över hälften av de anslutna människorna har röstat för det,
   * med så många botar som rösterna ger. Reservklockan börjar när första människan sätter sig;
   * är den ute startar partiet ändå.
   */
  private checkQuickStart(): void {
    if (!this.quick || this.state !== null) return;
    const humans = this.seats.filter((s) => s.kind === 'human' && !s.left).length;
    if (humans === 0) {
      if (this.quickStartsAt !== null) {
        this.quickStartsAt = null;
        this.broadcast();
      }
      return;
    }
    const now = this.now();
    if (this.quickStartsAt === null) {
      this.quickStartsAt = now + QUICK_WAIT_MS;
      this.broadcast();
    }
    const vote = this.quickVote()!;
    if (now < this.quickStartsAt && vote.ready < vote.needed) return;
    this.quickStartsAt = null;
    for (let i = 0; i < vote.bots; i++) this.addBot();
    for (const s of this.seats) delete s.ready;
    this.start();
  }

  /** Med dropAbsent: tar bort platser i lobbyn som ingen har varit ansluten till på länge. */
  private dropAbsentSeats(): void {
    if (!this.opts.dropAbsent || this.state !== null) return;
    const now = this.now();
    for (const seat of [...this.seats]) {
      if (seat.kind !== 'human' || seat.isHost || this.isConnected(seat.id)) continue;
      // Efter en omstart finns ingen uppgift: räkna från nu, som om spelaren just tappat förbindelsen.
      let a = this.absent.get(seat.id);
      if (!a) this.absent.set(seat.id, (a = { since: now, claimed: true }));
      if (now - a.since >= (a.claimed ? LOBBY_AWAY_MS : CLAIM_MS)) {
        this.removeSeat(seat.id);
        this.absent.delete(seat.id);
      }
    }
  }

  /** Flyttar värdskapet om värden har varit borta för länge, eller om ingen är värd. */
  private checkHost(): void {
    // Snabbbord har ingen värd: reglerna är fasta och alla får gå vidare.
    if (!this.opts.hostTransfer || this.quick) return;
    const host = this.seats.find((s) => s.isHost);
    if (!host) {
      this.hostAwaySince = null;
      if (this.assignHost()) this.broadcast();
      return;
    }
    if (this.isConnected(host.id)) {
      this.hostAwaySince = null;
      return;
    }
    const now = this.now();
    this.hostAwaySince ??= now;
    if (now - this.hostAwaySince < HOST_AWAY_MS) return;
    host.isHost = false;
    if (this.assignHost(host.id)) {
      this.hostAwaySince = null;
      this.broadcast();
    } else {
      // Ingen annan är ansluten: behåll värdskapet tills någon kommer.
      host.isHost = true;
    }
  }

  /**
   * Gör nästa anslutna människa i platsordning (efter `after`) till värd.
   * Returnerar false om ingen sådan finns.
   */
  private assignHost(after?: string): boolean {
    const start = after ? this.seats.findIndex((s) => s.id === after) + 1 : 0;
    const order = [...this.seats.slice(start), ...this.seats.slice(0, start)];
    const next = order.find((s) => s.kind === 'human' && !s.left && s.id !== after && this.isConnected(s.id));
    if (!next) return false;
    next.isHost = true;
    return true;
  }

  private applyFor(seatId: string, msg: ActionMsg): string | null {
    if (!this.state) return 'Partiet har inte börjat.';
    const candidate = { ...msg, player: seatId };
    const legal = this.def.legal(this.state, seatId) as object[];
    if (!legal.some((a) => sameAction(a, candidate))) return 'Det draget är inte tillåtet nu.';
    const hadTurn = this.def.current(this.state) === seatId;
    this.state = this.def.apply(this.state, candidate);
    if (hadTurn) this.newTurn();
    else this.seq++;
    return null;
  }

  private autoMove(seatId: string, reason: 'timeout' | 'ai' | 'disconnected'): void {
    const view = this.def.view(this.state, seatId);
    const choice = this.def.bot(view, 'berakande') as ActionMsg;
    if (this.applyFor(seatId, choice)) return this.schedule();
    const msg: HostMsg = { t: 'auto', seat: seatId, reason, seq: this.seq };
    this.forEachLink((l) => l.send(msg));
    this.changedState();
  }

  private assertLobby(): void {
    if (this.state) throw new Error('Partiet har redan börjat.');
  }

  /**
   * Ett nytt drag börjar: den som hade turen har spelat, eller så är det en ny giv, ett nytt parti
   * eller lobbyn. Tidsgränser och botarnas väntande drag från det förra gäller inte längre.
   */
  private newTurn(): void {
    this.turn++;
    this.seq++;
  }

  private changedState(): void {
    this.version++;
    this.schedule();
    this.broadcast();
  }

  /** Bestämmer nästa tidsgräns utifrån vems tur det är. */
  private schedule(): void {
    const prev = this.pending;
    this.pending = null;
    const phase = this.phase();
    if (phase !== 'roundOver') this.nextRoundAt = null;
    if (!this.state || !phase) return;

    if (phase === 'roundOver') {
      if (this.settings.turnSeconds > 0 && this.nextRoundAt === null) this.nextRoundAt = this.now() + AUTO_NEXT_ROUND_MS;
      return;
    }
    if (phase !== 'playing') return;
    const current = this.def.current(this.state);
    const seat = this.seats.find((s) => s.id === current);
    if (!seat || seat.kind !== 'human') return;

    const now = this.now();
    // Behåll samma tidsgräns om det fortfarande är samma drag, även när någon annan har gjort något
    // under tiden (i Hjärters kortbyte ger alla samtidigt).
    const keep = (kind: Pending['kind']) => prev && prev.seat === seat.id && prev.kind === kind && prev.at > now && this.turnAtPending === this.turn;

    if (seat.ai) {
      this.pending = keep('ai') ? prev : { seat: seat.id, at: now + this.botDelay, totalMs: this.botDelay, kind: 'ai' };
    } else if (this.settings.takeover && !this.isConnected(seat.id)) {
      this.pending = keep('disconnected') ? prev : { seat: seat.id, at: now + DISCONNECT_GRACE_MS, totalMs: DISCONNECT_GRACE_MS, kind: 'disconnected' };
    } else if (this.settings.turnSeconds > 0) {
      const total = this.settings.turnSeconds * 1000;
      if (keep('timer')) this.pending = prev;
      else {
        // Tidsgränsen för ett drag gäller fast spelaren kopplar ner och återansluter emellan; annars
        // kunde man skjuta upp sitt drag hur länge som helst. Har den gått ut sker draget genast.
        const d = this.turnDeadline;
        const same = d && d.seat === seat.id && d.turn === this.turn && d.totalMs === total;
        const at = same ? d.at : now + total;
        this.turnDeadline = { seat: seat.id, turn: this.turn, at, totalMs: total };
        this.pending = { seat: seat.id, at, totalMs: total, kind: 'timer' };
      }
    }
    this.turnAtPending = this.turn;
  }
  /** Räknas upp av newTurn. */
  private turn = 0;
  private turnAtPending = -1;
  /** Dragtimerns tidsgräns för nuvarande drag, kvar också medan pending är 'disconnected'. */
  private turnDeadline: { seat: string; turn: number; at: number; totalMs: number } | null = null;

  private forEachLink(fn: (l: HostLink) => void): void {
    for (const set of this.links.values()) for (const l of set) fn(l);
    for (const l of this.spectators) fn(l);
  }

  /**
   * Skickar lobby, vy och klocka till alla. En förbindelse som redan fått exakt samma läge hoppas
   * över, så att meddelanden som inte ändrar något inte blir ett utskick till hela bordet.
   */
  private broadcast(): void {
    const lobby = this.lobby();
    const clock = this.clock();
    const p = this.pending;
    // Klockans tidsgränser, inte msLeft: den ändras hela tiden fast inget har hänt.
    const key = JSON.stringify([lobby, this.seq, this.version, p && [p.seat, p.kind, p.at, p.totalMs], this.nextRoundAt]);
    const send = (link: HostLink, viewer: string) => {
      if (this.sentKey.get(link) === key) return;
      this.sentKey.set(link, key);
      link.send({ t: 'lobby', lobby });
      if (this.state) link.send({ t: 'view', view: this.def.view(this.state, viewer), seq: this.seq });
      link.send({ t: 'clock', clock });
    };
    for (const [seatId, set] of this.links) for (const link of set) send(link, seatId);
    for (const link of this.spectators) send(link, SPECTATOR);
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.save();
    this.changed.emit();
  }
  /** Läget som varje förbindelse senast fick, och som senast sparades. */
  private sentKey = new WeakMap<HostLink, string>();
  private lastKey = '';
  /** Räknas upp vid varje ändring av statet. */
  private version = 0;

  private save(): void {
    if (!this.opts.storageKey || !this.storage) return;
    const snap: Snapshot = {
      version: 4,
      createdAt: this.createdAt,
      game: this.game,
      seats: this.seats,
      rules: this.rules,
      settings: this.settings,
      state: this.state,
      nextSeat: this.nextSeat,
      open: this.open,
      quick: this.quick,
      ...(this.tableName ? { tableName: this.tableName } : {}),
    };
    try {
      this.storage.setItem(this.opts.storageKey, JSON.stringify(snap));
    } catch {
      // Fullt eller blockerat lagringsutrymme: spelet fortsätter utan sparning.
    }
  }

  private spawnBot(seat: Seat): void {
    const { host, client } = createLocalLink();
    const personality = seat.personality ?? 'berakande';
    this.botStops.set(seat.id, runBot(client, (v) => this.def.bot(v, personality) as ActionMsg, this.botDelay));
    this.attach(host, seat.id);
  }
}

function sameAction(a: object, b: object): boolean {
  const ka = Object.keys(a).sort();
  const kb = Object.keys(b).sort();
  if (ka.length !== kb.length || ka.some((k, i) => k !== kb[i])) return false;
  return ka.every((k) => JSON.stringify((a as never)[k]) === JSON.stringify((b as never)[k]));
}

/** En bot är en vanlig klient som svarar på sina vyer. */
export function runBot(link: ClientLink, choose: (view: never) => ActionMsg, delay: number): () => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let lastSeq = -1;
  const unsub = link.onMessage((msg) => {
    // Tillbaka i lobbyn: ett väntande drag hör till ett parti som inte finns längre.
    if (msg.t === 'lobby' && !msg.lobby.started) clearTimeout(timer);
    if (msg.t !== 'view' || msg.seq === lastSeq) return;
    lastSeq = msg.seq;
    clearTimeout(timer);
    const view = msg.view as BaseView & { legalActions: unknown[] };
    if (view.currentPlayer !== view.you || !view.legalActions?.length) return;
    const wait = delay === 0 ? 0 : delay * (0.6 + Math.random() * 0.8);
    timer = setTimeout(() => link.send({ t: 'act', action: choose(view as never) }), wait);
  });
  return () => {
    clearTimeout(timer);
    unsub();
    link.close();
  };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Namn som spelaren skrivit själv (bara vid privata bord). Styr- och formattecken (osynliga tecken,
 * tecken som vänder textens riktning) tas bort, liksom staplade diakritiska tecken utöver två.
 */
export function cleanName(name: unknown): string {
  if (typeof name !== 'string') return 'Spelare';
  const cleaned = name
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}]/gu, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  const n = Array.from(cleaned).slice(0, 20).join('').trim();
  return n || 'Spelare';
}

export function personalityLabel(p?: Personality): string {
  return p ? PERSONALITIES[p].label : '';
}
