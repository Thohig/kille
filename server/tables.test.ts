import { describe, expect, it } from 'vitest';
import { createLocalLink } from '../src/net/local';
import type { FileStorage } from './fileStorage';
import { PLACES } from './names';
import { Tables, type CloseReason } from './tables';

function fakeClock() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

const MIN = 60_000;

function setup(maxTables = 3) {
  const clock = fakeClock();
  const tables = new Tables({ maxTables, emptyMs: 10 * MIN, maxAgeMs: 12 * 60 * MIN, botDelay: 0, now: clock.now, allowParked: true });
  const closed: [string, CloseReason][] = [];
  tables.onClose((t, r) => closed.push([t.code, r]));
  return { clock, tables, closed };
}

describe('Tables', () => {
  it('skapar ett bord med värden, spelet, reglerna och inställningarna', () => {
    const { tables } = setup();
    const { code, token } = tables.create({ name: 'Anna', game: 'hjarter', rules: { endScore: 50 }, settings: { turnSeconds: 15 } });
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    const t = tables.get(code.toLowerCase())!;
    expect(t.host.game).toBe('hjarter');
    expect(t.host.seats).toMatchObject([{ name: 'Anna', isHost: true, token }]);
    expect(t.host.rules).toMatchObject({ endScore: 50 });
    expect(t.host.settings).toEqual({ turnSeconds: 15, takeover: true });
    tables.dispose();
  });

  it('har 30 s per drag och AI-övertagande som standard', () => {
    const { tables } = setup();
    const { code } = tables.create({ name: 'Anna', game: 'enkortskille' });
    expect(tables.get(code)!.host.settings).toEqual({ turnSeconds: 30, takeover: true });
    tables.dispose();
  });

  it('avvisar felaktiga förfrågningar', () => {
    const { tables } = setup();
    expect(() => tables.create({ name: ' ', game: 'enkortskille' })).toThrow('Skriv ditt namn.');
    expect(() => tables.create({ name: 'A', game: 'poker' as never })).toThrow('Okänt spel.');
    expect(() => tables.create({ name: 'A', game: 'enkortskille', rules: { startingLives: 'många' } })).toThrow('Ogiltiga husregler.');
    expect(() => tables.create({ name: 'A', game: 'enkortskille', settings: { turnSeconds: 5 } })).toThrow('Ogiltiga inställningar.');
    expect(tables.size).toBe(0);
  });

  it('har ett tak för antalet bord', () => {
    const { tables } = setup(2);
    tables.create({ name: 'A', game: 'enkortskille' });
    tables.create({ name: 'B', game: 'enkortskille' });
    expect(() => tables.create({ name: 'C', game: 'enkortskille' })).toThrow(/Servern är full/);
    tables.dispose();
  });

  it('ett sparat bord som inte går att läsa hindrar inte de andra', () => {
    const files = new Map<string, string>();
    const storage = {
      keys: () => [...files.keys()],
      getItem: (k: string) => files.get(k) ?? null,
      setItem: (k: string, v: string) => void files.set(k, v),
      removeItem: (k: string) => void files.delete(k),
      flush: () => {},
    } as unknown as FileStorage;
    const config = { maxTables: 5, emptyMs: 10 * MIN, maxAgeMs: 12 * 60 * MIN, botDelay: 0, storage };
    const before = new Tables(config);
    const { code } = before.create({ name: 'Anna', game: 'enkortskille' });
    before.dispose();
    const good = JSON.parse(files.get(code)!);
    files.clear();
    files.set('TRASIG', JSON.stringify({ ...good, state: { phase: 'playing' } }));
    files.set(code, JSON.stringify(good));
    const after = new Tables(config);
    expect(after.restoreAll()).toBe(1);
    expect(after.get(code)).toBeDefined();
    expect(files.has('TRASIG')).toBe(false);
    after.dispose();
  });

  it('stänger bord utan anslutna spelare efter 10 minuter; botar räknas inte', () => {
    const { tables, clock, closed } = setup();
    const { code } = tables.create({ name: 'Anna', game: 'enkortskille' });
    tables.get(code)!.host.addBot();
    clock.advance(10 * MIN - 1);
    tables.sweep();
    expect(tables.size).toBe(1);
    clock.advance(1);
    tables.sweep();
    expect(tables.size).toBe(0);
    expect(closed).toEqual([[code, 'tom']]);
  });

  it('håller bordet öppet så länge en spelare är ansluten, men högst 12 timmar', () => {
    const { tables, clock, closed } = setup();
    const { code } = tables.create({ name: 'Anna', game: 'enkortskille' });
    const t = tables.get(code)!;
    t.host.attach(createLocalLink().host, t.host.seats[0].id);
    for (let i = 0; i < 12 * 6 - 1; i++) {
      clock.advance(10 * MIN);
      tables.sweep();
    }
    expect(tables.size).toBe(1);
    clock.advance(10 * MIN);
    tables.sweep();
    expect(closed).toEqual([[code, 'gammal']]);
  });

  it('stänger bord där ingen människa gjort något på länge, även om någon är ansluten', async () => {
    const clock = fakeClock();
    const tables = new Tables({ maxTables: 3, emptyMs: 10 * MIN, maxAgeMs: 12 * 60 * MIN, idleMs: 30 * MIN, botDelay: 0, now: clock.now });
    const closed: [string, CloseReason][] = [];
    tables.onClose((t, r) => closed.push([t.code, r]));
    const { code } = tables.create({ name: 'Anna', game: 'enkortskille' });
    const t = tables.get(code)!;
    const { host, client } = createLocalLink();
    t.host.attach(host, t.host.seats[0].id);

    // Ett kommando räknas som aktivitet; ett felaktigt gör det inte.
    clock.advance(20 * MIN);
    client.send({ t: 'cmd', cmd: { type: 'setSettings', settings: { turnSeconds: 60 } } });
    client.send({ t: 'cmd', cmd: { type: 'start' } });
    await new Promise((r) => setTimeout(r, 0));
    clock.advance(20 * MIN);
    tables.sweep();
    expect(tables.size).toBe(1);
    clock.advance(10 * MIN);
    tables.sweep();
    expect(closed).toEqual([[code, 'stilla']]);
  });

  it('åskådare håller inte bordet öppet', () => {
    const { tables, clock } = setup();
    const { code } = tables.create({ name: 'Anna', game: 'enkortskille' });
    const t = tables.get(code)!;
    t.host.addBot();
    t.host.start(1);
    const { host, client } = createLocalLink();
    t.host.attach(host);
    client.send({ t: 'hello', name: 'Titt' });
    clock.advance(10 * MIN);
    tables.sweep();
    expect(tables.size).toBe(0);
  });
});

describe('öppna bord i Tables', () => {
  /** Ett bord med värden ansluten. */
  function seated(tables: Tables, req: Parameters<Tables['create']>[0]) {
    const { code } = tables.create(req);
    const t = tables.get(code)!;
    t.host.attach(createLocalLink().host, t.host.seats[0].id);
    return t;
  }

  it('skapar privata bord som standard och öppna på begäran', () => {
    const { tables } = setup();
    expect(seated(tables, { name: 'A', game: 'enkortskille' }).host.open).toBe(false);
    const open = seated(tables, { name: 'B', game: 'enkortskille', open: true });
    expect(open.host.open).toBe(true);
    // Öppna bord står i listan och behåller den korta koden; privata får 8 tecken.
    expect(open.code).toHaveLength(6);
    tables.dispose();
  });

  it('listar öppna bord i lobbyn med lediga platser, äldst först, utan namn', () => {
    const { tables, clock } = setup(10);
    const first = seated(tables, { name: 'Anna', game: 'hjarter', open: true });
    clock.advance(1000);
    const second = seated(tables, { name: 'Bo', game: 'enkortskille', open: true, rules: { startingLives: 2 }, settings: { turnSeconds: 60 } });
    seated(tables, { name: 'Privat', game: 'enkortskille' });
    // Öppet men ingen ansluten människa.
    tables.create({ name: 'Borta', game: 'enkortskille', open: true });
    // Öppet men fullt.
    const full = seated(tables, { name: 'Full', game: 'hjarter', open: true });
    for (let i = 0; i < 3; i++) full.host.addBot();

    const { lobby } = tables.listing();
    expect(lobby).toEqual([
      { code: first.code, name: first.host.tableName, game: 'hjarter', players: 1, max: 4, turnSeconds: 30, quick: false, customRules: false },
      { code: second.code, name: second.host.tableName, game: 'enkortskille', players: 1, max: 10, turnSeconds: 60, quick: false, customRules: true },
    ]);
    // Bordets namn är en slumpad ort och kan innehålla vad som helst ("Borås").
    expect(JSON.stringify(tables.listing(), (k, v) => (k === 'name' ? undefined : v))).not.toMatch(/Anna|Bo|Privat|token/);
    tables.dispose();
  });

  it('listar pågående öppna partier och räknar alla pågående per spel', () => {
    const { tables } = setup(10);
    const open = seated(tables, { name: 'A', game: 'enkortskille', open: true });
    open.host.addBot();
    open.host.start(1);
    const priv = seated(tables, { name: 'B', game: 'enkortskille' });
    priv.host.addBot();
    priv.host.start(2);
    const listing = tables.listing();
    expect(listing.lobby).toEqual([]);
    expect(listing.pagar).toEqual([{ code: open.code, name: open.host.tableName, game: 'enkortskille', players: 2, humans: 1 }]);
    expect(listing.antal).toEqual({ enkortskille: 2 });
    tables.dispose();
  });

  it('öppna bord överlever en omstart', () => {
    const storage = new Map<string, string>();
    const fake = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
      removeItem: (k: string) => void storage.delete(k),
      keys: () => [...storage.keys()],
      flush: () => {},
    };
    const clock = fakeClock();
    const config = { maxTables: 3, emptyMs: 10 * MIN, maxAgeMs: 12 * 60 * MIN, botDelay: 0, now: clock.now, storage: fake as never };
    const before = new Tables(config);
    const { code } = before.create({ name: 'A', game: 'enkortskille', open: true });
    const name = before.get(code)!.host.tableName;
    before.dispose();
    const after = new Tables(config);
    expect(after.restoreAll()).toBe(1);
    expect(after.get(code)!.host.open).toBe(true);
    expect(after.get(code)!.host.tableName).toBe(name);
    after.dispose();
  });
});

describe('namn i Tables', () => {
  it('öppna bord behöver inget namn och ger ett slumpat; privata kräver namn', () => {
    const { tables } = setup();
    const { code } = tables.create({ name: '', game: 'enkortskille', open: true });
    expect(tables.get(code)!.host.seats[0].name).toMatch(/^\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+$/u);
    const other = tables.create({ name: 'Anna', game: 'enkortskille', open: true });
    expect(tables.get(other.code)!.host.seats[0].name).not.toBe('Anna');
    expect(() => tables.create({ name: '', game: 'enkortskille' })).toThrow('Skriv ditt namn.');
    tables.dispose();
  });
});

describe('snabbspel i Tables', () => {
  it('samlar spelare vid samma bord per spel, och skapar ett nytt när det har börjat eller är fullt', () => {
    const { tables } = setup(10);
    const a = tables.quickPlay('hjarter');
    const b = tables.quickPlay('hjarter');
    const g = tables.quickPlay('enkortskille');
    expect(b.code).toBe(a.code);
    expect(b.token).not.toBe(a.token);
    expect(g.code).not.toBe(a.code);
    const t = tables.get(a.code)!.host;
    expect([t.quick, t.open, t.settings]).toEqual([true, true, { turnSeconds: 30, takeover: true }]);
    expect(t.seats.every((s) => s.kind === 'human' && !s.isHost)).toBe(true);

    tables.quickPlay('hjarter');
    tables.quickPlay('hjarter');
    // Fullt (4 i Hjärter): nästa spelare får ett nytt bord.
    expect(tables.quickPlay('hjarter').code).not.toBe(a.code);
    for (const seat of t.seats) t.attach(createLocalLink().host, seat.id);
    for (const seat of t.seats.slice(0, 3)) t.command(seat.id, { type: 'vote', ready: true });
    expect(t.state).not.toBeNull();
    tables.dispose();
  });

  it('platser som ingen ansluter till tas bort och startar inget parti', () => {
    const { tables, clock } = setup(10);
    const codes = [0, 1, 2, 3].map(() => tables.quickPlay('hjarter').code);
    const t = tables.get(codes[0])!.host;
    expect(new Set(codes).size).toBe(1);
    tables.tick();
    expect(t.state).toBeNull();
    clock.advance(15_000);
    tables.tick();
    expect(t.seats).toHaveLength(0);
    expect(t.state).toBeNull();
    tables.dispose();
  });

  it('avvisar okända spel och respekterar taket', () => {
    const { tables } = setup(1);
    expect(() => tables.quickPlay('poker' as never)).toThrow('Okänt spel.');
    tables.quickPlay('enkortskille');
    expect(() => tables.quickPlay('hjarter')).toThrow(/Servern är full/);
    tables.dispose();
  });
});

describe('bordens namn', () => {
  it('alla bord får en ort som namn, och inga två bord heter likadant', () => {
    const { tables } = setup(200);
    for (let i = 0; i < 60; i++) tables.create({ name: 'A', game: 'enkortskille', open: i % 3 === 0 });
    for (let i = 0; i < 40; i++) tables.quickPlay(i % 2 ? 'hjarter' : 'esskille', () => true, `192.0.2.${i}`);
    const names = tables.all().map((t) => t.host.tableName);
    expect(names.every((n) => typeof n === 'string' && PLACES.includes(n))).toBe(true);
    expect(new Set(names).size).toBe(names.length);
    tables.dispose();
  });

  it('namnet syns i lobbyn men privata bord står inte i listan', () => {
    const { tables } = setup();
    const { code } = tables.create({ name: 'A', game: 'enkortskille' });
    const host = tables.get(code)!.host;
    expect(host.lobby().tableName).toBe(host.tableName);
    expect(JSON.stringify(tables.listing())).not.toContain(host.tableName!);
    tables.dispose();
  });

  it('ett sparat bord utan namn får ett vid omstart', () => {
    const storage = new Map<string, string>();
    const fake = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
      removeItem: (k: string) => void storage.delete(k),
      keys: () => [...storage.keys()],
      flush: () => {},
    };
    const config = { maxTables: 3, emptyMs: 10 * MIN, maxAgeMs: 12 * 60 * MIN, botDelay: 0, now: fakeClock().now, storage: fake as never };
    const before = new Tables(config);
    const { code } = before.create({ name: 'A', game: 'enkortskille', open: true });
    before.dispose();
    const snap = JSON.parse(storage.get(code)!);
    delete snap.tableName;
    storage.set(code, JSON.stringify(snap));
    const after = new Tables(config);
    after.restoreAll();
    expect(PLACES).toContain(after.get(code)!.host.tableName);
    after.dispose();
  });
});
