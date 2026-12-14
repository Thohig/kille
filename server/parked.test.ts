// Parkerade spel syns inte och kan inte skapas i det byggda spelet eller i den utlagda
// bordstjänsten, men sparade bord och partier läses in och går att spela klart. Just nu är inget
// spel parkerat, så testerna parkerar Hjärter medan de körs.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { canCreateGame, GAMES, getGame, isParked, pickableGames } from '../src/games';
import { GameHost } from '../src/net/host';
import type { ActionMsg } from '../src/net/protocol';
import { Tables } from './tables';

const MIN = 60_000;

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
    keys: () => [...map.keys()],
    flush: () => {},
  };
}

function config(extra: Record<string, unknown> = {}) {
  return { maxTables: 5, emptyMs: 10 * MIN, maxAgeMs: 12 * 60 * MIN, botDelay: 0, now: () => 1_000_000, ...extra };
}

it('inget spel är parkerat: Enkortskille, Esskille och Hjärter syns', () => {
  expect(GAMES.filter((g) => g.parked)).toEqual([]);
  expect(pickableGames(false).map((g) => g.id)).toEqual(['enkortskille', 'esskille', 'hjarter']);
  expect(canCreateGame('hjarter', false)).toBe(true);
});

describe('parkerade spel', () => {
  beforeEach(() => {
    getGame('hjarter').parked = true;
  });
  afterEach(() => {
    delete getGame('hjarter').parked;
  });

  it('isParked känner igen dem', () => {
    expect(isParked('hjarter')).toBe(true);
    expect(isParked('esskille')).toBe(false);
    expect(isParked('finns-inte')).toBe(false);
  });

  it('syns inte i det byggda spelets spelväljare, men under utveckling', () => {
    expect(pickableGames(false).map((g) => g.id)).toEqual(['enkortskille', 'esskille']);
    expect(pickableGames(true).map((g) => g.id)).toEqual(GAMES.map((g) => g.id));
    expect(canCreateGame('hjarter', false)).toBe(false);
    expect(canCreateGame('hjarter', true)).toBe(true);
    expect(canCreateGame('poker', true)).toBe(false);
  });

  it('snabbspel och Skapa rum skapar inga bord med dem i den utlagda tjänsten', () => {
    const tables = new Tables(config());
    expect(() => tables.quickPlay('hjarter')).toThrow('Spelet är parkerat.');
    expect(() => tables.create({ name: 'Anna', game: 'hjarter' })).toThrow('Spelet är parkerat.');
    expect(() => tables.create({ name: '', game: 'hjarter', open: true })).toThrow('Spelet är parkerat.');
    expect(tables.size).toBe(0);
    tables.dispose();
  });

  it('med KILLE_PARKERADE=tillat (utveckling) går de att skapa', () => {
    const tables = new Tables(config({ allowParked: true }));
    expect(tables.quickPlay('hjarter').created).toBe(true);
    expect(() => tables.create({ name: 'Anna', game: 'hjarter' })).not.toThrow();
    tables.dispose();
  });

  it('värden kan inte byta till ett parkerat spel i lobbyn', () => {
    const tables = new Tables(config());
    const { code } = tables.create({ name: 'Anna', game: 'enkortskille' });
    const host = tables.get(code)!.host;
    expect(host.command(host.seats[0].id, { type: 'setGame', game: 'hjarter' })).toBe('Spelet är parkerat.');
    expect(host.game).toBe('enkortskille');
    expect(host.command(host.seats[0].id, { type: 'setGame', game: 'esskille' })).toBe(null);
    tables.dispose();
  });

  it('sparade bord läses in och går att spela klart', () => {
    for (const game of ['hjarter'] as const) {
      const storage = fakeStorage();
      // Bordet sparades innan spelet parkerades.
      const before = new Tables(config({ storage, allowParked: true }));
      const { code } = before.create({ name: 'Anna', game });
      const h = before.get(code)!.host;
      while (h.seats.length < 4) h.addBot();
      h.start(7);
      const saved = structuredClone(h.state);
      before.dispose();

      const after = new Tables(config({ storage }));
      expect(after.restoreAll()).toBe(1);
      const host = after.get(code)!.host;
      expect(host.game).toBe(game);
      expect(host.state).toEqual(saved);
      // Människan spelar resten med botens drag; partiet ska gå att spela klart.
      const anna = host.seats[0].id;
      for (let i = 0; i < 5000 && host.phase() !== 'gameOver'; i++) {
        if (host.phase() === 'roundOver') host.nextRound();
        else if (host.def.current(host.state) === anna) {
          const choice = host.def.bot(host.viewFor(anna)!, 'berakande') as ActionMsg;
          expect(host.act(anna, choice)).toBe(null);
        } else {
          const cur = host.def.current(host.state)!;
          expect(host.act(cur, host.def.bot(host.viewFor(cur)!, 'berakande') as ActionMsg)).toBe(null);
        }
      }
      expect(host.phase()).toBe('gameOver');
      after.dispose();
    }
  });

  it('ett sparat parti på enheten med ett parkerat spel läses in', () => {
    const storage = fakeStorage();
    const host = new GameHost({ storageKey: 'k', storage, botDelay: 0, manualClock: true });
    host.setGame('hjarter');
    host.addHuman('Anna', true);
    host.addBot();
    host.addBot();
    host.addBot();
    host.start(3);
    const allowGame = (id: string) => canCreateGame(id, false);
    const restored = GameHost.restore({ storageKey: 'k', storage, botDelay: 0, manualClock: true, allowGame })!;
    expect(restored.game).toBe('hjarter');
    expect(restored.state).toEqual(host.state);
    host.dispose();
    restored.dispose();
  });
});
