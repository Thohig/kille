export const deck: Record<string, string> = {
  // Sidan Kortleken
  Kortleken: 'The deck',
  'Välj kortlek': 'Choose deck',
  'Leken har 42 kort: 21 sorter, två av varje. Här står de från högst till lägst, med vad varje kort gör i spelen.':
    'The deck has 42 cards: 21 kinds, two of each. Here they are from highest to lowest, with what each card does in the games.',
  'Vilken lek': 'Which deck',
  Killeleken: 'The Kille deck',
  Gnavleken: 'The Gnav deck',
  'Vanlig kortlek': 'Standard deck',
  Hjärter: 'Hearts',
  Klöver: 'Clubs',
  Ruter: 'Diamonds',
  Spader: 'Spades',
  // Kortnamn i vanliga kortleken: "Hjärter dam" blir "Queen of Hearts".
  '{suit} {value}': '{value} of {suit}',
  knekt: 'Jack',
  dam: 'Queen',
  kung: 'King',
  ess: 'Ace',

  // Korten förklarade
  'Harlekinen. Lekens högsta kort, och spelet har fått sitt namn efter det.':
    'The harlequin. The highest card in the deck, and the game is named after it.',
  'Göken. Lekens näst högsta kort.': 'Göken (the cuckoo). The second-highest card in the deck.',
  'Husaren. Tredje högst.': 'The hussar. Third highest.',
  'Grisen. Fjärde högst.': 'Grisen (the pig). Fourth highest.',
  'Kavallen. Femte högst.': 'Kavallen. Fifth highest.',
  'Värdshuset. Det lägsta av de höga klädda korten, strax över 12.':
    'Värdshuset (the inn). The lowest of the high picture cards, just above 12.',
  'Kransen. Det högsta av de tre låga klädda korten, under 1. Hörnet visar 0.':
    'Kransen (the wreath). The highest of the three low picture cards, below 1. The corner shows 0.',
  'Pottan. Näst lägst i leken. Hörnet visar 0.': 'Pottan (the chamber pot). Second lowest in the deck. The corner shows 0.',
  'Blaren. Lekens lägsta kort. Hörnet visar 0.': 'Blaren. The lowest card in the deck. The corner shows 0.',
  'Gjøken, gnavlekens högsta kort. Motsvarar Göken.': 'Gjøken (the cuckoo), the highest card in the Gnav deck. The counterpart of Göken.',
  'Dragonen, en ryttare. Näst högst i gnavleken.': 'Dragonen, a rider (a dragoon). Second highest in the Gnav deck.',
  'Katten. Tredje högst.': 'Katten (the cat). Third highest.',
  'Hästen. Fjärde högst.': 'Hästen (the horse). Fourth highest.',
  'Huset. Det lägsta av de höga klädda korten, strax över 12.':
    'Huset (the house). The lowest of the high picture cards, just above 12.',
  'Potten. Tredje lägst i gnavleken, under 0. Delar figur med Pottan i killeleken.':
    'Potten (the pot). Third lowest in the Gnav deck, below 0. Shares its picture with Pottan in the Kille deck.',
  'Ugglan. Näst lägst i gnavleken.': 'Ugglan (the owl). Second lowest in the Gnav deck.',
  'Narren. Gnavlekens lägsta kort – men den drar med sig andra i fallet.':
    'Narren (the fool). The lowest card in the Gnav deck – but it drags others down with it.',
  'I Femkortskille och Krypkille räknas bara rangen: högre kort tar sticket, och vid lika vinner det senast spelade.':
    'In Femkortskille and Krypkille only rank counts: the higher card takes the trick, and on a tie the card played last wins.',
  '{game}: när någon vill byta till sig kortet {reaction}.': '{game}: when someone tries to swap for this card, it {reaction}.',
  '{game}: visas för alla direkt när korten delas ut.': '{game}: shown to everyone as soon as the cards are dealt.',
  '{game}: är det lägst vid visningen förlorar även den eller de som har näst lägst kort ett liv.':
    '{game}: if it is the lowest card at the showdown, whoever has the second-lowest card also loses a life.',
  '{game}: drar given det ur leken läggs det bort och given drar ett nytt kort.':
    '{game}: if the dealer draws it from the deck, it is set aside and the dealer draws a new card.',
  '{game}: ingen särskild verkan som standard – bara rangen räknas. Husreglerna kan ge kortet en reaktion vid byte.':
    '{game}: no special effect by default – only rank counts. House rules can give the card a reaction when someone tries to swap for it.',
  Högst: 'Highest',
  Lägst: 'Lowest',
  '{n} högst': '{n} highest',
  'Sifferkort {hi}–{lo}': 'Number cards {hi}–{lo}',
  '{from}–{to} högst': '{from}–{to} highest',
  'Sifferkorten rangordnas efter värdet: {hi} är högst och {lo} lägst. Hur många symboler kortet har visar värdet.':
    'Number cards rank by value: {hi} is highest and {lo} lowest. The number of symbols on the card shows its value.',
  '{game}: ingen särskild verkan – bara rangen räknas.': '{game}: no special effect – only rank counts.',

  // Vanliga kortleken (Esskille)
  'Leken har 52 kort i fyra färger. I Esskille spelar färgen ingen roll: kung är högst, sedan dam, knekt och 10 ned till 2, och ess är lägst. Hörnet visar valören (Kn, D, K och E för knekt, dam, kung och ess).':
    'The deck has 52 cards in four suits. In Chase the Ace the suit does not matter: king is highest, then queen, jack and 10 down to 2, and ace is lowest. The corner shows the rank (Kn, D, K and E for jack, queen, king and ace, from the Swedish names).',
  'Kungarna är högst i Esskille, i alla fyra färger.': 'The kings are highest in Chase the Ace, in all four suits.',
  'Damerna är näst högst.': 'The queens are second highest.',
  'Knektarna är tredje högst.': 'The jacks are third highest.',
  'Sifferkorten rangordnas efter värdet: 10 är högst och 2 lägst. Färgen spelar ingen roll, så två kort med samma värde är lika höga.':
    'Number cards rank by value: 10 is highest and 2 lowest. The suit does not matter, so two cards of the same value rank equal.',
  'Esset räknas som 1 och är lekens lägsta kort i Esskille – det kort man helst byter bort.':
    'The ace counts as 1 and is the lowest card in Chase the Ace – the card you most want to swap away.',

  // Vanliga kortleken (Hjärter)
  'Leken har 52 kort i fyra färger med 13 valörer i varje. Ess är högst, sedan kung, dam, knekt och 10 ned till 2. Hörnet visar valören (Kn, D, K och E för knekt, dam, kung och ess) och färgen.':
    'The deck has 52 cards in four suits with 13 ranks in each. Ace is highest, then king, queen, jack and 10 down to 2. The corner shows the rank (Kn, D, K and E for jack, queen, king and ace, from the Swedish names) and the suit.',
  '1 poäng var': '1 point each',
  'Hjärter ger poäng, och poäng vill man undvika. Färgen har gett spelet dess namn.':
    'Hearts score points, and points are what you want to avoid. The suit gives the game its name.',
  'Hjärter: varje hjärter i dina stick ger 1 poäng.': 'Hearts: each heart in your tricks scores 1 point.',
  'Hjärter brutet: hjärter får inte spelas ut förrän någon har lagt hjärter på ett annat stick, om du inte bara har hjärter kvar.':
    'Hearts broken: hearts may not be led until someone has played a heart on another trick, unless you have only hearts left.',
  'Första sticket: där får man inte lägga hjärter om man har något annat.':
    'First trick: you may not play a heart there if you have anything else.',
  'Damen 13 poäng': 'Queen: 13 points',
  'Spader är farlig på grund av damen. Kung och ess i spader kan tvinga dig att ta henne.':
    'Spades are dangerous because of the queen. The king and ace of spades can force you to take her.',
  'Hjärter: bara spader dam ger poäng. Höga spader ges gärna bort vid kortbytet.':
    'Hearts: only the queen of spades scores. High spades are often passed on in the card exchange.',
  '0 poäng': '0 points',
  'Ruter ger inga poäng. En kort färg är bra att bli av med, så att du kan kasta poängkort när den spelas ut.':
    'Diamonds score nothing. A short suit is good to get rid of, so you can discard point cards when it is led.',
  'Hjärter: ingen särskild verkan – högst ruter tar sticket när ruter spelas ut.':
    'Hearts: no special effect – the highest diamond takes the trick when diamonds are led.',
  'Klöver 2 börjar': 'Two of clubs leads',
  'Klöver ger inga poäng. Den som har klöver 2 spelar ut i första sticket.':
    'Clubs score nothing. Whoever has the two of clubs leads the first trick.',
  'Hjärter: klöver 2 spelar ut i första sticket, och ingen får lägga poängkort där om de kan undvika det.':
    'Hearts: the two of clubs leads the first trick, and nobody may play point cards there if they can avoid it.',
  'Spader dam': 'Queen of spades',
  '13 poäng': '13 points',
  'Lekens farligaste kort. Den som tar henne i ett stick får 13 poäng, lika mycket som alla hjärter tillsammans.':
    'The most dangerous card in the deck. Whoever takes her in a trick gets 13 points, as much as all the hearts together.',
  'Hjärter: 13 poäng. Får inte läggas i första sticket om man har något annat.':
    'Hearts: 13 points. May not be played on the first trick if you have anything else.',
  'Ta hem allt: den som tar spader dam och alla hjärter får 0, och de andra 26 var.':
    'Shooting the moon: whoever takes the queen of spades and all the hearts gets 0, and everyone else 26.',
  'Klöver 2': 'Two of clubs',
  'Första utspel': 'First lead',
  'Lekens lägsta klöver.': 'The lowest club in the deck.',
  'Hjärter: den som har klöver 2 efter kortbytet spelar ut den i första sticket.':
    'Hearts: whoever has the two of clubs after the exchange leads it to the first trick.',

  // Välj kortlek
  'Tillbaka utan att spara': 'Back without saving',
  'Valet gäller bara på din skärm. De andra spelarna ser sin egen lek.':
    'Your choice only applies on your screen. The other players see their own deck.',
  Avbryt: 'Cancel',
  Spara: 'Save',

  // Teman
  'Art deco i grönt och sand, figurer i välvda fönster.': 'Art deco in green and sand, figures in arched windows.',
  'Papper, röda linjefigurer och ockra Kille.': 'Paper, red line figures and an ochre Kille.',
  'Vitt, svart och stora siffror. Prickar på sifferkorten.': 'White, black and big numbers. Pips on the number cards.',
  Natt: 'Night',
  'Guld på mörkblått. Passar mörkt läge.': 'Gold on dark blue. Suits dark mode.',
  'Fyllda dalablommor i rött, grönt och ockra.': 'Filled Dala flowers in red, green and ochre.',
  Medeltiden: 'Middle Ages',
  'Gravyr i sepia: hovnarr, kung, riddare och drake.': 'Sepia engraving: court jester, king, knight and dragon.',
  'Svenskt 1700-tal': 'Swedish 18th century',
  'Gravyr i sepia: harlekin, husar, postryttare och punsch.': 'Sepia engraving: harlequin, hussar, post rider and punch.',
  Klassisk: 'Classic',
  Pappersklipp: 'Paper cut',
  'Julleken: röda silhuetter klippta ur papper. Går bara att välja i december.': 'The Christmas deck: red silhouettes cut from paper. Only available in December.',
  'Dubbelhövdade figurer i rött, blått och gult, i den gamla svenska stilen.': 'Double-headed figures in red, blue and yellow, in the old Swedish style.',

  // Vad bilderna föreställer i varje lek (Theme.pictures)
  'Bilden i {deck}: {picture}.': 'The picture in {deck}: {picture}.',
  'Hovnarren': 'The court jester',
  'Kungen': 'The king',
  'Riddaren': 'The knight',
  'Draken': 'The dragon',
  'Budbäraren till häst': 'The messenger on horseback',
  'Tavernan': 'The tavern',
  'Majkransen': 'The May wreath',
  'Mjödstopet': 'The mead tankard',
  'Tunnhjälmen': 'The great helm',
  'Harlekinen': 'The harlequin',
  'Göken i rokokoram': 'The cuckoo in a rococo frame',
  'Husaren': 'The hussar',
  'Grisen på fatet': 'The pig on a platter',
  'Postryttaren': 'The post rider',
  'Gästgivargården': 'The coaching inn',
  'Lagerkransen': 'The laurel wreath',
  'Punschbålen': 'The punch bowl',
  'Maskeradmasken': 'The masquerade mask',
  'Narren': 'The jester',
  'Kungen med göken på handen': 'The king with the cuckoo on his hand',
  'Grisen': 'The pig',
  'Kavaljeren': 'The cavalier',
  'Värdshusvärden': 'The innkeeper',
  'Kransen': 'The wreath',
  'Pottan': 'The pot',
  'Tomten': 'The tomte (Christmas gnome)',
  'Domherren': 'The bullfinch',
  'Pepparkaksgubben': 'The gingerbread man',
  'Julgrisen': 'The Christmas pig',
  'Julbocken': 'The Yule goat',
  'Stugan i snön': 'The cottage in the snow',
  'Adventskransen': 'The Advent wreath',
  'Glöggkastrullen': 'The mulled-wine pot',
  'Lussekatten': 'The saffron bun',
};
