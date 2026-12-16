// Meddelanden från servern och värden (src/net/host.ts, src/net/ws.ts, server/*). De skickas alltid
// på svenska och översätts hos klienten med translateMessage, så nycklarna måste stå exakt som där.
export const net: Record<string, string> = {
  // server/tables.ts
  'Du har redan många bord igång. Vänta en stund och försök igen.': 'You already have many tables running. Wait a moment and try again.',
  'Servern är full just nu. Skapa ett rum i fliken i stället.': 'The server is full right now. Create a room in your tab instead.',
  'Servern är full just nu. Försök igen om en stund.': 'The server is full right now. Try again in a moment.',
  'Skriv ditt namn.': 'Enter your name.',
  'Okänt spel.': 'Unknown game.',
  'Spelet är parkerat.': 'That game is parked.',

  // server/app.ts
  'Bordet stängdes eftersom ingen spelare var ansluten på länge.': 'The table was closed because no player was connected for a long time.',
  'Bordet har funnits i {hours} timmar och har stängts.': 'The table has been open for {hours} hours and has been closed.',
  'Du har skapat för många bord. Vänta en stund.': 'You’ve created too many tables. Wait a moment.',
  'Du har redan {n} öppna bord. Skapa ett privat bord i stället.': 'You already have {n} open tables. Create a private table instead.',
  'Bordet gick inte att skapa.': 'The table couldn’t be created.',
  'Du har startat många snabbspel. Vänta en stund.': 'You’ve started a lot of quick games. Wait a moment.',
  'Snabbspelet gick inte att starta.': 'The quick game couldn’t be started.',
  'För många försök. Vänta en stund.': 'Too many attempts. Wait a moment.',
  'Bordet är fullt.': 'The table is full.',
  'Bordet gick inte att ansluta till.': 'Could not connect to the table.',
  'Bordet stängdes eftersom ingen har spelat på länge.': 'The table was closed because nobody has played for a long time.',
  'Många bord skapas just nu. Försök igen om en stund.': 'Lots of tables are being created right now. Try again in a moment.',

  // src/net/ws.ts
  'Servern svarar inte.': 'The server isn’t responding.',
  'Något gick fel på servern.': 'Something went wrong on the server.',

  // src/net/host.ts
  'Bara vid snabbbord.': 'Only at quick tables.',
  'Partiet har redan börjat.': 'The game has already started.',
  'Bara spelare vid bordet kan rösta.': 'Only players at the table can vote.',
  'Det finns inga lediga platser.': 'There are no free seats.',
  'Värden tog bort dig från rummet.': 'The host removed you from the room.',
  '{game} kräver minst {n} spelare.': '{game} needs at least {n} players.',
  '{game} kan spelas av högst {n} spelare.': '{game} can be played by at most {n} players.',
  'Partiet har redan börjat. Du tittar på.': 'The game has already started. You’re watching.',
  'Rummet är fullt.': 'The room is full.',
  'Du har redan {n} platser vid bordet. Du tittar på.': 'You already have {n} seats at this table. You’re watching.',
  'Du har redan {n} platser vid bordet.': 'You already have {n} seats at this table.',
  'Bara värden kan göra det.': 'Only the host can do that.',
  'Okänt kommando.': 'Unknown command.',
  'Ogiltig röst.': 'Invalid vote.',
  'Snabbbordet har fasta regler.': 'The quick table has fixed rules.',
  'Okänd personlighet.': 'Unknown personality.',
  'Okänd plats.': 'Unknown seat.',
  'Ogiltiga husregler.': 'Invalid house rules.',
  'Ogiltiga inställningar.': 'Invalid settings.',
  'Partiet är inte slut.': 'The game isn’t over.',
  'Rundan är inte slut.': 'The round is not over.',
  'Kommandot gick inte att utföra.': 'The command couldn’t be carried out.',
  'Värden kan inte lämna rummet.': 'The host can’t leave the room.',
  'Bara vid öppna bord.': 'Only at open tables.',
  'Vänta tills partiet är slut.': 'Wait until the game is over.',
  'Det finns ingen ledig plats.': 'There is no free seat.',
  'Partiet har inte börjat.': 'The game hasn’t started.',
  'Det draget är inte tillåtet nu.': "That move isn't allowed now.",
};
