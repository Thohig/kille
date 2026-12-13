// Hjälp för testerna av Mahjong.
import { createGame } from './engine';
import type { Meld, Rules, State } from './types';

export const P4 = [
  { id: 'a', name: 'Anna' },
  { id: 'b', name: 'Bo' },
  { id: 'c', name: 'Cia' },
  { id: 'd', name: 'Dan' },
];

/** Brickor ur en kortform: "b123 c55 w1" ger b1 b2 b3 c5 c5 w1. */
export function tiles(spec: string, firstId = 1000) {
  let id = firstId;
  return spec
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((group) => [...group.slice(1)].map((n) => ({ id: id++, kind: `${group[0]}${n}` })));
}


let nextId = 2000;

/**
 * Ett parti med bestämda händer. Anna (a) ger, så Anna är öst, Bo syd, Cia väst och Dan nord.
 * `drawn` läggs till sist på handen hos den som har turen och räknas som nyss dragen.
 */
export function rig(opts: {
  hands: Record<string, string>;
  turn?: string;
  drawn?: string;
  wall?: string;
  melds?: Record<string, Meld[]>;
  rules?: Partial<Rules>;
  hand?: number;
}): State {
  const s = createGame(P4, opts.rules ?? {}, 1);
  s.firstDealer = 0;
  s.hand = opts.hand ?? 0;
  for (const p of s.players) {
    p.hand = tiles(opts.hands[p.id] ?? '', (nextId += 100));
    p.melds = opts.melds?.[p.id] ?? [];
    p.discards = [];
    p.flowers = [];
  }
  s.wall = tiles(opts.wall ?? 'b1111 c1111 t1111', (nextId += 100));
  s.turn = opts.turn ?? 'a';
  s.step = 'discard';
  s.calls = null;
  s.lastDiscard = null;
  s.drawn = null;
  if (opts.drawn) {
    const t = tiles(opts.drawn, (nextId += 100))[0];
    s.players.find((p) => p.id === s.turn)!.hand.push(t);
    s.drawn = t;
  }
  return s;
}

/** En synlig kombination ur en kortform, t.ex. meld('pung', 'd111', 'b'). */
export function meld(type: Meld['type'], spec: string, from: string | null = 'b', concealed = false): Meld {
  return { type, tiles: tiles(spec, (nextId += 100)), concealed, from };
}
