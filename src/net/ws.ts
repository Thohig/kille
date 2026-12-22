// WebSocketTransport: bord som körs i bordstjänsten på en server.
//
// Filen importerar inte paketet ws. Webbläsaren använder sin egen WebSocket,
// servern skickar in sina sockets (från paketet ws), och båda uppfyller SocketLike.
//
// Varje förbindelse börjar med ett kuvert (ServiceRequest): skapa ett bord eller
// anslut till ett. Efter `bord-ok` går vanliga ClientMsg och HostMsg i JSON.
import { GAMES, type GameId } from '../games';
import { Emitter } from './emitter';
import type { ClientLink, ClientMsg, HostLink, HostMsg, HostSettings, Unsubscribe } from './protocol';

export interface CreateRequest {
  name: string;
  game: GameId;
  rules?: Record<string, unknown>;
  settings?: Partial<HostSettings>;
  /** Öppet bord: syns i listan för alla. Standard: privat. */
  open?: boolean;
}

/** Ett öppet bord i lobbyn med lediga platser. */
export interface ListedLobby {
  code: string;
  /** Bordets namn, en ort ("Gränna"). Saknas från en äldre bordstjänst. */
  name?: string;
  game: GameId;
  players: number;
  max: number;
  turnSeconds: number;
  quick: boolean;
  /** Husreglerna avviker från spelets standard. */
  customRules: boolean;
}

/** Ett öppet bord vars parti har börjat. */
export interface ListedGame {
  code: string;
  /** Bordets namn, en ort ("Gränna"). Saknas från en äldre bordstjänst. */
  name?: string;
  game: GameId;
  players: number;
  /** Människor vid bordet (inte botar). */
  humans: number;
}

export interface Listing {
  lobby: ListedLobby[];
  pagar: ListedGame[];
  /** Pågående partier per spel, alla bord (även privata). */
  antal: Partial<Record<GameId, number>>;
}

/** HTTP-adressen bredvid WebSocket-adressen, t.ex. wss://x/kille + /lista → https://x/kille/lista. */
export function serviceUrl(wsUrl: string, path: '/halsa' | '/lista'): string {
  return `${wsUrl.replace(/^ws/, 'http').replace(/\/$/, '')}${path}`;
}

const isGame = (v: unknown): v is GameId => GAMES.some((g) => g.id === v);
const isCode = (v: unknown): v is string => typeof v === 'string' && /^[A-Z0-9]{4,12}$/.test(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1000;

/**
 * Kontrollerar listan från servern. Rader som inte stämmer hoppas över, så att en nyare
 * server med fler fält eller spel inte bryter sidan. Fel form ger null.
 */
/** Bordets namn ur listan, bara om det ser ut som en ort: kort och utan styrtecken. */
function tableName(value: unknown): { name?: string } {
  return typeof value === 'string' && value.length > 0 && value.length <= 40 && /^[\p{L}\p{N} .-]+$/u.test(value) ? { name: value } : {};
}

export function parseListing(value: unknown): Listing | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Record<string, unknown>;
  if (!Array.isArray(v.lobby) || !Array.isArray(v.pagar)) return null;
  const rows = (list: unknown[]) => list.filter((r): r is Record<string, unknown> => typeof r === 'object' && r !== null);
  const lobby: ListedLobby[] = rows(v.lobby)
    .filter((r) => isCode(r.code) && isGame(r.game) && isCount(r.players) && isCount(r.max) && isCount(r.turnSeconds))
    .map((r) => ({
      code: r.code as string,
      ...tableName(r.name),
      game: r.game as GameId,
      players: r.players as number,
      max: r.max as number,
      turnSeconds: r.turnSeconds as number,
      quick: r.quick === true,
      customRules: r.customRules === true,
    }));
  const pagar: ListedGame[] = rows(v.pagar)
    .filter((r) => isCode(r.code) && isGame(r.game) && isCount(r.players) && isCount(r.humans))
    .map((r) => ({ code: r.code as string, ...tableName(r.name), game: r.game as GameId, players: r.players as number, humans: r.humans as number }));
  const antal: Listing['antal'] = {};
  if (typeof v.antal === 'object' && v.antal !== null) {
    for (const [game, n] of Object.entries(v.antal)) if (isGame(game) && isCount(n)) antal[game] = n;
  }
  return { lobby, pagar, antal };
}

export type ServiceRequest = ({ t: 'skapa' } & CreateRequest) | { t: 'snabbspel'; game: GameId } | { t: 'bord'; code: string };

export type ServiceReply =
  | { t: 'skapat'; code: string; token: string }
  | { t: 'bord-ok' }
  | { t: 'bord-saknas' }
  | { t: 'fel'; message: string };

/** Det som behövs av en WebSocket. Både webbläsarens och paketet ws uppfyller det. */
export interface SocketLike {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: 'open' | 'close' | 'error', cb: () => void): void;
  addEventListener(type: 'message', cb: (e: { data: unknown }) => void): void;
}

const OPEN = 1;

/** Tolkar ett meddelande som JSON-objekt med en typ `t`. Annars undefined. */
export function parseMessage(data: unknown): { t: string; [k: string]: unknown } | undefined {
  try {
    const text = typeof data === 'string' ? data : String(data);
    const value = JSON.parse(text) as unknown;
    if (typeof value === 'object' && value !== null && !Array.isArray(value) && typeof (value as { t?: unknown }).t === 'string') {
      return value as { t: string };
    }
  } catch {
    // Inte JSON.
  }
  return undefined;
}

function sendJson(socket: SocketLike, msg: unknown): void {
  if (socket.readyState === OPEN) socket.send(JSON.stringify(msg));
}

// ── Serverns sida ───────────────────────────────────────────────────

/**
 * En ansluten WebSocket som HostLink. Felaktiga meddelanden stänger förbindelsen.
 * Ett fel i värden fångas, så att ett trasigt bord aldrig tar ner tjänsten.
 */
export function hostLinkFromSocket(socket: SocketLike, onError?: (e: unknown) => void): HostLink {
  const msgs = new Emitter<ClientMsg>();
  const closed = new Emitter<void>();
  let open = true;
  const finish = () => {
    if (!open) return;
    open = false;
    closed.emit();
    msgs.clear();
    closed.clear();
  };

  socket.addEventListener('message', (e) => {
    // Medan förbindelsen stängs kan den andra sidan fortsätta skicka; inget av det gäller.
    if (!open || socket.readyState !== OPEN) return;
    const msg = parseMessage(e.data);
    if (!msg) return socket.close(1003, 'Felaktigt meddelande');
    try {
      msgs.emit(msg as ClientMsg);
    } catch (err) {
      onError?.(err);
      sendJson(socket, { t: 'error', message: 'Något gick fel på servern.' } satisfies HostMsg);
    }
  });
  socket.addEventListener('close', finish);

  return {
    send: (msg) => open && sendJson(socket, msg),
    onMessage: (cb) => msgs.on(cb),
    onClose: (cb) => closed.on(cb),
    close: () => {
      socket.close(1000);
      finish();
    },
  };
}

// ── Webbläsarens sida ──────────────────────────────────────────────

export interface SocketOptions {
  /** Skapar en WebSocket (tester skickar in en egen). */
  createSocket?: (url: string) => SocketLike;
}

const defaultSocket = (url: string): SocketLike => new WebSocket(url) as unknown as SocketLike;

/** Skapar ett bord. Svarar med kod och värdens token. */
export function createTable(url: string, req: CreateRequest, opts: SocketOptions & { timeoutMs?: number } = {}): Promise<{ code: string; token: string }> {
  return requestSeat(url, { t: 'skapa', ...req }, opts);
}

/** Snabbspel: en plats vid ett snabbbord för spelet. Svarar med kod och token, som createTable. */
export function quickPlay(url: string, game: GameId, opts: SocketOptions & { timeoutMs?: number } = {}): Promise<{ code: string; token: string }> {
  return requestSeat(url, { t: 'snabbspel', game }, opts);
}

function requestSeat(url: string, request: ServiceRequest, opts: SocketOptions & { timeoutMs?: number }): Promise<{ code: string; token: string }> {
  return new Promise((resolve, reject) => {
    let done = false;
    let socket: SocketLike;
    const finish = (err: Error | null, value?: { code: string; token: string }) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      socket.close(1000);
      if (err) reject(err);
      else resolve(value!);
    };
    const timer = setTimeout(() => finish(new Error('Servern svarar inte.')), opts.timeoutMs ?? 10_000);
    try {
      socket = (opts.createSocket ?? defaultSocket)(url);
    } catch {
      clearTimeout(timer);
      return reject(new Error('Servern svarar inte.'));
    }
    socket.addEventListener('open', () => sendJson(socket, request));
    // Felet följs alltid av close; lyssnaren behövs för att paketet ws inte ska kasta.
    socket.addEventListener('error', () => {});
    socket.addEventListener('message', (e) => {
      const msg = parseMessage(e.data) as ServiceReply | undefined;
      if (msg?.t === 'skapat') finish(null, { code: msg.code, token: msg.token });
      else if (msg?.t === 'fel') finish(new Error(msg.message));
    });
    socket.addEventListener('close', () => finish(new Error('Servern svarar inte.')));
  });
}

/** Finns bordet? Öppnar en förbindelse, frågar och stänger. */
export function checkTable(url: string, code: string, opts: SocketOptions & { timeoutMs?: number } = {}): Promise<'finns' | 'saknas' | 'fel'> {
  return new Promise((resolve) => {
    let done = false;
    let socket: SocketLike | null = null;
    const finish = (answer: 'finns' | 'saknas' | 'fel') => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      socket?.close(1000);
      resolve(answer);
    };
    const timer = setTimeout(() => finish('fel'), opts.timeoutMs ?? 5000);
    try {
      socket = (opts.createSocket ?? defaultSocket)(url);
    } catch {
      return finish('fel');
    }
    const s = socket;
    s.addEventListener('open', () => sendJson(s, { t: 'bord', code } satisfies ServiceRequest));
    s.addEventListener('error', () => {});
    s.addEventListener('message', (e) => {
      const msg = parseMessage(e.data);
      if (msg?.t === 'bord-ok') finish('finns');
      else if (msg?.t === 'bord-saknas') finish('saknas');
      else if (msg?.t === 'fel') finish('fel');
    });
    s.addEventListener('close', () => finish('fel'));
  });
}

/**
 * - ansluter: första försöket pågår
 * - ansluten: bordet finns och förbindelsen är öppen (skicka hello nu)
 * - tappad: förbindelsen bröts, försöker igen
 * - server-borta: har försökt i mer än `giveUpMs` utan att lyckas (fortsätter försöka)
 * - nekad: servern sa nej (t.ex. bordet är fullt); `refusal()` ger skälet. Försöker igen i långsam takt.
 * - saknas: bordet finns inte (slutgiltigt)
 */
export type TableStatus = 'ansluter' | 'ansluten' | 'tappad' | 'server-borta' | 'nekad' | 'saknas';

export interface TableConnection {
  link: ClientLink;
  onStatus(cb: (s: TableStatus) => void): Unsubscribe;
  /** Serverns skäl när statusen är nekad, annars null. */
  refusal(): string | null;
  close(): void;
}

export interface TableOptions extends SocketOptions {
  /** Väntan före första och längsta återanslutningen (ms). */
  retryMs?: [number, number];
  /** Efter så här lång tid utan förbindelse blir statusen server-borta. */
  giveUpMs?: number;
  /** Så länge ett enskilt försök får vänta på svar innan nästa görs. */
  connectMs?: number;
}

/**
 * Ansluter till ett bord och återansluter själv. Skicka hello vid varje `ansluten`.
 * `onStatus` ger den aktuella statusen direkt, även om förbindelsen redan är klar.
 */
export function openTable(url: string, code: string, opts: TableOptions = {}): TableConnection {
  const [minRetry, maxRetry] = opts.retryMs ?? [1000, 15_000];
  const giveUpMs = opts.giveUpMs ?? 30_000;
  const connectMs = opts.connectMs ?? 10_000;
  const create = opts.createSocket ?? defaultSocket;
  const msgs = new Emitter<HostMsg>();
  const statusEmitter = new Emitter<TableStatus>();
  let current: TableStatus = 'ansluter';
  const status = {
    emit: (s: TableStatus) => {
      current = s;
      statusEmitter.emit(s);
    },
  };
  let socket: SocketLike | null = null;
  let bound = false;
  let stopped = false;
  let delay = minRetry;
  let lostSince: number | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** Tidsgränsen för försöket som pågår. */
  let attempt: ReturnType<typeof setTimeout> | undefined;
  /** Serverns senaste nej. Då väntar nästa försök längst, så att vi inte hamrar på samma gräns. */
  let refused: string | null = null;
  /** Skälet som visas medan statusen är nekad (refused nollställs när nästa försök börjar). */
  let shownRefusal: string | null = null;

  const retry = () => {
    if (stopped) return;
    lostSince ??= Date.now();
    if (refused !== null) {
      shownRefusal = refused;
      status.emit('nekad');
      delay = maxRetry;
    } else status.emit(Date.now() - lostSince >= giveUpMs ? 'server-borta' : 'tappad');
    timer = setTimeout(connect, delay);
    delay = Math.min(delay * 2, maxRetry);
  };

  function connect() {
    if (stopped) return;
    bound = false;
    // Ett nej gäller bara försöket det kom i; ett senare avbrott av annat skäl ska synas som det är.
    refused = null;
    let s: SocketLike;
    try {
      s = create(url);
    } catch {
      return retry();
    }
    socket = s;
    // Ett försök på ett dött nät kan hänga i minuter utan att stängas. Överge det och försök igen.
    clearTimeout(attempt);
    attempt = setTimeout(() => {
      if (s !== socket || bound) return;
      socket = null;
      s.close(1000);
      retry();
    }, connectMs);
    s.addEventListener('open', () => sendJson(s, { t: 'bord', code } satisfies ServiceRequest));
    s.addEventListener('error', () => {});
    s.addEventListener('message', (e) => {
      if (s !== socket) return;
      const msg = parseMessage(e.data);
      if (!msg) return;
      if (bound) return msgs.emit(msg as HostMsg);
      if (msg.t === 'bord-ok') {
        bound = true;
        clearTimeout(attempt);
        delay = minRetry;
        lostSince = null;
        refused = null;
        status.emit('ansluten');
      } else if (msg.t === 'bord-saknas') {
        stopped = true;
        clearTimeout(attempt);
        status.emit('saknas');
        s.close(1000);
      } else if (msg.t === 'fel') {
        // Servern stänger själv efteråt, och då försöker retry igen.
        refused = typeof msg.message === 'string' ? msg.message : 'Bordet gick inte att ansluta till.';
      }
    });
    s.addEventListener('close', () => {
      if (s !== socket) return;
      socket = null;
      bound = false;
      clearTimeout(attempt);
      retry();
    });
  }

  status.emit('ansluter');
  connect();

  const close = () => {
    stopped = true;
    clearTimeout(timer);
    clearTimeout(attempt);
    socket?.close(1000);
    socket = null;
  };

  return {
    link: {
      send: (m) => {
        if (bound && socket) sendJson(socket, m);
      },
      onMessage: (cb) => msgs.on(cb),
      close,
    },
    /** Den som börjar lyssna får den aktuella statusen direkt, så att `ansluten` inte missas. */
    onStatus: (cb) => {
      const off = statusEmitter.on(cb);
      cb(current);
      return off;
    },
    refusal: () => (current === 'nekad' ? shownRefusal : null),
    close,
  };
}
