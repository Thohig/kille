# Öppna bord och snabbspel

Status: **byggt och utlagt, utom Dagens parti (steg 7).** Förslaget skrevs 2026-12-12 och besluten togs samma
dag (se [Beslut](#beslut)): ägaren valde alla rekommenderade alternativ. Varje steg har en
*Byggt*-anteckning om vad som blev annorlunda.

Nivå 4 gör det möjligt att spela med folk man inte känner. Nivå 3 (bord på servern, se
[server.md](server.md)) är klar, och allt här bygger på den: samma bordstjänst, samma `GameHost`,
samma protokoll. Rum i fliken och privata bord fungerar som idag.

Målet: **en främling ska kunna börja spela inom 20 sekunder**, och den som vill spela med andra
ska hitta ett bord utan att ha fått en länk.

## Det som finns och det som saknas

| Finns redan (nivå 3) | Saknas |
|---|---|
| `Tables` håller alla bord i en process och vet om de har börjat | Ett sätt att markera ett bord som öppet och lista det |
| Åskådare: den som kommer under ett parti tittar | En lista över partier att titta på |
| Botar som fyller tomma platser, AI som tar över för den som går | Snabbspel som väljer eller skapar ett bord och startar själv |
| Värdskap som flyttar när värden går | Platsgräns per spel i lobbyn (idag 10 för alla, även Hjärter) |
| Gränser per IP, origin-kontroll, filer per bord | Slumpade namn, gränser för öppna bord |

## Översikt

```
Startsidan ──GET /kille/lista──────────────▶ bordstjänsten: öppna bord + pågående partier
   │
   ├─ Snabbspel ─ws { t:'snabbspel', game }─▶ väljer ett öppet snabbbord i lobbyn, eller skapar ett
   │                                          ◀── { t:'skapat', code, token } → #bord=KOD
   ├─ Öppna bord → klick → #bord=KOD (som idag)
   └─ Titta på   → klick → #bord=KOD (blir åskådare, som idag)

Skapa rum → "På servern" → ny kryssruta "Öppet bord" → { t:'skapa', …, open: true }
```

Inget nytt i själva spelet: ett öppet bord är ett vanligt bord med en flagga.

## Öppna bord

- **Skapa rum, På servern** får valet **Privat** (bara länken, som idag) eller **Öppet** (syns i
  listan). Rum i fliken kan inte vara öppna: värdens flik håller partiet, och det tar slut när
  värden går.
- **Listan** visar öppna bord **i lobbyn med lediga platser**: spel, platser (till exempel 2/4),
  tid per drag och om husreglerna avviker från standard. Ett klick öppnar `#bord=KOD` och man får
  en plats som vanligt.
- **Platsgräns per spel.** Ett öppet bord tar emot högst spelets `maxPlayers` (Hjärter 4,
  Esskille 10), inte 10 för alla. Kommer man när det är fullt blir man åskådare. Gränsen följer
  flaggan `open` i `GameHost` (`maxSeats`); privata bord och rum behåller 10 som idag.
- **Värden** av ett öppet bord kan göra allt som idag, också ta bort en spelare i lobbyn. Byter
  värden spel ändras platsgränsen; platser över gränsen tas inte bort, men bordet listas inte
  förrän det finns en ledig plats.
- **Ett bord slutar listas** när partiet startar, när det är fullt eller när det stängs. Det
  listas igen efter "Tillbaka till lobbyn" om det finns lediga platser.

## Titta på

- Listan **Pågår just nu** visar öppna bord vars parti har börjat: spel, antal platser och hur
  många av dem som är människor.
- Ett klick öppnar `#bord=KOD` och man blir åskådare, precis som idag. Åskådarvyn visar aldrig
  dolda kort.
- Privata bord syns aldrig, varken i lobbyn eller under partiet.

## Snabbspel

1. Spelaren väljer spel och trycker **Snabbspel**. Sidan skickar `{ t: 'snabbspel', game }` i
   kuvertet (ny `ServiceRequest`).
2. Bordstjänsten letar efter ett **snabbbord** för samma spel som står i lobbyn och har en ledig
   plats, och väljer det som väntat längst. Finns inget skapas ett. Svaret är `skapat` med kod
   och token, som när man skapar ett bord, och sidan går till `#bord=KOD`.
3. **Omröstning.** Varje människa vid bordet har knappen **Redo att börja** (som går att ångra)
   och väljer hur många botar den vill ha, från 0 till de platser som är tomma. Utan val fylls
   alla tomma platser. Bara anslutna människor röstar; botar har ingen röst.
4. **Start.** Partiet startar när **över hälften** av de anslutna människorna är redo. En ensam
   spelare startar alltså direkt, och två måste båda vara redo. Antalet botar är **medianen** av
   rösterna (den lägre vid jämnt antal), rättad så att människor och botar blir minst spelets
   `minPlayers` och högst spelets **snabbspelsstorlek**: Enkortskille 5, Esskille 5 och
   Hjärter 4. Medianen är ett antal som en majoritet kan godta, och en
   enda röst kan inte dra den långt.
5. **Reservklocka.** När första människan sätter sig startar en klocka på 2 minuter, som alla ser.
   Är den ute startar partiet ändå, med det antal botar som rösterna ger. Så fastnar ingen vid ett
   bord där någon aldrig trycker.
6. **Den som kommer senare** blir åskådare. Snabbspel väljer aldrig ett bord som har börjat.
7. **Spela igen** tar bordet tillbaka till lobbyn: botarna och de som lämnat går, alla röstar på
   nytt och reservklockan börjar om. Bordet kan då väljas av Snabbspel igen, och en åskådare kan
   sätta sig så länge det finns plats. Under ett slutspelat parti kan en åskådare också ta en
   botplats (se [besluten](#beslut), steg 6).

*Ändrat 2026-12-12:* Tidigare startade snabbbord efter 20 sekunder med alla tomma platser fyllda
av botar, eller direkt när bordet var fullt med människor.

**Snabbbordens regler** är fasta: standardhusregler, 30 sekunder per drag och AI som tar över. Det
finns ingen värd som kan ändra dem, så ingen kan dra iväg med ett bord som andra valt utifrån
listan. Snabbborden är öppna och syns i listan under **Titta på** när de har börjat.

Reservklockan och starten sköts av `Tables.tick()`, som redan kör var 500:e millisekund, och en
röst prövas direkt när den kommer. Rösterna skickas som värdkommandot `{ type: 'vote', ready?,
bots? }`, som vid snabbbord får skickas av alla människor. Lobbyn har `startsInMs` för
reservklockan och `vote` (redo, röstande, hur många som behövs och antalet botar just nu), och
varje människas plats har `ready` och `wantBots`.

## Namn vid öppna bord

Idag skriver var och en sitt namn, och det skickas i `hello`. Vid öppna bord träffar man främlingar,
och fritext i namn är det enda någon kan skriva till andra.

- **Förslag:** vid öppna bord och snabbspel **ger bordstjänsten ett slumpat namn** i stil med
  "Glada Ekorren" eller "Tyste Räven" (svenska adjektiv och djur, några hundra kombinationer).
  Namnet i `hello` används inte. Inget att moderera, och inga personuppgifter i listan.
- Namnet gäller vid det bordet. Spelarens eget namn sparas som förut och används i privata bord
  och rum.
- Botarna har redan egna namn (Greta, …) och märks Bot, så de går inte att förväxla.

## Dagens parti och mest spelat

- **Mest spelat just nu** kommer gratis ur listan: antal bord som pågår per spel, ovanför
  knapparna för snabbspel.
- **Dagens parti** (till exempel "lägsta poäng i Hjärter idag: Glada Ekorren, 12 poäng") kräver
  att varje spel säger vad ett bra resultat är, en fil med dagens bästa per spel och en
  midnattsgräns (svensk tid). Bara partier vid öppna bord med minst två människor räknas.
  Resultaten räknas av bordstjänsten, så de går inte att fuska med.
- Förslag: bygg **mest spelat** nu och **dagens parti** som ett eget, sista steg, eftersom det är
  det enda som kräver något nytt av varje spel.

## Gränssnittet

**Startsidan** får en ny del, **Spela med andra**, som bara visas när servern svarar:

- **Snabbspel**: en knapp och en spelväljare som minns senaste spelet. Under knappen
  "3 bord pågår i Hjärter just nu".
- **Öppna bord**: listan med lediga platser, högst 20 rader, uppdateras var 5:e sekund medan
  startsidan är öppen.
- **Pågår just nu**: partier att titta på, högst 10 rader.

Dagens knappar (Spela mot botar, Samma enhet, Skapa rum, Gå med) finns kvar. Svarar servern inte
syns inte den nya delen, och resten fungerar som idag.

*Ändrat 2026-12-12:* Snabbspel är nu det enda läget på startsidan, och listan Öppna bord och de
andra knapparna är borttagna. Se [granssnitt.md](granssnitt.md) och [beslut.md](beslut.md).

**Vid bordet:** nedräkningen i lobbyn för snabbbord, märket "Öppet" i lobbyn, och för snabbbord
ingen värdpanel (bara Lämna bordet).

## Listan

`GET /kille/lista` (samma origin-kontroll och CORS som `/halsa`):

```json
{
  "lobby": [{ "code": "K7PQ2M", "name": "Gränna", "game": "esskille", "players": 2, "max": 10, "turnSeconds": 30, "quick": false, "customRules": true }],
  "pagar": [{ "code": "X2H2TH", "name": "Kivik", "game": "hjarter", "players": 4, "humans": 2 }],
  "antal": { "esskille": 3, "hjarter": 1 }
}
```

- Bygger på `Tables`, ingen ny lagring. Svaret räknas om högst en gång per sekund och har
  `Cache-Control: max-age=2`.
- Innehåller **inga spelarnamn**, bara bordets namn (en ort, se [beslut.md](beslut.md)), spel och
  antal. Koderna står där eftersom det är hela poängen med ett öppet bord.
- HTTP i stället för WebSocket: startsidan behöver bara en lista, och en hämtning var 5:e sekund
  från några hundra flikar är lite.

## Ändringar i protokoll och kod

| Var | Ändring |
|---|---|
| `src/net/ws.ts` | `CreateRequest.open?: boolean`; ny `ServiceRequest` `{ t: 'snabbspel', game }` |
| `src/net/protocol.ts` | `LobbyInfo.open`, `LobbyInfo.quick`, `LobbyInfo.startsInMs` |
| `src/net/host.ts` | `open`, `quick` och `maxSeats`, ett sätt att sätta namn från servern (`nameFor`), `startsInMs` i lobbyn; snapshot version 4 med `open` och `quick` |
| `server/tables.ts` | `open`/`quick` per bord, `quickPlay(game)`, nedräkning och start i `tick()`, `listing()` |
| `server/app.ts` | `GET <sökväg>/lista`, kuvertet `snabbspel`, nya gränser |
| `server/names.ts` | Slumpade namn (ny) |
| `src/ui/` | Startsidans nya del, valet Öppet i Skapa rum, nedräkning och märken vid bordet |

## Gränser och missbruk

| Gräns | Förslag |
|---|---|
| Öppna bord per IP-adress | 2 samtidigt (privata bord räknas som idag) |
| Snabbspel per IP-adress | 30 i timmen |
| Rader i listan | 20 i lobbyn, 10 pågående |
| Hämtningar av listan | Ingen egen gräns; svaret återanvänds i en sekund |
| Namn | Slumpade vid öppna bord, så ingen fritext |

Det finns ingen chatt och ingen fritext vid öppna bord. Den som är inaktiv tas över av AI:n efter två
timeouts, som idag. En spelare som förstör för andra kan bara göra dåliga drag; AI:n och timern
håller partiet igång.

## Beslut

Tagna av ägaren 2026-12-12; alla enligt förslaget.

| # | Fråga | Beslut |
|---|---|---|
| 1 | Slumpade namn vid öppna bord, eller eget namn? | Slumpade. Inget att moderera. |
| 2 | Får snabbbord en värd som kan ändra regler och botar? | Nej. Fasta regler, ingen värdpanel. |
| 3 | Hur länge väntar snabbspel innan botar fyller? | 20 sekunder, utan förlängning. *Ändrat:* majoriteten röstar om start och antal botar, med en reservklocka på 2 minuter. |
| 4 | Hur många platser har ett snabbbord? | Enkortskille 5, Gnav 5, Femkortskille 4, Krypkille 4, Hjärter 4, Plump 4. *Nu* (`QUICK_SIZE` i `host.ts`): Enkortskille 5, Esskille 5, Hjärter 4. |
| 5 | Får en åskådare ta en botplats mellan partier? | Ja, vid "Spela igen" på öppna bord. Kräver en ändring i `GameHost`. Kan byggas sist. |
| 6 | Snabbspel: en knapp per spel, eller en knapp och en spelväljare? | En knapp och en väljare som minns senaste spelet. |
| 7 | Dagens parti nu eller senare? | Senare, som eget steg. Mest spelat nu. |
| 8 | Ska öppna bord kunna ha egna husregler? | Ja, och listan visar att de avviker. |

## Steg i den ordning de byggs

Varje steg går att prova för sig och lämnar privata bord och rum orörda.

1. **Platsgräns och öppna bord i `GameHost` och `Tables`.** `seatLimit`, `open`, snapshot version 4,
   `listing()`. Tester.
   *Byggt.* Avvikelser från förslaget:
   - Platsgränsen följer `open` (`GameHost.maxSeats`) i stället för ett eget alternativ
     `seatLimit`. Ett snabbbord (`quick`) är alltid öppet.
   - `LobbyInfo` har redan `open`, `quick` och `maxSeats`, så att gränssnittet kan visa dem i steg 5.
   - Pågående partier i listan har antal människor (`humans`) i stället för runda, eftersom spelen
     inte har ett gemensamt rundbegrepp.
   - Gränsen 2 öppna bord per IP-adress (`openPerIp`) kom med redan här, eftersom `{ t: 'skapa',
     open: true }` fungerar från och med detta steg. Bord som återställs efter en omstart räknas
     inte mot gränsen.
   - Snapshot version 4 läses och skrivs; version 1–3 blir privata bord.
   - 179 tester (8 nya).
2. **Listan.** `GET /kille/lista` med cache och origin. Tester i `server/ws.test.ts`.
   *Byggt.* Svaret räknas om högst en gång per sekund och har `Cache-Control: max-age=2`. Som för
   `/halsa` får bara tillåtna origins CORS-huvudet; andra får svaret men webbläsaren släpper inte
   fram det. Typerna (`Listing`) och kontrollen av svaret (`parseListing`) ligger i
   `src/net/ws.ts`, så att sidan och tjänsten delar dem; rader som inte stämmer hoppas över, så att
   en nyare server inte bryter en äldre sida. Sidan hämtar listan med `fetchListing()` i
   `src/ui/server.ts` (används först i steg 5). 181 tester (2 nya).
3. **Slumpade namn.** `server/names.ts` och namn från servern vid öppna bord. Tester.
   *Byggt.* 25 adjektiv och 30 djur i bestämd form ("Glada Ekorren", "Sluga Uttern"), 750
   kombinationer, alla högst 20 tecken. `GameHost` får `nameFor` och använder det bara vid öppna
   bord; namnet i `hello` och i `skapa` används då inte, och ett öppet bord kan skapas utan namn.
   Ingen vid samma bord får samma namn. Den som återansluter med sin token behåller sitt namn.
   Spelaren ser sitt namn i lobbyn som vanligt; protokollet behövde inte ändras. 189 tester (8 nya).
4. **Snabbspel i tjänsten.** `quickPlay`, nedräkning, botar och start i `tick()`, kuvertet
   `snabbspel`, gränser. Ett test där tre klienter trycker på snabbspel och hamnar vid samma bord.
   *Byggt.* Avvikelser och detaljer:
   - Nedräkningen och starten ligger i `GameHost.tick()` (`quick`, `QUICK_SIZE`, `QUICK_WAIT_MS`),
     inte i `Tables`, så att lobbyn kan skicka `startsInMs`. `Tables.tick()` driver den som förut.
   - Nedräkningen börjar när första människan har en plats och nollställs om alla lämnar. När
     tiden är ute, eller alla platser är tagna, fylls resten med botar och partiet startar.
   - Snabbbord har ingen värd: `checkHost` hoppar över dem, och alla kommandon utom Nästa runda och
     Spela igen ger "Snabbbordet har fasta regler." Också Tillbaka till lobbyn är spärrat.
   - `quickPlay` väljer det äldsta snabbbordet för spelet som står i lobbyn, har en ledig plats och
     minst en människa kvar. Platsen skapas direkt, och svaret är `skapat` med kod och token, så
     sidan ansluter som efter Skapa bord (`quickPlay()` i `src/net/ws.ts`).
   - Gränsen 30 snabbspel per IP och timme (`quickPerHour`) räknar varje förfrågan, också felaktiga.
   - 198 tester (9 nya), bland dem ett helt snabbspel över riktiga WebSockets: tre spelare vid samma
     bord, nedräkningen, start med två botar och bordet i listan, först i lobbyn och sedan som
     pågående.
5. **Gränssnittet.** Startsidans del Spela med andra, valet Öppet, nedräkning och märken. Provas i
   webbläsaren mot en lokal tjänst.
   *Byggt.* Detaljer:
   - Startsidan har delen Spela med andra (`src/ui/Andra.tsx`) mellan spellägena och Korten
     förklarade. Den laddas för sig och bara när `VITE_BORD_URL` finns, och visas bara när tjänsten
     svarar; byggd utan tjänst finns den inte alls. Delen har spelväljaren och Snabbspel (som
     minns spelet), Öppna bord med Sätt dig, och Pågår just nu med Titta.
   - Listan hämtas var 5:e sekund, men inte när fliken är dold.
   - Skapa rum har "Vem får vara med?" med Privat och Öppet när partiet ska köras på servern. Vid
     Öppet döljs namnrutan.
   - Den som går till ett öppet bord från startsidan får ingen fråga om namn
     (`openTableKey` i sessionStorage), eftersom tjänsten ger namnet.
   - Lobbyn vid snabbbord visar nedräkningen (räknas vidare lokalt från `startsInMs`) och de fasta
     reglerna, och döljer spelväljaren, timern och husreglerna. Vid öppna bord står det att bordet
     syns för alla och att alla får ett slumpat namn. Antalet platser följer `maxSeats`.
   - Provat i webbläsaren med tre flikar: snabbspel i Hjärter, en andra flik som satte sig från
     listan utan namnfråga, start med två botar efter nedräkningen, en tredje flik som tittade
     utan att se några kort, och ett öppet bord från Skapa rum. Inga fel i konsolen.
   - Ett gammalt test (helt parti med två människor) kunde slå fel om Bos välkomstmeddelande kom
     efter lobbyn; det väntar nu på båda.
6. **Botplats mellan partier.** En åskådare vid ett öppet bord tar en botplats vid "Spela igen".
   *Byggt.* Ett nytt klientmeddelande `takeSeat` och `GameHost.takeSeat()`:
   - Gäller bara öppna bord (också snabbbord), och bara när partiet är slut.
   - Åskådaren får den första botens plats, eller annars platsen efter någon som lämnat. Platsen
     blir en människa med ett nytt slumpat namn och en ny token, och boten stoppas.
   - Platsen spelar från nästa parti (Spela igen), som alla vid bordet får starta. I det avslutade
     partiets slutvy står det gamla namnet kvar tills dess.
   - Bordsvyn visar knappen "Ta en bots plats i nästa parti" för åskådare när det finns en sådan plats.
   - 201 tester (3 nya). Provat i webbläsaren: ett öppet bord i Enkortskille med en bot där värden
     lämnade och AI:n spelade klart. En åskådare tog botens plats, tryckte på Spela igen och
     spelade nästa parti som "Lugna Ekorren". Eftersom den förra värden hade lämnat blev
     åskådaren också värd.
7. **Dagens parti** byggs senare, som en egen uppgift (beslut 7).
8. **Dokumentation och utläggning.** `natverk.md`, `granssnitt.md`, README. Utläggningen sker av sig
   själv vid push till `main`; ingen ändring på servern behövs.
   *Byggt.* Också `arkitektur.md` (snapshot version 4) och gränserna i `server.md`. Utlagt
   2026-12-12: bygget, sidan och bordstjänsten gick igenom i arbetsflödet, och ett snabbspel på
   thohig.github.io/kille fungerade mot den riktiga servern.
