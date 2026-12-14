import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLocalLink } from '../src/net/local';
import { FileStorage } from './fileStorage';
import { Tables } from './tables';

const dirs: string[] = [];
function tempDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kille-bord-'));
  dirs.push(dir);
  return path.join(dir, 'bord');
}
afterEach(() => {
  vi.useRealTimers();
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

describe('FileStorage', () => {
  it('skriver efter en fördröjning, sista värdet vinner', () => {
    vi.useFakeTimers();
    const dir = tempDir();
    const s = new FileStorage(dir, 500);
    s.setItem('ABCD12', '1');
    s.setItem('ABCD12', '2');
    expect(fs.existsSync(path.join(dir, 'ABCD12.json'))).toBe(false);
    expect(s.getItem('ABCD12')).toBe('2');
    vi.advanceTimersByTime(500);
    expect(fs.readFileSync(path.join(dir, 'ABCD12.json'), 'utf8')).toBe('2');
    expect(fs.existsSync(path.join(dir, 'ABCD12.json.tmp'))).toBe(false);
    expect(new FileStorage(dir).getItem('ABCD12')).toBe('2');
  });

  it('skriver allt som väntar vid flush, och tar bort filer', () => {
    const dir = tempDir();
    const s = new FileStorage(dir, 60_000);
    s.setItem('AAAA11', 'a');
    s.setItem('BBBB22', 'b');
    s.flush();
    expect(new FileStorage(dir).keys().sort()).toEqual(['AAAA11', 'BBBB22']);
    s.removeItem('AAAA11');
    expect(s.keys()).toEqual(['BBBB22']);
    expect(s.getItem('AAAA11')).toBeNull();
  });

  it('har rättigheter bara för ägaren', () => {
    if (process.platform === 'win32') return;
    const dir = tempDir();
    const s = new FileStorage(dir);
    s.setItem('ABCD12', '{}');
    s.flush();
    expect(fs.statSync(dir).mode & 0o777).toBe(0o700);
    expect(fs.statSync(path.join(dir, 'ABCD12.json')).mode & 0o777).toBe(0o600);
  });

  it('godtar bara bordskoder som nycklar', () => {
    const dir = tempDir();
    const s = new FileStorage(dir);
    s.setItem('../ut', 'x');
    s.setItem('abc', 'x');
    s.flush();
    expect(fs.readdirSync(dir)).toEqual([]);
    expect(s.getItem('../ut')).toBeNull();
  });
});

describe('Tables med lagring', () => {
  const MIN = 60_000;
  function setup(dir: string, now = () => 1_000_000) {
    const storage = new FileStorage(dir, 60_000);
    const tables = new Tables({ maxTables: 10, emptyMs: 10 * MIN, maxAgeMs: 12 * 60 * MIN, botDelay: 0, now, storage, allowParked: true });
    return { storage, tables };
  }

  it('återställer ett pågående parti efter omstart', async () => {
    const dir = tempDir();
    const a = setup(dir);
    const { code, token } = a.tables.create({ name: 'Anna', game: 'hjarter', rules: { endScore: 50 } });
    const host = a.tables.get(code)!.host;
    for (let i = 0; i < 3; i++) host.addBot();
    host.start(7);
    const state = structuredClone(host.state);
    a.tables.dispose();

    const b = setup(dir);
    expect(b.tables.restoreAll()).toBe(1);
    const restored = b.tables.get(code)!.host;
    expect(restored.state).toEqual(state);
    expect(restored.game).toBe('hjarter');
    expect(restored.seats[0]).toMatchObject({ name: 'Anna', isHost: true, token });
    expect(restored.createdAt).toBe(1_000_000);
    // Den som har token kommer tillbaka till sin plats.
    const { host: link, client } = createLocalLink();
    const inbox: { t: string; seat?: string | null }[] = [];
    client.onMessage((m) => inbox.push(m));
    restored.attach(link);
    client.send({ t: 'hello', name: 'Anna', token });
    await new Promise((r) => setTimeout(r, 0));
    expect(inbox.find((m) => m.t === 'welcome')?.seat).toBe('s1');
    b.tables.dispose();
  });

  it('tar bort filen när ett bord stängs för att det är tomt eller gammalt', () => {
    const dir = tempDir();
    let t = 1_000_000;
    const a = setup(dir, () => t);
    const { code } = a.tables.create({ name: 'Anna', game: 'enkortskille' });
    a.storage.flush();
    expect(a.storage.keys()).toEqual([code]);
    t += 10 * MIN;
    a.tables.sweep();
    a.storage.flush();
    expect(a.storage.keys()).toEqual([]);
  });

  it('tar bort trasiga och för gamla bord vid start', () => {
    const dir = tempDir();
    const a = setup(dir);
    const { code } = a.tables.create({ name: 'Anna', game: 'enkortskille' });
    a.tables.dispose();
    fs.writeFileSync(path.join(dir, 'TRASIG.json'), '{inte json');

    const later = setup(dir, () => 1_000_000 + 12 * 60 * MIN);
    expect(later.tables.restoreAll()).toBe(0);
    expect(later.storage.keys()).toEqual([]);
    expect(code).toBeTruthy();
  });

  it('ger inte ett nytt bord en kod som redan finns på disk', () => {
    const dir = tempDir();
    const a = setup(dir);
    const first = a.tables.create({ name: 'Anna', game: 'enkortskille' });
    a.tables.dispose();
    const b = setup(dir);
    for (let i = 0; i < 9; i++) expect(b.tables.create({ name: 'B', game: 'enkortskille' }).code).not.toBe(first.code);
    b.tables.dispose();
  });
});
