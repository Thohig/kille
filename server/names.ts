// Slumpade namn vid öppna bord, t.ex. "Glada Ekorren". Bordstjänsten ger dem, så att det inte
// finns någon fritext som främlingar kan skriva till varandra.
import { randomInt } from 'node:crypto';

/** Adjektiv i bestämd form, som passar alla djuren. */
export const ADJECTIVES = [
  'Glada', 'Tysta', 'Snabba', 'Kloka', 'Modiga', 'Lugna', 'Pigga', 'Listiga', 'Sömniga', 'Nyfikna',
  'Djärva', 'Vänliga', 'Raska', 'Envisa', 'Busiga', 'Kvicka', 'Vilda', 'Stilla', 'Muntra', 'Kaxiga',
  'Sluga', 'Flinka', 'Gamla', 'Unga', 'Lyckliga',
];

/** Djur i bestämd form. */
export const ANIMALS = [
  'Ekorren', 'Räven', 'Ugglan', 'Haren', 'Älgen', 'Grävlingen', 'Igelkotten', 'Bävern', 'Lodjuret', 'Vargen',
  'Björnen', 'Måsen', 'Tranan', 'Svanen', 'Korpen', 'Skatan', 'Lärkan', 'Abborren', 'Gäddan', 'Sälen',
  'Mården', 'Uttern', 'Hjorten', 'Rådjuret', 'Bofinken', 'Talgoxen', 'Humlan', 'Fjärilen', 'Sparven', 'Laxen',
];

/**
 * Ett slumpat namn som ingen vid bordet har. `random(n)` ger ett heltal 0 ≤ x < n (för tester).
 * Efter många försök (nästan omöjligt med 750 namn och högst 10 platser) läggs en siffra till.
 */
export function randomName(taken: ReadonlySet<string>, random: (n: number) => number = randomInt): string {
  const pick = () => `${ADJECTIVES[random(ADJECTIVES.length)]} ${ANIMALS[random(ANIMALS.length)]}`;
  for (let i = 0; i < 50; i++) {
    const name = pick();
    if (!taken.has(name)) return name;
  }
  const base = pick();
  let n = 2;
  while (taken.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}
