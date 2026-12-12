import { DECKS, kindName, type CardKind, type DeckId } from '../engine/cards';
import type { Rules as KilleRules, SwapReaction } from '../engine/rules';
import type { GameId } from '../games';
import type { Rules as HjarterRules } from '../games/hjarter';
import type { Rules as PlumpRules } from '../games/plump';
import { t } from '../i18n';

/** Ett avsnitt i regelpanelen. */
export interface RuleSection {
  title: string;
  /** Punkter i ordning. Text före ":" visas i fetstil. */
  items: string[];
  ordered?: boolean;
}

export interface RulesDoc {
  intro: string;
  sections: RuleSection[];
  /** Kortens rang, högst först. */
  ranking: string[];
}

export const REACTION_TEXT: Record<SwapReaction, string> = {
  refuse: t('visas och vägrar bytet. Frågaren behåller sitt kort.'),
  stop: t('visas och stoppar rundan direkt. Alla visar sina kort.'),
  skip: t('säger "förbi". Frågaren byter i stället med nästa spelare.'),
  penalty: t('hugger. Frågaren förlorar ett liv och får inget byte.'),
  undo: t('jamar. Alla byten i rundan går tillbaka och frågaren förlorar ett liv.'),
};

function ranking(deck: DeckId): string[] {
  return [...DECKS[deck]].reverse().map((k) => k.name);
}

function lives(n: number): string {
  return n === 1 ? t('1 liv') : t('{n} liv', { n });
}

function killeDoc(game: 'enkortskille' | 'gnav', r: KilleRules): RulesDoc {
  const gnav = game === 'gnav';
  const reactions = (Object.entries(r.swapReactions) as [CardKind, SwapReaction][])
    .filter(([, v]) => v)
    .map(([k, v]) => `${kindName(k)}: ${REACTION_TEXT[v]}`);

  const special: string[] = [...reactions];
  if (reactions.length === 0) special.push('Inga kort reagerar vid byte i det här partiet. Alla byten går igenom.');
  for (const k of r.revealOnDeal) {
    special.push(t('{card}: visas för alla direkt när korten delas ut.', { card: kindName(k) }));
  }
  if (r.foolKind) {
    special.push(
      t('{card}: har den lägst kort förlorar även den eller de som har näst lägst ett liv.', { card: kindName(r.foolKind) }),
    );
  }
  if (r.dealerRedraw.length) {
    special.push(
      t('Given: drar hen {cards} ur leken läggs kortet bort och hen drar igen.', {
        cards: r.dealerRedraw.map((k) => kindName(k)).join(` ${t('eller')} `),
      }),
    );
  }

  return {
    intro: gnav
      ? t('Gnav är den norsk-danska släktingen till Kille. Alla har ett dolt kort och försöker slippa sitta med det lägsta.')
      : t('Alla har ett dolt kort. Behåll det eller byt med grannen – den som har lägst kort när korten visas förlorar ett liv.'),
    sections: [
      {
        title: t('Så går en runda till'),
        ordered: true,
        items: [
          t('Utdelning: alla får ett dolt kort. Bara du ser ditt eget.'),
          t('Din tur: spelaren till vänster om given börjar. Du väljer att behålla ditt kort eller byta med grannen till vänster (markerad i ockra).'),
          t('Byten: när någon byter med dig får du deras kort. Du vet då vilket kort du gav bort – det står på spelaren tills det byts vidare.'),
          t('Given sist: given spelar sist och får byta med översta kortet i leken i stället för med en granne.'),
          r.tieRule === 'allLose'
            ? t('Visning: alla visar sina kort. Alla som har det lägsta kortet förlorar ett liv.')
            : t('Visning: alla visar sina kort. Den som har lägst förlorar ett liv.'),
          t('Nästa runda: given flyttas ett steg åt vänster.'),
        ],
      },
      {
        title: t('Särskilda kort'),
        items: special,
      },
      {
        title: t('Husregler i det här partiet'),
        items: [
          t('Liv: alla börjar med {lives}. Den som når 0 liv är ute.', { lives: lives(r.startingLives) }),
          r.tieRule === 'allLose'
            ? t('Lika lägsta kort: alla som har det lägsta kortet förlorar ett liv.')
            : t('Lika lägsta kort: ingen förlorar ett liv den rundan.'),
          r.swapWithEliminated
            ? t('Utslagna spelare: man kan byta med dem som redan är ute.')
            : t('Utslagna spelare: de hoppas över – du byter med nästa spelare som är kvar.'),
          t('Alla skulle åka ut: om alla kvarvarande skulle förlora sitt sista liv räknas rundan inte.'),
        ],
      },
      {
        title: t('Vinnare'),
        items: [t('Den som är kvar sist vinner partiet.')],
      },
    ],
    ranking: ranking(r.deck),
  };
}

interface FemkortRules {
  startingChips: number;
  ante: number;
  loserPaymentsTo: 'winner' | 'nextPot';
}

function femkortDoc(r: FemkortRules): RulesDoc {
  return {
    intro: t('Ett stickspel om marker. Bara den som vågar knacka kan vinna potten – men den som knackar och förlorar får betala.'),
    sections: [
      {
        title: t('Så går en giv till'),
        ordered: true,
        items: [
          t('Insats: alla lägger {ante} marker i potten och får tre kort.', { ante: r.ante }),
          t('Knacka, avvakta eller passa: med början till vänster om given väljer var och en. Knacka betyder att du vill spela om potten. Passa betyder att du lägger dig för den här given.'),
          t('Avvakta: du får vänta och se, men bara så länge ingen har knackat. Knackar någon senare får de som avvaktat välja igen: knacka eller passa.'),
          t('Fler kort: de som knackat får två kort till, så att de har fem.'),
          t('Stick: de som knackat spelar fem stick. Den som tar ett stick spelar ut i nästa.'),
          t('Sista sticket: den som tar det femte sticket vinner potten.'),
        ],
      },
      {
        title: t('Att spela ett stick'),
        items: [
          t('Ta över: du måste lägga ett kort som är lika högt eller högre än det som leder sticket, om du har ett.'),
          t('Kan du inte ta över: då får du lägga vilket kort du vill.'),
          t('Lika höga kort: det senast spelade vinner sticket.'),
          t('I handen: kort du inte får spela är nedtonade. Tryck en gång för att välja ett kort och en gång till för att spela det.'),
        ],
      },
      {
        title: t('Potten och betalning'),
        items: [
          t('Ingen knackar: given räknas inte och potten står kvar till nästa giv.'),
          t('Bara en knackar: hen vinner potten direkt, utan stickspel.'),
          r.loserPaymentsTo === 'winner'
            ? t('Förlorare: varje knackare som inte tog sista sticket betalar lika mycket som potten innehöll (högst vad hen har) till vinnaren.')
            : t('Förlorare: varje knackare som inte tog sista sticket betalar lika mycket som potten innehöll (högst vad hen har) till nästa pott.'),
        ],
      },
      {
        title: t('Husregler i det här partiet'),
        items: [
          t('Marker: alla börjar med {chips}.', { chips: r.startingChips }),
          t('Insats: {ante} per giv.', { ante: r.ante }),
          t('Ute: den som har slut på marker är ute. Den som är kvar sist vinner.'),
        ],
      },
    ],
    ranking: ranking('kille'),
  };
}

interface KrypRules {
  startingLives: number;
  mustHead: boolean;
}

function krypDoc(r: KrypRules): RulesDoc {
  return {
    intro: t('Ett stickspel där man vill bli av med sina höga kort i tid. Den som sitter med högst kort i sista sticket förlorar.'),
    sections: [
      {
        title: t('Så går en giv till'),
        ordered: true,
        items: [
          t('Utdelning: hela leken delas ut jämnt. Kort som blir över läggs dolda åt sidan.'),
          t('Första sticket: spelaren till vänster om given spelar ut.'),
          t('Stick: var och en lägger ett kort. Högst kort tar sticket och spelar ut i nästa.'),
          t('Sista sticket: när alla har ett kort kvar spelas det sista sticket. Den som lägger högst kort där förlorar ett liv.'),
        ],
      },
      {
        title: t('Att spela ett stick'),
        items: [
          t('Ta över: lägg ett kort som är lika högt eller högre än det som leder sticket.'),
          r.mustHead
            ? t('Krypa: bara om du inte kan ta över får du krypa, det vill säga lägga ditt lägsta kort.')
            : t('Krypa: i stället för att ta över får du alltid krypa, det vill säga lägga ditt lägsta kort.'),
          t('Lika höga kort: det senast spelade vinner sticket.'),
          t('I handen: kort du inte får spela är nedtonade. Tryck en gång för att välja ett kort och en gång till för att spela det.'),
        ],
      },
      {
        title: t('Husregler i det här partiet'),
        items: [
          t('Liv: alla börjar med {lives}. Den som når 0 liv är ute.', { lives: lives(r.startingLives) }),
          t('Lika högst i sista sticket: alla som har det högsta kortet förlorar ett liv.'),
          t('Alla skulle åka ut: då räknas given inte.'),
          t('Den som är kvar sist vinner.'),
        ],
      },
    ],
    ranking: ranking('kille'),
  };
}

function hjarterDoc(r: HjarterRules): RulesDoc {
  return {
    intro: t('Ett stickspel med vanlig kortlek där man vill undvika poäng. Varje hjärter ger 1 poäng och spader dam 13. Lägst poäng vinner.'),
    sections: [
      {
        title: t('Så går en giv till'),
        ordered: true,
        items: [
          t('Utdelning: fyra spelare får 13 kort var.'),
          r.passing
            ? t('Kortbyte: alla väljer tre kort att ge bort, samtidigt. Första given till vänster, sedan till höger, sedan till den mitt emot, och var fjärde giv byter ingen.')
            : t('Kortbyte: inget byte (husregel).'),
          t('Första sticket: den som har klöver 2 spelar ut den.'),
          t('Stick: var och en lägger ett kort. Högst kort i den utspelade färgen tar sticket och spelar ut i nästa.'),
          t('Poäng: när alla 13 stick är spelade får var och en poäng för hjärter och spader dam i sina stick.'),
        ],
      },
      {
        title: t('Att spela ett stick'),
        items: [
          t('Bekänna färg: du måste lägga samma färg som spelades ut om du kan. Annars får du lägga vad du vill.'),
          t('Hjärter är brutet: hjärter får inte spelas ut förrän någon har lagt hjärter på ett annat stick, om du inte bara har hjärter kvar.'),
          t('Första sticket: där får du inte lägga hjärter eller spader dam, om du har något annat att lägga.'),
          t('I handen: kort du inte får spela är nedtonade. Kort du fick vid bytet är markerade.'),
        ],
      },
      {
        title: t('Poäng'),
        items: [
          t('Hjärter: 1 poäng per kort, 13 totalt.'),
          t('Spader dam: 13 poäng.'),
          t('Ta hem allt: den som tar alla 26 poäng får 0, och alla andra får 26.'),
          t('Slut: när någon når {score} poäng slutar partiet. Den med lägst poäng vinner.', { score: r.endScore }),
        ],
      },
    ],
    ranking: [t('Ess'), t('Kung'), t('Dam'), t('Knekt'), '10', '9', '8', '7', '6', '5', '4', '3', '2'],
  };
}

function plumpDoc(r: PlumpRules): RulesDoc {
  const order = r.order === 'nerUpp' ? t('ner till 1 och sedan upp igen') : t('ner till 1');
  return {
    intro: t('Ett stickspel med vanlig kortlek där man säger i förväg hur många stick man ska ta. Den som får precis sitt bud får poäng, de andra plumpar.'),
    sections: [
      {
        title: t('Så går en giv till'),
        ordered: true,
        items: [
          t('Utdelning: första given får alla {n} kort (färre om korten inte räcker), sedan ett kort mindre för varje giv, {order}.', {
            n: r.startCards,
            order,
          }),
          r.trump ? t('Trumf: kortet efter utdelningen vänds, och dess färg är trumf. Finns inget kort kvar spelas given utan trumf.') : t('Trumf: ingen (husregel).'),
          t('Bud: med början till vänster om given säger alla hur många stick de ska ta. Given bjuder sist.'),
          r.noEvenBids
            ? t('Det får inte gå jämnt ut: den som bjuder sist får inte göra summan av buden lika med antalet stick. Någon måste plumpa.')
            : t('Buden får gå jämnt ut (husregel).'),
          t('Stick: den till vänster om given spelar ut. Högst kort i utspelad färg tar sticket, eller högst trumf, och spelar ut i nästa.'),
        ],
      },
      {
        title: t('Att spela ett stick'),
        items: [
          t('Bekänna färg: du måste lägga samma färg som spelades ut om du kan. Annars får du lägga vad du vill.'),
          t('I handen: kort du inte får spela är nedtonade.'),
        ],
      },
      {
        title: t('Poäng'),
        items: [
          t('Precis ditt bud: 10 poäng plus budet. Bjöd du 3 och tog 3 stick får du 13.'),
          t('Noll: bjöd du 0 och tog inga stick får du 5.'),
          t('Plump: tog du fler eller färre stick än du bjöd får du 0.'),
          t('Slut: efter sista given vinner den med flest poäng.'),
        ],
      },
    ],
    ranking: [t('Ess'), t('Kung'), t('Dam'), t('Knekt'), '10', '9', '8', '7', '6', '5', '4', '3', '2'],
  };
}

export function rulesDoc(game: GameId, rules: unknown): RulesDoc {
  switch (game) {
    case 'femkortskille':
      return femkortDoc(rules as FemkortRules);
    case 'krypkille':
      return krypDoc(rules as KrypRules);
    case 'hjarter':
      return hjarterDoc(rules as HjarterRules);
    case 'plump':
      return plumpDoc(rules as PlumpRules);
    default:
      return killeDoc(game, rules as KilleRules);
  }
}

/** Förklaringen av "Granne", som inte visas för stickspelen. */
export const NEIGHBOUR_TERM = t('Granne: den du kan byta med. Märks i ockra.');

export const GENERAL_TERMS: string[] = [
  t('Giv: den som delar ut. Märks "Giv" vid namnet.'),
  NEIGHBOUR_TERM,
  t('Bot: en datorspelare. AI: en människa som datorn spelar åt för tillfället.'),
  t('Tid per drag: syns som en stapel. När tiden är slut görs ett drag automatiskt.'),
];
