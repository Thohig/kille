/** Alla kort-id som förekommer någonstans i ett objekt. */
export function cardsVisibleIn(value: unknown, out: number[] = []): number[] {
  if (Array.isArray(value)) value.forEach((v) => cardsVisibleIn(v, out));
  else if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (typeof o.id === 'number' && typeof o.rank === 'number') out.push(o.id);
    else Object.values(o).forEach((v) => cardsVisibleIn(v, out));
  }
  return out;
}
