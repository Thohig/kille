import { describe, expect, it } from 'vitest';
import { newEvents } from './newEvents';

const ev = (n: number) => ({ type: 'played', n });
const range = (a: number, b: number) => Array.from({ length: b - a }, (_, i) => ev(a + i));

describe('newEvents', () => {
  it('inget ljud första gången bordet visas', () => {
    expect(newEvents(null, range(0, 10))).toEqual([]);
  });
  it('hittar nya händelser i en vanlig logg', () => {
    expect(newEvents(range(0, 10), range(0, 13))).toEqual(range(10, 13));
  });
  it('hittar nya händelser när loggen är kapad till de senaste 50', () => {
    expect(newEvents(range(20, 70), range(24, 74))).toEqual(range(70, 74));
  });
  it('ingenting nytt vid omritning med samma logg', () => {
    expect(newEvents(range(20, 70), range(20, 70))).toEqual([]);
  });
  it('kort föregående logg', () => {
    expect(newEvents([ev(0)], range(0, 3))).toEqual(range(1, 3));
    expect(newEvents([], range(0, 2))).toEqual(range(0, 2));
  });
});
