import { DECKS, kindName, type DeckId, type SortKey } from '../engine/cards';
import type { Rules as KilleRules, SwapReaction } from '../engine/rules';
import type { GameId } from '../games';
import type { Rules as HjarterRules } from '../games/hjarter';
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

function killeDoc(r: KilleRules): RulesDoc {
  const reactions = (Object.entries(r.swapReactions) as [SortKey, SwapReaction][])
    .filter(([, v]) => v)
    .map(([k, v]) => `${kindName(k)}: ${REACTION_TEXT[v]}`);

  const special: string[] = [...reactions];
  if (r.deck === 'french') special.unshift(t('Kortleken: vanlig kortlek med 52 kort. Ess är lägst och kung högst; färgen spelar ingen roll.'));
  if (reactions.length === 0) special.push(t('Inga kort reagerar vid byte i det här partiet. Alla byten går igenom.'));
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
    intro: t('Alla har ett dolt kort. Behåll det eller byt med grannen – den som har lägst kort när korten visas förlorar ett liv.'),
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

export function rulesDoc(game: GameId, rules: unknown): RulesDoc {
  switch (game) {
    case 'hjarter':
      return hjarterDoc(rules as HjarterRules);
    default:
      return killeDoc(rules as KilleRules);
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
