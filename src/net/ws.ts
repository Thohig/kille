// WebSocketTransport: bord som körs i bordstjänsten på en server.
//
// Filen importerar inte paketet ws. Webbläsaren använder sin egen WebSocket,
// servern skickar in sina sockets (från paketet ws), och båda uppfyller SocketLike.
//
// Varje förbindelse börjar med ett kuvert (ServiceRequest): skapa ett bord eller
// anslut till ett. Efter `bord-ok` går vanliga ClientMsg och HostMsg i JSON.
import type { GameId } from '../games';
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

export type ServiceRequest = ({ t: 'skapa' } & CreateRequest) | { t: 'bord'; code: string };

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
    if (!open) return;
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
    socket.addEventListener('open', () => sendJson(socket, { t: 'skapa', ...req } satisfies ServiceRequest));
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
 * - saknas: bordet finns inte (slutgiltigt)
 */
export type TableStatus = 'ansluter' | 'ansluten' | 'tappad' | 'server-borta' | 'saknas';

export interface TableConnection {
  link: ClientLink;
  onStatus(cb: (s: TableStatus) => void): Unsubscribe;
  close(): void;
}

export interface TableOptions extends SocketOptions {
  /** Väntan före första och längsta återanslutningen (ms). */
  retryMs?: [number, number];
  /** Efter så här lång tid utan förbindelse blir statusen server-borta. */
  giveUpMs?: number;
}

/**
 * Ansluter till ett bord och återansluter själv. Skicka hello vid varje `ansluten`.
 * `onStatus` ger den aktuella statusen direkt, även om förbindelsen redan är klar.
 */
export function openTable(url: string, code: string, opts: TableOptions = {}): TableConnection {
  const [minRetry, maxRetry] = opts.retryMs ?? [1000, 15_000];
  const giveUpMs = opts.giveUpMs ?? 30_000;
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

  const retry = () => {
    if (stopped) return;
    lostSince ??= Date.now();
    status.emit(Date.now() - lostSince >= giveUpMs ? 'server-borta' : 'tappad');
    timer = setTimeout(connect, delay);
    delay = Math.min(delay * 2, maxRetry);
  };

  function connect() {
    if (stopped) return;
    bound = false;
    let s: SocketLike;
    try {
      s = create(url);
    } catch {
      return retry();
    }
    socket = s;
    s.addEventListener('open', () => sendJson(s, { t: 'bord', code } satisfies ServiceRequest));
    s.addEventListener('error', () => {});
    s.addEventListener('message', (e) => {
      if (s !== socket) return;
      const msg = parseMessage(e.data);
      if (!msg) return;
      if (bound) return msgs.emit(msg as HostMsg);
      if (msg.t === 'bord-ok') {
        bound = true;
        delay = minRetry;
        lostSince = null;
        status.emit('ansluten');
      } else if (msg.t === 'bord-saknas') {
        stopped = true;
        status.emit('saknas');
        s.close(1000);
      }
    });
    s.addEventListener('close', () => {
      if (s !== socket) return;
      socket = null;
      bound = false;
      retry();
    });
  }

  status.emit('ansluter');
  connect();

  const close = () => {
    stopped = true;
    clearTimeout(timer);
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
    close,
  };
}
