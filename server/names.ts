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

/**
 * Orter för bordens namn, "Bordet i Gränna". Bara orter som tar "i", och inga som liknar
 * spelarnamnen. Bordstjänsten skickar bara orten; klienten sätter ihop texten på sitt språk.
 */
export const PLACES = [
  'Gränna', 'Kivik', 'Ystad', 'Visby', 'Mora', 'Leksand', 'Rättvik', 'Falun', 'Sigtuna', 'Vadstena',
  'Skanör', 'Båstad', 'Höganäs', 'Simrishamn', 'Torekov', 'Mölle', 'Arvika', 'Sunne', 'Filipstad', 'Kiruna',
  'Jokkmokk', 'Arjeplog', 'Luleå', 'Piteå', 'Umeå', 'Skellefteå', 'Östersund', 'Åre', 'Sundsvall', 'Hudiksvall',
  'Söderhamn', 'Gävle', 'Sala', 'Västerås', 'Köping', 'Arboga', 'Örebro', 'Askersund', 'Nora', 'Lindesberg',
  'Karlstad', 'Kristinehamn', 'Säffle', 'Åmål', 'Vänersborg', 'Trollhättan', 'Lidköping', 'Mariestad', 'Skara', 'Falköping',
  'Ulricehamn', 'Borås', 'Alingsås', 'Kungälv', 'Marstrand', 'Lysekil', 'Strömstad', 'Uddevalla', 'Varberg', 'Falkenberg',
  'Halmstad', 'Laholm', 'Ängelholm', 'Helsingborg', 'Landskrona', 'Lund', 'Malmö', 'Trelleborg', 'Kristianstad', 'Åhus',
  'Karlshamn', 'Ronneby', 'Karlskrona', 'Kalmar', 'Borgholm', 'Vimmerby', 'Västervik', 'Eksjö', 'Växjö', 'Ljungby',
  'Värnamo', 'Jönköping', 'Huskvarna', 'Tranås', 'Motala', 'Linköping', 'Norrköping', 'Söderköping', 'Nyköping', 'Trosa',
  'Strängnäs', 'Mariefred', 'Eskilstuna', 'Enköping', 'Uppsala', 'Östhammar', 'Öregrund', 'Norrtälje', 'Vaxholm', 'Södertälje',
  'Kramfors', 'Härnösand', 'Örnsköldsvik', 'Sollefteå', 'Haparanda', 'Kalix', 'Sveg', 'Särna', 'Älvdalen', 'Orsa',
  'Hedemora', 'Avesta', 'Ludvika', 'Hjo', 'Tidaholm',
];

/**
 * En ort som inget annat bord har. Är alla upptagna (fler bord än orter) läggs en siffra till,
 * "Gränna 2". `random(n)` ger ett heltal 0 ≤ x < n (för tester).
 */
export function randomPlace(taken: ReadonlySet<string>, random: (n: number) => number = randomInt): string {
  const free = PLACES.filter((p) => !taken.has(p));
  if (free.length) return free[random(free.length)]!;
  const base = PLACES[random(PLACES.length)]!;
  let n = 2;
  while (taken.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}
