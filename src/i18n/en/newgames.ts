// Vändåtta och Chicago: spelborden, husreglerna och regeltexterna.
export const newgames: Record<string, string> = {
  // Spelväljaren och startsidan
  'Lägg samma färg eller valör – åttan byter färg. Bli först av med korten.': 'Play the same suit or rank – an eight changes the suit. Be first to get rid of your cards.',
  'Poker och stick – byt kort för poänghänder och ta sista sticket. Först till 52.': 'Poker and tricks – swap cards for scoring hands and take the last trick. First to 52.',
  'Enkortskille, Esskille, Chicago och Plump – med andra eller mot botar.': 'Enkortskille, Chase the Ace, Chicago and Plump – with others or against bots.',
  // Mahjong
  Mahjong: 'Mahjong',
  'Klassiska brickor för fyra. Bilda fyra kombinationer och ett par.': 'Classic tiles for four. Make four sets and a pair.',
  // Esskille
  Esskille: 'Chase the Ace',
  'Enkortskille med vanlig kortlek. Ess är lägst, och kungen vägrar byte.': 'Enkortskille with a standard deck. Aces are low, and the king refuses a swap.',
  'Kortleken: vanlig kortlek med 52 kort. Ess är lägst och kung högst; färgen spelar ingen roll.': 'The deck: a standard 52-card deck. Aces are lowest and kings highest; suits do not matter.',
  'Vändåtta, Chicago, Hjärter och Plump': 'Crazy Eights, Chicago, Hearts and Plump',
  'Högst till vänster, lägst till höger.': 'Highest on the left, lowest on the right.',

  // Husregler
  'Kort per spelare': 'Cards per player',
  'Kort man får dra per tur': 'Cards you may draw per turn',
  'Chicago: den som ropar och tar alla fem stick får 15 poäng (annars −15)': 'Chicago: whoever calls it and takes all five tricks gets 15 points (otherwise −15)',
  'Den som har 46 poäng eller mer får inte byta kort': 'Players with 46 points or more may not exchange cards',

  // Vändåtta vid bordet
  'slut vid {n} straffpoäng': 'ends at {n} penalty points',
  '{n} straffpoäng': '{n} penalty points',
  '1 kort kvar': '1 card left',
  '{n} kort': '{n} cards',
  'Sista kortet': 'Last card',
  'Högarna': 'The piles',
  'Dra ett kort ({n} kvar i leken)': 'Draw a card ({n} left in the stock)',
  'Leken: {n} kort': 'Stock: {n} cards',
  'Leken ({n})': 'Stock ({n})',
  'Färg: {suit}': 'Suit: {suit}',
  '{name} lade en åtta och valde {suit}.': '{name} played an eight and chose {suit}.',
  'Du har dragit {n} av {max} kort.': 'You have drawn {n} of {max} cards.',
  'Vilken färg ska gälla?': 'Which suit should it be?',
  'Inget kort passar – dra ett kort': 'No card fits – draw a card',
  'Inget kort passar – passa': 'No card fits – pass',
  'Välj färg': 'Choose a suit',
  'Byt till {suit}': 'Change to {suit}',
  'Dra ett kort': 'Draw a card',
  'Du blev av med alla kort först!': 'You got rid of all your cards first!',
  '{name} blev av med alla kort först.': '{name} got rid of all their cards first.',
  'Ingen kunde lägga eller dra – given låste sig.': 'Nobody could play or draw – the hand was blocked.',
  'Straffpoäng: {list}.': 'Penalty points: {list}.',

  // Chicago vid bordet
  'högt kort': 'high card',
  par: 'pair',
  'två par': 'two pair',
  triss: 'three of a kind',
  stege: 'straight',
  färg: 'flush',
  kåk: 'full house',
  fyrtal: 'four of a kind',
  färgstege: 'straight flush',
  'royal straight flush': 'royal straight flush',
  'efter stickspelet': 'after the tricks',
  'efter byte {n}': 'after exchange {n}',
  'Ingen pokerpoäng {when}.': 'No poker points {when}.',
  '{name}: {hand}, {n} p ({when})': '{name}: {hand}, {n} pts ({when})',
  '{name}: sista sticket, {n} p': '{name}: last trick, {n} pts',
  '{name}: Chicago – alla fem stick, {n} p': '{name}: Chicago – all five tricks, {n} pts',
  '{name}: Chicago misslyckades, {n} p': '{name}: Chicago failed, {n} pts',
  'Välj kort att byta, eller behåll alla': 'Choose cards to exchange, or keep them all',
  'Ropa Chicago? Då måste du ta alla fem stick.': 'Call Chicago? Then you must take all five tricks.',
  'Byte {n} av 3': 'Exchange {n} of 3',
  'Chicago?': 'Chicago?',
  '{name} ropade Chicago': '{name} called Chicago',
  'först till {n}': 'first to {n}',
  '{tricks} stick': '{tricks} tricks',
  'har inte bytt': 'has not exchanged',
  'bytte 1 kort': 'exchanged 1 card',
  'bytte {n} kort': 'exchanged {n} cards',
  'Byter inte': 'Cannot exchange',
  'Poäng den här given': 'Points this hand',
  byts: 'to exchange',
  'Din hand: {hand}': 'Your hand: {hand}',
  'Behåll alla kort': 'Keep all cards',
  'Byt 1 kort': 'Exchange 1 card',
  'Byt {n} kort': 'Exchange {n} cards',
  'Du kan byta högst {n} kort.': 'You can exchange at most {n} cards.',
  Nej: 'No',
  'Chicago!': 'Chicago!',
  Händerna: 'The hands',

  // Regler: Vändåtta
  'Lägg kort i samma färg eller valör som det översta i högen. Åttan får läggas när som helst och byter färg. Den som först blir av med sina kort vinner given.':
    'Play cards of the same suit or rank as the top of the pile. An eight can be played at any time and changes the suit. Whoever gets rid of their cards first wins the hand.',
  'Utdelning: alla får {n} kort (färre om leken inte räcker). Nästa kort vänds upp och börjar kasthögen. Är det en åtta stoppas den tillbaka i leken.':
    'Deal: everyone gets {n} cards (fewer if the deck runs short). The next card is turned up to start the discard pile. If it is an eight it goes back into the stock.',
  'Din tur: lägg ett kort i samma färg eller valör som det översta i kasthögen. Spelaren till vänster om given börjar.':
    'Your turn: play a card of the same suit or rank as the top of the discard pile. The player to the left of the dealer starts.',
  'Åttan: får läggas på vad som helst. Den som lägger den väljer vilken färg som ska gälla.': 'The eight: can be played on anything. Whoever plays it chooses the suit.',
  'Dra: kan eller vill du inte lägga drar du ett kort ur leken, högst {n} på samma tur. Passar det dragna kortet får du lägga det.':
    "Draw: if you can't or don't want to play, draw a card from the stock, at most {n} in one turn. If the card you drew fits you may play it.",
  'Passa: har du dragit så många kort du får, eller är leken slut, passar du.': 'Pass: once you have drawn as many cards as you may, or the stock is empty, you pass.',
  'Slut på leken: då blandas kasthögen, utom det översta kortet, till en ny lek.': 'Empty stock: the discard pile, except its top card, is shuffled into a new stock.',
  'Given är slut: när någon har lagt sitt sista kort. Kan ingen lägga eller dra slutar given ändå.':
    'End of the hand: when someone has played their last card. If nobody can play or draw, the hand ends anyway.',
  Straffpoäng: 'Penalty points',
  'Kort kvar på hand: de andra får straffpoäng för korten de har kvar.': 'Cards left in hand: the others get penalty points for the cards they still hold.',
  'Åtta: 50 poäng.': 'Eight: 50 points.',
  'Kung, dam och knekt: 10 poäng.': 'King, queen and jack: 10 points.',
  'Ess: 1 poäng. Övriga kort: valören.': 'Ace: 1 point. Other cards: their rank.',
  'Slut: när någon når {score} straffpoäng slutar partiet. Den med lägst poäng vinner.': 'End: when someone reaches {score} penalty points the game ends. The lowest score wins.',

  // Regler: Chicago
  'Poker och stick med vanlig kortlek. Byt kort för att få poänghänder, och spara ett högt kort till sista sticket. Först till {score} poäng vinner.':
    'Poker and tricks with a standard deck. Exchange cards to make scoring hands, and save a high card for the last trick. First to {score} points wins.',
  'Utdelning: alla får fem kort.': 'Deal: everyone gets five cards.',
  'Byte: med början till vänster om given lägger var och en bort hur många kort hen vill och får lika många nya. Man får också behålla alla.':
    'Exchange: starting to the left of the dealer, each player discards as many cards as they like and gets as many new ones. You may also keep them all.',
  'Pokerpoäng: efter första och andra bytet får den med bäst pokerhand poäng. Är de bästa händerna exakt lika får ingen poäng.':
    'Poker points: after the first and second exchange, the best poker hand scores. If the best hands are exactly equal nobody scores.',
  'Tredje bytet: efter det blir det inga pokerpoäng direkt, utan stickspel.': 'Third exchange: no poker points straight after it – the tricks are played instead.',
  'Chicago: före stickspelet får var och en ropa Chicago. Den som ropar spelar ut och måste ta alla fem stick.':
    'Chicago: before the tricks anyone may call Chicago. Whoever calls it leads and must take all five tricks.',
  'Chicago: får inte ropas (husregel).': 'Chicago: may not be called (house rule).',
  'Stick: spelaren till vänster om given spelar ut. Man måste bekänna färg om man kan. Högst kort i utspelad färg tar sticket och spelar ut i nästa.':
    'Tricks: the player to the left of the dealer leads. You must follow suit if you can. The highest card in the suit led takes the trick and leads the next.',
  'Efter stickspelet: den som tar sista sticket får 5 poäng. Sedan visas alla händer och den med bäst pokerhand får poäng igen.':
    'After the tricks: whoever takes the last trick gets 5 points. Then all hands are shown and the best poker hand scores again.',
  Pokerpoäng: 'Poker points',
  'Par: 1. Två par: 2. Triss: 3.': 'Pair: 1. Two pair: 2. Three of a kind: 3.',
  'Stege: 4. Ess kan vara lägst, som i ess–5.': 'Straight: 4. The ace can be low, as in ace–5.',
  'Färg: 5. Kåk: 6. Fyrtal: 7.': 'Flush: 5. Full house: 6. Four of a kind: 7.',
  'Färgstege: 8. Royal straight flush: 52.': 'Straight flush: 8. Royal straight flush: 52.',
  'Slut: när någon når {score} poäng slutar partiet. Den med flest poäng vinner.': 'End: when someone reaches {score} points the game ends. The highest score wins.',
  'Chicago: alla fem stick ger 15 poäng, annars −15. Då ges inga poäng för sista sticket.': 'Chicago: all five tricks give 15 points, otherwise −15. No points for the last trick then.',
  'Chicago: av.': 'Chicago: off.',
  '46 poäng: den som har 46 poäng eller mer får inte byta kort.': '46 points: players with 46 points or more may not exchange cards.',
  '46 poäng: alla får byta kort (husregel).': '46 points: everyone may exchange cards (house rule).',
};
