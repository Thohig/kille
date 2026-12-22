import { describe, expect, it } from 'vitest';
import type { GameState, PlayerView } from '../engine/types';
import { GameClient } from './client';
import { AUTO_NEXT_ROUND_MS, CLAIM_MS, cleanName, DISCONNECT_GRACE_MS, GameHost, HOST_AWAY_MS, LOBBY_AWAY_MS, MAX_SEATS, QUICK_SIZE, QUICK_WAIT_MS } from './host';
import { createLocalLink } from './local';
import type { HostCommand, HostMsg } from './protocol';
import { sanitizeRules } from './sanitize';
import { cardsVisibleIn } from './testHelpers';

const tick = () => new Promise((r) => setTimeout(r, 0));

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

function connect(host: GameHost, seatId?: string) {
  const { host: h, client } = createLocalLink();
  const inbox: HostMsg[] = [];
  client.onMessage((m) => inbox.push(m));
  host.attach(h, seatId);
  const lastView = () => {
    const m = [...inbox].reverse().find((x) => x.t === 'view');
    return m?.t === 'view' ? (m.view as PlayerView) : undefined;
  };
  return { client, inbox, lastView };
}

const st = (h: GameHost) => h.state as GameState;

function fakeClock() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

describe('värden', () => {
  it('skickar bara spelarens egen vy och avvisar otillåtna drag', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    const a = host.addHuman('Anna', true);
    const b = host.addHuman('Bo');
    const ca = connect(host, a.id);
    const cb = connect(host, b.id);
    host.start('test');
    await tick();
    const va = ca.lastView()!;
    expect(va.yourCard).toEqual(st(host).round.hands[a.id]);
    expect(cardsVisibleIn(va)).not.toContain(st(host).round.hands[b.id]!.id);
    expect(cb.lastView()).toBeDefined();
    const notMyTurn = st(host).round.order[1];
    const c = notMyTurn === a.id ? ca : cb;
    c.client.send({ t: 'act', action: { type: 'keep' } });
    await tick();
    expect(c.inbox.some((m) => m.t === 'error')).toBe(true);
  });

  it('botar spelar klart ett parti av sig själva', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    host.addBot('forsiktig');
    host.addBot('slumpartad');
    host.addBot('berakande');
    host.start(5);
    for (let i = 0; i < 3000 && host.phase() !== 'gameOver'; i++) {
      await tick();
      if (host.phase() === 'roundOver') host.nextRound();
    }
    expect(host.phase()).toBe('gameOver');
    host.dispose();
  });

  it('kan köra Hjärter med botar', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    host.setGame('hjarter');
    for (let i = 0; i < 4; i++) host.addBot();
    host.start(3);
    for (let i = 0; i < 5000 && host.phase() !== 'gameOver'; i++) {
      await tick();
      if (host.phase() === 'roundOver') host.nextRound();
    }
    expect(host.phase()).toBe('gameOver');
    host.dispose();
  });

  it('nya spelare får plats via hello och kan återansluta med token', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    host.addHuman('Värd', true);
    const first = connect(host);
    first.client.send({ t: 'hello', name: 'Cia' });
    await tick();
    const welcome = first.inbox.find((m) => m.t === 'welcome');
    if (welcome?.t !== 'welcome') throw new Error();
    expect(welcome.seat).toBe('s2');
    host.start(1);
    first.client.close();
    await tick();
    expect(host.lobby().seats[1].connected).toBe(false);

    const again = connect(host);
    again.client.send({ t: 'hello', name: 'Cia', token: welcome.token! });
    await tick();
    const w2 = again.inbox.find((m) => m.t === 'welcome');
    expect(w2?.t === 'welcome' && w2.seat).toBe('s2');
    expect(again.lastView()).toBeDefined();

    const late = connect(host);
    late.client.send({ t: 'hello', name: 'Sen' });
    await tick();
    const w3 = late.inbox.find((m) => m.t === 'welcome');
    expect(w3?.t === 'welcome' && w3.seat).toBe(null);
    expect(late.lastView()?.yourCard).toBe(null);
  });

  it('en flik som haft platsen får den tillbaka fast den gamla förbindelsen inte märkts som bruten', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    host.addHuman('Värd', true);
    const first = connect(host);
    first.client.send({ t: 'hello', name: 'Cia' });
    await tick();
    const welcome = first.inbox.find((m) => m.t === 'welcome');
    if (welcome?.t !== 'welcome') throw new Error();
    host.start(1);
    // Den gamla förbindelsen är kvar (halvöppen) när fliken ansluter igen.
    const again = connect(host);
    again.client.send({ t: 'hello', name: 'Cia', token: welcome.token!, resume: true });
    await tick();
    const w2 = again.inbox.find((m) => m.t === 'welcome');
    expect(w2?.t === 'welcome' && w2.seat).toBe(welcome.seat);
    expect(again.inbox.some((m) => m.t === 'error')).toBe(false);
    // Utan resume blir samma token från en annan flik som vanligt ingen återanslutning.
    const other = connect(host);
    other.client.send({ t: 'hello', name: 'Cia', token: welcome.token! });
    await tick();
    const w3 = other.inbox.find((m) => m.t === 'welcome');
    expect(w3?.t === 'welcome' && w3.seat).toBe(null);
  });

  it('klienten säger resume bara med en token den själv fått, inte en kopierad fliks', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    host.addHuman('Värd', true);
    const sent: unknown[] = [];
    const link = (send: (m: never) => void) => ({ send: (m: never) => (sent.push(m), send(m)) });
    const a = connect(host);
    const clientA = new GameClient({ ...a.client, ...link(a.client.send) } as never);
    clientA.hello('Cia');
    await tick();
    const token = (a.inbox.find((m) => m.t === 'welcome') as { token: string }).token;
    // En kopierad flik har samma token i sessionStorage men har inte fått platsen själv.
    const b = connect(host);
    const clientB = new GameClient({ ...b.client, ...link(b.client.send) } as never);
    clientB.hello('Cia', token);
    await tick();
    expect(sent.at(-1)).toEqual({ t: 'hello', name: 'Cia', token });
    expect(clientB.seat.value).not.toBe(clientA.seat.value);
    // Samma flik som ansluter igen säger resume.
    clientA.hello('Cia', token);
    expect(sent.at(-1)).toEqual({ t: 'hello', name: 'Cia', token, resume: true });
  });

  it('sparar och återställer partiet', () => {
    const storage = memoryStorage();
    const host = new GameHost({ storageKey: 'k', storage, botDelay: 0, manualClock: true });
    host.setGame('hjarter');
    host.addHuman('Anna', true);
    for (let i = 0; i < 3; i++) host.addBot();
    host.setSettings({ turnSeconds: 30 });
    host.start(9);
    const restored = GameHost.restore({ storageKey: 'k', storage, botDelay: 0, manualClock: true })!;
    expect(restored.state).toEqual(host.state);
    expect(restored.seats).toEqual(host.seats);
    expect(restored.game).toBe('hjarter');
    expect(restored.settings.turnSeconds).toBe(30);
    host.dispose();
    restored.dispose();
  });
});

describe('timer och AI-övertagande', () => {
  function setup(turnSeconds: number) {
    const clock = fakeClock();
    const host = new GameHost({ botDelay: 500, manualClock: true, now: clock.now });
    const a = host.addHuman('Anna', true);
    const b = host.addHuman('Bo');
    const ca = connect(host, a.id);
    const cb = connect(host, b.id);
    host.setSettings({ turnSeconds });
    host.start(1);
    return { host, clock, a, b, ca, cb };
  }

  it('gör ett automatiskt drag när tiden går ut', async () => {
    const { host, clock } = setup(15);
    const who = host.def.current(host.state)!;
    expect(host.clock().turn).toMatchObject({ seat: who, msLeft: 15_000, reason: 'timer' });
    clock.advance(14_000);
    host.tick();
    expect(host.def.current(host.state)).toBe(who);
    clock.advance(1_000);
    host.tick();
    expect(host.def.current(host.state)).not.toBe(who);
    expect(host.seats.find((s) => s.id === who)!.timeouts).toBe(1);
    expect(host.seats.find((s) => s.id === who)!.ai).toBe(false);
  });

  it('AI tar över efter två timeouts i rad och lämnar tillbaka vid takeBack', async () => {
    const { host, clock, a, ca } = setup(10);
    const seatA = () => host.seats.find((s) => s.id === a.id)!;
    let guard = 0;
    while (!seatA().ai && guard++ < 50) {
      if (host.phase() === 'roundOver') {
        clock.advance(AUTO_NEXT_ROUND_MS);
        host.tick();
        continue;
      }
      clock.advance(10_000);
      host.tick();
    }
    expect(seatA().ai).toBe(true);
    await tick();
    expect(ca.inbox.some((m) => m.t === 'auto')).toBe(true);
    expect(host.lobby().seats.find((s) => s.id === a.id)!.ai).toBe(true);
    host.takeBack(a.id);
    expect(seatA().ai).toBe(false);
  });

  it('eget drag nollställer timeouts', () => {
    const { host, clock } = setup(10);
    const who = host.def.current(host.state)!;
    clock.advance(10_000);
    host.tick();
    // Spela tills det är den spelarens tur igen och gör ett eget drag.
    let guard = 0;
    while (host.def.current(host.state) !== who && guard++ < 20) {
      if (host.phase() === 'roundOver') host.nextRound();
      else host.act(host.def.current(host.state)!, 'keep');
    }
    expect(host.act(who, 'keep')).toBeNull();
    expect(host.seats.find((s) => s.id === who)!.timeouts).toBe(0);
  });

  it('frånkopplad spelare får 10 s innan AI:n tar över', async () => {
    const { host, clock, ca, cb, a } = setup(0);
    const who = host.def.current(host.state)!;
    (who === a.id ? ca : cb).client.close();
    await tick();
    expect(host.clock().turn).toMatchObject({ seat: who, reason: 'disconnected' });
    clock.advance(DISCONNECT_GRACE_MS);
    host.tick();
    expect(host.seats.find((s) => s.id === who)!.ai).toBe(true);
    expect(host.def.current(host.state)).not.toBe(who);
  });

  it('att koppla ner och återansluta ger inte en ny dragtid', async () => {
    const { host, clock, a, ca, cb } = setup(15);
    const who = host.def.current(host.state)!;
    const token = host.seats.find((s) => s.id === who)!.token!;
    clock.advance(14_000);
    (who === a.id ? ca : cb).client.close();
    await tick();
    expect(host.clock().turn).toMatchObject({ seat: who, reason: 'disconnected' });
    clock.advance(2_000);
    const back = connect(host);
    back.client.send({ t: 'hello', name: 'X', token, resume: true });
    await tick();
    // Tiden har redan gått ut, så draget görs vid nästa tick i stället för om 15 s.
    expect(host.clock().turn).toMatchObject({ seat: who, reason: 'timer', msLeft: 0 });
    host.tick();
    expect(host.def.current(host.state)).not.toBe(who);
    expect(host.seats.find((s) => s.id === who)!.timeouts).toBe(1);
  });

  it('utan timer och med alla anslutna väntar värden', () => {
    const { host, clock } = setup(0);
    const who = host.def.current(host.state);
    clock.advance(600_000);
    host.tick();
    expect(host.def.current(host.state)).toBe(who);
    expect(host.clock().turn).toBeNull();
  });

  it('nästa runda startar av sig själv när timern är på', () => {
    const { host, clock } = setup(15);
    let guard = 0;
    while (host.phase() === 'playing' && guard++ < 20) host.act(host.def.current(host.state)!, 'keep');
    if (host.phase() !== 'roundOver') return; // partiet kan ha tagit slut
    expect(host.clock().nextRoundMs).toBe(AUTO_NEXT_ROUND_MS);
    clock.advance(AUTO_NEXT_ROUND_MS);
    host.tick();
    expect(host.phase()).toBe('playing');
  });
});

describe('värdkommandon', () => {
  function setup(opts: { anyoneAdvances?: boolean } = {}) {
    const host = new GameHost({ botDelay: 0, manualClock: true, ...opts });
    const a = host.addHuman('Anna', true);
    const b = host.addHuman('Bo');
    const ca = connect(host, a.id);
    const cb = connect(host, b.id);
    const cmd = (c: { client: { send: (m: never) => void } }, command: unknown) =>
      c.client.send({ t: 'cmd', cmd: command } as never);
    const lastError = (c: { inbox: HostMsg[] }) => {
      const m = [...c.inbox].reverse().find((x) => x.t === 'error');
      return m?.t === 'error' ? m.message : null;
    };
    return { host, a, b, ca, cb, cmd, lastError };
  }

  /** Spelar tills rundan eller partiet är slut. */
  function playUntil(host: GameHost, phase: 'roundOver' | 'gameOver') {
    for (let i = 0; i < 5000 && host.phase() !== phase; i++) {
      if (host.phase() === 'roundOver') host.nextRound();
      else host.act(host.def.current(host.state)!, (host.def.legal(host.state, host.def.current(host.state)!)[0] as { type: string }).type);
    }
    expect(host.phase()).toBe(phase);
  }

  it('värden styr lobbyn och startar partiet över protokollet', async () => {
    const { host, ca, cmd } = setup();
    const commands: HostCommand[] = [
      { type: 'setGame', game: 'hjarter' },
      { type: 'addBot', personality: 'forsiktig' },
      { type: 'addBot' },
      { type: 'setRules', rules: { endScore: 50, passing: false } },
      { type: 'setSettings', settings: { turnSeconds: 30, takeover: false } },
      { type: 'start' },
    ];
    for (const c of commands) cmd(ca, c);
    await tick();
    expect(host.game).toBe('hjarter');
    expect(host.seats.map((s) => s.kind)).toEqual(['human', 'human', 'bot', 'bot']);
    expect(host.rules).toMatchObject({ endScore: 50, passing: false });
    expect(host.settings).toEqual({ turnSeconds: 30, takeover: false });
    expect(host.phase()).toBe('playing');
    expect(ca.inbox.some((m) => m.t === 'error')).toBe(false);
    host.dispose();
  });

  it('andra spelare får inte ge värdkommandon', async () => {
    const { host, cb, cmd, lastError } = setup();
    for (const c of [
      { type: 'setGame', game: 'hjarter' },
      { type: 'addBot' },
      { type: 'setSettings', settings: { turnSeconds: 15 } },
      { type: 'start' },
    ]) cmd(cb, c);
    await tick();
    expect(host.game).toBe('enkortskille');
    expect(host.seats).toHaveLength(2);
    expect(host.settings.turnSeconds).toBe(0);
    expect(host.state).toBeNull();
    expect(lastError(cb)).toBe('Bara värden kan göra det.');
    host.dispose();
  });

  it('avvisar okända och felaktiga värden', () => {
    const { host, a } = setup();
    const bad: [unknown, string][] = [
      [null, 'Okänt kommando.'],
      [{ type: 'hacka' }, 'Okänt kommando.'],
      [{ type: 'setGame', game: 'poker' }, 'Okänt spel.'],
      [{ type: 'addBot', personality: 'elak' }, 'Okänd personlighet.'],
      [{ type: 'removeSeat', seat: 7 }, 'Okänd plats.'],
      [{ type: 'setSettings', settings: { turnSeconds: 7 } }, 'Ogiltiga inställningar.'],
      [{ type: 'setSettings', settings: { takeover: 'ja' } }, 'Ogiltiga inställningar.'],
      [{ type: 'setSettings', settings: { annat: 1 } }, 'Ogiltiga inställningar.'],
      [{ type: 'setRules', rules: { okand: 1 } }, 'Ogiltiga husregler.'],
      [{ type: 'setRules', rules: { startingLives: 'tre' } }, 'Ogiltiga husregler.'],
      [{ type: 'setRules', rules: { startingLives: 1e9 } }, 'Ogiltiga husregler.'],
      [{ type: 'setRules', rules: { startingLives: 2.5 } }, 'Ogiltiga husregler.'],
      [JSON.parse('{"type":"setRules","rules":{"__proto__":{"x":1},"startingLives":2}}'), 'Ogiltiga husregler.'],
      [{ type: 'setRules', rules: 'allt' }, 'Ogiltiga husregler.'],
      [{ type: 'nextRound' }, 'Rundan är inte slut.'],
      [{ type: 'restart' }, 'Partiet är inte slut.'],
    ];
    const before = JSON.stringify(host.lobby());
    for (const [c, message] of bad) expect([c, host.command(a.id, c)]).toEqual([c, message]);
    expect(JSON.stringify(host.lobby())).toBe(before);
    host.dispose();
  });

  it('fel från värden skickas som error i stället för att kastas', async () => {
    const { host, ca, cmd, lastError } = setup();
    cmd(ca, { type: 'setGame', game: 'hjarter' });
    cmd(ca, { type: 'start' });
    await tick();
    expect(host.state).toBeNull();
    expect(lastError(ca)).toMatch(/minst 4 spelare/);
    host.dispose();
  });

  it('start tar inte emot en seed från klienten', () => {
    const { host, a } = setup();
    expect(host.command(a.id, { type: 'start', seed: 'fusk' })).toBeNull();
    const other = new GameHost({ botDelay: 0, manualClock: true });
    other.addHuman('Anna', true);
    other.addHuman('Bo');
    other.start('fusk');
    expect(host.state).not.toEqual(other.state);
    host.dispose();
    other.dispose();
  });

  it('fyller högst alla platser med botar', () => {
    const { host, a } = setup();
    while (host.seats.length < MAX_SEATS) expect(host.command(a.id, { type: 'addBot' })).toBeNull();
    expect(host.command(a.id, { type: 'addBot' })).toBe('Det finns inga lediga platser.');
    expect(host.seats).toHaveLength(MAX_SEATS);
    host.dispose();
  });

  it('åskådare och botar kan inte ge kommandon', async () => {
    const { host, a, cmd } = setup();
    host.start(1);
    const watcher = connect(host);
    watcher.client.send({ t: 'hello', name: 'Titt' });
    await tick();
    cmd(watcher, { type: 'backToLobby' });
    await tick();
    expect(host.state).not.toBeNull();
    host.backToLobby();
    const bot = host.addBot();
    expect(host.command(bot.id, { type: 'start' })).toBe('Bara värden kan göra det.');
    expect(host.command('s99', { type: 'start' })).toBe('Bara värden kan göra det.');
    expect(host.command(a.id, { type: 'start' })).toBeNull();
    host.dispose();
  });

  it('utan anyoneAdvances går bara värden vidare', () => {
    const { host, a, b } = setup();
    host.start(2);
    playUntil(host, 'roundOver');
    expect(host.command(b.id, { type: 'nextRound' })).toBe('Bara värden kan göra det.');
    expect(host.command(a.id, { type: 'nextRound' })).toBeNull();
    host.dispose();
  });

  it('med anyoneAdvances får alla spelare gå vidare och spela igen, men inte mer', () => {
    const { host, b } = setup({ anyoneAdvances: true });
    host.start(2);
    playUntil(host, 'roundOver');
    expect(host.command(b.id, { type: 'nextRound' })).toBeNull();
    expect(host.phase()).toBe('playing');
    expect(host.command(b.id, { type: 'restart' })).toBe('Partiet är inte slut.');
    playUntil(host, 'gameOver');
    expect(host.command(b.id, { type: 'backToLobby' })).toBe('Bara värden kan göra det.');
    expect(host.command(b.id, { type: 'restart' })).toBeNull();
    expect(host.phase()).toBe('playing');
    host.dispose();
  });
});

describe('sanitizeRules', () => {
  const current = { lives: 3, open: false, deck: 'kille', fool: null as string | null, list: ['a'], map: { kille: 'refuse' } };

  it('släpper igenom ändringar med samma form', () => {
    expect(sanitizeRules(current, { lives: 5, fool: 'narr', list: [], map: { gok: 'stop' } })).toEqual({
      lives: 5,
      fool: 'narr',
      list: [],
      map: { gok: 'stop' },
    });
    expect(sanitizeRules(current, {})).toEqual({});
  });

  it('avvisar fel form', () => {
    expect(sanitizeRules(current, { lives: -1 })).toBeNull();
    expect(sanitizeRules(current, { open: 1 })).toBeNull();
    expect(sanitizeRules(current, { deck: 'x'.repeat(41) })).toBeNull();
    expect(sanitizeRules(current, { list: [1] })).toBeNull();
    expect(sanitizeRules(current, { list: Array(41).fill('a') })).toBeNull();
    expect(sanitizeRules(current, { map: { gok: { djup: 1 } } })).toBeNull();
    expect(sanitizeRules(current, { map: [] })).toBeNull();
    expect(sanitizeRules(current, JSON.parse('{"__proto__": {"lives": 1}}'))).toBeNull();
    expect(sanitizeRules(current, null)).toBeNull();
  });
});

describe('värdskap som flyttar och att lämna', () => {
  function setup(opts: { hostTransfer?: boolean } = { hostTransfer: true }) {
    const clock = fakeClock();
    const host = new GameHost({ botDelay: 0, manualClock: true, now: clock.now, ...opts });
    const a = host.addHuman('Anna', true);
    host.addBot();
    const b = host.addHuman('Bo');
    const c = host.addHuman('Cia');
    const conns = { a: connect(host, a.id), b: connect(host, b.id), c: connect(host, c.id) };
    const hostId = () => host.seats.find((s) => s.isHost)?.id;
    return { host, clock, a, b, c, conns, hostId };
  }
  const away = async (x: { client: { close(): void } }) => {
    x.client.close();
    await tick();
  };

  it('värdskapet flyttar till nästa anslutna människa efter 60 s', async () => {
    const { host, clock, a, b, conns, hostId } = setup();
    await away(conns.a);
    host.tick();
    clock.advance(HOST_AWAY_MS - 1);
    host.tick();
    expect(hostId()).toBe(a.id);
    clock.advance(1);
    host.tick();
    // Boten hoppas över.
    expect(hostId()).toBe(b.id);
    await tick();
    const lobby = [...conns.b.inbox].reverse().find((m) => m.t === 'lobby');
    expect(lobby?.t === 'lobby' && lobby.lobby.seats.find((s) => s.id === b.id)?.isHost).toBe(true);
    host.dispose();
  });

  it('flyttar även under partiet, och den förra värden får bara tillbaka sin plats', async () => {
    const { host, clock, a, b, conns, hostId } = setup();
    host.start(4);
    const token = host.seats.find((s) => s.id === a.id)!.token!;
    await away(conns.a);
    host.tick();
    clock.advance(HOST_AWAY_MS);
    host.tick();
    expect(hostId()).toBe(b.id);
    const back = connect(host);
    back.client.send({ t: 'hello', name: 'Anna', token });
    await tick();
    const w = back.inbox.find((m) => m.t === 'welcome');
    expect(w?.t === 'welcome' && w.seat).toBe(a.id);
    host.tick();
    expect(hostId()).toBe(b.id);
    expect(host.command(a.id, { type: 'backToLobby' })).toBe('Bara värden kan göra det.');
    host.dispose();
  });

  it('räknar om från början om värden kommer tillbaka i tid', async () => {
    const { host, clock, a, conns, hostId } = setup();
    const token = host.seats.find((s) => s.id === a.id)!.token!;
    await away(conns.a);
    host.tick();
    clock.advance(HOST_AWAY_MS - 1000);
    host.tick();
    const back = connect(host);
    back.client.send({ t: 'hello', name: 'Anna', token });
    await tick();
    host.tick();
    await away(back);
    host.tick();
    clock.advance(HOST_AWAY_MS - 1000);
    host.tick();
    expect(hostId()).toBe(a.id);
    host.dispose();
  });

  it('behåller värdskapet när ingen annan är ansluten och flyttar när någon kommer', async () => {
    const { host, clock, a, c, conns, hostId } = setup();
    const tokenC = host.seats.find((s) => s.id === c.id)!.token!;
    await away(conns.a);
    await away(conns.b);
    await away(conns.c);
    host.tick();
    clock.advance(HOST_AWAY_MS * 3);
    host.tick();
    expect(hostId()).toBe(a.id);
    const back = connect(host);
    back.client.send({ t: 'hello', name: 'Cia', token: tokenC });
    await tick();
    host.tick();
    expect(hostId()).toBe(c.id);
    host.dispose();
  });

  it('flyttar inte värdskapet i ett rum i fliken', async () => {
    const { host, clock, a, conns, hostId } = setup({});
    await away(conns.a);
    host.tick();
    clock.advance(HOST_AWAY_MS * 10);
    host.tick();
    expect(hostId()).toBe(a.id);
    expect(host.leave(a.id)).toBe('Värden kan inte lämna rummet.');
    expect(host.seats.find((s) => s.id === a.id)).toBeDefined();
    host.dispose();
  });

  it('i lobbyn tas platsen bort när man lämnar', async () => {
    const { host, b, conns } = setup();
    conns.b.client.send({ t: 'leave' });
    await tick();
    expect(host.seats.some((s) => s.id === b.id)).toBe(false);
    const w = [...conns.b.inbox].reverse().find((m) => m.t === 'welcome');
    expect(w?.t === 'welcome' && w.seat).toBe(null);
    host.dispose();
  });

  it('värden som lämnar ger värdskapet vidare direkt', async () => {
    const { host, a, b, conns, hostId } = setup();
    conns.a.client.send({ t: 'leave' });
    await tick();
    expect(host.seats.some((s) => s.id === a.id)).toBe(false);
    expect(hostId()).toBe(b.id);
    host.dispose();
  });

  it('under partiet spelar AI:n resten och token slutar gälla', async () => {
    const { host, b, conns } = setup();
    host.setSettings({ takeover: true });
    host.start(6);
    const token = host.seats.find((s) => s.id === b.id)!.token!;
    conns.b.client.send({ t: 'leave' });
    await tick();
    const seat = () => host.seats.find((s) => s.id === b.id)!;
    expect(seat()).toMatchObject({ left: true, ai: true });
    expect(seat().token).toBeUndefined();
    expect(host.lobby().seats.find((s) => s.id === b.id)).toMatchObject({ left: true, ai: true, connected: false });
    host.takeBack(b.id);
    expect(seat().ai).toBe(true);

    const back = connect(host);
    back.client.send({ t: 'hello', name: 'Bo', token });
    await tick();
    const w = back.inbox.find((m) => m.t === 'welcome');
    expect(w?.t === 'welcome' && w.seat).toBe(null);

    host.restart();
    expect(seat().ai).toBe(true);
    host.backToLobby();
    expect(host.seats.some((s) => s.id === b.id)).toBe(false);
    host.dispose();
  });

  it('AI:n spelar åt den som lämnat tills partiet är slut', async () => {
    const clock = fakeClock();
    const host = new GameHost({ botDelay: 0, manualClock: true, now: clock.now, hostTransfer: true, anyoneAdvances: true });
    const a = host.addHuman('Anna', true);
    const b = host.addHuman('Bo');
    connect(host, a.id);
    const cb = connect(host, b.id);
    host.start(8);
    cb.client.send({ t: 'leave' });
    await tick();
    for (let i = 0; i < 5000 && host.phase() !== 'gameOver'; i++) {
      if (host.phase() === 'roundOver') host.nextRound();
      else if (host.def.current(host.state) === a.id) host.act(a.id, 'keep');
      else {
        clock.advance(1);
        host.tick();
      }
    }
    expect(host.phase()).toBe('gameOver');
    host.dispose();
  });

  it('sparar värdskap och lämnade platser', async () => {
    const storage = memoryStorage();
    const clock = fakeClock();
    const host = new GameHost({ storageKey: 'k', storage, botDelay: 0, manualClock: true, now: clock.now, hostTransfer: true });
    const a = host.addHuman('Anna', true);
    const b = host.addHuman('Bo');
    connect(host, a.id);
    const cb = connect(host, b.id);
    host.start(2);
    cb.client.send({ t: 'leave' });
    await tick();
    const restored = GameHost.restore({ storageKey: 'k', storage, botDelay: 0, manualClock: true, hostTransfer: true })!;
    expect(restored.seats.find((s) => s.id === b.id)).toMatchObject({ left: true, ai: true });
    expect(restored.seats.find((s) => s.id === a.id)?.isHost).toBe(true);
    host.dispose();
    restored.dispose();
  });
});

describe('sparat format', () => {
  it('sparar när bordet skapades', () => {
    const storage = memoryStorage();
    const host = new GameHost({ storageKey: 'k', storage, botDelay: 0, manualClock: true, createdAt: 1234 });
    host.addHuman('Anna', true);
    expect(JSON.parse(storage.getItem('k')!)).toMatchObject({ version: 4, createdAt: 1234 });
    const restored = GameHost.restore({ storageKey: 'k', storage, botDelay: 0, manualClock: true })!;
    expect(restored.createdAt).toBe(1234);
    host.dispose();
    restored.dispose();
  });

  it('läser äldre sparningar (version 2) från webbläsaren', () => {
    const storage = memoryStorage();
    storage.setItem(
      'k',
      JSON.stringify({ version: 2, game: 'hjarter', seats: [{ id: 's1', name: 'Anna', kind: 'human', isHost: true }], rules: {}, settings: { turnSeconds: 15 }, state: null, nextSeat: 2 }),
    );
    const restored = GameHost.restore({ storageKey: 'k', storage, botDelay: 0, manualClock: true, now: () => 99 })!;
    expect(restored.game).toBe('hjarter');
    expect(restored.settings).toEqual({ turnSeconds: 15, takeover: true });
    expect(restored.createdAt).toBe(99);
    restored.dispose();
  });

  it('återställer inte bord med spel som har tagits bort', () => {
    const storage = memoryStorage();
    for (const game of ['gnav', 'femkortskille', 'krypkille']) {
      storage.setItem(game, JSON.stringify({ version: 4, createdAt: 5, game, seats: [], rules: {}, settings: {}, state: { round: {} }, nextSeat: 1 }));
      expect(GameHost.restore({ storageKey: game, storage, manualClock: true })).toBeNull();
    }
  });

  it('avvisar trasiga sparningar', () => {
    const storage = memoryStorage();
    storage.setItem('k', 'null');
    expect(GameHost.restore({ storageKey: 'k', storage, manualClock: true })).toBeNull();
  });
});

describe('öppna bord', () => {
  it('tar emot högst spelets antal spelare; privata bord 10', async () => {
    const open = new GameHost({ storage: undefined, botDelay: 0, manualClock: true, open: true });
    open.setGame('hjarter');
    open.addHuman('Anna', true);
    for (let i = 0; i < 3; i++) open.addBot();
    expect(open.maxSeats).toBe(4);
    expect(() => open.addBot()).toThrow('Det finns inga lediga platser.');
    const late = connect(open);
    late.client.send({ t: 'hello', name: 'Sen' });
    await tick();
    expect(late.inbox).toContainEqual({ t: 'welcome', seat: null, token: null });
    expect(open.seats).toHaveLength(4);
    expect(open.lobby()).toMatchObject({ open: true, quick: false, maxSeats: 4 });

    const priv = new GameHost({ storage: undefined, botDelay: 0, manualClock: true });
    priv.setGame('hjarter');
    priv.addHuman('Anna', true);
    for (let i = 0; i < 9; i++) priv.addBot();
    expect(priv.maxSeats).toBe(MAX_SEATS);
    expect(priv.lobby()).toMatchObject({ open: false, maxSeats: 10 });
    open.dispose();
    priv.dispose();
  });

  it('ett snabbbord är alltid öppet', () => {
    const host = new GameHost({ storage: undefined, manualClock: true, quick: true });
    expect([host.open, host.quick]).toEqual([true, true]);
    host.dispose();
  });

  it('version 4 sparar öppet och snabbt; äldre sparningar blir privata', () => {
    const storage = memoryStorage();
    const host = new GameHost({ storageKey: 'k', storage, botDelay: 0, manualClock: true, quick: true });
    host.addHuman('Anna', true);
    expect(JSON.parse(storage.getItem('k')!)).toMatchObject({ version: 4, open: true, quick: true });
    const restored = GameHost.restore({ storageKey: 'k', storage, botDelay: 0, manualClock: true })!;
    expect([restored.open, restored.quick]).toEqual([true, true]);
    host.dispose();
    restored.dispose();

    storage.setItem('g', JSON.stringify({ version: 3, createdAt: 5, game: 'hjarter', seats: [], rules: {}, settings: {}, state: null, nextSeat: 1 }));
    const old = GameHost.restore({ storageKey: 'g', storage, manualClock: true })!;
    expect([old.open, old.quick]).toEqual([false, false]);
    old.dispose();
  });
});

describe('namn vid öppna bord', () => {
  it('vid öppna bord ger värden namnet; spelarens eget namn används inte', async () => {
    let n = 0;
    const nameFor = (taken: ReadonlySet<string>) => {
      expect(taken.size).toBe(n);
      return `Namn ${++n}`;
    };
    const open = new GameHost({ storage: undefined, botDelay: 0, manualClock: true, open: true, nameFor });
    open.addHuman('Anna', true);
    const late = connect(open);
    late.client.send({ t: 'hello', name: 'Fult namn' });
    await tick();
    expect(open.seats.map((s) => s.name)).toEqual(['Namn 1', 'Namn 2']);
    open.dispose();
  });

  it('privata bord och rum behåller namnet spelaren skrev', () => {
    const host = new GameHost({ storage: undefined, manualClock: true, nameFor: () => 'Slump' });
    expect(host.addHuman('Anna', true).name).toBe('Anna');
    host.dispose();
  });
});

describe('platser utan förbindelse (dropAbsent)', () => {
  function lobby(dropAbsent = true) {
    const clock = fakeClock();
    const host = new GameHost({ storage: undefined, botDelay: 0, manualClock: true, open: true, hostTransfer: true, dropAbsent, now: clock.now });
    host.setGame('enkortskille');
    const anna = host.addHuman('Anna', true);
    const annaLink = connect(host, anna.id);
    return { host, clock, anna, annaLink };
  }

  it('tar bort en plats som ingen ansluter till efter CLAIM_MS', () => {
    const { host, clock, anna } = lobby();
    const bo = host.addHuman('Bo');
    clock.advance(CLAIM_MS - 1);
    host.tick();
    expect(host.seats).toHaveLength(2);
    clock.advance(1);
    host.tick();
    expect(host.seats.map((s) => s.id)).toEqual([anna.id]);
    expect(host.seats.some((s) => s.id === bo.id)).toBe(false);
    host.dispose();
  });

  it('ger den som tappat förbindelsen LOBBY_AWAY_MS att komma tillbaka', () => {
    const { host, clock } = lobby();
    const bo = host.addHuman('Bo');
    const link = connect(host, bo.id);
    link.client.close();
    clock.advance(LOBBY_AWAY_MS - 1);
    host.tick();
    expect(host.seats).toHaveLength(2);
    connect(host, bo.id);
    clock.advance(LOBBY_AWAY_MS);
    host.tick();
    expect(host.seats).toHaveLength(2);
    host.dispose();
  });

  it('tar bort den som varit borta för länge, men aldrig värden och aldrig under partiet', () => {
    const { host, clock, anna } = lobby();
    const bo = host.addHuman('Bo');
    connect(host, bo.id).client.close();
    clock.advance(LOBBY_AWAY_MS);
    host.tick();
    expect(host.seats.map((s) => s.id)).toEqual([anna.id]);

    // Värden är borta men ingen annan är ansluten: värdskapet och platsen ligger kvar.
    const { host: h2, clock: c2, annaLink } = lobby();
    annaLink.client.close();
    c2.advance(LOBBY_AWAY_MS * 2);
    h2.tick();
    expect(h2.seats).toHaveLength(1);

    // Under partiet tas ingen plats bort; AI:n spelar i stället.
    const { host: h3, clock: c3 } = lobby();
    h3.addHuman('Bo');
    h3.addBot();
    h3.start(1);
    c3.advance(LOBBY_AWAY_MS);
    h3.tick();
    expect(h3.seats).toHaveLength(3);
    [host, h2, h3].forEach((h) => h.dispose());
  });

  it('är av i rum i fliken', () => {
    const { host, clock } = lobby(false);
    host.addHuman('Bo');
    clock.advance(LOBBY_AWAY_MS * 10);
    host.tick();
    expect(host.seats).toHaveLength(2);
    host.dispose();
  });
});

describe('snabbbord', () => {
  function quick(game: 'hjarter' | 'enkortskille' = 'hjarter') {
    const clock = fakeClock();
    const host = new GameHost({ storage: undefined, botDelay: 0, manualClock: true, quick: true, hostTransfer: true, anyoneAdvances: true, dropAbsent: true, now: clock.now });
    host.setGame(game);
    return { host, clock };
  }

  it('har fasta regler och ingen värd', () => {
    const { host } = quick();
    const a = host.addHuman('A', false);
    expect(host.maxSeats).toBe(QUICK_SIZE.hjarter);
    expect(host.command(a.id, { type: 'setRules', rules: {} })).toBe('Snabbbordet har fasta regler.');
    expect(host.command(a.id, { type: 'addBot' })).toBe('Snabbbordet har fasta regler.');
    expect(host.command(a.id, { type: 'backToLobby' })).toBe('Snabbbordet har fasta regler.');
    connect(host, a.id);
    host.tick();
    expect(host.seats.some((s) => s.isHost)).toBe(false);
    host.dispose();
  });

  it('startar med botar när reservklockan är ute', () => {
    const { host, clock } = quick('enkortskille');
    expect(host.lobby().startsInMs).toBeNull();
    connect(host, host.addHuman('A', false).id);
    host.tick();
    expect(host.lobby().startsInMs).toBe(QUICK_WAIT_MS);
    connect(host, host.addHuman('B', false).id);
    clock.advance(QUICK_WAIT_MS - 1);
    host.tick();
    expect(host.state).toBeNull();
    expect(host.lobby().startsInMs).toBe(1);
    clock.advance(1);
    host.tick();
    expect(host.state).not.toBeNull();
    expect(host.seats.map((s) => s.kind)).toEqual(['human', 'human', 'bot', 'bot', 'bot']);
    expect(host.lobby().startsInMs).toBeNull();
    host.dispose();
  });

  it('en ensam spelare startar direkt med sin röst', () => {
    const { host } = quick('enkortskille');
    const a = host.addHuman('A', false);
    connect(host, a.id);
    host.tick();
    expect(host.lobby().vote).toEqual({ ready: 0, voters: 1, needed: 1, bots: 4, minBots: 1, maxBots: 4 });
    expect(host.command(a.id, { type: 'vote', bots: 2 })).toBeNull();
    expect(host.state).toBeNull();
    expect(host.command(a.id, { type: 'vote', ready: true })).toBeNull();
    expect(host.state).not.toBeNull();
    expect(host.seats.map((s) => s.kind)).toEqual(['human', 'bot', 'bot']);
    expect(host.seats.some((s) => s.ready)).toBe(false);
    host.dispose();
  });

  it('kräver över hälften av de anslutna människorna; botar röstar inte', () => {
    const { host } = quick('enkortskille');
    const [a, b, c] = ['A', 'B', 'C'].map((n) => host.addHuman(n, false));
    for (const s of [a, b, c]) connect(host, s.id);
    host.tick();
    host.command(a.id, { type: 'vote', ready: true });
    expect(host.state).toBeNull();
    expect(host.lobby().vote).toMatchObject({ ready: 1, voters: 3, needed: 2 });
    // Ångra och rösta igen.
    host.command(a.id, { type: 'vote', ready: false });
    host.command(b.id, { type: 'vote', ready: true });
    expect(host.lobby().vote).toMatchObject({ ready: 1 });
    host.command(c.id, { type: 'vote', ready: true });
    expect(host.state).not.toBeNull();
    host.dispose();
  });

  it('två spelare måste båda vara redo', () => {
    const { host } = quick('hjarter');
    const [a, b] = ['A', 'B'].map((n) => host.addHuman(n, false));
    for (const s of [a, b]) connect(host, s.id);
    host.tick();
    host.command(a.id, { type: 'vote', ready: true });
    expect(host.state).toBeNull();
    host.command(b.id, { type: 'vote', ready: true });
    expect(host.state).not.toBeNull();
    host.dispose();
  });

  it('två av tre räcker, och den som tappar förbindelsen slutar räknas', () => {
    const { host } = quick('enkortskille');
    const [a, b, c] = ['A', 'B', 'C'].map((n) => host.addHuman(n, false));
    connect(host, a.id);
    connect(host, b.id);
    connect(host, c.id);
    host.tick();
    host.command(a.id, { type: 'vote', ready: true });
    host.command(c.id, { type: 'vote', ready: true, bots: 0 });
    expect(host.state).not.toBeNull();
    host.dispose();

    const q = quick('enkortskille');
    const [x, y] = ['X', 'Y'].map((n) => q.host.addHuman(n, false));
    connect(q.host, x.id);
    const cy = connect(q.host, y.id);
    q.host.command(x.id, { type: 'vote', ready: true });
    expect(q.host.state).toBeNull();
    cy.client.close();
    q.host.tick();
    // Y är borta: X ensam är en majoritet.
    expect(q.host.state).not.toBeNull();
    q.host.dispose();
  });

  it('antalet botar är medianen av rösterna och rättas så att partiet går att spela', () => {
    const { host } = quick('enkortskille');
    const [a, b, c] = ['A', 'B', 'C'].map((n) => host.addHuman(n, false));
    for (const s of [a, b, c]) connect(host, s.id);
    // Förvalt fyller alla tomma platser.
    expect(host.lobby().vote).toMatchObject({ bots: 2, maxBots: 2, minBots: 0 });
    host.command(a.id, { type: 'vote', bots: 0 });
    expect(host.lobby().vote!.bots).toBe(2);
    host.command(b.id, { type: 'vote', bots: 1 });
    expect(host.lobby().vote!.bots).toBe(1);
    host.command(c.id, { type: 'vote', bots: 9 });
    expect(host.lobby().vote!.bots).toBe(1);
    // Jämnt antal röster: den lägre medianen.
    host.leave(c.id);
    expect(host.lobby().vote!.bots).toBe(0);
    host.command(a.id, { type: 'vote', ready: true });
    host.command(b.id, { type: 'vote', ready: true });
    expect(host.state).not.toBeNull();
    expect(host.seats.map((s) => s.kind)).toEqual(['human', 'human']);
    host.dispose();

    // Hjärter kräver fyra: två människor som vill ha noll botar får två.
    const p = quick('enkortskille');
    p.host.setGame('hjarter');
    const [x, y] = ['X', 'Y'].map((n) => p.host.addHuman(n, false));
    for (const s of [x, y]) connect(p.host, s.id);
    p.host.command(x.id, { type: 'vote', bots: 0 });
    p.host.command(y.id, { type: 'vote', bots: 0 });
    expect(p.host.lobby().vote).toMatchObject({ bots: 2, minBots: 2 });
    p.host.dispose();
  });

  it('avvisar ogiltiga röster och röster utanför snabbbord', () => {
    const { host } = quick('enkortskille');
    const a = host.addHuman('A', false);
    expect(host.command(a.id, { type: 'vote', ready: 'ja' })).toBe('Ogiltig röst.');
    expect(host.command(a.id, { type: 'vote', bots: -1 })).toBe('Ogiltig röst.');
    expect(host.command(a.id, { type: 'vote', bots: 1.5 })).toBe('Ogiltig röst.');
    host.dispose();
    const room = new GameHost({ storage: undefined, manualClock: true });
    const h = room.addHuman('H', true);
    expect(room.command(h.id, { type: 'vote', ready: true })).toBe('Bara vid snabbbord.');
    expect(room.lobby().vote).toBeNull();
    room.dispose();
  });

  it('spela igen går tillbaka till lobbyn: botarna och de som lämnat går, och alla röstar på nytt', () => {
    const { host } = quick('enkortskille');
    const [a, b, c] = ['A', 'B', 'C'].map((n) => host.addHuman(n, false));
    for (const s of [a, b, c]) connect(host, s.id);
    host.command(a.id, { type: 'vote', ready: true, bots: 1 });
    host.command(b.id, { type: 'vote', ready: true, bots: 1 });
    expect(host.seats.map((s) => s.kind)).toEqual(['human', 'human', 'human', 'bot']);
    host.leave(c.id);
    host.restart();
    expect(host.state).toBeNull();
    expect(host.seats.map((s) => s.id)).toEqual([a.id, b.id]);
    expect(host.seats.some((s) => s.ready)).toBe(false);
    expect(host.lobby().vote).toMatchObject({ ready: 0, voters: 2, bots: 1 });
    expect(host.lobby().startsInMs).toBe(QUICK_WAIT_MS);
    // En åskådare kan sätta sig i lobbyn.
    const seat = host.takeSeat('Ny');
    expect(typeof seat).not.toBe('string');
    expect(host.seats).toHaveLength(3);
    host.dispose();
  });

  it('platser som ingen ansluter till röstar inte och tas bort', () => {
    const { host, clock } = quick('hjarter');
    const anna = host.addHuman('Anna', false);
    connect(host, anna.id);
    for (let i = 0; i < 3; i++) host.addHuman(`Fantom ${i}`, false);
    host.tick();
    expect(host.lobby().vote).toMatchObject({ voters: 1, maxBots: 0 });
    clock.advance(CLAIM_MS);
    host.tick();
    expect(host.seats.map((s) => s.id)).toEqual([anna.id]);
    host.command(anna.id, { type: 'vote', ready: true });
    expect(host.state).not.toBeNull();
    expect(host.seats.map((s) => s.kind)).toEqual(['human', 'bot', 'bot', 'bot']);
    host.dispose();
  });

  it('nedräkningen nollställs när alla har lämnat', () => {
    const { host, clock } = quick();
    const a = host.addHuman('A', false);
    host.tick();
    host.leave(a.id);
    host.tick();
    expect(host.lobby().startsInMs).toBeNull();
    clock.advance(QUICK_WAIT_MS);
    host.tick();
    expect(host.state).toBeNull();
    host.dispose();
  });

  it('alla får spela igen när partiet är slut', () => {
    const { host } = quick('hjarter');
    const ids = [0, 1, 2, 3].map((i) => host.addHuman(`P${i}`, false).id);
    host.tick();
    // Rättigheten finns för alla; kommandot avvisas bara för att partiet inte är slut.
    expect(host.command(ids[1], { type: 'restart' })).toBe('Partiet är inte slut.');
    host.dispose();
  });
});

describe('botplats mellan partier', () => {
  function playToEnd(host: GameHost) {
    for (let i = 0; i < 5000 && host.phase() !== 'gameOver'; i++) {
      if (host.phase() === 'roundOver') host.nextRound();
      else host.act(host.def.current(host.state)!, (host.def.legal(host.state, host.def.current(host.state)!)[0] as { type: string }).type);
    }
    expect(host.phase()).toBe('gameOver');
  }

  function setup(open: boolean) {
    let n = 0;
    // Botarna väntar länge, så att testet själv spelar partiet.
    const host = new GameHost({ storage: undefined, botDelay: 60_000, manualClock: true, open, anyoneAdvances: true, nameFor: () => `Slump ${++n}` });
    host.setGame('enkortskille');
    host.addHuman('Anna', true);
    host.addBot();
    host.addBot();
    host.start(3);
    const spectator = connect(host);
    spectator.client.send({ t: 'hello', name: 'Cilla' });
    const lastError = () => [...spectator.inbox].reverse().find((m) => m.t === 'error');
    return { host, spectator, lastError };
  }

  it('en åskådare tar en bots plats när partiet är slut och spelar i nästa', async () => {
    const { host, spectator, lastError } = setup(true);
    await tick();
    expect(spectator.inbox.find((m) => m.t === 'welcome')).toMatchObject({ seat: null });

    spectator.client.send({ t: 'takeSeat' });
    await tick();
    expect(lastError()).toMatchObject({ message: 'Vänta tills partiet är slut.' });

    playToEnd(host);
    const bot = host.seats.find((s) => s.kind === 'bot')!;
    spectator.client.send({ t: 'takeSeat' });
    await tick();
    const welcome = [...spectator.inbox].reverse().find((m) => m.t === 'welcome');
    expect(welcome).toMatchObject({ seat: bot.id });
    expect(welcome?.t === 'welcome' && welcome.token).toBeTruthy();
    const seat = host.seats.find((s) => s.id === bot.id)!;
    expect(seat).toMatchObject({ kind: 'human', name: 'Slump 2', ai: false });
    expect(seat.personality).toBeUndefined();
    expect(host.seats.filter((s) => s.kind === 'bot')).toHaveLength(1);

    // Nästa parti: platsen är en människa som spelar själv.
    spectator.client.send({ t: 'cmd', cmd: { type: 'restart' } });
    await tick();
    expect(host.phase()).toBe('playing');
    expect(host.seats.find((s) => s.id === bot.id)).toMatchObject({ kind: 'human', ai: false });
    expect(spectator.lastView()?.you).toBe(bot.id);
    host.dispose();
  });

  it('platsen efter någon som lämnat kan också tas', async () => {
    const { host, spectator } = setup(true);
    playToEnd(host);
    // Som om botarnas platser hade varit människor som lämnade under partiet.
    for (const s of host.seats.slice(1)) Object.assign(s, { kind: 'human', left: true, ai: true });
    spectator.client.send({ t: 'takeSeat' });
    await tick();
    expect(host.seats[1]).toMatchObject({ kind: 'human', ai: false, name: 'Slump 2' });
    expect(host.seats[1]).not.toHaveProperty('left');
    expect(host.seats[2]).toMatchObject({ left: true });
    host.dispose();
  });

  it('inte vid privata bord, och inte när ingen plats finns', async () => {
    const priv = setup(false);
    playToEnd(priv.host);
    priv.spectator.client.send({ t: 'takeSeat' });
    await tick();
    expect(priv.lastError()).toMatchObject({ message: 'Bara vid öppna bord.' });
    priv.host.dispose();

    const full = setup(true);
    playToEnd(full.host);
    for (const s of full.host.seats) s.kind = 'human';
    full.spectator.client.send({ t: 'takeSeat' });
    await tick();
    expect(full.lastError()).toMatchObject({ message: 'Det finns ingen ledig plats.' });
    full.host.dispose();
  });
});

describe('utskick och namn', () => {
  it('skickar inte ut igen när ett meddelande inte ändrar något', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true, quick: true });
    host.setGame('enkortskille');
    const a = host.addHuman('');
    const b = host.addHuman('');
    const ca = connect(host, a.id);
    connect(host, b.id);
    await tick();
    const lobbies = () => ca.inbox.filter((m) => m.t === 'lobby').length;
    let before = lobbies();
    ca.client.send({ t: 'cmd', cmd: { type: 'vote', bots: 2 } });
    await tick();
    // Första rösten ändrar rösterna (och startar reservklockan).
    expect(lobbies()).toBeGreaterThan(before);
    before = lobbies();
    // Samma röst tjugo gånger, och ett kommando som inte gör något.
    for (let i = 0; i < 20; i++) ca.client.send({ t: 'cmd', cmd: { type: 'vote', bots: 2 } });
    ca.client.send({ t: 'takeBack' });
    await tick();
    expect(lobbies()).toBe(before);
  });

  it('en ny förbindelse får alltid läget, även när inget har ändrats', async () => {
    const host = new GameHost({ botDelay: 0, manualClock: true });
    const a = host.addHuman('Anna', true);
    host.addBot();
    host.start('test');
    const first = connect(host, a.id);
    await tick();
    first.client.close();
    await tick();
    const second = connect(host, a.id);
    await tick();
    expect(second.lastView()).toBeDefined();
  });

  it('tar bort osynliga tecken, riktningstecken och staplade diakritiska tecken ur namn', () => {
    expect(cleanName('  Anna\u202E nna  ')).toBe('Anna nna');
    expect(cleanName('B\u200Bo\u0000')).toBe('Bo');
    expect(cleanName('Z\u0301\u0302\u0303\u0304a')).toBe('Z\u0301\u0302a');
    expect(cleanName('\u202E\u200B')).toBe('Spelare');
    expect(cleanName({ inte: 'text' })).toBe('Spelare');
    expect(Array.from(cleanName('😀'.repeat(30)))).toHaveLength(20);
  });
});

describe('nytt drag, nytt parti', () => {
  it('andras kortbyte i Hjärter ger inte den som har turen ny tid', () => {
    const clock = fakeClock();
    const host = new GameHost({ storage: undefined, manualClock: true, now: clock.now });
    host.setGame('hjarter');
    const ids = [0, 1, 2, 3].map((i) => host.addHuman(`P${i}`, i === 0).id);
    for (const id of ids) connect(host, id);
    host.setSettings({ turnSeconds: 30, takeover: true });
    host.start(1);
    const first = host.def.current(host.state)!;
    const pass = (id: string) => host.act(id, host.def.legal(host.state, id)[0] as never);
    for (const id of ids.filter((x) => x !== first).slice(0, 2)) {
      clock.advance(10_000);
      expect(pass(id)).toBeNull();
    }
    expect(host.clock().turn).toMatchObject({ seat: first, msLeft: 10_000 });
    // Ett eget drag ger däremot nästa spelare hela tiden.
    expect(pass(first)).toBeNull();
    expect(host.clock().turn).toMatchObject({ msLeft: 30_000 });
    host.dispose();
  });

  it('fristen för en frånkopplad börjar inte om när andra ger kort', () => {
    const clock = fakeClock();
    const host = new GameHost({ storage: undefined, manualClock: true, now: clock.now });
    host.setGame('hjarter');
    const ids = [0, 1, 2, 3].map((i) => host.addHuman(`P${i}`, i === 0).id);
    host.start(1);
    const first = host.def.current(host.state)!;
    clock.advance(6000);
    const other = ids.find((x) => x !== first)!;
    host.act(other, host.def.legal(host.state, other)[0] as never);
    expect(host.clock().turn).toMatchObject({ seat: first, reason: 'disconnected', msLeft: DISCONNECT_GRACE_MS - 6000 });
    host.dispose();
  });

  it('boten spelar när partiet startas om direkt efter lobbyn', async () => {
    const host = new GameHost({ storage: undefined, botDelay: 20, manualClock: true });
    const anna = host.addHuman('Anna', true);
    const bot = host.addBot();
    connect(host, anna.id);
    let seed = 0;
    const startWithBot = () => {
      for (; ; seed++) {
        host.start(seed);
        if (host.def.current(host.state) === bot.id) return;
        host.backToLobby();
      }
    };
    startWithBot();
    await tick();
    host.backToLobby();
    // Botens väntande drag hinner löpa ut i lobbyn, så det nya partiet måste ge den ett eget.
    await new Promise((r) => setTimeout(r, 60));
    startWithBot();
    await new Promise((r) => setTimeout(r, 150));
    expect(host.def.current(host.state)).not.toBe(bot.id);
    host.dispose();
  });
});

describe('hello igen på samma förbindelse', () => {
  it('ger hela läget på nytt, utan en ny plats', async () => {
    const host = new GameHost({ storage: undefined, botDelay: 60_000, manualClock: true });
    host.addHuman('Anna', true);
    const bo = connect(host);
    bo.client.send({ t: 'hello', name: 'Bo' });
    await tick();
    host.start(1);
    await tick();
    const token = host.seats[1].token!;
    bo.inbox.length = 0;
    bo.client.send({ t: 'hello', name: 'Bo', token });
    await tick();
    expect(bo.inbox.map((m) => m.t)).toEqual(['welcome', 'lobby', 'view', 'clock']);
    expect(bo.inbox[0]).toEqual({ t: 'welcome', seat: host.seats[1].id, token });
    expect(host.seats).toHaveLength(2);
    host.dispose();
  });

  it('släpper inte in den som värden har tagit bort', async () => {
    const host = new GameHost({ storage: undefined, manualClock: true });
    host.addHuman('Anna', true);
    const bo = connect(host);
    bo.client.send({ t: 'hello', name: 'Bo' });
    await tick();
    host.removeSeat(host.seats[1].id);
    await tick();
    bo.inbox.length = 0;
    bo.client.send({ t: 'hello', name: 'Bo' });
    await tick();
    expect(bo.inbox).toEqual([]);
    expect(host.seats).toHaveLength(1);
    host.dispose();
  });
});

describe('åskådare och nya spelare', () => {
  it('beskedet att partiet har börjat syns efter den första vyn', async () => {
    const host = new GameHost({ storage: undefined, botDelay: 60_000, manualClock: true });
    host.addHuman('Anna', true);
    host.addBot();
    host.start(1);
    const { host: h, client: link } = createLocalLink();
    const client = new GameClient(link);
    host.attach(h);
    client.hello('Cilla');
    await tick();
    expect(client.view.value).not.toBeNull();
    expect(client.error.value).toBe('Partiet har redan börjat. Du tittar på.');
    host.dispose();
  });

  it('den som tar över en plats vid ett snabbbord ärver inte den förras röst', () => {
    const host = new GameHost({ storage: undefined, manualClock: true, quick: true });
    host.setGame('enkortskille');
    const ids = [0, 1].map((i) => host.addHuman(`P${i}`).id);
    for (const id of ids) connect(host, id);
    host.vote(ids[1], { bots: 0 });
    for (const id of ids) host.vote(id, { ready: true });
    expect(host.state).not.toBeNull();
    host.leave(ids[1]);
    for (let i = 0; i < 5000 && host.phase() !== 'gameOver'; i++) {
      if (host.phase() === 'roundOver') host.nextRound();
      else host.act(host.def.current(host.state)!, 'keep');
    }
    for (const s of host.seats) if (s.kind === 'bot') Object.assign(s, { kind: 'human', left: false });
    expect(host.takeSeat('Ny')).toMatchObject({ id: ids[1] });
    host.restart();
    expect(host.lobby().seats.find((s) => s.id === ids[1])).toMatchObject({ wantBots: null, ready: false });
    host.dispose();
  });
});

describe('lagring som inte går att använda', () => {
  it('en sparning vars state spelet inte kan läsa ger null i stället för ett fel', () => {
    const storage = memoryStorage();
    const seats = [{ id: 's1', name: 'A', kind: 'human' }, { id: 's2', name: 'B', kind: 'bot' }];
    storage.setItem('x', JSON.stringify({ version: 4, createdAt: 1, game: 'enkortskille', seats, rules: {}, settings: {}, state: { phase: 'playing' }, nextSeat: 3 }));
    expect(GameHost.restore({ storageKey: 'x', storage, manualClock: true })).toBeNull();
  });

  it('blockerad lagring stoppar inte partiet', () => {
    const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      },
    });
    try {
      const host = new GameHost({ storageKey: 'x', manualClock: true });
      host.addHuman('Anna', true);
      host.addBot();
      host.start(1);
      expect(host.phase()).toBe('playing');
      host.dispose();
    } finally {
      if (before) Object.defineProperty(globalThis, 'localStorage', before);
      else delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });
});
