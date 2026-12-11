import { DECKS, type CardKind, type DeckId } from '../engine/cards';
import { DEFAULT_RULES, GNAV_RULES, type Rules } from '../engine/rules';
import { REACTION_TEXT } from './rulesText';

/** En rad på sidan Kortleken: ett kort, eller en grupp sifferkort. */
export interface DeckEntry {
  kinds: CardKind[];
  title: string;
  /** "Högst", "2:a" … räknat från toppen. */
  place: string;
  about: string;
  /** Vad kortet gör i spelen, med spelets namn före ":". */
  effects: string[];
}

const ABOUT: Partial<Record<CardKind, string>> = {
  // Killeleken
  kille: 'Harlekinen. Lekens högsta kort, och spelet har fått sitt namn efter det. I originalleken har kortet en ockra inre ram.',
  gok: 'Göken. Lekens näst högsta kort.',
  husar: 'En ryttare i uniform. Tredje högst.',
  gris: 'Grisen. Fjärde högst.',
  kavall: 'Kavallen, en riddarhjälm. Femte högst.',
  vardshus: 'Värdshuset. Det lägsta av de höga klädda korten, strax över 12.',
  krans: 'Kransen. Det högsta av de tre låga klädda korten, under 1. Hörnet visar 0.',
  potta: 'Pottan. Näst lägst i leken. Hörnet visar 0.',
  blare: 'Blaren. Lekens lägsta kort. Hörnet visar 0.',
  // Gnavleken
  gjok: 'Gjøken, gnavlekens högsta kort. Motsvarar Göken.',
  dragon: 'Dragonen, en ryttare. Näst högst i gnavleken.',
  katt: 'Katten. Tredje högst.',
  hest: 'Hästen. Fjärde högst.',
  hus: 'Huset. Det lägsta av de höga klädda korten, strax över 12.',
  potte: 'Potten. Tredje lägst i gnavleken, under 0. Delar figur med Pottan i killeleken.',
  ugle: 'Ugglan. Näst lägst i gnavleken.',
  narr: 'Narren. Gnavlekens lägsta kort – men den drar med sig andra i fallet.',
};

export const TRICK_NOTE = 'I Femkortskille och Krypkille räknas bara rangen: högre kort tar sticket, och vid lika vinner det senast spelade.';

function effectsFor(deck: DeckId, kind: CardKind): string[] {
  const rules: Rules = deck === 'gnav' ? GNAV_RULES : DEFAULT_RULES;
  const game = deck === 'gnav' ? 'Gnav' : 'Enkortskille';
  const out: string[] = [];
  const reaction = rules.swapReactions[kind];
  if (reaction) out.push(`${game}: när någon vill byta till sig kortet ${REACTION_TEXT[reaction].replace(/\.$/, '')}.`);
  if (rules.revealOnDeal.includes(kind)) out.push(`${game}: visas för alla direkt när korten delas ut.`);
  if (rules.foolKind === kind)
    out.push(`${game}: är det lägst vid visningen förlorar även den eller de som har näst lägst kort ett liv.`);
  if (rules.dealerRedraw.includes(kind))
    out.push(`${game}: drar given det ur leken läggs det bort och given drar ett nytt kort.`);
  if (out.length === 0)
    out.push(
      `${game}: ingen särskild verkan som standard – bara rangen räknas. Husreglerna kan ge kortet en reaktion vid byte.`,
    );
  return out;
}

/** Svenskt ordningstal: 1:a, 2:a, 3:e … 21:a, 22:a. */
function ord(n: number): string {
  const tail = n % 100 === 11 || n % 100 === 12 ? 'e' : n % 10 === 1 || n % 10 === 2 ? 'a' : 'e';
  return `${n}:${tail}`;
}

function place(i: number): string {
  return i === 0 ? 'Högst' : `${ord(i + 1)} högst`;
}

/** Leken från högst till lägst, med sifferkorten samlade i en rad. */
export function deckEntries(deck: DeckId): DeckEntry[] {
  const kinds = [...DECKS[deck]].reverse();
  const total = kinds.length;
  const entries: DeckEntry[] = [];
  let i = 0;
  while (i < total) {
    const k = kinds[i];
    if (!k.figure) {
      const start = i;
      const nums: CardKind[] = [];
      while (i < total && !kinds[i].figure) nums.push(kinds[i++].key as CardKind);
      const hi = nums[0];
      const lo = nums.at(-1)!;
      entries.push({
        kinds: nums,
        title: `Sifferkort ${hi}–${lo}`,
        place: `${ord(start + 1)}–${ord(i)} högst`,
        about: `Sifferkorten rangordnas efter värdet: ${hi} är högst och ${lo} lägst. Kortet visar en stor siffra${deck === 'gnav' ? '' : ' (i Minimal-leken prickar)'}.`,
        effects: [
          `${deck === 'gnav' ? 'Gnav' : 'Enkortskille'}: ingen särskild verkan – bara rangen räknas.`,
        ],
      });
      continue;
    }
    const key = k.key as CardKind;
    entries.push({
      kinds: [key],
      title: k.name,
      place: i === total - 1 ? 'Lägst' : place(i),
      about: ABOUT[key] ?? '',
      effects: effectsFor(deck, key),
    });
    i++;
  }
  return entries;
}
