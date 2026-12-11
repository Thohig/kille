/** Så många av de senaste händelserna jämförs för att hitta var de nya börjar. */
const TAIL = 6;

/**
 * Nya händelser sedan förra loggen. Loggen i vyn är kapad (de senaste 50), så vi kan inte
 * räkna – i stället letar vi upp var förra loggens slut finns i den nya.
 */
export function newEvents<E>(prev: E[] | null, next: E[]): E[] {
  if (!prev) return [];
  if (prev.length === 0) return next;
  const tail = prev.slice(-TAIL).map((e) => JSON.stringify(e));
  const key = (i: number) => next.slice(i - tail.length + 1, i + 1).map((e) => JSON.stringify(e));
  for (let i = next.length - 1; i >= tail.length - 1; i--) {
    const k = key(i);
    if (k.length === tail.length && k.every((x, j) => x === tail[j])) return next.slice(i + 1);
  }
  // Ingen överlappning (t.ex. nytt parti): spela inget hellre än allt.
  return [];
}
