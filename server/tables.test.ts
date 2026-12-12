import { describe, expect, it } from 'vitest';
import { createLocalLink } from '../src/net/local';
import { Tables, type CloseReason } from './tables';

function fakeClock() {
  let t = 1_000_000;
  return { now: () => t, advance: (ms: number) => (t += ms) };
}

const MIN = 60_000;

function setup(maxTables = 3) {
  const clock = fakeClock();
  const tables = new Tables({ maxTables, emptyMs: 10 * MIN, maxAgeMs: 12 * 60 * MIN, botDelay: 0, now: clock.now });
  const closed: [string, CloseReason][] = [];
  tables.onClose((t, r) => closed.push([t.code, r]));
  return { clock, tables, closed };
}

describe('Tables', () => {
  it('skapar ett bord med värden, spelet, reglerna och inställningarna', () => {
    const { tables } = setup();
    const { code, token } = tables.create({ name: 'Anna', game: 'krypkille', rules: { startingLives: 2 }, settings: { turnSeconds: 15 } });
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    const t = tables.get(code.toLowerCase())!;
    expect(t.host.game).toBe('krypkille');
    expect(t.host.seats).toMatchObject([{ name: 'Anna', isHost: true, token }]);
    expect(t.host.rules).toMatchObject({ startingLives: 2 });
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
    expect(() => tables.create({ name: ' ', game: 'gnav' })).toThrow('Skriv ditt namn.');
    expect(() => tables.create({ name: 'A', game: 'poker' as never })).toThrow('Okänt spel.');
    expect(() => tables.create({ name: 'A', game: 'gnav', rules: { startingLives: 'många' } })).toThrow('Ogiltiga husregler.');
    expect(() => tables.create({ name: 'A', game: 'gnav', settings: { turnSeconds: 5 } })).toThrow('Ogiltiga inställningar.');
    expect(tables.size).toBe(0);
  });

  it('har ett tak för antalet bord', () => {
    const { tables } = setup(2);
    tables.create({ name: 'A', game: 'gnav' });
    tables.create({ name: 'B', game: 'gnav' });
    expect(() => tables.create({ name: 'C', game: 'gnav' })).toThrow(/Servern är full/);
    tables.dispose();
  });

  it('stänger bord utan anslutna spelare efter 10 minuter; botar räknas inte', () => {
    const { tables, clock, closed } = setup();
    const { code } = tables.create({ name: 'Anna', game: 'gnav' });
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
    const { code } = tables.create({ name: 'Anna', game: 'gnav' });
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

  it('åskådare håller inte bordet öppet', () => {
    const { tables, clock } = setup();
    const { code } = tables.create({ name: 'Anna', game: 'gnav' });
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
