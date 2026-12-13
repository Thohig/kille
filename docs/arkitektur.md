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
  games/    Ett GameDef per spel: kille.ts (Enkortskille, Esskille), chicago/, plump/, mahjong/, och de
            parkerade vandatta/ och hjarter/.
            Patienserna (harpan/, spindel/, pyramiden/) står utanför GAMES.
  bots/     Botarna för Enkortskille och Esskille. De andra spelen har sina botar i games/<spel>/bot.ts.
  net/      GameHost, GameClient, protokollet och transporterna (lokal, WebRTC och WebSocket).
  themes/   Kortlekarnas och Mahjongbrickornas utseende. Importeras aldrig av engine/, games/, bots/ eller net/.
  ui/       Preact-komponenter, ljud, lagring och navigering.
  dev/      Utvecklingssidan /teman/ (byggs inte med).
server/     Bordstjänsten: Tables, WebSocket-servern och lagring per bord. Se server.md.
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
  id: GameId;               // 'enkortskille' | 'esskille' | 'chicago' | 'plump' | 'mahjong' | 'vandatta' | 'hjarter'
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
  turnLimit?(state): { ms, key } | null; // egen tidsgräns för fasen (Mahjongs anrop)
  timeoutAction?(state, player): Omit<A, 'player'> | null; // draget när den tiden går ut
}
```

Spelen registreras i [`src/games/index.ts`](../src/games/index.ts) (`GAMES`, `getGame`).
Värden, timern, AI:n, rummen och spelväljaren känner bara till `GameDef`.

| Spel | Mapp | Spelare | Bord i UI:t |
|---|---|---|---|
| Enkortskille | `engine/` + `games/kille.ts` | 2–10 | `Table.tsx` |
| Esskille | `engine/` + `games/kille.ts` (`ESS_RULES`) | 2–10 | `Table.tsx` |
| Chicago (parkerad) | `games/chicago/` | 2–8 | `ChicagoTable.tsx` |
| Plump (parkerad) | `games/plump/` | 3–7 | `TrickTable.tsx` |
| Mahjong (parkerad) | `games/mahjong/` | 4 | `MahjongTable.tsx` |
| Vändåtta (parkerad) | `games/vandatta/` | 2–6 | `VandattaTable.tsx` |
| Hjärter (parkerad) | `games/hjarter/` | 4 | `TrickTable.tsx` |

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

Parkerade nu: allt utom Enkortskille och Esskille (Chicago, Plump, Mahjong, Hjärter och
Vändåtta). Patienserna parkeras för sig (`PATIENCE_PARKED`).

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

## Timer och AI

Inställningar (`HostSettings`): `turnSeconds` (0, 15, 30 eller 60) och `takeover` (på/av).

| Konstant i `host.ts` | Värde | Betydelse |
|---|---|---|
| `TIMEOUTS_BEFORE_TAKEOVER` | 2 | Timeouts i rad innan AI:n tar över platsen. |
| `DISCONNECT_GRACE_MS` | 10 000 | Frist för en frånkopplad spelare vars tur det är. |
| `AUTO_NEXT_ROUND_MS` | 8 000 | Paus innan nästa runda startar av sig själv (när timern är på). |
| `HOST_AWAY_MS` | 60 000 | Hur länge värden får vara borta innan värdskapet flyttar (med `hostTransfer`). |

- När tiden går ut gör värden draget med den **beräknande** botens logik och skickar
  `{ t: 'auto', reason }`, så att alla ser vad som hände.
- Platser där AI:n spelar märks `ai: true` och visas som "AI". Spelaren kan ta tillbaka
  kontrollen (`{ t: 'takeBack' }`), och ett eget drag gör det också.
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

### Särskilt för Mahjong

- **Anropsfasen.** Efter varje kast räknar motorn ut vilka som kan anropa brickan (`calls.asked`).
  Kan ingen det går turen vidare direkt. Annars samlas svaren in samtidigt, som Hjärters byte:
  `current()` pekar ut den första tillfrågade som inte har svarat, och när alla har svarat avgörs
  anropen efter prioritet (vinst, sedan pung/kong, sedan chow; vid flera vinster den närmast
  efter den som slängde).
- **`legal()`** innehåller bara de anrop spelaren faktiskt kan göra, med ett drag per möjlig chow
  (`{ type: 'chow', start }`), plus `pass`.
- **Vem som tillfrågas syns inte.** Vyns `currentPlayer` är du själv om du ska svara och annars
  `null`, och klockan skickas med `seat: null`. Att spelet väntar på ett anrop är däremot synligt.
- **Egen timer.** `GameDef.turnLimit(state)` ger `{ ms: 5000, key }` under anropsfasen, där `key`
  är unik för varje kast. Värden håller en gemensam tidsgräns så länge `key` är densamma, och när
  den går ut gör den `timeoutAction` (pass) åt alla som inte har svarat. Det räknas inte som en
  timeout för AI-övertagande. Tidsgränsen gäller alltid, också när tid per drag är av. Regelmotorn
  har ingen klocka.
- **Dold information.** Vyn innehåller aldrig muren, andras dolda brickor eller
  ersättningsbrickorna, bara antalet brickor kvar i muren och antalet dolda brickor per spelare.

Testerna styr klockan själva (`now` och `manualClock` i `HostOptions`).

## Botar

Tre personligheter för alla spel: **försiktig**, **slumpartad** och **beräknande**. Botar ser bara
sin egen vy, aldrig dolda kort.

| Spel | Fil | Strategi i korthet |
|---|---|---|
| Enkortskille, Esskille | [`bots/bot.ts`](../src/bots/bot.ts) | Räknar sannolikheten att inte ha lägst kort, med och utan byte, utifrån kända kort och husreglernas reaktioner (i Esskille kungens vägran). |
| Mahjong | [`games/mahjong/bot.ts`](../src/games/mahjong/bot.ts) | Räknar shanten och slänger den bricka som ger lägst shanten och flest användbara brickor kvar. Anropar bara när shanten sjunker och vinner alltid när det går. Undviker farliga brickor när en motspelare har många synliga kombinationer. Den försiktiga slänger hellre säkra brickor och anropar sällan. |
| Vändåtta (parkerad) | [`games/vandatta/bot.ts`](../src/games/vandatta/bot.ts) | Lägger helst kort som ger mycket straffpoäng i en färg den har många av. Sparar åttan tills inget annat passar eller handen nästan är slut; den beräknande byter färg med åttan när någon har ett kort kvar. Drar bara när inget passar. |
| Chicago | [`games/chicago/bot.ts`](../src/games/chicago/bot.ts) | Behåller par och bättre, fyra i färg eller fyra i följd, annars sitt högsta kort. Ropar Chicago bara med en nästan säker hand. I sticken sparar den sitt högsta kort till sista sticket. |
| Hjärter (parkerad) | [`games/hjarter/bot.ts`](../src/games/hjarter/bot.ts) | Ger bort spader dam, höga spader och hjärter; duckar; kastar spader dam och höga hjärter när den är renons. |
| Plump | [`games/plump/bot.ts`](../src/games/plump/bot.ts) | Bjuder efter ess, kungar, damer och trumf. Tar stick med högsta kortet tills budet är nått, sedan lägger den högsta kortet som ändå förlorar. |

Den slumpartade boten gör ibland ett slumpmässigt tillåtet drag.

## Sparade partier

- **Värden** sparar ett snapshot (version 4: spel, platser, regler, inställningar, state, när
  partiet skapades och om bordet är öppet eller ett snabbbord) efter varje ändring: `kille.parti.lokalt` för partier på den här enheten,
  `kille.rum.<KOD>` för rum, och `<KILLE_DATA>/<KOD>.json` för bord på servern.
  `GameHost.restore` läser in det igen, även version 1–3 (som privata bord). Ett bord med ett
  spel som har tagits bort (Gnav, Femkortskille, Krypkille) läses inte in.
- **Klienter** sparar sin token i `kille.token.<KOD>` (rum) eller `kille.bordtoken.<KOD>` (bord)
  och får tillbaka sin plats med den.

Alla nycklar finns i [granssnitt.md](granssnitt.md#lagring).

## Tester

`npm test` kör Vitest (325 tester i 22 filer). De viktigaste:

| Fil | Täcker |
|---|---|
| `engine/game.test.ts`, `engine/gnav.test.ts` | Giv, byte, givens byte med leken, reaktioner, utslagning, partiets slut. 200 slumpade partier där `viewFor` aldrig får läcka. |
| `games/*/engine.test.ts` | Spelens regler, poäng och läckage, och att botarnas drag alltid är tillåtna. |
| `bots/bot.test.ts` | Botarnas beslut i Enkortskille. |
| `engine/esskille.test.ts` | Esskilles rang, kungens vägran, givens byte, lika lägsta kort, utslagning, läckage och botarnas drag. |
| `games/mahjong/*.test.ts` | Mur och giv, anrop och prioritet, vinst och faan, 20 slumpade partier där vyn aldrig får läcka, botar och att ett parti med fyra botar tar slut. |
| `server/parked.test.ts` | Parkerade spel: spelväljaren, servern vägrar nya bord och `setGame`, sparade Hjärter- och Vändåttabord läses in och spelas klart. |
| `net/host.test.ts` | Värden: validering, återanslutning, timer, AI-övertagande, sparning, värdkommandon och rättigheter, flytt av värdskap, att lämna. |
| `server/tables.test.ts` | Skapa bord, kontroller, taket för antalet bord, stängning av tomma och gamla bord. |
| `server/fileStorage.test.ts` | Fördröjd och säker skrivning, rättigheter, återställning efter omstart. |
| `server/ws.test.ts` | Hela vägen över riktiga WebSockets: ett helt parti, värden som lämnar, återanslutning, omstart av tjänsten, origin, gränser och felaktiga meddelanden. |
| `themes/themes.test.ts` | Alla kort i alla lekar (snapshot), Mahjongbrickorna, kontrast minst 4.5:1, parkerade lekar, importskydd. |
| `ui/newEvents.test.ts` | Att ljuden hittar nya händelser även när vyns logg är kapad. |

Snapshot-testet uppdateras med `npx vitest run src/themes -u`. Kontrollera alltid diffen: en ny
lek eller ett nytt kort ska bara ge tillägg.
