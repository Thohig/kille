// Seedad slump (mulberry32). Statet är ett 32-bitars heltal så att
// spelstatet förblir serialiserbart och partier kan spelas upp igen.

export function nextRandom(state: number): [value: number, next: number] {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, next];
}

export function randomInt(state: number, max: number): [value: number, next: number] {
  const [v, next] = nextRandom(state);
  return [Math.floor(v * max), next];
}

/** Fisher–Yates. Returnerar en ny array och nästa slumpstate. */
export function shuffle<T>(items: readonly T[], state: number): [T[], number] {
  const out = items.slice();
  let s = state;
  for (let i = out.length - 1; i > 0; i--) {
    let j: number;
    [j, s] = randomInt(s, i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return [out, s];
}

/** Gör om en valfri sträng/tal till ett 32-bitars frö. */
export function seedFrom(input: string | number): number {
  const str = String(input);
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h | 0;
}
