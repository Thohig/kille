import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { PlayerView } from '../src/engine/types';
import { getGame } from '../src/games';
import { GameClient } from '../src/net/client';
import { DISCONNECT_GRACE_MS, HOST_AWAY_MS, QUICK_WAIT_MS } from '../src/net/host';
import { cardsVisibleIn } from '../src/net/testHelpers';
import { createTable, openTable, parseListing, quickPlay, serviceUrl, type SocketLike, type TableStatus } from '../src/net/ws';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { BUSY, CLOSING_WARNING_MS, DEFAULT_LIMITS, ipKey, netKey, startServer, type Limits, type RunningServer } from './app';
import { FileStorage } from './fileStorage';

const ORIGIN = 'http://test.local';
const socketWith = (origin: string) => (url: string) => new WebSocket(url, { origin }) as unknown as SocketLike;
const createSocket = socketWith(ORIGIN);
/** En förbindelse som kommer via Caddy från en viss adress. */
const from = (ip: string) => (url: string) => new WebSocket(url, { origin: ORIGIN, headers: { 'x-forwarded-for': ip } }) as unknown as SocketLike;

function fakeClock() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

let running: RunningServer | null = null;
const cleanups: (() => void)[] = [];
afterEach(async () => {
  cleanups.splice(0).forEach((f) => f());
  await running?.close();
  running = null;
});

async function start(opts: { limits?: Partial<Limits>; maxTables?: number; now?: () => number; port?: number; storage?: FileStorage; sweepMs?: number } = {}) {
  running = await startServer({
    port: opts.port ?? 0,
    storage: opts.storage,
    hostname: '127.0.0.1',
    path: '/kille',
    origins: [ORIGIN],
    maxTables: opts.maxTables ?? 10,
    emptyMs: 600_000,
    maxAgeMs: 43_200_000,
    botDelay: 0,
    now: opts.now,
    // Testerna kommer alla från 127.0.0.1, så platsgränsen per IP höjs om testet inte gäller den.
    limits: { ...DEFAULT_LIMITS, seatsPerIp: 10, ...opts.limits },
    tickMs: 10,
    sweepMs: opts.sweepMs,
  });
  return { url: `ws://127.0.0.1:${running.port}/kille`, http: `http://127.0.0.1:${running.port}/kille`, server: running };
}

async function waitFor(check: () => boolean, ms = 5000): Promise<void> {
  const until = Date.now() + ms;
  while (!check()) {
    if (Date.now() > until) throw new Error('Tiden tog slut');
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** En spelare vid bordet: förbindelse, klient och senaste status. */
function join(url: string, code: string, name: string, token?: string) {
  const conn = openTable(url, code, { createSocket, retryMs: [20, 50], giveUpMs: 200 });
  let saved = token;
  const client = new GameClient<PlayerView>(conn.link, (t) => (saved = t));
  const statuses: TableStatus[] = [];
  conn.onStatus((s) => {
    statuses.push(s);
    if (s === 'ansluten') client.hello(name, saved);
  });
  cleanups.push(() => client.close());
  return { conn, client, statuses, token: () => saved };
}

/** Rå förbindelse för att prova felaktiga meddelanden. */
function raw(url: string, origin = ORIGIN) {
  const ws = new WebSocket(url, { origin });
  ws.on('error', () => {});
  const closed = new Promise<number>((r) => ws.on('close', (code) => r(code)));
  const opened = new Promise<void>((r, j) => {
    ws.on('open', () => r());
    ws.on('error', j);
  });
  cleanups.push(() => ws.terminate());
  return { ws, closed, opened };
}

describe('bordstjänsten', () => {
  it('spelar ett helt parti med två människor och en bot', async () => {
    const { url, server } = await start();
    const { code, token } = await createTable(url, { name: 'Anna', game: 'enkortskille', settings: { turnSeconds: 0, takeover: true } }, { createSocket });
    const anna = join(url, code, 'Anna', token);
    await waitFor(() => anna.client.seat.value !== null);
    const bo = join(url, code, 'Bo');
    // Bos välkomstmeddelande kan komma efter lobbyn som Anna får.
    await waitFor(() => (anna.client.lobby.value?.seats.length ?? 0) === 2 && bo.client.seat.value !== null);
    expect(bo.client.seat.value).toBe('s2');

    anna.client.command({ type: 'addBot' });
    bo.client.command({ type: 'start' });
    await waitFor(() => !!bo.client.error.value);
    expect(bo.client.error.value).toBe('Bara värden kan göra det.');
    anna.client.command({ type: 'start' });
    await waitFor(() => anna.client.view.value !== null && bo.client.view.value !== null);

    // Ingen ser någon annans dolda kort.
    const host = server.tables.get(code)!.host;
    const hands = (host.state as { round: { hands: Record<string, { id: number } | null> } }).round.hands;
    // Boten kan redan ha spelat, och då kan ett kort ha visats öppet för alla (Kille, Gök).
    const seesHidden = (view: PlayerView, id: number | undefined) =>
      view.phase === 'playing' && !Object.values(view.publicKnown).some((c) => c.id === id) && cardsVisibleIn(view).includes(id!);
    expect(seesHidden(bo.client.view.value!, hands.s1?.id)).toBe(false);
    expect(seesHidden(anna.client.view.value!, hands.s2?.id)).toBe(false);

    // Båda människorna spelar som botar och går vidare mellan rundorna.
    const def = getGame('enkortskille');
    for (const p of [anna, bo]) {
      p.client.view.subscribe((v) => {
        if (!v) return;
        if (v.phase === 'roundOver') p.client.command({ type: 'nextRound' });
        else if (v.phase === 'playing' && v.currentPlayer === v.you) p.client.act(def.bot(v as never, 'berakande') as never);
      });
    }
    await waitFor(() => anna.client.view.value?.phase === 'gameOver', 15_000);
    expect(host.phase()).toBe('gameOver');
  });

  it('partiet fortsätter när värden stänger fliken, och värdskapet flyttar', async () => {
    const clock = fakeClock();
    const { url, server } = await start({ now: clock.now });
    const { code, token } = await createTable(url, { name: 'Anna', game: 'enkortskille', settings: { turnSeconds: 0, takeover: true } }, { createSocket });
    const anna = join(url, code, 'Anna', token);
    await waitFor(() => anna.client.seat.value !== null);
    const bo = join(url, code, 'Bo');
    await waitFor(() => bo.client.seat.value !== null);
    anna.client.command({ type: 'start' });
    await waitFor(() => bo.client.view.value !== null);

    anna.client.close();
    await waitFor(() => bo.client.lobby.value?.seats[0].connected === false);
    const host = server.tables.get(code)!.host;
    const seq = bo.client.seq.value;
    // Klockan går en sekund i taget, så att tjänstens tick hinner se avbrottet.
    const step = () => (clock.advance(1000), true);
    await waitFor(() => step() && bo.client.lobby.value?.seats[1].isHost === true);
    expect(clock.now() - 1_000_000).toBeGreaterThanOrEqual(Math.max(DISCONNECT_GRACE_MS, HOST_AWAY_MS));
    // AI:n spelar åt Anna när det blir hennes tur.
    if (host.def.current(host.state) === 's2') bo.client.act({ type: 'keep' });
    await waitFor(() => step() && bo.client.seq.value > seq);
    expect(host.seats[0]).toMatchObject({ isHost: false });

    // Anna kommer tillbaka med sin token: platsen, inte värdskapet.
    const back = join(url, code, 'Anna', token);
    await waitFor(() => back.client.seat.value === 's1');
    expect(back.client.lobby.value?.seats[0].isHost).toBe(false);
  });

  it('återansluter själv efter ett avbrott', async () => {
    const { url, server } = await start();
    const { code, token } = await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    const anna = join(url, code, 'Anna', token);
    await waitFor(() => anna.client.seat.value !== null);
    server.dropConnections();
    await waitFor(() => anna.statuses.includes('tappad'));
    await waitFor(() => anna.statuses.filter((s) => s === 'ansluten').length === 2);
    await waitFor(() => server.tables.get(code)!.host.lobby().seats[0].connected);
    expect(anna.client.seat.value).toBe('s1');
    expect(server.tables.get(code)!.host.seats).toHaveLength(1);
  });

  it('varnar 10 minuter innan ett gammalt bord stängs, också den som ansluter sent', async () => {
    const clock = fakeClock();
    const { url } = await start({ now: clock.now, sweepMs: 10 });
    const { code, token } = await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    const anna = join(url, code, 'Anna', token);
    await waitFor(() => anna.client.seat.value !== null);
    await new Promise((r) => setTimeout(r, 30));
    expect(anna.client.closing.value).toBeNull();

    clock.advance(43_200_000 - CLOSING_WARNING_MS);
    await waitFor(() => anna.client.closing.value !== null);
    expect(anna.client.closing.value!.maxAgeHours).toBe(12);
    const msLeft = anna.client.closing.value!.closesAt - Date.now();
    expect(msLeft).toBeGreaterThan(CLOSING_WARNING_MS - 1000);
    expect(msLeft).toBeLessThanOrEqual(CLOSING_WARNING_MS);

    clock.advance(4 * 60_000);
    const bo = join(url, code, 'Bo');
    await waitFor(() => bo.client.closing.value !== null);
    expect(bo.client.closing.value!.closesAt - Date.now()).toBeLessThanOrEqual(6 * 60_000);

    clock.advance(6 * 60_000);
    await waitFor(() => anna.statuses.includes('saknas') || anna.client.error.value !== null);
    expect(anna.client.error.value).toBe('Bordet har funnits i 12 timmar och har stängts.');
  });

  it('säger till när bordet inte finns', async () => {
    const { url } = await start();
    const p = join(url, 'ABCDEF', 'Anna');
    await waitFor(() => p.statuses.includes('saknas'));
  });

  it('säger till när servern inte svarar', async () => {
    const { url, server } = await start();
    const { code, token } = await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    const anna = join(url, code, 'Anna', token);
    await waitFor(() => anna.client.seat.value !== null);
    await server.close();
    running = null;
    await waitFor(() => anna.statuses.includes('server-borta'));
  });

  it('avvisar andra webbplatser', async () => {
    const { url } = await start();
    await expect(createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket: socketWith('https://evil.example') })).rejects.toThrow('Servern svarar inte.');
    const r = raw(url, 'https://evil.example');
    await expect(r.opened).rejects.toThrow(/403/);
  });

  it('visar hälsan och tillåter bara egen origin', async () => {
    const { http } = await start();
    const ok = await fetch(`${http}/halsa`, { headers: { origin: ORIGIN } });
    expect(await ok.json()).toEqual({ ok: true, bord: 0, max: 10 });
    expect(ok.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    const other = await fetch(`${http}/halsa`, { headers: { origin: 'https://evil.example' } });
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('överlever en trasig adress i förfrågan', async () => {
    const { server } = await start();
    const raw = (line: string) =>
      new Promise<string>((resolve) => {
        const sock = net.connect(server.port, '127.0.0.1', () => sock.write(`${line}\r\nHost: x\r\nConnection: close\r\n\r\n`));
        let out = '';
        sock.on('data', (d) => (out += d));
        sock.on('close', () => resolve(out));
        sock.on('error', () => resolve(out));
      });
    expect(await raw('GET //kille:99999/halsa HTTP/1.1')).toMatch(/^HTTP\/1\.1 400/);
    expect(await raw('GET // HTTP/1.1')).toMatch(/^HTTP\/1\.1 400/);
    // Tjänsten lever kvar.
    const ok = await fetch(`http://127.0.0.1:${server.port}/kille/halsa`, { headers: { origin: ORIGIN } });
    expect(ok.status).toBe(200);
  });

  it('visar serverns nej när bordet är fullt i stället för att verka borta', async () => {
    const { url } = await start({ limits: { perTable: 1 } });
    const t = await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    const first = join(url, t.code, 'Anna', t.token);
    await waitFor(() => first.client.seat.value !== null);
    const second = join(url, t.code, 'Bo');
    await waitFor(() => second.statuses.includes('nekad'));
    expect(second.conn.refusal()).toBe('Bordet är fullt.');
    expect(second.statuses).not.toContain('server-borta');
    // När platsen blir ledig kommer den in.
    first.client.close();
    first.conn.close();
    await waitFor(() => second.statuses.at(-1) === 'ansluten', 8000);
    expect(second.conn.refusal()).toBeNull();
  });

  it('säger till när servern är full', async () => {
    const { url } = await start({ maxTables: 1 });
    await createTable(url, { name: 'A', game: 'enkortskille' }, { createSocket });
    await expect(createTable(url, { name: 'B', game: 'enkortskille' }, { createSocket })).rejects.toThrow(/Servern är full/);
  });

  it('stänger förbindelser med felaktiga, för stora eller för många meddelanden', async () => {
    const { url } = await start({ limits: { msgsPerSec: 5 } });
    const bad = raw(url);
    await bad.opened;
    bad.ws.send('inte json');
    expect(await bad.closed).toBe(1003);

    const big = raw(url);
    await big.opened;
    big.ws.send(JSON.stringify({ t: 'bord', code: 'x'.repeat(5000) }));
    expect(await big.closed).toBe(1009);

    const { code } = await createTable(url, { name: 'A', game: 'enkortskille' }, { createSocket });
    const spam = raw(url);
    await spam.opened;
    spam.ws.send(JSON.stringify({ t: 'bord', code }));
    for (let i = 0; i < 10; i++) spam.ws.send(JSON.stringify({ t: 'takeBack' }));
    expect(await spam.closed).toBe(1008);
  });

  it('har en gräns för förbindelser per IP', async () => {
    const { url } = await start({ limits: { perIp: 2 } });
    const a = raw(url);
    const b = raw(url);
    await Promise.all([a.opened, b.opened]);
    const c = raw(url);
    await expect(c.opened).rejects.toThrow(/429/);
  });

  it('har en gräns för öppna bord per IP; privata bord påverkas inte', async () => {
    const { url, server } = await start({ limits: { openPerIp: 2 } });
    const req = { name: 'Anna', game: 'enkortskille' as const, open: true };
    const a = await createTable(url, req, { createSocket });
    await createTable(url, req, { createSocket });
    await expect(createTable(url, req, { createSocket })).rejects.toThrow('Du har redan 2 öppna bord. Skapa ett privat bord i stället.');
    await createTable(url, { ...req, open: false }, { createSocket });
    // Ett stängt öppet bord ger plats för ett nytt.
    server.tables.close(server.tables.get(a.code)!, 'tom');
    await createTable(url, req, { createSocket });
    expect(server.tables.all().filter((t) => t.host.open)).toHaveLength(2);
  });

  it('har en gräns för bord per IP; tomma egna bord stängs för att ge plats', async () => {
    const { url, server } = await start({ limits: { tablesPerIp: 2 } });
    const req = { name: 'Anna', game: 'enkortskille' as const };
    const a = await createTable(url, req, { createSocket });
    const b = await createTable(url, req, { createSocket });
    // Ingen sitter vid a eller b, så det äldsta stängs och ett nytt får plats.
    const c = await createTable(url, req, { createSocket });
    expect(server.tables.get(a.code)).toBeUndefined();
    expect(server.tables.size).toBe(2);

    const players = [join(url, b.code, 'Anna', b.token), join(url, c.code, 'Anna', c.token)];
    await waitFor(() => server.tables.all().every((t) => server.tables.hasPlayers(t)));
    await expect(createTable(url, req, { createSocket })).rejects.toThrow('Du har redan många bord igång.');
    await expect(quickPlay(url, 'enkortskille', { createSocket })).rejects.toThrow('Du har redan många bord igång.');
    expect(server.tables.size).toBe(2);

    // När en spelare går ger det bordet plats för ett nytt.
    players[0].client.close();
    await waitFor(() => server.tables.all().filter((t) => server.tables.hasPlayers(t)).length === 1);
    await quickPlay(url, 'enkortskille', { createSocket });
    expect(server.tables.get(b.code)).toBeUndefined();
    expect(server.tables.all().filter((t) => t.host.quick)).toHaveLength(1);
  });

  it('snabbspel får plats på en full server när ett eget tomt bord kan stängas', async () => {
    const { url, server } = await start({ maxTables: 1, limits: { tablesPerIp: 1 } });
    const a = await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    const b = await quickPlay(url, 'enkortskille', { createSocket });
    expect(server.tables.get(a.code)).toBeUndefined();
    expect(server.tables.get(b.code)).toBeDefined();
    expect(server.tables.size).toBe(1);
  });

  it('slutar läsa från den som skickar för mycket, även om den inte stänger', async () => {
    const { url, server } = await start({ limits: { msgsPerSec: 5 }, now: () => 1_000_000 });
    const a = await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    // En egen klient som skickar ramar direkt och aldrig svarar på stängningen.
    const socket = net.connect(server.port, '127.0.0.1');
    cleanups.push(() => socket.destroy());
    socket.on('error', () => {});
    let upgraded = false;
    let closed = false;
    socket.on('data', () => (upgraded = true));
    socket.on('close', () => (closed = true));
    const frame = (msg: unknown) => {
      const data = Buffer.from(JSON.stringify(msg));
      const head = data.length < 126 ? Buffer.from([0x81, 0x80 | data.length]) : Buffer.from([0x81, 0xfe, data.length >> 8, data.length & 255]);
      return Buffer.concat([head, Buffer.alloc(4), data]);
    };
    socket.write(
      `GET ${new URL(url).pathname} HTTP/1.1\r\nHost: x\r\nOrigin: ${ORIGIN}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`,
    );
    await waitFor(() => upgraded);
    socket.write(frame({ t: 'bord', code: a.code }));
    socket.write(frame({ t: 'hello', name: 'Anna', token: a.token }));
    const host = server.tables.get(a.code)!.host;
    for (let i = 0; i < 40; i++) socket.write(frame({ t: 'cmd', cmd: { type: 'setRules', rules: { startingLives: 1 + (i % 5) } } }));
    // Kuvertet, hello och tre kommandon ryms i gränsen på fem. Resten kastas och förbindelsen bryts.
    await waitFor(() => closed);
    expect(host.rules).toMatchObject({ startingLives: 3 });
    expect(host.lobby().seats[0].connected).toBe(false);
  });

  it('ger upp ett försök som inte får svar och försöker igen', async () => {
    // En server som tar emot förbindelser men aldrig svarar, som ett dött nät.
    let attempts = 0;
    const sockets: net.Socket[] = [];
    const silent = net.createServer((s) => {
      attempts++;
      s.on('error', () => {});
      sockets.push(s);
    });
    await new Promise<void>((r) => silent.listen(0, '127.0.0.1', r));
    const { port } = silent.address() as net.AddressInfo;
    const conn = openTable(`ws://127.0.0.1:${port}/kille`, 'ABCDEF', { createSocket, retryMs: [10, 20], giveUpMs: 100, connectMs: 40 });
    cleanups.push(() => (conn.close(), sockets.forEach((s) => s.destroy()), silent.close()));
    const statuses: TableStatus[] = [];
    conn.onStatus((s) => statuses.push(s));
    await waitFor(() => attempts >= 3 && statuses.includes('server-borta'));
    expect(statuses).toContain('tappad');
  });

  it('stänger inte egna tomma bord när det nya bordet ändå inte blir av', async () => {
    const { url, server } = await start({ limits: { tablesPerIp: 1, createsPerMin: 1 } });
    const req = { name: 'Anna', game: 'enkortskille' as const };
    const a = await createTable(url, req, { createSocket });
    await expect(createTable(url, req, { createSocket })).rejects.toThrow(BUSY);
    await expect(quickPlay(url, 'enkortskille', { createSocket })).rejects.toThrow(BUSY);
    expect(server.tables.get(a.code)).toBeDefined();
  });

  it('stänger inte egna tomma bord när det nya bordet inte går att skapa', async () => {
    const { url, server } = await start({ limits: { tablesPerIp: 1 } });
    const a = await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    await expect(createTable(url, { name: '', game: 'enkortskille' }, { createSocket })).rejects.toThrow('Skriv ditt namn.');
    expect(server.tables.get(a.code)).toBeDefined();
    // Ett giltigt bord får plats, och då stängs det tomma.
    await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    expect(server.tables.get(a.code)).toBeUndefined();
  });

  it('också när servern är full stängs egna tomma bord först när det nya bordet blir av', async () => {
    const { url, server } = await start({ limits: { tablesPerIp: 1 }, maxTables: 1 });
    const b = await createTable(url, { name: 'Bo', game: 'enkortskille' }, { createSocket });
    await expect(createTable(url, { name: '', game: 'enkortskille' }, { createSocket })).rejects.toThrow('Skriv ditt namn.');
    expect(server.tables.get(b.code)).toBeDefined();
    await createTable(url, { name: 'Bo', game: 'enkortskille' }, { createSocket });
    expect(server.tables.get(b.code)).toBeUndefined();
    expect(server.tables.size).toBe(1);
  });

  it('räknar IPv6 per /64', () => {
    expect(ipKey('1.2.3.4')).toBe('1.2.3.4');
    expect(ipKey('::ffff:1.2.3.4')).toBe('1.2.3.4');
    expect(ipKey('2a01:4f8:c17:1234:abcd::1')).toBe('2a01:4f8:c17:1234::/64');
    expect(ipKey('2a01:4f8:c17:1234:ffff:ffff:ffff:ffff')).toBe('2a01:4f8:c17:1234::/64');
    expect(ipKey('2a01:4f8::1')).toBe('2a01:4f8:0:0::/64');
    expect(ipKey('[2A01:04F8:0C17:1234::9]')).toBe('2a01:4f8:c17:1234::/64');
    expect(ipKey('::1')).toBe('0:0:0:0::/64');
  });

  it('räknar IPv6-nät per /48', () => {
    expect(netKey(ipKey('2a01:4f8:c17:1234::1'))).toBe('2a01:4f8:c17::/48');
    expect(netKey(ipKey('2a01:4f8::1'))).toBe('2a01:4f8:0::/48');
    expect(netKey(ipKey('1.2.3.4'))).toBeNull();
  });

  it('gränserna gäller också per /48, med netFactor', async () => {
    const { url } = await start({ limits: { openPerIp: 1, netFactor: 2 } });
    const req = { name: 'Anna', game: 'enkortskille' as const, open: true };
    await createTable(url, req, { createSocket: from('2001:db8:1:1::1') });
    await expect(createTable(url, req, { createSocket: from('2001:db8:1:1::2') })).rejects.toThrow('Du har redan 1 öppna bord.');
    // Ett annat /64 i samma /48 får ett till, men sedan är nätets gräns (1 × 2) nådd.
    await createTable(url, req, { createSocket: from('2001:db8:1:2::1') });
    await expect(createTable(url, req, { createSocket: from('2001:db8:1:3::1') })).rejects.toThrow('Du har redan 1 öppna bord.');
    // Ett annat /48 påverkas inte.
    await createTable(url, req, { createSocket: from('2001:db8:2:1::1') });
  });

  it('har ett tak för nya bord i hela tjänsten', async () => {
    const { url } = await start({ limits: { createsPerMin: 2 } });
    const req = { name: 'Anna', game: 'enkortskille' as const };
    await createTable(url, req, { createSocket: from('192.0.2.1') });
    await createTable(url, req, { createSocket: from('192.0.2.2') });
    await expect(createTable(url, req, { createSocket: from('192.0.2.3') })).rejects.toThrow(BUSY);
    await expect(quickPlay(url, 'enkortskille', { createSocket: from('192.0.2.4') })).rejects.toThrow(BUSY);
  });

  it('stänger förbindelser som inte ber om något i tid', async () => {
    const { url } = await start({ limits: { handshakeMs: 50 } });
    const idle = raw(url);
    await idle.opened;
    expect(await idle.closed).toBe(1008);
    // Den som har anslutit till ett bord får vara kvar.
    const { code, token } = await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    const anna = join(url, code, 'Anna', token);
    await waitFor(() => anna.client.seat.value !== null);
    await new Promise((r) => setTimeout(r, 100));
    expect(anna.statuses.filter((s) => s === 'ansluten')).toHaveLength(1);
  });

  it('har ett tak för förbindelser i hela tjänsten', async () => {
    const { url } = await start({ limits: { maxConnections: 2 } });
    const a = raw(url);
    const b = raw(url);
    await Promise.all([a.opened, b.opened]);
    await expect(raw(url).opened).rejects.toThrow(/503/);
  });

  it('har en gräns för nya förbindelser per IP och minut', async () => {
    const { url } = await start({ limits: { connectsPerMin: 2 } });
    for (let i = 0; i < 2; i++) {
      const r = raw(url);
      await r.opened;
      r.ws.close();
      await r.closed;
    }
    await expect(raw(url).opened).rejects.toThrow(/429/);
  });

  it('vid öppna bord får en IP högst seatsPerIp platser; privata bord påverkas inte', async () => {
    const { url } = await start({ limits: { seatsPerIp: 2 } });
    const open = await createTable(url, { name: '', game: 'hjarter', open: true }, { createSocket });
    const host = join(url, open.code, 'X', open.token);
    const second = join(url, open.code, 'X');
    await waitFor(() => host.client.seat.value !== null && second.client.seat.value !== null);
    const third = join(url, open.code, 'X');
    await waitFor(() => !!third.client.error.value);
    expect(third.client.error.value).toBe('Du har redan 2 platser vid bordet. Du tittar på.');
    expect(third.client.seat.value).toBeNull();
    // Från en annan adress går det bra.
    const other = openTable(url, open.code, { createSocket: from('192.0.2.9'), retryMs: [20, 50] });
    const otherClient = new GameClient<PlayerView>(other.link, () => {});
    cleanups.push(() => otherClient.close());
    other.onStatus((st) => st === 'ansluten' && otherClient.hello('Y'));
    await waitFor(() => otherClient.seat.value !== null);

    const priv = await createTable(url, { name: 'Anna', game: 'hjarter' }, { createSocket });
    const players = [join(url, priv.code, 'Anna', priv.token), join(url, priv.code, 'Bo'), join(url, priv.code, 'Cia')];
    await waitFor(() => players.every((p) => p.client.seat.value !== null));
  });

  it('snabbspel ger inte en IP fler platser vid samma bord än seatsPerIp', async () => {
    const { url } = await start({ limits: { seatsPerIp: 1 } });
    const a = await quickPlay(url, 'enkortskille', { createSocket });
    const b = await quickPlay(url, 'enkortskille', { createSocket });
    expect(b.code).not.toBe(a.code);
    const c = await quickPlay(url, 'enkortskille', { createSocket: from('192.0.2.5') });
    expect(c.code).toBe(a.code);
  });

  it('gör det dyrt att gissa bordskoder', async () => {
    const { url } = await start({ limits: { unknownPerMin: 2 } });
    for (let i = 0; i < 2; i++) {
      const p = join(url, `GISS${i}A`, 'X');
      await waitFor(() => p.statuses.includes('saknas'));
    }
    const r = raw(url);
    await r.opened;
    const reply = new Promise<string>((res) => r.ws.on('message', (d) => res(d.toString())));
    r.ws.send(JSON.stringify({ t: 'bord', code: 'GISS9A' }));
    expect(JSON.parse(await reply)).toEqual({ t: 'fel', message: 'För många försök. Vänta en stund.' });
  });

  it('partiet överlever en omstart av tjänsten', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kille-omstart-'));
    cleanups.push(() => fs.rmSync(dir, { recursive: true, force: true }));
    const first = await start({ storage: new FileStorage(dir, 20) });
    const { code, token } = await createTable(first.url, { name: 'Anna', game: 'enkortskille', settings: { turnSeconds: 0, takeover: false } }, { createSocket });
    const anna = join(first.url, code, 'Anna', token);
    await waitFor(() => anna.client.seat.value !== null);
    anna.client.command({ type: 'addBot' });
    anna.client.command({ type: 'start' });
    await waitFor(() => anna.client.view.value !== null);
    const state = structuredClone(first.server.tables.get(code)!.host.state);

    const port = first.server.port;
    await first.server.close();
    running = null;
    await waitFor(() => anna.statuses.includes('tappad'));

    const second = await start({ port, storage: new FileStorage(dir, 20) });
    expect(second.server.tables.get(code)!.host.state).toEqual(state);
    await waitFor(() => anna.statuses.filter((s) => s === 'ansluten').length === 2);
    await waitFor(() => second.server.tables.get(code)!.host.lobby().seats[0].connected);
    expect(anna.client.seat.value).toBe('s1');
    expect(anna.client.lobby.value?.seats[0].isHost).toBe(true);
  });

  it('missar inte ansluten om lyssnaren kopplas in sent', async () => {
    const { url } = await start();
    const { code } = await createTable(url, { name: 'Anna', game: 'enkortskille' }, { createSocket });
    const conn = openTable(url, code, { createSocket });
    cleanups.push(() => conn.close());
    await new Promise((r) => setTimeout(r, 200));
    const seen: TableStatus[] = [];
    conn.onStatus((s) => seen.push(s));
    expect(seen).toEqual(['ansluten']);
  });
});

describe('listan över öppna bord', () => {
  it('visar öppna bord för tillåten origin, räknas om högst en gång per sekund', async () => {
    const clock = fakeClock();
    const { url, http } = await start({ now: clock.now });
    const a = await createTable(url, { name: 'Anna', game: 'hjarter', open: true }, { createSocket });
    await createTable(url, { name: 'Bo', game: 'enkortskille' }, { createSocket });
    const anna = join(url, a.code, 'Anna', a.token);
    await waitFor(() => anna.statuses.includes('ansluten') && !!anna.client.lobby.value);

    const get = () => fetch(`${http}/lista`, { headers: { Origin: ORIGIN } });
    const res = await get();
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(res.headers.get('cache-control')).toBe('max-age=2');
    const list = await res.json();
    expect(list).toEqual({
      lobby: [{ code: a.code, name: expect.any(String), game: 'hjarter', players: 1, max: 4, turnSeconds: 30, quick: false, customRules: false }],
      pagar: [],
      antal: {},
    });
    // Bordets namn är en slumpad ort och kan innehålla vad som helst ("Borås").
    expect(JSON.stringify(list, (k, v) => (k === 'name' ? undefined : v))).not.toMatch(/Anna|Bo|token/);

    // Ett nytt öppet bord syns först när sekunden har gått.
    const c = await createTable(url, { name: 'Cia', game: 'enkortskille', open: true }, { createSocket });
    const cia = join(url, c.code, 'Cia', c.token);
    await waitFor(() => !!cia.client.lobby.value);
    expect((await (await get()).json()).lobby).toHaveLength(1);
    clock.advance(1000);
    expect((await (await get()).json()).lobby).toHaveLength(2);

    const other = await fetch(`${http}/lista`, { headers: { Origin: 'https://example.com' } });
    expect(other.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('vid öppna bord får alla ett slumpat namn i stället för sitt eget', async () => {
    const { url } = await start();
    const t = await createTable(url, { name: 'Anna Andersson', game: 'enkortskille', open: true }, { createSocket });
    const anna = join(url, t.code, 'Anna Andersson', t.token);
    const bo = join(url, t.code, 'Bo med fult namn');
    await waitFor(() => (bo.client.lobby.value?.seats.length ?? 0) === 2 && (anna.client.lobby.value?.seats.length ?? 0) === 2);
    const names = bo.client.lobby.value!.seats.map((s) => s.name);
    expect(names.join()).not.toMatch(/Anna Andersson|Bo med fult namn/);
    expect(new Set(names).size).toBe(2);
    expect(anna.client.lobby.value!.open).toBe(true);
  });

  it('serviceUrl och parseListing', () => {
    expect(serviceUrl('wss://x.sslip.io/kille', '/lista')).toBe('https://x.sslip.io/kille/lista');
    expect(serviceUrl('ws://localhost:8787/kille/', '/halsa')).toBe('http://localhost:8787/kille/halsa');
    expect(parseListing(null)).toBeNull();
    expect(parseListing({ lobby: 'x', pagar: [] })).toBeNull();
    expect(
      parseListing({
        lobby: [
          { code: 'ABC123', game: 'enkortskille', players: 2, max: 10, turnSeconds: 30, customRules: true, extra: 1 },
          { code: '<script>', game: 'enkortskille', players: 1, max: 10, turnSeconds: 30 },
          { code: 'ABC124', game: 'poker', players: 1, max: 10, turnSeconds: 30 },
        ],
        pagar: [
          { code: 'XYZ789', name: 'Gränna', game: 'hjarter', players: 4, humans: 2 },
          { code: 'XYZ780', game: 'hjarter', players: -1, humans: 0 },
          { code: 'XYZ781', name: '<b>Kivik</b>', game: 'hjarter', players: 4, humans: 1 },
        ],
        antal: { hjarter: 1, poker: 3, gnav: 'många' },
      }),
    ).toEqual({
      lobby: [{ code: 'ABC123', game: 'enkortskille', players: 2, max: 10, turnSeconds: 30, quick: false, customRules: true }],
      pagar: [
        { code: 'XYZ789', name: 'Gränna', game: 'hjarter', players: 4, humans: 2 },
        { code: 'XYZ781', game: 'hjarter', players: 4, humans: 1 },
      ],
      antal: { hjarter: 1 },
    });
  });
});

describe('snabbspel', () => {
  it('tre spelare hamnar vid samma bord, ser nedräkningen och spelar med botar', async () => {
    const clock = fakeClock();
    const { url, server } = await start({ now: clock.now });
    const seats = await Promise.all([0, 1, 2].map(() => quickPlay(url, 'enkortskille', { createSocket })));
    expect(new Set(seats.map((s) => s.code)).size).toBe(1);
    const players = seats.map((s, i) => join(url, s.code, `Spelare ${i}`, s.token));
    await waitFor(() => players.every((p) => p.client.lobby.value?.seats.length === 3 && p.client.seat.value !== null));
    await waitFor(() => (players[0].client.lobby.value?.startsInMs ?? 0) > 0);
    expect(players[0].client.lobby.value).toMatchObject({ quick: true, open: true, maxSeats: 5, started: false });
    expect(server.tables.listing().lobby).toMatchObject([{ code: seats[0].code, quick: true, players: 3, max: 5 }]);

    clock.advance(QUICK_WAIT_MS);
    await waitFor(() => players.every((p) => p.client.lobby.value?.started === true));
    expect(players[0].client.lobby.value!.seats.map((s) => s.kind)).toEqual(['human', 'human', 'human', 'bot', 'bot']);
    expect(server.tables.listing().pagar).toMatchObject([{ code: seats[0].code, players: 5, humans: 3 }]);
  });

  it('har en gräns per IP och avvisar okända spel', async () => {
    const { url } = await start({ limits: { quickPerHour: 1 } });
    await expect(quickPlay(url, 'poker' as never, { createSocket })).rejects.toThrow('Okänt spel.');
    await expect(quickPlay(url, 'enkortskille', { createSocket })).rejects.toThrow('Du har startat många snabbspel. Vänta en stund.');
  });
});

