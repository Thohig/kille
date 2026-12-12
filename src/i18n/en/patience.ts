export const patience: Record<string, string> = {
  // Gemensamt
  Tillbaka: 'Back',
  'dagens giv': "today's deal",
  Regler: 'Rules',
  'Patiensen gick ut!': 'Solved!',
  '{moves}. Vunna: {won} av {played}, i rad: {streak} (bäst {best}).':
    '{moves}. Won: {won} of {played}, streak: {streak} (best {best}).',
  'Ny giv': 'New deal',
  'Dagens giv': "Today's deal",
  Ångra: 'Undo',
  'vunna {won} av {played}': 'won {won} of {played}',
  Tips: 'Hint',
  'Inga drag kvar. Ångra eller lägg en ny giv.': 'No moves left. Undo or start a new deal.',
  'Inga drag som hjälper. Ångra eller lägg en ny giv.': 'No helpful moves. Undo or start a new deal.',
  'Inga drag som hjälper.': 'No helpful moves.',
  'Vänd ett kort ({n} kvar)': 'Turn a card ({n} left)',
  'Lägg tillbaka vändhögen': 'Turn the waste pile back over',
  Vändhögen: 'Waste pile',
  'Hög {n}': 'Pile {n}',
  'Leken är slut': 'The stock is empty',

  // Harpan
  Harpan: 'Klondike',
  'Lägg upp alla': 'Finish all',
  'Grundhög {suit}': 'Foundation {suit}',
  'I de sju högarna bygger man nedåt i växlande färg: röd sexa på svart sjua.':
    'In the seven piles you build down in alternating colours: a red six on a black seven.',
  'Man får flytta ett öppet kort med korten ovanpå. När ett dolt kort blir överst vänds det.':
    'You can move a face-up card together with the cards on top of it. When a face-down card ends up on top, it is turned over.',
  'Bara en kung (med korten ovanpå) får läggas på en tom hög.': 'Only a king (with the cards on top of it) may be placed on an empty pile.',
  'Tryck på leken för att vända ett kort. Bara det översta i vändhögen går att spela. När leken är slut läggs vändhögen tillbaka, hur många gånger som helst.':
    'Tap the stock to turn a card. Only the top card of the waste pile can be played. When the stock runs out, the waste pile is turned back over, as many times as you like.',
  'Tryck på ett kort för att flytta det dit det passar. Går det inte väljs kortet, och då kan du trycka där det ska ligga.':
    "Tap a card to move it where it fits. If it can't go anywhere, the card is selected and you can tap where it should go.",

  // Spindelharpan
  Spindelharpan: 'Spider',
  'En färg': 'One suit',
  'Två färger': 'Two suits',
  'Fyra färger': 'Four suits',
  '{done} av {total} följder': '{done} of {total} runs',
  Svårighet: 'Difficulty',
  'Ge tio kort ({n} givar kvar)': 'Deal ten cards ({n} deals left)',
  'Alla kort är utgivna': 'All cards have been dealt',
  'Alla kort är utgivna.': 'All cards have been dealt.',
  'Färdig följd': 'Completed run',
  'Plats för en färdig följd': 'Space for a completed run',
  'Fyll de tomma högarna innan du ger.': 'Fill the empty piles before you deal.',
  '104 kort (två lekar). Tio högar, där bara det översta kortet är öppet. Resten ges ut tio åt gången.':
    '104 cards (two decks). Ten piles, with only the top card face up. The rest are dealt ten at a time.',
  'Man bygger nedåt oavsett färg: en sexa på vilken sjua som helst.': 'You build down regardless of suit: a six on any seven.',
  'Flera kort får flyttas tillsammans bara om de ligger i följd i samma färg.':
    'Several cards can only be moved together if they form a sequence in the same suit.',
  'Vilket kort som helst får läggas på en tom hög. När ett dolt kort blir överst vänds det.':
    'Any card may be placed on an empty pile. When a face-down card ends up on top, it is turned over.',
  'Tryck på leken för att ge ett kort till varje hög. Det går bara när ingen hög är tom.':
    'Tap the stock to deal one card to each pile. You can only do this when no pile is empty.',
  'Välj svårighet nederst: en, två eller fyra färger. Varje svårighet har sitt eget parti och sin egen statistik.':
    'Choose the difficulty at the bottom: one, two or four suits. Each difficulty has its own game and its own stats.',

  // Pyramiden
  Pyramiden: 'Pyramid',
  'varv {round} av {total}': 'pass {round} of {total}',
  'Ta bort två kort som tillsammans blir 13. Ess är 1, knekt 11 och dam 12. En kung (13) tas bort ensam.':
    'Remove two cards that add up to 13. Ace is 1, jack 11 and queen 12. A king (13) is removed on its own.',
  'Ett kort i pyramiden går att ta bara när inget kort ligger över det (båda korten i raden under är borta).':
    'A card in the pyramid can only be taken when no card covers it (both cards in the row below are gone).',
  'Tryck på leken för att vända ett kort. Det översta i vändhögen kan paras med ett kort i pyramiden.':
    'Tap the stock to turn a card. The top card of the waste pile can be paired with a card in the pyramid.',
  'Man får gå igenom leken tre gånger.': 'You may go through the stock three times.',
  'Tryck på en kung för att ta bort den, eller på två kort efter varandra som blir 13.':
    'Tap a king to remove it, or tap two cards in a row that add up to 13.',
};
