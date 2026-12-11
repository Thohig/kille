/**
 * Plats i en båge: --d är avståndet från mitten (negativt till vänster).
 * CSS:en bestämmer vad det blir (höjd, vridning) och bara på bred skärm.
 */
export function arcStyle(index: number, count: number): Record<string, string> {
  return { '--d': String(index - (count - 1) / 2), '--n': String(Math.max(1, count)) };
}
