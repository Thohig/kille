# Nätverk, rum och bord

Spel med vänner finns på två sätt:

- **Bord på servern** (`#bord=KOD`): partiet körs i bordstjänsten och fortsätter även när den som
  skapade bordet stänger sin flik. Finns bara när sidan byggs med `VITE_BORD_URL`. Se
  [Bord på servern](#bord-på-servern) nedan och [server.md](server.md).
- **Rum i fliken** (`#rum=KOD`): partiet körs i värdens flik och går direkt mellan webbläsarna med
  WebRTC. [Trystero](https://github.com/dmotz/trystero) hittar de andra i rummet via publika
  Nostr-reläer. Rum är en reserv: Skapa rum gör ett rum bara när servern inte svarar eller är
  full. Länkar och koder till rum fungerar som förut. Utan TURN kommer inte alla nät fram.

## Transporter

Värden och klienterna pratar genom två gränssnitt i
[`src/net/protocol.ts`](../src/net/protocol.ts):

- `HostLink`: värdens ände av en förbindelse (`send`, `onMessage`, `onClose`, `close`).
- `ClientLink`: klientens ände (`send`, `onMessage`, `close`).

| Transport | Fil | Används för |
|---|---|---|
| Lokal | [`net/local.ts`](../src/net/local.ts) | Botar, partier mot botar och pass-and-play. Ett par länkar i samma flik. |
| WebRTC | [`net/webrtc.ts`](../src/net/webrtc.ts) | Rum med vänner. |
| WebSocket | [`net/ws.ts`](../src/net/ws.ts) | Bord i bordstjänsten (`server/`), länken `#bord=KOD`. Bara när sidan byggs med `VITE_BORD_URL`; se [server.md](server.md). |

`GameHost` vet inte vilken transport en klient använder. Botar är alltid lokala klienter: i värdens
flik i ett rum, och i bordstjänsten för ett bord.

## Protokollet

Alla meddelanden är JSON. Klienten skickar aldrig vem den är i ett drag; värden vet det från
förbindelsen.

**Klient → värd (`ClientMsg`)**

| Meddelande | Betydelse |
|---|---|
| `{ t: 'hello', name, token?, resume? }` | Gå med. Med en token från förut får man tillbaka sin plats. `resume: true` skickar en klient som redan haft platsen med samma token sedan sidan öppnades; då är det en återanslutning även om värden ännu inte märkt att den gamla förbindelsen är bruten. |
| `{ t: 'act', action }` | Ett drag, till exempel `{ type: 'swap' }` eller `{ type: 'play', card: 17 }`. |
| `{ t: 'takeBack' }` | Ta tillbaka kontrollen från AI:n. |
| `{ t: 'takeSeat' }` | Åskådare vid ett öppet bord: ta en bots plats (eller platsen efter någon som lämnat) när partiet är slut. Platsen spelar från nästa parti. |
| `{ t: 'leave' }` | Lämna platsen för gott. I lobbyn tas platsen bort; under partiet spelar AI:n resten och token slutar gälla. Värden kan bara lämna när värdskapet kan flytta (`hostTransfer`, inte i rum i fliken). |
| `{ t: 'cmd', cmd }` | Värdkommando: `setGame`, `addBot`, `removeSeat`, `setRules`, `setSettings`, `start`, `restart`, `backToLobby`, `nextRound`, och vid snabbbord `vote`. Bara värdens plats får ge dem (med `anyoneAdvances` får alla spelare ge `nextRound` och `restart`, och `vote` får alla människor vid ett snabbbord ge). Varje fält kontrolleras; husregler med [`sanitize.ts`](../src/net/sanitize.ts). Även värden i ett rum i fliken skickar dem genom sin egen lokala förbindelse ([`ui/hostControls.ts`](../src/ui/hostControls.ts)). |

**Värd → klient (`HostMsg`)**

| Meddelande | Betydelse |
|---|---|
| `{ t: 'welcome', seat, token }` | Din plats och din token (spara den). `seat: null` betyder åskådare. |
| `{ t: 'lobby', lobby }` | Spel, platser (anslutna, värd, botar, AI, lämnade), husregler, inställningar, om partiet har börjat. Vid bord också `open`, `quick`, `tableName`, `maxSeats` och, vid snabbbord i lobbyn, `startsInMs` och `vote` (rösterna). |
| `{ t: 'view', view, seq }` | Din vy av partiet. `seq` räknas upp vid varje ändring. |
| `{ t: 'clock', clock }` | Vems drag som tidsätts och hur många millisekunder som är kvar; när nästa runda startar. |
| `{ t: 'auto', seat, reason, seq }` | Värden gjorde ett drag åt någon (`timeout`, `ai` eller `disconnected`). |
| `{ t: 'error', message }` | Ett drag eller kommando avvisades, rummet är fullt, partiet har redan börjat eller bordet stängs. Texten är på svenska; klienten översätter den med `translateMessage` när den visas. |
| `{ t: 'closing', msLeft, maxAgeHours }` | Bara bord på servern: bordet stängs om `msLeft` ms eftersom det har funnits i `maxAgeHours` timmar. Skickas 10 minuter innan, och direkt till den som ansluter senare. |

## Rum

1. **Skapa rum.** Värden får en kod med 6 tecken och länken `…/#rum=KOD` (adressen tar emot 4–12 tecken). Värden är själv
   spelare och håller partiet i sin flik.
2. **Gå med.** Länken öppnar rummet. Klienten väntar tills någon säger att den är värd och
   pratar sedan bara med den.
3. **Lobbyn** visar alla platser. Värden kan fylla tomma platser med botar, ändra husregler och
   tid per drag och starta när det finns tillräckligt många spelare.
4. **Under partiet** kan nya besökare bara titta (åskådarvy). Rummet rymmer högst 10 platser.

### Anslutning i detalj ([`webrtc.ts`](../src/net/webrtc.ts))

| Inställning | Värde |
|---|---|
| Strategi | Nostr (`STRATEGY = 'nostr'`) |
| App-id | `kille-enkortskille-v1` |
| Rumsnamn och lösenord | `rum-<KOD>` och `kille-<KOD>` |
| STUN | `stun.l.google.com:19302` och `stun.cloudflare.com:3478` |
| TURN | Valfritt, via `VITE_TURN_URLS`, `VITE_TURN_USERNAME` och `VITE_TURN_CREDENTIAL` vid bygget |
| Hjärtslag från värden | Var tredje sekund |
| Värden räknas som borta | Efter 8 sekunder utan hjärtslag |

Allt som rör Trystero finns i den filen. För att byta strategi: installera till exempel
`@trystero-p2p/mqtt` eller `@trystero-p2p/torrent` och ändra importen där. Resten av spelet
påverkas inte. Trystero laddas först när man går in i ett rum, så startsidan blir mindre.

## Återanslutning och värdens frånvaro

- **En spelare tappar anslutningen.** Platsen står kvar. Om det blir spelarens tur tar AI:n över
  efter 10 sekunder (om AI-övertagande är på). Spelaren öppnar samma länk och får tillbaka sin
  plats med sin sparade token (`kille.token.<KOD>`). En banner visar "AI spelar åt dig – Ta tillbaka".
- **Samma token från en annan flik** medan platsen är ansluten räknas som en ny spelare, så att två
  flikar inte kan styra samma plats. Undantaget är `resume`: en klient som själv har haft platsen
  får den tillbaka direkt, till exempel efter ett byte från wifi till mobilnät där värden ännu inte
  har märkt att den gamla förbindelsen är bruten.
- **Värden försvinner.** Klienterna visar "Värden har tappat anslutningen" efter ungefär 8 sekunder.
  Värden sparar partiet i `kille.rum.<KOD>`; öppnar värden rummet igen fortsätter partiet där det
  var, och klienterna kopplar upp sig på nytt. I ett rum flyttar värdskapet aldrig; på ett bord
  gör det det (se nedan).
- **Uteblivna hjärtslag.** Har klienten trott att värden var borta fast förbindelsen levde (en bromsad
  flik, en telefon i vila) skickar den `hello` igen när hjärtslagen kommer tillbaka. Värden svarar med
  hela läget på nytt, utan att ge en ny plats.
- **Två flikar i samma webbläsare** delar `localStorage`. Om värdfliken stängs blir nästa flik som
  öppnar länken värd. På olika enheter spelar det ingen roll.

## Bord på servern

Samma `GameHost` och samma protokoll som i ett rum, men värden körs i bordstjänsten
([`server/`](../server)) och alla webbläsare, även den som skapade bordet, är klienter. Hela
beskrivningen, gränserna och besluten finns i [server.md](server.md).

1. **Skapa bord.** "Skapa rum" frågar först om servern svarar (`<adress>/halsa`, inom 3 s). Då
   blir det ett bord, annars ett rum i fliken. Sidan skickar `{ t: 'skapa', name, game, rules, settings, open? }` och får
   tillbaka kod (8 tecken för privata bord, 6 för öppna) och token, sparar token i `kille.bordtoken.<KOD>` och går till `#bord=KOD`.
2. **Gå med.** Varje förbindelse börjar med `{ t: 'bord', code }`. Svaret är `bord-ok`, och
   sedan går vanliga `ClientMsg` och `HostMsg`, eller `bord-saknas`. En kod utan länk provas
   först som bord och sedan som rum.
3. **Återanslutning.** Webbläsaren återansluter själv (1, 2, 4 … högst 15 s) och skickar `hello`
   med sin token igen (med `resume`). Efter 30 s visas "Servern svarar inte".
4. **Värdskapet flyttar.** Är värden borta i 60 s, eller trycker **Lämna bordet**, blir nästa
   anslutna människa värd och får bannern "Du är värd nu". Den förra värden får tillbaka sin
   plats men inte värdskapet. Alla spelare får trycka **Nästa runda** och **Spela igen**.
5. **Lämna bordet** (`{ t: 'leave' }`). I lobbyn tas platsen bort; under partiet spelar AI:n
   resten och token slutar gälla.
6. **Stängning.** Bord utan anslutna spelare stängs efter 10 minuter, bord där ingen människa har
   gjort något på 30 minuter stängs också, och alla bord stängs efter 12 timmar (med varningen
   `closing` 10 minuter innan). Borden sparas som filer och överlever att tjänsten startas om.

### Öppna bord och snabbspel

Hela förslaget och besluten finns i [oppna-bord.md](oppna-bord.md).

- **Öppna bord** skapas med `{ t: 'skapa', …, open: true }` och syns i listan för alla. Platserna
  följer spelets `maxPlayers` (inte 10), och högst 2 öppna bord per IP får finnas samtidigt.
- **Slumpade namn.** Vid öppna bord ger tjänsten varje spelare ett namn som "Glada Ekorren"
  ([`server/names.ts`](../server/names.ts)), och namnet i `hello` används inte. Då finns ingen
  fritext som främlingar kan skriva till varandra.
- **Listan.** `GET <adress>/lista` ger öppna bord i lobbyn (högst 20, äldst först), öppna partier
  som pågår (högst 10) och antal pågående partier per spel, också privata. Inga namn eller token.
  Svaret räknas om högst en gång per sekund. Sidan läser det med `fetchListing()` och
  kontrollerar det med `parseListing()` ([`ws.ts`](../src/net/ws.ts)).
- **Snabbspel.** `{ t: 'snabbspel', game }` ger en plats vid det äldsta snabbbordet för spelet som
  står i lobbyn och har en ledig plats, eller vid ett nytt. Svaret är `skapat` med kod och token.
  Högst 30 per IP och timme.
- **Snabbbord** har 5 platser i Enkortskille och Esskille och 4 i Hjärter (`QUICK_SIZE`), standardregler,
  30 sekunder per drag och AI som tar över. De har ingen värd: alla kommandon utom
  `nextRound`, `restart` och `vote` avvisas. Med `{ type: 'vote', ready?, bots? }` röstar
  människorna: partiet startar när över hälften av de anslutna är redo, med medianen av
  botrösterna. En reservklocka på 2 minuter startar partiet ändå. `restart` tar bordet tillbaka
  till lobbyn för en ny omröstning, och där kan en åskådare sätta sig med `takeSeat`.
- **Botplats mellan partier** med `takeSeat`, se protokollet ovan.

## Säkerhet och integritet

- Andras dolda kort skickas aldrig. Varje spelare får bara sin egen vy, och testerna kontrollerar
  det för alla spel (även vad andra ger bort i Hjärter).
- Kortlekens utseende väljs lokalt och skickas aldrig över nätverket.
- I ett rum är värdens flik betrodd: den håller hela statet och kan se allas kort i
  utvecklarverktygen. På ett bord håller tjänsten statet, och ingen spelare ser mer än sin egen
  vy. Mer om token, gränser och delad origin i [server.md](server.md#säkerhet).
- Värdens flik är betrodd när det gäller spelet, men inte när det gäller sidan: det den skickar
  får aldrig bli HTML. Korten ritas som HTML, så bara kända sorter (`isKnownKind`) ritas; en okänd
  sort visas som baksida. Allt annat från värden (namn, meddelanden) visas som text.
- Ett spel om pengar mellan främlingar skulle kräva en annan modell.
