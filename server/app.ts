// Bordstjänsten: HTTP för /halsa och WebSocket för borden, i en process.
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type WebSocket } from 'ws';
import type { GameId } from '../src/games';
import type { HostMsg } from '../src/net/protocol';
import { hostLinkFromSocket, parseMessage, type CreateRequest, type ServiceReply, type SocketLike } from '../src/net/ws';
import { TOO_MANY_TABLES, Tables, type CloseReason, type Table, type TablesConfig } from './tables';

export interface Limits {
  /** Största meddelande i byte. */
  maxPayload: number;
  /** Meddelanden per sekund och förbindelse. */
  msgsPerSec: number;
  /** Förbindelser per bord. */
  perTable: number;
  /** Förbindelser per IP. */
  perIp: number;
  /** Nya bord per IP och timme. */
  createsPerHour: number;
  /** Okända bordskoder per IP och minut. */
  unknownPerMin: number;
  /** Öppna bord samtidigt per IP (bara de som skapats sedan start). */
  openPerIp: number;
  /**
   * Bord samtidigt per IP, privata, öppna och snabbbord (bara de som skapats sedan start).
   * Den som skapat ett snabbbord räknas för det, också när andra sitter där.
   */
  tablesPerIp: number;
  /** Snabbspel per IP och timme. */
  quickPerHour: number;
  /** Nya förbindelser per IP och minut. */
  connectsPerMin: number;
  /** Vid öppna bord och snabbbord: platser per IP och bord. */
  seatsPerIp: number;
  /**
   * Gränserna per IPv6-/48 är så här många gånger gränserna per IP (som räknas per /64), så att
   * den som har ett helt /48 inte får 65 536 gånger så mycket. Gäller inte seatsPerIp.
   */
  netFactor: number;
  /** Nya bord per minut för hela tjänsten, oavsett vem som skapar dem. */
  createsPerMin: number;
  /** Förbindelser samtidigt för hela tjänsten. */
  maxConnections: number;
  /** En förbindelse som inte bett om något (skapa, snabbspel, bord) inom så här många ms stängs. */
  handshakeMs: number;
}

export interface ServerConfig extends TablesConfig {
  port: number;
  /** Adress att lyssna på. 127.0.0.1 bakom Caddy. */
  hostname: string;
  /** Sökväg för WebSocket, t.ex. /kille. Hälsan finns på <path>/halsa. */
  path: string;
  /** Tillåtna Origin, t.ex. https://thohig.github.io. */
  origins: string[];
  limits: Limits;
  pingMs?: number;
  tickMs?: number;
  sweepMs?: number;
  log?: (line: string) => void;
}

export const DEFAULT_LIMITS: Limits = {
  maxPayload: 4096,
  msgsPerSec: 20,
  perTable: 30,
  perIp: 20,
  createsPerHour: 10,
  unknownPerMin: 20,
  openPerIp: 2,
  tablesPerIp: 5,
  quickPerHour: 30,
  connectsPerMin: 60,
  seatsPerIp: 2,
  netFactor: 4,
  createsPerMin: 30,
  maxConnections: 2000,
  handshakeMs: 10_000,
};

export const BUSY = 'Många bord skapas just nu. Försök igen om en stund.';

/** Så här långt innan ett bord stängs för att det är gammalt får spelarna en varning. */
export const CLOSING_WARNING_MS = 10 * 60_000;

const closeText = (reason: CloseReason, maxAgeHours: number): string | null =>
  reason === 'tom'
    ? 'Bordet stängdes eftersom ingen spelare var ansluten på länge.'
    : reason === 'stilla'
      ? 'Bordet stängdes eftersom ingen har spelat på länge.'
      : reason === 'gammal'
        ? `Bordet har funnits i ${maxAgeHours} timmar och har stängts.`
        : null;

export interface RunningServer {
  port: number;
  tables: Tables;
  /** Bryter alla WebSocket-förbindelser (borden finns kvar). */
  dropConnections(): void;
  close(): Promise<void>;
}

/** Räknar händelser per nyckel inom ett tidsfönster. */
function limiter(windowMs: number, now: () => number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return {
    /** Räknar en händelse. Returnerar false om fler än `max` har räknats i fönstret. */
    hit(key: string, max: number): boolean {
      const t = now();
      const h = hits.get(key);
      if (!h || t >= h.resetAt) {
        hits.set(key, { count: 1, resetAt: t + windowMs });
        return true;
      }
      h.count++;
      return h.count <= max;
    },
    prune() {
      const t = now();
      for (const [k, h] of hits) if (t >= h.resetAt) hits.delete(k);
    },
  };
}

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

/**
 * Klientens IP. X-Forwarded-For används bara när förbindelsen kommer från Caddy på samma maskin.
 * IPv6 räknas per /64, eftersom en enda maskin ofta har ett helt /64-nät.
 */
function clientIp(req: http.IncomingMessage): string {
  const remote = req.socket.remoteAddress ?? 'okänd';
  const forwarded = req.headers['x-forwarded-for'];
  if (LOOPBACK.has(remote) && typeof forwarded === 'string' && forwarded.trim()) {
    const parts = forwarded.split(',');
    return ipKey(parts[parts.length - 1].trim());
  }
  return ipKey(remote);
}

/**
 * Nyckeln för gränserna per IP: IPv4 som den är, IPv6 som sina fyra första grupper (/64).
 * IPv4 i IPv6-form (::ffff:1.2.3.4) blir vanlig IPv4.
 */
export function ipKey(ip: string): string {
  const addr = ip.replace(/^\[|\]$/g, '').replace(/%.*$/, '').toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(addr);
  if (mapped) return mapped[1];
  if (!addr.includes(':')) return addr;
  const [head, tail] = addr.split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return `${groups.slice(0, 4).map((g) => (parseInt(g, 16) || 0).toString(16)).join(':')}::/64`;
}

/** Det /48-nät som en nyckel från ipKey hör till, för gränserna per nät. IPv4 har inget: null. */
export function netKey(key: string): string | null {
  if (!key.endsWith('::/64')) return null;
  return `${key.split(':').slice(0, 3).join(':')}::/48`;
}

export function startServer(config: ServerConfig): Promise<RunningServer> {
  const now = config.now ?? Date.now;
  const log = config.log ?? (() => {});
  const limits = config.limits;
  const tables = new Tables({ ...config, seatsPerIp: limits.seatsPerIp });
  const restored = tables.restoreAll();
  if (restored) log(`${restored} sparade bord återställda`);
  const sockets = new Map<string, Set<WebSocket>>();
  /** Förbindelser per IP och per IPv6-/48. */
  const conns = new Map<string, number>();
  const F = limits.netFactor;
  const creates = limiter(3_600_000, now);
  const unknown = limiter(60_000, now);
  const quick = limiter(3_600_000, now);
  const connects = limiter(60_000, now);
  const allCreates = limiter(60_000, now);
  /** IP:n och, för IPv6, dess /48 med gränsen gånger netFactor. */
  const keys = (ip: string): [string, number][] => {
    const net = netKey(ip);
    return net === null ? [[ip, 1]] : [[ip, 1], [net, F]];
  };
  /** Räknar en händelse för IP:n och dess nät. False om någon av gränserna är nådd. */
  const hitAll = (lim: ReturnType<typeof limiter>, ip: string, max: number) => keys(ip).every(([k, f]) => lim.hit(k, max * f));
  /** Räknar ett nytt bord för hela tjänsten. Svarar true eller texten BUSY. */
  const anyCreate = (): true | string => (allCreates.hit('*', limits.createsPerMin) ? true : BUSY);
  const allowed = (origin: string | undefined) => !!origin && config.origins.includes(origin);
  /** Vem som skapade varje bord, för gränserna openPerIp och tablesPerIp. */
  const createdBy = new Map<string, { ip: string; net: string | null; open: boolean }>();
  const ownedBy = (key: string) => [...createdBy].filter(([, o]) => o.ip === key || o.net === key);
  /**
   * Får ip skapa ett bord till? Gränsen gäller både IP:n och dess nät. Är den nådd får egna bord
   * där ingen spelare är ansluten (t.ex. ett parti man just lämnat) ge plats, så att den som spelar
   * igen inte stoppas av dem. Svarar vilka bord som då ska stängas, eller null om det inte finns plats.
   * Inget stängs här: det gör closeAll först när det nya bordet säkert blir av.
   */
  const planRoom = (ip: string): Table[] | null => {
    const plan = new Set<Table>();
    for (const [key, f] of keys(ip)) {
      const max = limits.tablesPerIp * f;
      let own = ownedBy(key)
        .map(([code]) => tables.get(code)!)
        .filter((t) => !plan.has(t));
      for (const t of own) {
        if (own.length < max) break;
        if (tables.hasPlayers(t)) continue;
        plan.add(t);
        own = own.filter((o) => o !== t);
      }
      if (own.length >= max) return null;
    }
    return [...plan];
  };
  const closeAll = (plan: Table[]) => {
    for (const t of plan) if (tables.get(t.code) === t) tables.close(t, 'tom');
  };
  const openFull = (ip: string) => keys(ip).some(([key, f]) => ownedBy(key).filter(([, o]) => o.open).length >= limits.openPerIp * f);
  /** Har förbindelsen svarat på senaste pingen? */
  const alive = new WeakMap<WebSocket, boolean>();
  const maxAgeHours = Math.round((config.maxAgeMs / 3_600_000) * 10) / 10;
  /** Bord vars spelare redan fått varningen om att bordet snart stängs. */
  const warned = new Set<string>();
  const closingMsg = (t: Table): HostMsg => ({ t: 'closing', msLeft: Math.max(0, tables.msLeft(t)), maxAgeHours });
  /** Varnar alla vid bord som stängs inom CLOSING_WARNING_MS. Nya förbindelser varnas när de ansluter. */
  const warnClosing = () => {
    for (const t of tables.all()) {
      if (warned.has(t.code) || tables.msLeft(t) > CLOSING_WARNING_MS) continue;
      warned.add(t.code);
      const msg = JSON.stringify(closingMsg(t));
      for (const ws of sockets.get(t.code) ?? []) ws.send(msg);
    }
  };

  tables.onClose((t, reason) => {
    createdBy.delete(t.code);
    warned.delete(t.code);
    const text = closeText(reason, maxAgeHours);
    for (const ws of sockets.get(t.code) ?? []) {
      if (text) ws.send(JSON.stringify({ t: 'error', message: text } satisfies HostMsg));
      ws.close(1001, 'Bordet stängs');
    }
    sockets.delete(t.code);
    log(`bord ${reason === 'avslut' ? 'avslutat' : 'stängt'} (${reason}), ${tables.size} kvar`);
  });

  /** En trasig adress (t.ex. `//kille:99999/`) får new URL att kasta; utan fångst dör hela tjänsten. */
  const parseUrl = (raw: string | undefined): URL | null => {
    try {
      return new URL(raw ?? '/', 'http://localhost');
    } catch {
      return null;
    }
  };

  /** Listan räknas om högst en gång per sekund, hur många som än frågar. */
  let listCache: { at: number; body: string } | null = null;
  const listBody = () => {
    const t = now();
    if (!listCache || t - listCache.at >= 1000) listCache = { at: t, body: JSON.stringify(tables.listing()) };
    return listCache.body;
  };

  const server = http.createServer((req, res) => {
    const url = parseUrl(req.url);
    if (!url) return void res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Felaktig adress');
    const json = (cache: string, body: string) => {
      const origin = req.headers.origin;
      const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': cache, Vary: 'Origin' };
      if (allowed(origin)) headers['Access-Control-Allow-Origin'] = origin!;
      res.writeHead(200, headers).end(body);
    };
    if (req.method === 'GET' && url.pathname === `${config.path}/halsa`) {
      return json('no-store', JSON.stringify({ ok: true, bord: tables.size, max: config.maxTables }));
    }
    if (req.method === 'GET' && url.pathname === `${config.path}/lista`) {
      return json('max-age=2', listBody());
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Finns inte');
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: limits.maxPayload });

  server.on('upgrade', (req, socket, head) => {
    const reject = (status: number, text: string) => {
      socket.write(`HTTP/1.1 ${status} ${text}\r\nConnection: close\r\n\r\n`);
      socket.destroy();
    };
    const url = parseUrl(req.url);
    if (!url) return reject(400, 'Bad Request');
    if (url.pathname !== config.path) return reject(404, 'Not Found');
    if (!allowed(req.headers.origin)) return reject(403, 'Forbidden');
    if (wss.clients.size >= limits.maxConnections) return reject(503, 'Service Unavailable');
    const ip = clientIp(req);
    if (keys(ip).some(([k, f]) => (conns.get(k) ?? 0) >= limits.perIp * f)) return reject(429, 'Too Many Requests');
    if (!hitAll(connects, ip, limits.connectsPerMin)) return reject(429, 'Too Many Requests');
    wss.handleUpgrade(req, socket, head, (ws) => onConnection(ws, ip));
  });

  function onConnection(ws: WebSocket, ip: string) {
    for (const [k] of keys(ip)) conns.set(k, (conns.get(k) ?? 0) + 1);
    alive.set(ws, true);
    let bound = false;
    let second = Math.floor(now() / 1000);
    let count = 0;
    const reply = (msg: ServiceReply) => ws.send(JSON.stringify(msg));
    // Den som inte ber om något i tid tar bara plats.
    const handshake = setTimeout(() => {
      if (!bound) ws.close(1008, 'Inget kuvert');
    }, limits.handshakeMs);

    ws.on('pong', () => alive.set(ws, true));
    // Utan lyssnare blir ett fel (t.ex. för stort meddelande) ett ofångat undantag som tar ner tjänsten.
    ws.on('error', (e) => log(`fel i förbindelse: ${e.message}`));

    ws.on('close', () => {
      clearTimeout(handshake);
      for (const [k] of keys(ip)) {
        const n = (conns.get(k) ?? 1) - 1;
        if (n <= 0) conns.delete(k);
        else conns.set(k, n);
      }
    });

    ws.on('message', (data) => {
      // En förbindelse som stängs kan fortsätta ta emot i upp till 30 s om klienten inte svarar.
      if (ws.readyState !== ws.OPEN) return;
      // Takt per förbindelse.
      const s = Math.floor(now() / 1000);
      if (s !== second) {
        second = s;
        count = 0;
      }
      if (++count > limits.msgsPerSec) {
        ws.close(1008, 'För många meddelanden');
        // Klienten får en stund att stänga själv; sedan bryts förbindelsen.
        const kill = setTimeout(() => ws.terminate(), 2000);
        ws.once('close', () => clearTimeout(kill));
        return;
      }
      if (bound) return; // Efter bord-ok tar hostLinkFromSocket hand om meddelandena.

      const msg = parseMessage(data.toString());
      if (msg?.t === 'skapa') {
        if (!hitAll(creates, ip, limits.createsPerHour)) {
          reply({ t: 'fel', message: 'Du har skapat för många bord. Vänta en stund.' });
          return ws.close(1008);
        }
        const open = msg.open === true;
        if (open && openFull(ip)) {
          reply({ t: 'fel', message: `Du har redan ${limits.openPerIp} öppna bord. Skapa ett privat bord i stället.` });
          return ws.close(1000);
        }
        const plan = planRoom(ip);
        if (!plan) {
          reply({ t: 'fel', message: TOO_MANY_TABLES });
          return ws.close(1000);
        }
        if (anyCreate() !== true) {
          reply({ t: 'fel', message: BUSY });
          return ws.close(1000);
        }
        try {
          // De gamla borden stängs först när det nya säkert blev av; de räknas inte mot maxTables.
          const { code, token } = tables.create(msg as unknown as CreateRequest, ip, plan.length);
          closeAll(plan);
          createdBy.set(code, { ip, net: netKey(ip), open });
          log(`${open ? 'öppet ' : ''}bord skapat, ${tables.size} totalt`);
          reply({ t: 'skapat', code, token });
        } catch (e) {
          reply({ t: 'fel', message: e instanceof Error ? e.message : 'Bordet gick inte att skapa.' });
        }
        return ws.close(1000);
      }
      if (msg?.t === 'snabbspel') {
        if (!hitAll(quick, ip, limits.quickPerHour)) {
          reply({ t: 'fel', message: 'Du har startat många snabbspel. Vänta en stund.' });
          return ws.close(1008);
        }
        try {
          const plan = planRoom(ip);
          const { code, token, created } = tables.quickPlay(msg.game as GameId, () => plan !== null && anyCreate(), ip, plan?.length);
          if (created) {
            // Som vid skapa: de gamla borden stängs först när det nya säkert blev av.
            closeAll(plan ?? []);
            // Snabbbord räknas inte mot openPerIp, bara mot tablesPerIp.
            createdBy.set(code, { ip, net: netKey(ip), open: false });
            log(`snabbbord skapat, ${tables.size} totalt`);
          }
          reply({ t: 'skapat', code, token });
        } catch (e) {
          reply({ t: 'fel', message: e instanceof Error ? e.message : 'Snabbspelet gick inte att starta.' });
        }
        return ws.close(1000);
      }
      if (msg?.t === 'bord' && typeof msg.code === 'string' && /^[A-Za-z0-9]{4,12}$/.test(msg.code)) {
        const table = tables.get(msg.code);
        if (!table) {
          if (!hitAll(unknown, ip, limits.unknownPerMin)) {
            reply({ t: 'fel', message: 'För många försök. Vänta en stund.' });
            return ws.close(1008);
          }
          reply({ t: 'bord-saknas' });
          return ws.close(1000);
        }
        const set = sockets.get(table.code) ?? new Set<WebSocket>();
        if (set.size >= limits.perTable) {
          reply({ t: 'fel', message: 'Bordet är fullt.' });
          return ws.close(1008);
        }
        set.add(ws);
        sockets.set(table.code, set);
        ws.on('close', () => set.delete(ws));
        bound = true;
        clearTimeout(handshake);
        reply({ t: 'bord-ok' });
        table.host.attach(
          hostLinkFromSocket(ws as unknown as SocketLike, (e) => log(`fel i bord: ${e instanceof Error ? e.message : String(e)}`)),
          undefined,
          ip,
        );
        if (warned.has(table.code)) ws.send(JSON.stringify(closingMsg(table)));
        return;
      }
      ws.close(1003, 'Felaktigt meddelande');
    });
  }

  // Livstecken: stäng förbindelser som inte svarat på förra pingen.
  const ping = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.get(ws)) {
        ws.terminate();
        continue;
      }
      alive.set(ws, false);
      ws.ping();
    }
  }, config.pingMs ?? 20_000);
  const tick = setInterval(() => tables.tick(), config.tickMs ?? 500);
  const sweep = setInterval(() => {
    tables.sweep();
    warnClosing();
    for (const lim of [creates, unknown, quick, connects, allCreates]) lim.prune();
  }, config.sweepMs ?? 60_000);

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(config.port, config.hostname, () => {
      const port = (server.address() as AddressInfo).port;
      log(`bordstjänsten lyssnar på ${config.hostname}:${port}${config.path}`);
      resolve({
        port,
        tables,
        dropConnections: () => {
          for (const ws of wss.clients) ws.terminate();
        },
        close: () =>
          new Promise<void>((done) => {
            clearInterval(ping);
            clearInterval(tick);
            clearInterval(sweep);
            tables.dispose();
            for (const ws of wss.clients) ws.terminate();
            wss.close();
            server.close(() => done());
          }),
      });
    });
  });
}
