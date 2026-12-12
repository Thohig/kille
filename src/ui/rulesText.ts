import { DECKS, kindName, type CardKind, type DeckId } from '../engine/cards';
import type { Rules as KilleRules, SwapReaction } from '../engine/rules';
import type { GameId } from '../games';
import type { Rules as HjarterRules } from '../games/hjarter';
import type { Rules as PlumpRules } from '../games/plump';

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
  refuse: 'visas och vägrar bytet. Frågaren behåller sitt kort.',
  stop: 'visas och stoppar rundan direkt. Alla visar sina kort.',
  skip: 'säger "förbi". Frågaren byter i stället med nästa spelare.',
  penalty: 'hugger. Frågaren förlorar ett liv och får inget byte.',
  undo: 'jamar. Alla byten i rundan går tillbaka och frågaren förlorar ett liv.',
};

function ranking(deck: DeckId): string[] {
  return [...DECKS[deck]].reverse().map((k) => k.name);
}

function lives(n: number): string {
  return n === 1 ? '1 liv' : `${n} liv`;
}

function killeDoc(game: 'enkortskille' | 'gnav', r: KilleRules): RulesDoc {
  const gnav = game === 'gnav';
  const reactions = (Object.entries(r.swapReactions) as [CardKind, SwapReaction][])
    .filter(([, v]) => v)
    .map(([k, v]) => `${kindName(k)}: ${REACTION_TEXT[v]}`);

  const special: string[] = [...reactions];
  if (reactions.length === 0) special.push('Inga kort reagerar vid byte i det här partiet. Alla byten går igenom.');
  for (const k of r.revealOnDeal) {
    special.push(`${kindName(k)}: visas för alla direkt när korten delas ut.`);
  }
  if (r.foolKind) {
    special.push(
      `${kindName(r.foolKind)}: har den lägst kort förlorar även den eller de som har näst lägst ett liv.`,
    );
  }
  if (r.dealerRedraw.length) {
    special.push(
      `Given: drar hen ${r.dealerRedraw.map((k) => kindName(k)).join(' eller ')} ur leken läggs kortet bort och hen drar igen.`,
    );
  }

  return {
    intro: gnav
      ? 'Gnav är den norsk-danska släktingen till Kille. Alla har ett dolt kort och försöker slippa sitta med det lägsta.'
      : 'Alla har ett dolt kort. Behåll det eller byt med grannen – den som har lägst kort när korten visas förlorar ett liv.',
    sections: [
      {
        title: 'Så går en runda till',
        ordered: true,
        items: [
          'Utdelning: alla får ett dolt kort. Bara du ser ditt eget.',
          'Din tur: spelaren till vänster om given börjar. Du väljer att behålla ditt kort eller byta med grannen till vänster (markerad i ockra).',
          'Byten: när någon byter med dig får du deras kort. Du vet då vilket kort du gav bort – det står på spelaren tills det byts vidare.',
          'Given sist: given spelar sist och får byta med översta kortet i leken i stället för med en granne.',
          `Visning: alla visar sina kort. ${r.tieRule === 'allLose' ? 'Alla som har det lägsta kortet' : 'Den som har lägst'} förlorar ett liv.`,
          'Nästa runda: given flyttas ett steg åt vänster.',
        ],
      },
      {
        title: 'Särskilda kort',
        items: special,
      },
      {
        title: 'Husregler i det här partiet',
        items: [
          `Liv: alla börjar med ${lives(r.startingLives)}. Den som når 0 liv är ute.`,
          r.tieRule === 'allLose'
            ? 'Lika lägsta kort: alla som har det lägsta kortet förlorar ett liv.'
            : 'Lika lägsta kort: ingen förlorar ett liv den rundan.',
          r.swapWithEliminated
            ? 'Utslagna spelare: man kan byta med dem som redan är ute.'
            : 'Utslagna spelare: de hoppas över – du byter med nästa spelare som är kvar.',
          'Alla skulle åka ut: om alla kvarvarande skulle förlora sitt sista liv räknas rundan inte.',
        ],
      },
      {
        title: 'Vinnare',
        items: ['Den som är kvar sist vinner partiet.'],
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
    intro: 'Ett stickspel om marker. Bara den som vågar knacka kan vinna potten – men den som knackar och förlorar får betala.',
    sections: [
      {
        title: 'Så går en giv till',
        ordered: true,
        items: [
          `Insats: alla lägger ${r.ante} marker i potten och får tre kort.`,
          'Knacka, avvakta eller passa: med början till vänster om given väljer var och en. Knacka betyder att du vill spela om potten. Passa betyder att du lägger dig för den här given.',
          'Avvakta: du får vänta och se, men bara så länge ingen har knackat. Knackar någon senare får de som avvaktat välja igen: knacka eller passa.',
          'Fler kort: de som knackat får två kort till, så att de har fem.',
          'Stick: de som knackat spelar fem stick. Den som tar ett stick spelar ut i nästa.',
          'Sista sticket: den som tar det femte sticket vinner potten.',
        ],
      },
      {
        title: 'Att spela ett stick',
        items: [
          'Ta över: du måste lägga ett kort som är lika högt eller högre än det som leder sticket, om du har ett.',
          'Kan du inte ta över: då får du lägga vilket kort du vill.',
          'Lika höga kort: det senast spelade vinner sticket.',
          'I handen: kort du inte får spela är nedtonade. Tryck en gång för att välja ett kort och en gång till för att spela det.',
        ],
      },
      {
        title: 'Potten och betalning',
        items: [
          'Ingen knackar: given räknas inte och potten står kvar till nästa giv.',
          'Bara en knackar: hen vinner potten direkt, utan stickspel.',
          `Förlorare: varje knackare som inte tog sista sticket betalar lika mycket som potten innehöll (högst vad hen har) ${r.loserPaymentsTo === 'winner' ? 'till vinnaren' : 'till nästa pott'}.`,
        ],
      },
      {
        title: 'Husregler i det här partiet',
        items: [
          `Marker: alla börjar med ${r.startingChips}.`,
          `Insats: ${r.ante} per giv.`,
          'Ute: den som har slut på marker är ute. Den som är kvar sist vinner.',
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
    intro: 'Ett stickspel där man vill bli av med sina höga kort i tid. Den som sitter med högst kort i sista sticket förlorar.',
    sections: [
      {
        title: 'Så går en giv till',
        ordered: true,
        items: [
          'Utdelning: hela leken delas ut jämnt. Kort som blir över läggs dolda åt sidan.',
          'Första sticket: spelaren till vänster om given spelar ut.',
          'Stick: var och en lägger ett kort. Högst kort tar sticket och spelar ut i nästa.',
          'Sista sticket: när alla har ett kort kvar spelas det sista sticket. Den som lägger högst kort där förlorar ett liv.',
        ],
      },
      {
        title: 'Att spela ett stick',
        items: [
          'Ta över: lägg ett kort som är lika högt eller högre än det som leder sticket.',
          r.mustHead
            ? 'Krypa: bara om du inte kan ta över får du krypa, det vill säga lägga ditt lägsta kort.'
            : 'Krypa: i stället för att ta över får du alltid krypa, det vill säga lägga ditt lägsta kort.',
          'Lika höga kort: det senast spelade vinner sticket.',
          'I handen: kort du inte får spela är nedtonade. Tryck en gång för att välja ett kort och en gång till för att spela det.',
        ],
      },
      {
        title: 'Husregler i det här partiet',
        items: [
          `Liv: alla börjar med ${lives(r.startingLives)}. Den som når 0 liv är ute.`,
          'Lika högst i sista sticket: alla som har det högsta kortet förlorar ett liv.',
          'Alla skulle åka ut: då räknas given inte.',
          'Den som är kvar sist vinner.',
        ],
      },
    ],
    ranking: ranking('kille'),
  };
}

function hjarterDoc(r: HjarterRules): RulesDoc {
  return {
    intro: 'Ett stickspel med vanlig kortlek där man vill undvika poäng. Varje hjärter ger 1 poäng och spader dam 13. Lägst poäng vinner.',
    sections: [
      {
        title: 'Så går en giv till',
        ordered: true,
        items: [
          'Utdelning: fyra spelare får 13 kort var.',
          r.passing
            ? 'Kortbyte: alla väljer tre kort att ge bort, samtidigt. Första given till vänster, sedan till höger, sedan till den mitt emot, och var fjärde giv byter ingen.'
            : 'Kortbyte: inget byte (husregel).',
          'Första sticket: den som har klöver 2 spelar ut den.',
          'Stick: var och en lägger ett kort. Högst kort i den utspelade färgen tar sticket och spelar ut i nästa.',
          'Poäng: när alla 13 stick är spelade får var och en poäng för hjärter och spader dam i sina stick.',
        ],
      },
      {
        title: 'Att spela ett stick',
        items: [
          'Bekänna färg: du måste lägga samma färg som spelades ut om du kan. Annars får du lägga vad du vill.',
          'Hjärter är brutet: hjärter får inte spelas ut förrän någon har lagt hjärter på ett annat stick, om du inte bara har hjärter kvar.',
          'Första sticket: där får du inte lägga hjärter eller spader dam, om du har något annat att lägga.',
          'I handen: kort du inte får spela är nedtonade. Kort du fick vid bytet är markerade.',
        ],
      },
      {
        title: 'Poäng',
        items: [
          'Hjärter: 1 poäng per kort, 13 totalt.',
          'Spader dam: 13 poäng.',
          'Ta hem allt: den som tar alla 26 poäng får 0, och alla andra får 26.',
          `Slut: när någon når ${r.endScore} poäng slutar partiet. Den med lägst poäng vinner.`,
        ],
      },
    ],
    ranking: ['Ess', 'Kung', 'Dam', 'Knekt', '10', '9', '8', '7', '6', '5', '4', '3', '2'],
  };
}

function plumpDoc(r: PlumpRules): RulesDoc {
  const order = r.order === 'nerUpp' ? 'ner till 1 och sedan upp igen' : 'ner till 1';
  return {
    intro: 'Ett stickspel med vanlig kortlek där man säger i förväg hur många stick man ska ta. Den som får precis sitt bud får poäng, de andra plumpar.',
    sections: [
      {
        title: 'Så går en giv till',
        ordered: true,
        items: [
          `Utdelning: första given får alla ${r.startCards} kort (färre om korten inte räcker), sedan ett kort mindre för varje giv, ${order}.`,
          r.trump ? 'Trumf: kortet efter utdelningen vänds, och dess färg är trumf. Finns inget kort kvar spelas given utan trumf.' : 'Trumf: ingen (husregel).',
          'Bud: med början till vänster om given säger alla hur många stick de ska ta. Given bjuder sist.',
          r.noEvenBids
            ? 'Det får inte gå jämnt ut: den som bjuder sist får inte göra summan av buden lika med antalet stick. Någon måste plumpa.'
            : 'Buden får gå jämnt ut (husregel).',
          'Stick: den till vänster om given spelar ut. Högst kort i utspelad färg tar sticket, eller högst trumf, och spelar ut i nästa.',
        ],
      },
      {
        title: 'Att spela ett stick',
        items: [
          'Bekänna färg: du måste lägga samma färg som spelades ut om du kan. Annars får du lägga vad du vill.',
          'I handen: kort du inte får spela är nedtonade.',
        ],
      },
      {
        title: 'Poäng',
        items: [
          'Precis ditt bud: 10 poäng plus budet. Bjöd du 3 och tog 3 stick får du 13.',
          'Noll: bjöd du 0 och tog inga stick får du 5.',
          'Plump: tog du fler eller färre stick än du bjöd får du 0.',
          'Slut: efter sista given vinner den med flest poäng.',
        ],
      },
    ],
    ranking: ['Ess', 'Kung', 'Dam', 'Knekt', '10', '9', '8', '7', '6', '5', '4', '3', '2'],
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

export const GENERAL_TERMS: string[] = [
  'Giv: den som delar ut. Märks "Giv" vid namnet.',
  'Granne: den du kan byta med. Märks i ockra.',
  'Bot: en datorspelare. AI: en människa som datorn spelar åt för tillfället.',
  'Tid per drag: syns som en stapel. När tiden är slut görs ett drag automatiskt.',
];
