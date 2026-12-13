import { DECKS, kindName, type DeckId, type SortKey } from '../engine/cards';
import type { Rules as KilleRules, SwapReaction } from '../engine/rules';
import type { GameId } from '../games';
import type { Rules as HjarterRules } from '../games/hjarter';
import type { Rules as PlumpRules } from '../games/plump';
import type { Rules as VandattaRules } from '../games/vandatta';
import type { Rules as ChicagoRules } from '../games/chicago';
import type { Rules as MahjongRules } from '../games/mahjong';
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

const FRENCH_RANKING = [t('Ess'), t('Kung'), t('Dam'), t('Knekt'), '10', '9', '8', '7', '6', '5', '4', '3', '2'];

function vandattaDoc(r: VandattaRules): RulesDoc {
  return {
    intro: t('Lägg kort i samma färg eller valör som det översta i högen. Åttan får läggas när som helst och byter färg. Den som först blir av med sina kort vinner given.'),
    sections: [
      {
        title: t('Så går en giv till'),
        ordered: true,
        items: [
          t('Utdelning: alla får {n} kort (färre om leken inte räcker). Nästa kort vänds upp och börjar kasthögen. Är det en åtta stoppas den tillbaka i leken.', { n: r.handSize }),
          t('Din tur: lägg ett kort i samma färg eller valör som det översta i kasthögen. Spelaren till vänster om given börjar.'),
          t('Åttan: får läggas på vad som helst. Den som lägger den väljer vilken färg som ska gälla.'),
          t('Dra: kan eller vill du inte lägga drar du ett kort ur leken, högst {n} på samma tur. Passar det dragna kortet får du lägga det.', { n: r.maxDraws }),
          t('Passa: har du dragit så många kort du får, eller är leken slut, passar du.'),
          t('Slut på leken: då blandas kasthögen, utom det översta kortet, till en ny lek.'),
          t('Given är slut: när någon har lagt sitt sista kort. Kan ingen lägga eller dra slutar given ändå.'),
        ],
      },
      {
        title: t('Straffpoäng'),
        items: [
          t('Kort kvar på hand: de andra får straffpoäng för korten de har kvar.'),
          t('Åtta: 50 poäng.'),
          t('Kung, dam och knekt: 10 poäng.'),
          t('Ess: 1 poäng. Övriga kort: valören.'),
          t('Slut: när någon når {score} straffpoäng slutar partiet. Den med lägst poäng vinner.', { score: r.endScore }),
        ],
      },
    ],
    ranking: FRENCH_RANKING,
  };
}

function chicagoDoc(r: ChicagoRules): RulesDoc {
  return {
    intro: t('Poker och stick med vanlig kortlek. Byt kort för att få poänghänder, och spara ett högt kort till sista sticket. Först till {score} poäng vinner.', { score: r.targetScore }),
    sections: [
      {
        title: t('Så går en giv till'),
        ordered: true,
        items: [
          t('Utdelning: alla får fem kort.'),
          t('Byte: med början till vänster om given lägger var och en bort hur många kort hen vill och får lika många nya. Man får också behålla alla.'),
          t('Pokerpoäng: efter första och andra bytet får den med bäst pokerhand poäng. Är de bästa händerna exakt lika får ingen poäng.'),
          t('Tredje bytet: efter det blir det inga pokerpoäng direkt, utan stickspel.'),
          r.chicago
            ? t('Chicago: före stickspelet får var och en ropa Chicago. Den som ropar spelar ut och måste ta alla fem stick.')
            : t('Chicago: får inte ropas (husregel).'),
          t('Stick: spelaren till vänster om given spelar ut. Man måste bekänna färg om man kan. Högst kort i utspelad färg tar sticket och spelar ut i nästa.'),
          t('Efter stickspelet: den som tar sista sticket får 5 poäng. Sedan visas alla händer och den med bäst pokerhand får poäng igen.'),
        ],
      },
      {
        title: t('Pokerpoäng'),
        items: [
          t('Par: 1. Två par: 2. Triss: 3.'),
          t('Stege: 4. Ess kan vara lägst, som i ess–5.'),
          t('Färg: 5. Kåk: 6. Fyrtal: 7.'),
          t('Färgstege: 8. Royal straight flush: 52.'),
        ],
      },
      {
        title: t('Husregler i det här partiet'),
        items: [
          t('Slut: när någon når {score} poäng slutar partiet. Den med flest poäng vinner.', { score: r.targetScore }),
          r.chicago ? t('Chicago: alla fem stick ger 15 poäng, annars −15. Då ges inga poäng för sista sticket.') : t('Chicago: av.'),
          r.lockAt46 ? t('46 poäng: den som har 46 poäng eller mer får inte byta kort.') : t('46 poäng: alla får byta kort (husregel).'),
        ],
      },
    ],
    ranking: FRENCH_RANKING,
  };
}

function mahjongDoc(r: MahjongRules): RulesDoc {
  return {
    intro: t('Ett brickspel för fyra. Bilda fyra kombinationer och ett par – den som först gör det vinner given.'),
    sections: [
      {
        title: t('Så går en giv till'),
        ordered: true,
        items: [
          r.flowers
            ? t('Brickor: 144 – bambu, cirklar och tecken 1–9, vindar, drakar, och blommor och årstider som läggs fram och ersätts.')
            : t('Brickor: 136 – bambu, cirklar och tecken 1–9 (fyra av varje), fyra vindar och tre drakar.'),
          t('Utdelning: alla får 13 brickor. Given är öst och börjar med att dra en fjortonde.'),
          t('Din tur: du drar en bricka och slänger en.'),
          t('Anrop: efter varje kast får de som kan anropa brickan svara inom 5 sekunder. Svarar du inte passar du.'),
          t('Slut: given slutar när någon vinner. Tar muren slut blir det oavgjort och inga poäng delas ut.'),
          r.rounds === 1
            ? t('Partiet: ett östvarv med fyra givar. Given flyttar efter varje giv, och flest poäng vinner.')
            : t('Partiet: {n} varv med fyra givar var. Given flyttar efter varje giv, och flest poäng vinner.', { n: r.rounds }),
        ],
      },
      {
        title: t('Kombinationer och anrop'),
        items: [
          t('Chow: tre i följd i samma färg. Får bara anropas av nästa spelare.'),
          t('Pung: tre lika. Får anropas av alla.'),
          t('Kong: fyra lika. Du drar en ersättningsbricka från murens slut. Fyra lika på handen (dold kong) och tillägg till en synlig pung görs på din tur.'),
          t('Mahjong!: vinst på en slängd bricka får alla anropa. Vinst går före pung och kong, som går före chow. Vid flera vinstanrop vinner den som sitter närmast efter den som slängde.'),
          t('Efter en pung eller chow slänger du direkt utan att dra.'),
        ],
      },
      {
        title: t('Poäng'),
        items: [
          t('Handens värde: 1 + summan av faan.'),
          t('+1 faan: själv-dragen vinst, dold hand, varje drakpung, pung i egen vind, pung i varvets vind.'),
          t('+3 faan: bara pungar och kongar, eller blandad färg (en färg plus vindar och drakar).'),
          t('+6 faan: ren färg (bara en färg).'),
          t('Vinst på slängd bricka: den som slängde betalar 2 × värdet. Själv-dragen: var och en av de tre andra betalar värdet.'),
        ],
      },
      {
        title: t('Husregler i det här partiet'),
        items: [
          r.flowers ? t('Blommor och årstider: med. Den egna ger 1 faan.') : t('Blommor och årstider: av.'),
          r.minFaan ? t('Minsta antal faan för vinst: {n}.', { n: r.minFaan }) : t('Minsta antal faan för vinst: inget.'),
        ],
      },
    ],
    ranking: [],
  };
}

export function rulesDoc(game: GameId, rules: unknown): RulesDoc {
  switch (game) {
    case 'vandatta':
      return vandattaDoc(rules as VandattaRules);
    case 'chicago':
      return chicagoDoc(rules as ChicagoRules);
    case 'hjarter':
      return hjarterDoc(rules as HjarterRules);
    case 'plump':
      return plumpDoc(rules as PlumpRules);
    case 'mahjong':
      return mahjongDoc(rules as MahjongRules);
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
