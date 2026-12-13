import { DECKS, type CardKind, type DeckId, type FrenchKind, type SortKey, type Suit } from '../engine/cards';
import { DEFAULT_RULES, ESS_RULES, GNAV_RULES, type Rules } from '../engine/rules';
import { lang, t } from '../i18n';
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
  kille: t('Harlekinen. Lekens högsta kort, och spelet har fått sitt namn efter det.'),
  gok: t('Göken. Lekens näst högsta kort.'),
  husar: t('En ryttare i uniform. Tredje högst.'),
  gris: t('Grisen. Fjärde högst.'),
  kavall: t('Kavallen, en riddarhjälm. Femte högst.'),
  vardshus: t('Värdshuset. Det lägsta av de höga klädda korten, strax över 12.'),
  krans: t('Kransen. Det högsta av de tre låga klädda korten, under 1. Hörnet visar 0.'),
  potta: t('Pottan. Näst lägst i leken. Hörnet visar 0.'),
  blare: t('Blaren. Lekens lägsta kort. Hörnet visar 0.'),
  // Gnavleken
  gjok: t('Gjøken, gnavlekens högsta kort. Motsvarar Göken.'),
  dragon: t('Dragonen, en ryttare. Näst högst i gnavleken.'),
  katt: t('Katten. Tredje högst.'),
  hest: t('Hästen. Fjärde högst.'),
  hus: t('Huset. Det lägsta av de höga klädda korten, strax över 12.'),
  potte: t('Potten. Tredje lägst i gnavleken, under 0. Delar figur med Pottan i killeleken.'),
  ugle: t('Ugglan. Näst lägst i gnavleken.'),
  narr: t('Narren. Gnavlekens lägsta kort – men den drar med sig andra i fallet.'),
};


function effectsFor(deck: DeckId, kind: CardKind): string[] {
  return deck === 'gnav' ? effectsIn(GNAV_RULES, 'Gnav', kind) : effectsIn(DEFAULT_RULES, 'Enkortskille', kind);
}

/** Vad sorten (eller valören, i den vanliga leken) gör med spelets standardregler. */
function effectsIn(rules: Rules, game: string, kind: SortKey): string[] {
  const out: string[] = [];
  const reaction = rules.swapReactions[kind];
  if (reaction) out.push(t('{game}: när någon vill byta till sig kortet {reaction}.', { game, reaction: REACTION_TEXT[reaction].replace(/\.$/, '') }));
  if (rules.revealOnDeal.includes(kind as CardKind)) out.push(t('{game}: visas för alla direkt när korten delas ut.', { game }));
  if (rules.foolKind === kind)
    out.push(t('{game}: är det lägst vid visningen förlorar även den eller de som har näst lägst kort ett liv.', { game }));
  if (rules.dealerRedraw.includes(kind as CardKind))
    out.push(t('{game}: drar given det ur leken läggs det bort och given drar ett nytt kort.', { game }));
  if (out.length === 0)
    out.push(
      t('{game}: ingen särskild verkan som standard – bara rangen räknas. Husreglerna kan ge kortet en reaktion vid byte.', { game }),
    );
  return out;
}

/** Ordningstal: 1:a, 2:a, 3:e … 21:a, 22:a (engelska: 1st, 2nd, 3rd …). */
function ord(n: number): string {
  if (lang() === 'en') {
    const teen = n % 100 >= 11 && n % 100 <= 13;
    const en = teen ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
    return `${n}${en}`;
  }
  const tail = n % 100 === 11 || n % 100 === 12 ? 'e' : n % 10 === 1 || n % 10 === 2 ? 'a' : 'e';
  return `${n}:${tail}`;
}

function place(i: number): string {
  return i === 0 ? t('Högst') : t('{n} högst', { n: ord(i + 1) });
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
        title: t('Sifferkort {hi}–{lo}', { hi, lo }),
        place: t('{from}–{to} högst', { from: ord(start + 1), to: ord(i) }),
        about: t('Sifferkorten rangordnas efter värdet: {hi} är högst och {lo} lägst. Hur många symboler kortet har visar värdet.', { hi, lo }),
        effects: [
          t('{game}: ingen särskild verkan – bara rangen räknas.', { game: deck === 'gnav' ? 'Gnav' : 'Enkortskille' }),
        ],
      });
      continue;
    }
    const key = k.key as CardKind;
    entries.push({
      kinds: [key],
      title: k.name,
      place: i === total - 1 ? t('Lägst') : place(i),
      about: ABOUT[key] ?? '',
      effects: effectsFor(deck, key),
    });
    i++;
  }
  return entries;
}

// ── Vanliga kortleken i Esskille ─────────────────────────────────────

export const ESS_INTRO = t(
  'Leken har 52 kort i fyra färger. I Esskille spelar färgen ingen roll: kung är högst, sedan dam, knekt och 10 ned till 2, och ess är lägst. Hörnet visar valören (Kn, D, K och E för knekt, dam, kung och ess).',
);

const allSuits = (value: number): CardKind[] => (['hj', 'sp', 'ru', 'kl'] as Suit[]).map((s) => `${s}-${value}` as CardKind);

/** Sidan Kortleken för Esskille: valörerna från kung ned till ess. */
export function essDeckEntries(): DeckEntry[] {
  const g = t('Esskille');
  return [
    {
      kinds: allSuits(13),
      title: t('Kung'),
      place: t('Högst'),
      about: t('Kungarna är högst i Esskille, i alla fyra färger.'),
      effects: effectsIn(ESS_RULES, g, 'kung'),
    },
    {
      kinds: allSuits(12),
      title: t('Dam'),
      place: place(1),
      about: t('Damerna är näst högst.'),
      effects: effectsIn(ESS_RULES, g, 'dam'),
    },
    {
      kinds: allSuits(11),
      title: t('Knekt'),
      place: place(2),
      about: t('Knektarna är tredje högst.'),
      effects: effectsIn(ESS_RULES, g, 'knekt'),
    },
    {
      kinds: Array.from({ length: 9 }, (_, i) => `hj-${10 - i}` as CardKind),
      title: t('Sifferkort {hi}–{lo}', { hi: 10, lo: 2 }),
      place: t('{from}–{to} högst', { from: ord(4), to: ord(12) }),
      about: t('Sifferkorten rangordnas efter värdet: 10 är högst och 2 lägst. Färgen spelar ingen roll, så två kort med samma värde är lika höga.'),
      effects: [t('{game}: ingen särskild verkan – bara rangen räknas.', { game: g })],
    },
    {
      kinds: allSuits(14),
      title: t('Ess'),
      place: t('Lägst'),
      about: t('Esset räknas som 1 och är lekens lägsta kort i Esskille – det kort man helst byter bort.'),
      effects: effectsIn(ESS_RULES, g, 'ess'),
    },
  ];
}

// ── Vanliga kortleken (Hjärter, parkerat) ────────────────────────────

export const FRENCH_INTRO = t(
  'Leken har 52 kort i fyra färger med 13 valörer i varje. Ess är högst, sedan kung, dam, knekt och 10 ned till 2. Hörnet visar valören (Kn, D, K och E för knekt, dam, kung och ess) och färgen.',
);

const values = (suit: Suit): FrenchKind[] =>
  Array.from({ length: 13 }, (_, i) => `${suit}-${14 - i}` as FrenchKind);

const SUIT_TEXT: Record<Suit, { place: string; about: string; effects: string[] }> = {
  hj: {
    place: t('1 poäng var'),
    about: t('Hjärter ger poäng, och poäng vill man undvika. Färgen har gett spelet dess namn.'),
    effects: [
      t('Hjärter: varje hjärter i dina stick ger 1 poäng.'),
      t('Hjärter brutet: hjärter får inte spelas ut förrän någon har lagt hjärter på ett annat stick, om du inte bara har hjärter kvar.'),
      t('Första sticket: där får man inte lägga hjärter om man har något annat.'),
    ],
  },
  sp: {
    place: t('Damen 13 poäng'),
    about: t('Spader är farlig på grund av damen. Kung och ess i spader kan tvinga dig att ta henne.'),
    effects: [t('Hjärter: bara spader dam ger poäng. Höga spader ges gärna bort vid kortbytet.')],
  },
  ru: {
    place: t('0 poäng'),
    about: t('Ruter ger inga poäng. En kort färg är bra att bli av med, så att du kan kasta poängkort när den spelas ut.'),
    effects: [t('Hjärter: ingen särskild verkan – högst ruter tar sticket när ruter spelas ut.')],
  },
  kl: {
    place: t('Klöver 2 börjar'),
    about: t('Klöver ger inga poäng. Den som har klöver 2 spelar ut i första sticket.'),
    effects: [t('Hjärter: klöver 2 spelar ut i första sticket, och ingen får lägga poängkort där om de kan undvika det.')],
  },
};

/** Sidan Kortleken för vanliga kortleken: spader dam och klöver 2 först, sedan färgerna. */
export function frenchDeckEntries(): DeckEntry[] {
  const order: Suit[] = ['hj', 'sp', 'ru', 'kl'];
  const suitTitle: Record<Suit, string> = { kl: t('Klöver'), ru: t('Ruter'), sp: t('Spader'), hj: t('Hjärter') };
  return [
    {
      kinds: ['sp-12'],
      title: t('Spader dam'),
      place: t('13 poäng'),
      about: t('Lekens farligaste kort. Den som tar henne i ett stick får 13 poäng, lika mycket som alla hjärter tillsammans.'),
      effects: [
        t('Hjärter: 13 poäng. Får inte läggas i första sticket om man har något annat.'),
        t('Ta hem allt: den som tar spader dam och alla hjärter får 0, och de andra 26 var.'),
      ],
    },
    {
      kinds: ['kl-2'],
      title: t('Klöver 2'),
      place: t('Första utspel'),
      about: t('Lekens lägsta klöver.'),
      effects: [t('Hjärter: den som har klöver 2 efter kortbytet spelar ut den i första sticket.')],
    },
    ...order.map((suit) => ({
      kinds: values(suit) as CardKind[],
      title: suitTitle[suit],
      place: SUIT_TEXT[suit].place,
      about: SUIT_TEXT[suit].about,
      effects: SUIT_TEXT[suit].effects,
    })),
  ];
}
