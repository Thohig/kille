// Hjälp för testerna av Mahjong.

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
