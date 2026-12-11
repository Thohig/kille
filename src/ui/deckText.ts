import { DECKS, SUIT_NAME, type CardKind, type DeckId, type FrenchKind, type Suit } from '../engine/cards';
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
  kille: 'Harlekinen. Lekens högsta kort, och spelet har fått sitt namn efter det.',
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
        about: `Sifferkorten rangordnas efter värdet: ${hi} är högst och ${lo} lägst. Hur många symboler kortet har visar värdet.`,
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

// ── Vanliga kortleken (Hjärter) ──────────────────────────────────────

export const FRENCH_INTRO =
  'Leken har 52 kort i fyra färger med 13 valörer i varje. Ess är högst, sedan kung, dam, knekt och 10 ned till 2. Hörnet visar valören (Kn, D, K och E för knekt, dam, kung och ess) och färgen.';

const values = (suit: Suit): FrenchKind[] =>
  Array.from({ length: 13 }, (_, i) => `${suit}-${14 - i}` as FrenchKind);

const SUIT_TEXT: Record<Suit, { place: string; about: string; effects: string[] }> = {
  hj: {
    place: '1 poäng var',
    about: 'Hjärter ger poäng, och poäng vill man undvika. Färgen har gett spelet dess namn.',
    effects: [
      'Hjärter: varje hjärter i dina stick ger 1 poäng.',
      'Hjärter brutet: hjärter får inte spelas ut förrän någon har lagt hjärter på ett annat stick, om du inte bara har hjärter kvar.',
      'Första sticket: där får man inte lägga hjärter om man har något annat.',
    ],
  },
  sp: {
    place: 'Damen 13 poäng',
    about: 'Spader är farlig på grund av damen. Kung och ess i spader kan tvinga dig att ta henne.',
    effects: ['Hjärter: bara spader dam ger poäng. Höga spader ges gärna bort vid kortbytet.'],
  },
  ru: {
    place: '0 poäng',
    about: 'Ruter ger inga poäng. En kort färg är bra att bli av med, så att du kan kasta poängkort när den spelas ut.',
    effects: ['Hjärter: ingen särskild verkan – högst ruter tar sticket när ruter spelas ut.'],
  },
  kl: {
    place: 'Klöver 2 börjar',
    about: 'Klöver ger inga poäng. Den som har klöver 2 spelar ut i första sticket.',
    effects: ['Hjärter: klöver 2 spelar ut i första sticket, och ingen får lägga poängkort där om de kan undvika det.'],
  },
};

/** Sidan Kortleken för vanliga kortleken: spader dam och klöver 2 först, sedan färgerna. */
export function frenchDeckEntries(): DeckEntry[] {
  const order: Suit[] = ['hj', 'sp', 'ru', 'kl'];
  return [
    {
      kinds: ['sp-12'],
      title: 'Spader dam',
      place: '13 poäng',
      about: 'Lekens farligaste kort. Den som tar henne i ett stick får 13 poäng, lika mycket som alla hjärter tillsammans.',
      effects: [
        'Hjärter: 13 poäng. Får inte läggas i första sticket om man har något annat.',
        'Ta hem allt: den som tar spader dam och alla hjärter får 0, och de andra 26 var.',
      ],
    },
    {
      kinds: ['kl-2'],
      title: 'Klöver 2',
      place: 'Första utspel',
      about: 'Lekens lägsta klöver.',
      effects: ['Hjärter: den som har klöver 2 efter kortbytet spelar ut den i första sticket.'],
    },
    ...order.map((suit) => ({
      kinds: values(suit) as CardKind[],
      title: SUIT_NAME[suit],
      place: SUIT_TEXT[suit].place,
      about: SUIT_TEXT[suit].about,
      effects: SUIT_TEXT[suit].effects,
    })),
  ];
}
