# Arkitektur

Kille är en statisk webbapp (Vite, TypeScript, Preact). Spellogiken körs hos den som är **värd**
för partiet: i webbläsaren för partier på en enhet och rum i fliken, eller i bordstjänsten
(`server/`, Node) för bord på servern. Samma `GameHost` körs på båda ställena. Den här sidan
beskriver lagren, hur ett drag går från knapp till vy, och var saker finns.

## Lager

```
src/
  engine/   Regelmotor för Enkortskille och Esskille. Kortlekarna (cards.ts) och seedad slump (rng.ts).
            Motorn klarar också Gnavleken och dess regler, som inte längre är ett spel.
  games/    Ett GameDef per spel: kille.ts (Enkortskille, Esskille) och hjarter/.
            Patienserna (harpan/, spindel/, pyramiden/) står utanför GAMES.
  bots/     Botarna för Enkortskille och Esskille. Hjärters bot ligger i games/hjarter/bot.ts.
  i18n/     Engelska översättningar med den svenska texten som nyckel. Se utveckling.md.
  net/      GameHost, GameClient, protokollet och transporterna (lokal, WebRTC och WebSocket).
  themes/   Kortlekarnas utseende. Importeras aldrig av engine/, games/, bots/ eller net/.
  ui/       Preact-komponenter, ljud, lagring och navigering.
  dev/      Utvecklingssidan /teman/ (byggs inte med).
server/     Bordstjänsten: Tables, WebSocket-servern, slumpade namn och lagring per bord. Se server.md.
deploy/     systemd-tjänsten och skripten som lägger ut bordstjänsten.
scripts/    gravyr.mjs, som gör om design/gravyr/*.svg till kod.
design/     Originalfilerna till gravyrlekarna.
```

Beroenden går bara nedåt: `ui → net → games → engine`, och `server → net`. `themes` används bara
av `ui`. `server/` importerar aldrig `ui/`, `themes/` eller `net/webrtc.ts`. Ett test i
[`src/themes/themes.test.ts`](../src/themes/themes.test.ts) kontrollerar att regelmotor, botar
och nätverk aldrig importerar något från `themes/`.

## Regelmotorn

Varje spel är **rena funktioner** utan DOM, nätverk eller klocka:

| Funktion | Gör |
|---|---|
| `createGame(players, rules, seed)` | Nytt parti. Samma seed ger samma giv, så partier kan spelas upp igen. |
| `applyAction(state, action)` | Returnerar ett nytt state (det gamla ändras aldrig). Kastar ett fel med svensk text vid otillåtna drag. |
| `legalActions(state, player)` | Alla tillåtna drag för spelaren just nu. |
| `viewFor(state, player)` | Det spelaren får se. Aldrig andras dolda kort. Okänt id ger en åskådarvy. |
| `currentPlayer(state)` | Vems drag värden väntar på (för timer, botar och AI). |

Slumpen är mulberry32 ([`src/engine/rng.ts`](../src/engine/rng.ts)). Slumptillståndet ligger i
statet, så hela partiet kan sparas som JSON och fortsätta efter en omladdning.

Varje spel för en **händelselogg** (`log`) med till exempel `swapped`, `played`, `trickWon`,
`eliminated` och `gameOver`. Vyn får de senaste 50 händelserna. Loggen används för texterna
om vad som hänt och för ljuden.

## GameDef: ett gränssnitt för alla spel

[`src/games/types.ts`](../src/games/types.ts) definierar `GameDef`:

```ts
interface GameDef<S, A, V, R> {
  id: GameId;               // 'enkortskille' | 'esskille' | 'hjarter'
  name: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  withDefaults(partial?): R;           // husregler med standardvärden
  create(players, rules, seed): S;
  apply(state, action | { type: 'nextRound' }): S;
  legal(state, player): A[];
  view(state, player): V;
  phase(state): 'playing' | 'roundOver' | 'gameOver';
  current(state): string | null;
  bot(view, personality, random?): Omit<A, 'player'>;
  parked?: boolean;                    // syns bara under npm run dev
}
```

Spelen registreras i [`src/games/index.ts`](../src/games/index.ts) (`GAMES`, `getGame`).
Värden, timern, AI:n, rummen och spelväljaren känner bara till `GameDef`.

| Spel | Mapp | Spelare | Bord i UI:t |
|---|---|---|---|
| Enkortskille | `engine/` + `games/kille.ts` | 2–10 | `Table.tsx` |
| Esskille | `engine/` + `games/kille.ts` (`ESS_RULES`) | 2–10 | `Table.tsx` |
| Hjärter | `games/hjarter/` | 4 | `TrickTable.tsx` |

Esskille är Enkortskilles motor med `deck: 'french'`: kortens `rank` är 0 för ess till 12 för
kung, och `swapReactions` nycklas på `SortKey` (killesorterna eller `kung`, `dam` …).

### Parkerade spel

Ett spel med `parked: true` finns kvar i `GAMES` men syns inte i det byggda spelet:

- **Klienten:** `GAMES_PARKED` i `router.ts` är sann utanför `npm run dev`. Spelväljaren,
  snabbspel och Skapa rum listar `pickableGames(!GAMES_PARKED)`, och ett sparat val av ett
  parkerat spel blir Enkortskille. Under `npm run dev` syns spelet märkt "(parkerad)".
- **Servern:** bordstjänsten vägrar skapa bord eller snabbbord med ett parkerat spel
  (`'Spelet är parkerat.'`) om inte `KILLE_PARKERADE=tillat`, som `npm run bord` sätter.
  `HostOptions.allowGame` gör att värdkommandot `setGame` vägrar byta till spelet; rum i fliken
  använder samma regel som klienten.
- **Pågående och sparade** bord och partier läses in och spelas klart som förut.

Parkerade nu: inga spel. Patienserna parkeras för sig (`PATIENCE_PARKED`).

### Särskilt för Hjärter

- **Kortbytet sker samtidigt.** Alla får välja sina tre kort när som helst under bytet.
  `current()` pekar ändå ut den första (från förhand) som inte har gett, så att timern och
  botarna har någon att vänta på.
- **`legal()`** listar alla 286 sätt att välja tre kort, så att värden kan kontrollera draget som
  vanligt. Vyn skickar i stället bara `{ type: 'pass', cards: [] }` som tecken på att det är dags
  att välja, för att inte skicka 286 drag över nätet.
- **Vad andra ger syns aldrig.** Vyn innehåller bara dina egna valda kort (`yourPass`) och de
  kort du fick (`received`).

## Värden styr

[`GameHost`](../src/net/host.ts) håller det fullständiga statet och är den enda som anropar
`apply`. Ett drag går till så här:

1. Spelaren trycker på en knapp. UI:t skickar `{ t: 'act', action }` via sin `GameClient`.
   Värdens knappar i lobbyn skickar på samma sätt `{ t: 'cmd', cmd }`, även i fliken.
2. Värden lägger till vem som skickade (`player`) och jämför med `legal()`. Ett otillåtet drag
   ger `{ t: 'error' }` och ändrar ingenting.
3. Värden anropar `apply`, räknar upp `seq` och sparar partiet (i `localStorage`, eller i en fil
   per bord på servern).
4. Varje ansluten spelare får sin egen `view(state, spelare)`. Åskådare får åskådarvyn.
5. Botar är vanliga klienter (`runBot`) som svarar på sina vyer när det är deras tur.

Värden sköter också platserna (människor, botar, åskådare), lobbyn, inställningarna och
återanslutning med token. Se [natverk.md](natverk.md).

Alternativ i `HostOptions` som bordstjänsten slår på, men inte rum i fliken:

| Alternativ | Betydelse |
|---|---|
| `hostTransfer` | Värdskapet flyttar till nästa anslutna människa när värden varit borta i `HOST_AWAY_MS` (60 s) eller lämnar. |
| `anyoneAdvances` | Alla spelare får ge `nextRound` och `restart`, inte bara värden. |
| `storage` | Var partiet sparas. `storage: undefined` betyder ingen lagring (Node 25+ har ett eget `localStorage`). |
| `open`, `quick`, `tableName` | Öppet bord, snabbbord och bordets namn (en ort). Sparas i snapshot. Se [oppna-bord.md](oppna-bord.md). |
| `nameFor` | Ger slumpade namn åt människor vid öppna bord; namnet i `hello` används då inte. |
| `dropAbsent` | Platser i lobbyn utan förbindelse tas bort efter `CLAIM_MS` (aldrig ansluten) eller `LOBBY_AWAY_MS` (tappad). Gäller inte värden. |
| `seatsPerOwner` | Högst så många platser per IP-adress vid öppna bord; nästa blir åskådare. |
| `allowGame` | Vilka spel `setGame` får byta till (parkerade spel). Rum i fliken sätter det också. |

## Timer och AI

Inställningar (`HostSettings`): `turnSeconds` (0, 15, 30 eller 60) och `takeover` (på/av).

| Konstant i `host.ts` | Värde | Betydelse |
|---|---|---|
| `TIMEOUTS_BEFORE_TAKEOVER` | 2 | Timeouts i rad innan AI:n tar över platsen. |
| `DISCONNECT_GRACE_MS` | 10 000 | Frist för en frånkopplad spelare vars tur det är. |
| `AUTO_NEXT_ROUND_MS` | 8 000 | Paus innan nästa runda startar av sig själv (när timern är på). |
| `HOST_AWAY_MS` | 60 000 | Hur länge värden får vara borta innan värdskapet flyttar (med `hostTransfer`). |
| `QUICK_WAIT_MS` | 120 000 | Reservklockan vid snabbbord: sedan startar partiet även utan majoritet. |
| `CLAIM_MS` | 15 000 | Med `dropAbsent`: så länge en plats i lobbyn väntar på att någon ansluter första gången. |
| `LOBBY_AWAY_MS` | 60 000 | Med `dropAbsent`: så länge en spelare i lobbyn får vara frånkopplad innan platsen tas bort. |

- När tiden går ut gör värden draget med den **beräknande** botens logik och skickar
  `{ t: 'auto', reason }`, så att alla ser vad som hände.
- Platser där AI:n spelar märks `ai: true` och visas som "AI". Spelaren kan ta tillbaka
  kontrollen (`{ t: 'takeBack' }`), och ett eget drag gör det också.
- Tidsgränsen hör till draget. Den börjar inte om när spelaren återansluter eller när andra ger kort i
  Hjärters kortbyte.
- Värden räknar med **tidsstämplar** och kontrollerar dem var 500:e millisekund och vid
  `visibilitychange`. En bakgrundsflik som webbläsaren bromsat kommer därför ikapp när den vaknar.
  Värdfliken måste ändå vara öppen.
- Klienterna får `{ t: 'clock' }` med kvarvarande millisekunder, inte en klockslag, så att olika
  klockor på olika enheter inte spelar någon roll.
- **Mot botar** kan man välja tid per drag (standard: ingen). När tiden går ut görs draget
  automatiskt, men AI:n tar aldrig över platsen (`takeover: false`). **På samma enhet** med flera
  människor finns ingen timer. **I rum och på bord** är 30 sekunder och AI-övertagande standard.
- I bordstjänsten har borden ingen egen klocka (`manualClock`); en gemensam klocka anropar
  `tick()` på alla bord var 500:e millisekund.

Testerna styr klockan själva (`now` och `manualClock` i `HostOptions`).

## Botar

Tre personligheter för alla spel: **försiktig**, **slumpartad** och **beräknande**. Botar ser bara
sin egen vy, aldrig dolda kort.

| Spel | Fil | Strategi i korthet |
|---|---|---|
| Enkortskille, Esskille | [`bots/bot.ts`](../src/bots/bot.ts) | Räknar sannolikheten att inte ha lägst kort, med och utan byte, utifrån kända kort och husreglernas reaktioner (i Esskille kungens vägran). |
| Hjärter | [`games/hjarter/bot.ts`](../src/games/hjarter/bot.ts) | Ger bort spader dam, höga spader och hjärter; duckar; kastar spader dam och höga hjärter när den är renons. Undviker att spela ut i färger som en motspelare saknar (vyns `voids`). **Månförsvar:** när en ensam motspelare har tagit alla poäng hittills (minst 4) tar boten själv en poäng när den kan: spelar ut ett hjärter ingen kan slå, går över skytten i poängstick och kastar poäng bara på stick som skytten inte vinner. Mot en spelare som alltid lägger lägsta kortet sjönk andelen givar där den tar hem alla 26 från 5,8 % till 1,5 %. **Den beräknande boten** använder dessutom Monte Carlo ([`montecarlo.ts`](../src/games/hjarter/montecarlo.ts), idé från yyjhao/html5-hearts): den slumpar fram motspelarnas händer så att de stämmer med det den vet (antal kort, renonser, korten den själv gav bort), spelar ut resten av given med de vanliga reglerna för varje kort den kan lägga och väljer det som i snitt ger lägst poäng. Högst 240 utspelningar och 80 ms per drag. Mot tre försiktiga botar fick den 3,8 poäng per giv mot deras 7,1–7,8 (400 givar). |

Den slumpartade boten gör ibland ett slumpmässigt tillåtet drag.

## Sparade partier

- **Värden** sparar ett snapshot (version 4: spel, platser, regler, inställningar, state, när
  partiet skapades, om bordet är öppet eller ett snabbbord och bordets namn) efter varje ändring: `kille.parti.lokalt` för partier på den här enheten,
  `kille.rum.<KOD>` för rum, och `<KILLE_DATA>/<KOD>.json` för bord på servern.
  `GameHost.restore` läser in det igen, även version 1–3 (som privata bord). Ett bord med ett
  spel som har tagits bort (Gnav, Femkortskille, Krypkille, Chicago, Plump, Mahjong, Vändåtta) läses inte in.
- **Klienter** sparar sin token i `kille.token.<KOD>` (rum) eller `kille.bordtoken.<KOD>` (bord)
  och får tillbaka sin plats med den.

Alla nycklar finns i [granssnitt.md](granssnitt.md#lagring).

## Tester

`npm test` kör Vitest (287 tester i 19 filer). De viktigaste:

| Fil | Täcker |
|---|---|
| `engine/game.test.ts`, `engine/gnav.test.ts` | Giv, byte, givens byte med leken, reaktioner, utslagning, partiets slut. 200 slumpade partier där `viewFor` aldrig får läcka. |
| `games/hjarter/engine.test.ts` | Hjärters regler, poäng, renonser och läckage, att botarnas drag alltid är tillåtna, botens månförsvar och att Monte Carlo-boten tar färre poäng än de vanliga. |
| `bots/bot.test.ts` | Botarnas beslut i Enkortskille. |
| `engine/esskille.test.ts` | Esskilles rang, kungens vägran, givens byte, lika lägsta kort, utslagning, läckage och botarnas drag. |
| `server/parked.test.ts` | Att inget spel är parkerat, och parkeringen (med Hjärter tillfälligt parkerat): spelväljaren, servern vägrar nya bord och `setGame`, sparade bord läses in och spelas klart. |
| `net/host.test.ts` | Värden: validering, återanslutning, timer, AI-övertagande, sparning, värdkommandon och rättigheter, flytt av värdskap, att lämna. |
| `server/tables.test.ts` | Skapa bord, kontroller, taket för antalet bord, stängning av tomma och gamla bord. |
| `server/names.test.ts` | De slumpade namnen på spelare och bord: längd, inga dubbletter vid samma bord. |
| `server/fileStorage.test.ts` | Fördröjd och säker skrivning, rättigheter, återställning efter omstart. |
| `server/ws.test.ts` | Hela vägen över riktiga WebSockets: ett helt parti, värden som lämnar, återanslutning, omstart av tjänsten, origin, gränser och felaktiga meddelanden. |
| `themes/themes.test.ts` | Alla kort i alla lekar (snapshot), kontrast minst 4.5:1, parkerade lekar, importskydd. |
| `net/webrtc.test.ts` | Rum i fliken med låtsad Trystero: klienten får läget igen efter uteblivna hjärtslag. |
| `ui/texts.test.ts` | Rundans sammanfattning, engelska pluralformer och "Lars tur". |
| `i18n/i18n.test.ts` | Att varje `t('…')` i koden har en engelsk översättning med samma platshållare, och valet av språk efter webbläsaren. |
| `games/harpan/`, `spindel/`, `pyramiden/` `engine.test.ts` | De parkerade patiensernas regler och tips. |
| `ui/newEvents.test.ts` | Att ljuden hittar nya händelser även när vyns logg är kapad. |

Snapshot-testet uppdateras med `npx vitest run src/themes -u`. Kontrollera alltid diffen: en ny
lek eller ett nytt kort ska bara ge tillägg.
