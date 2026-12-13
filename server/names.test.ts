import { describe, expect, it } from 'vitest';
import { ADJECTIVES, ANIMALS, PLACES, randomName, randomPlace } from './names';

describe('slumpade namn', () => {
  it('är ett adjektiv och ett djur, högst 20 tecken', () => {
    for (let i = 0; i < 200; i++) {
      const [adj, animal, ...rest] = randomName(new Set()).split(' ');
      expect(ADJECTIVES).toContain(adj);
      expect(ANIMALS).toContain(animal);
      expect(rest).toEqual([]);
    }
    for (const a of ADJECTIVES) for (const d of ANIMALS) expect(`${a} ${d}`.length).toBeLessThanOrEqual(20);
  });

  it('har inga dubbletter i listorna och gott om kombinationer', () => {
    expect(new Set(ADJECTIVES).size).toBe(ADJECTIVES.length);
    expect(new Set(ANIMALS).size).toBe(ANIMALS.length);
    expect(ADJECTIVES.length * ANIMALS.length).toBeGreaterThanOrEqual(500);
  });

  it('ger aldrig ett namn som redan finns vid bordet', () => {
    // Slumpen ger först Glada Ekorren, sedan Tysta Räven.
    const seq = [0, 0, 1, 1];
    const random = () => seq.shift() ?? 0;
    expect(randomName(new Set(['Glada Ekorren']), random)).toBe('Tysta Räven');
  });

  it('lägger till en siffra om slumpen bara ger upptagna namn', () => {
    expect(randomName(new Set(['Glada Ekorren', 'Glada Ekorren 2']), () => 0)).toBe('Glada Ekorren 3');
  });
});

describe('orter för bord', () => {
  it('orterna är unika och skiljer sig från spelarnamnens ord', () => {
    expect(new Set(PLACES).size).toBe(PLACES.length);
    expect(PLACES.length).toBeGreaterThanOrEqual(100);
    for (const p of PLACES) expect(ANIMALS.includes(p) || ADJECTIVES.includes(p)).toBe(false);
  });

  it('väljer bara lediga orter, och lägger till en siffra när alla är tagna', () => {
    const taken = new Set(PLACES.slice(1));
    expect(randomPlace(taken)).toBe(PLACES[0]);
    const all = new Set(PLACES);
    expect(randomPlace(all, () => 0)).toBe(`${PLACES[0]} 2`);
    all.add(`${PLACES[0]} 2`);
    expect(randomPlace(all, () => 0)).toBe(`${PLACES[0]} 3`);
  });
});
