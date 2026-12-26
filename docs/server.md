# Bord på servern

Status: **steg 1–8 byggda. Tjänsten körs på servern sedan 2026-12-12, och sidan på GitHub Pages
använder den: grenen `bord-pa-servern` är inne i `main`.** Förslaget
skrevs 2026-12-12 och besluten togs samma dag (se [Beslut](#beslut)). Där bygget avvek från
förslaget står det under [Steg](#steg-i-den-ordning-de-byggs).

Målet är nivå 3: bord som körs i en bordstjänst på en server, så att partiet lever vidare när
värden stänger sin flik. Det förbereder nivå 4 (öppna bord och snabbspel). Servern blir en
Hetzner CX23, men allt byggs och provas först lokalt mot `localhost`.

Rum i fliken med WebRTC (`#rum=KOD`) finns kvar och fungerar som idag, även när servern ligger
nere.

## Utgångsläget i koden

Det här är läst ur `src/net/` och `src/ui/Room.tsx` och styr förslaget:

| Iakttagelse | Följd |
|---|---|
| `GameHost` använder bara `document` och `localStorage` bakom kontroller och tar emot egen `storage`. Regelmotorn, spelen och botarna har inga webbläsarberoenden. `crypto.getRandomValues` och `structuredClone` finns i Node 22. | `GameHost` kan köras i Node utan ändringar för att *starta*. |
| Värdens kommandon (`setGame`, `addBot`, `removeSeat`, `setRules`, `setSettings`, `start`, `restart`, `backToLobby`, `nextRound`) anropas **direkt** på `GameHost` i värdens flik (`HostRoomView`). De finns inte i protokollet. | Protokollet behöver värdkommandon. Det är den största ändringen. |
| Värden kopplar in sig själv med `attach(link, seatId)` och slipper `hello`. | På servern går värden in med `hello` och token som alla andra. |
| Värdskapet är flaggan `isHost` på en plats. `removeSeat` vägrar ta bort värdens plats. Det finns ingen flytt och inget sätt att lämna en plats. | Flytt av värdskap och "lämna" måste läggas till. |
| `nextRound` och `restart` kan bara värden göra. Med timer på startar nästa runda av sig själv efter 8 s, utan timer står partiet still tills värden trycker. | Partiet kan fastna om värden är borta, även på servern, om inte värdskapet flyttar. |
| Varje `GameHost` har en egen `setInterval` på 500 ms. `save()` skriver hela partiet vid varje `broadcast`. | 200 bord ger 200 intervall och många skrivningar. Bordstjänsten bör ha en gemensam klocka och skriva till fil med fördröjning. |
| `tsconfig.json` har `moduleResolution: Bundler` och importer utan filändelse. | Node kan inte köra `src/` direkt. Tjänsten behöver ett bygge eller `tsx`. |
| Node 22 har en inbyggd `WebSocket`-*klient* men ingen server. | Tjänsten behöver paketet `ws` (litet, inga egna beroenden). Testerna kan använda Nodes egen klient. |

`CLAUDE.md` finns inte i repot. Arbetssättet står i [utveckling.md](utveckling.md#arbetssätt-i-projektet)
och gäller även här: svensk text, ren regelmotor, inga läckor av dolda kort.

## Översikt

```
Webbläsare                                 Bordstjänsten (Node, en process)
──────────                                 ──────────────────────────────────
GameClient ── ClientLink (ws.ts) ══ WSS ══ HostLink (ws.ts) ── GameHost (bord K7PQ2M)
                                                                ├─ botar: lokala klienter
                                                                └─ FileStorage → data/bord/K7PQ2M.json
                                           Tables: kod → GameHost, gränser, gemensam klocka
```

- **En process, många bord.** `Tables` håller högst 200 `GameHost` i minnet.
- **Botarna** körs i tjänsten som lokala klienter (`createLocalLink`), precis som i värdens flik
  idag. Ingen ändring behövs.
- **Samma protokoll.** `ClientMsg` och `HostMsg` går oförändrade över WebSocket. Två saker läggs
  till: ett tunt kuvert för att skapa och välja bord, och värdkommandon.

## ws.ts: den tredje transporten

`src/net/ws.ts` ligger bredvid `local.ts` och `webrtc.ts` och importerar **inte** paketet `ws`.
Det gör att filen kan byggas in i webbläsaren och ändå användas på servern.

```ts
/** Det som behövs av en WebSocket. Både webbläsarens och paketet ws uppfyller det. */
interface SocketLike {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  addEventListener(type: 'message' | 'close' | 'open' | 'error', cb: (e: any) => void): void;
  readyState: number;
}

/** Serverns sida: en ansluten WebSocket blir en HostLink. */
export function hostLinkFromSocket(socket: SocketLike): HostLink;

/** Webbläsarens sida: ansluter till ett bord och återansluter själv. */
export function openTable(url: string, code: string): TableConnection;

interface TableConnection {
  link: ClientLink;
  onStatus(cb: (s: TableStatus) => void): Unsubscribe;
  close(): void;
}
type TableStatus = 'ansluter' | 'ansluten' | 'tappad' | 'saknas' | 'server-borta' | 'nekad';

/** Skapar ett bord. Svarar med kod och token, eller ett fel. */
export function createTable(url: string, req: CreateRequest): Promise<{ code: string; token: string }>;
```

Senare tillkom `quickPlay` (snabbspel), `checkTable` (finns koden som bord?), `serviceUrl` och
`parseListing` (listan) i samma fil.

### Kuvertet

Före spelprotokollet skickas ett kuvertmeddelande. Sedan är förbindelsen en vanlig länk till
bordet.

| Riktning | Meddelande | Betydelse |
|---|---|---|
| → | `{ t: 'skapa', name, game, rules, settings, open? }` | Skapa ett bord med mig som värd. `open: true` ger ett öppet bord (nivå 4). |
| → | `{ t: 'snabbspel', game }` | Ge mig en plats vid ett snabbbord (nivå 4, se [oppna-bord.md](oppna-bord.md)). Svaret är `skapat`. |
| ← | `{ t: 'skapat', code, token }` | Bordet finns. Förbindelsen stängs; klienten går till `#bord=KOD`. |
| → | `{ t: 'bord', code }` | Anslut till ett bord. |
| ← | `{ t: 'bord-ok' }` eller `{ t: 'bord-saknas' }` | Efter `bord-ok` skickar klienten `hello` med sin token, som i ett rum. |
| ← | `{ t: 'fel', message }` | Servern är full, för många försök, felaktigt meddelande. Svensk text. |

Skapandet följer samma mönster som `CreateRoom` idag: skapa, spara token, byt adress.

### Livstecken och återanslutning

- Servern skickar WebSocket-`ping` var 20:e sekund och stänger förbindelser som inte svarat på
  två. Då anropas `onClose` och `GameHost` räknar platsen som frånkopplad, med AI-övertagande
  efter 10 sekunder som idag.
- Klienten återansluter själv med 1, 2, 4 … högst 15 sekunders väntan och skickar `bord` och
  `hello` med samma token. Status `tappad` under tiden, `server-borta` efter ungefär 30 sekunder.
  Ett försök som inte får svar inom 10 sekunder (`connectMs`) överges, så att ett dött nät inte
  stoppar nästa.
- `bord-saknas` (bordet har stängts eller servern startades om utan bordet) är slutgiltigt. Då
  visas en text och en knapp tillbaka till startsidan.

## Bordstjänsten

Ny mapp `server/`, utanför `src/` så att den aldrig byggs in i sidan:

```
server/
  main.ts          Läser miljövariabler och startar tjänsten
  app.ts           startServer: HTTP (/halsa, /lista) + WebSocket, kuvertet, gränser per IP och förbindelse
  tables.ts        Tables: kod → bord, gränser, gemensam klocka, städning, snabbspel och listan
  names.ts         Slumpade namn på spelare (adjektiv + djur) och bord (orter)
  fileStorage.ts   Lagring per bord som en fil
  *.test.ts        Tester: gränser och städning med falsk klocka, lagring, namn, parkerade spel,
                   och hela vägen med riktig server på slumpad port och Nodes egen WebSocket
```

Någon egen `tsconfig.json` blev det inte: `server/` ingår i repots enda, med Node-typer.

### Tables

| Ansvar | Hur |
|---|---|
| Skapa | Ny kod med `newRoomCode()` (flyttas från `webrtc.ts` till en egen fil), kontroll att koden är ledig. `GameHost` med `manualClock: true`, värdens plats, spel, regler och inställningar som i `CreateRoom`. |
| Klocka | En `setInterval` på 500 ms anropar `tick()` på alla bord, i stället för en per bord. |
| Ansluta | `bord`-meddelandet slår upp koden och kör `host.attach(hostLinkFromSocket(socket))`. |
| Parkerade spel | Nya bord och snabbbord med ett parkerat spel (just nu inga) vägras med `'Spelet är parkerat.'`, och `setGame` får inte byta till dem (`HostOptions.allowGame`). `KILLE_PARKERADE=tillat` tillåter dem; `npm run bord` sätter den. Sparade bord läses in som förut. |
| Gränser | Se tabellen nedan. |
| Städning | Varje minut: stäng bord utan anslutna människor sedan 10 minuter, bord där ingen människa gjort något på 30 minuter, och alla bord äldre än 12 timmar. Stänga = skicka `fel` med förklaring, `dispose()`, ta bort filen. Bord som stängs inom 10 minuter för att de är gamla får `closing` (se nedan). |
| Hälsa | `GET <sökväg>/halsa` svarar `{ ok: true, bord: 17, max: 200 }`. Används av sidan för att avgöra om servern svarar och har plats. |

### Gränser

| Gräns | Värde | Kommentar |
|---|---|---|
| Bord | högst 200 | Därefter `fel`: "Servern är full just nu. Skapa ett rum i fliken i stället." |
| Bord utan människor | stängs efter 10 min | Botar räknas inte. Åskådare räknas inte (förslag). |
| Stilla bord | stängs efter 30 min (`KILLE_STILLA_MIN`) | Även om någon är ansluten. Ett drag, ett godkänt kommando, en röst eller en ny plats räknas; att bara vara ansluten räknas inte. Skickar `fel`: "Bordet stängdes eftersom ingen har spelat på länge." Gör att den som fyller servern måste spela vid varje bord, inte bara hålla en förbindelse öppen. |
| Nya bord i hela tjänsten | 30 per minut | Oavsett vem som skapar dem. Därefter `fel`: "Många bord skapas just nu. …". Bromsar den som har många adresser. |
| Platser i lobbyn utan förbindelse | tas bort efter 15 s (aldrig ansluten) eller 60 s (tappad) | Gäller inte värden och bara innan partiet startat (`dropAbsent`, `CLAIM_MS`, `LOBBY_AWAY_MS` i `host.ts`). Annars kan vem som helst fylla öppna bord och snabbbord med platser som ingen använder. Ett fullt snabbbord startar direkt bara om alla människor är anslutna. |
| Bordets livslängd | 12 h från skapandet | Varning i spelet 10 minuter innan: städningen skickar `{ t: 'closing', msLeft, maxAgeHours }` till alla vid bordet, och den som ansluter senare får det direkt. Sidan visar "Bordet stängs om N minuter" och räknar ned. |
| Origin | `https://thohig.github.io` | Lista i `KILLE_ORIGINS`. Lokalt `http://localhost:5173`. |
| Meddelandestorlek | 4 kB | Större stänger förbindelsen. `maxPayload` i `ws`. |
| Meddelanden | 20 per sekund och förbindelse | Därefter stängs förbindelsen, och inget mer från den behandlas. Svarar klienten inte på stängningen bryts den efter 2 s. |
| Utskick | bara när något ändrats | Värden skickar inte lobby, vy och klocka igen till en förbindelse som redan fått exakt samma läge, och en röst som inte ändrar något skickas inte ut. Annars blir varje meddelande ett utskick till upp till 30 förbindelser. |
| Bordskod | 8 tecken för privata bord, 6 för öppna | Privata bord står inte i någon lista, så koden är det enda skyddet: 31⁸ ≈ 850 miljarder. Öppna bord och snabbbord står i listan och behåller 6. Tecknen slumpas jämnt (inga byte över 247 används). |
| Namn vid privata bord | högst 20 tecken | Styr- och formattecken (osynliga tecken, riktningstecken) tas bort, liksom diakritiska tecken utöver två på samma bokstav. |
| Förbindelser per bord | 30 | Tio platser och åskådare. |
| Förbindelser per IP | 20 | Skydd mot en enskild flik eller ett skript som öppnar många. |
| Förbindelser i hela tjänsten | 2000 | Därefter svarar uppgraderingen 503. Skydd för minnet (256 MB) och Caddy, som delas med reläet. |
| Nya förbindelser per IP | 60 per minut | Därefter 429. Gör det dyrt att ansluta och koppla ned i en slinga. |
| Tid innan kuvertet | 10 s | En förbindelse som inte skickat `skapa`, `snabbspel` eller `bord` stängs (1008). |
| Platser per IP vid öppna bord | 2 per bord | Den tredje blir åskådare: "Du har redan 2 platser vid bordet. Du tittar på." Gäller också snabbspel, som då väljer ett annat bord, och att ta en bots plats. Hindrar en IP från att fylla listans lobbyer med platser, och gör det svårare att sitta på flera platser och se flera händer. Privata bord har ingen sådan gräns. Platser som återställts efter en omstart räknas inte. |
| Nya bord per IP | 10 per timme | |
| Okända koder per IP | 20 per minut | Gör det dyrt att gissa koder. |
| Öppna bord per IP | 2 samtidigt | Se [oppna-bord.md](oppna-bord.md). |
| Bord per IP | 5 samtidigt | Privata, öppna och snabbbord som IP:n skapat. Är gränsen nådd stängs först IP:ns egna bord där ingen spelare är ansluten; sitter det spelare vid alla blir det `fel`: "Du har redan många bord igång. …". Gör att ett skript behöver omkring 40 adresser för att fylla servern. |
| Snabbspel per IP | 30 per timme | |
| Listan | räknas om högst en gång per sekund | `Cache-Control: max-age=2`. |

Origin-kontrollen stoppar andra webbplatser, inte skript utanför en webbläsare som sätter egen
`Origin`. Gränserna per IP är skyddet mot dem. IPv6 räknas per /64, eftersom en maskin ofta har
ett helt /64-nät. Den som har ett helt /48 (gratis hos t.ex. tunnelmäklare) skulle då få 65 536
gånger så mycket, så alla gränser per IP utom platserna per bord gäller också per /48, med fyra
gånger värdet (`netFactor`). Bakom Caddy hämtas IP från `X-Forwarded-For`, bara om förbindelsen kommer från
`127.0.0.1`.

### Lagring per bord

`FileStorage` uppfyller `Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>`, så `GameHost` märker
ingen skillnad:

- `setItem` lägger värdet i minnet och skriver till fil efter högst 500 ms (sista värdet vinner).
  Skrivningen går till `<KOD>.json.tmp` och byter sedan namn, så att en krasch aldrig lämnar en
  halv fil.
- Filerna ligger i `KILLE_DATA` (standard `./data/bord`, som läggs i `.gitignore`), med rättigheter
  `600`. De innehåller spelarnas tokens.
- Vid avslut (`SIGTERM`) skrivs alla väntande filer innan processen slutar.
- Vid start läses alla filer. Bord äldre än 12 timmar tas bort. Övriga återställs med
  `GameHost.restore`, och alla människor räknas som frånkopplade tills de ansluter igen.

Snapshot-formatet får version 3 med `createdAt` och värdskapets fält. Version 1 och 2 läses som
idag. (Nu version 4, med `open`, `quick` och bordets namn, se [arkitektur.md](arkitektur.md#sparade-partier).)

## Ändringar i GameHost

Alla ändringar gäller även rum i fliken och testas i `host.test.ts` utan nätverk.

### 1. Värdkommandon i protokollet

```ts
type HostCommand =
  | { type: 'setGame'; game: GameId }
  | { type: 'addBot'; personality?: Personality }
  | { type: 'removeSeat'; seat: string }
  | { type: 'setRules'; rules: Record<string, unknown> }
  | { type: 'setSettings'; settings: Partial<HostSettings> }
  | { type: 'start' }
  | { type: 'restart' }
  | { type: 'backToLobby' }
  | { type: 'nextRound' };

// ClientMsg får ett nytt fall:
| { t: 'cmd'; cmd: HostCommand }
```

- `attach` tar emot `cmd` och kör kommandot **bara** om förbindelsens plats har `isHost`. Annars
  `error`: "Bara värden kan göra det."
- Varje fält kontrolleras: känt spel, känd personlighet, `turnSeconds` i {0, 15, 30, 60}, `rules`
  genom spelets `withDefaults`. Fel som idag kastas (`assertLobby`, för få spelare) fångas och
  skickas som `error`.
- `start` tar inte emot en seed från klienten. Servern väljer.
- **Byggt (steg 1).** Husreglerna kontrolleras mot formen på spelets nuvarande regler
  (`src/net/sanitize.ts`): kända nycklar, samma typ, heltal 0–1000, korta strängar. Vilka
  strängar som är giltiga (t.ex. `tieRule`) kontrolleras inte, eftersom spelen inte beskriver det.
  En värd kan alltså bara ställa till det för sitt eget bord. Därför måste tjänsten fånga fel per
  meddelande i steg 4, så att ett trasigt bord aldrig tar ner processen.
- **Node 25 och senare har ett eget `localStorage`.** `GameHost` väljer det om ingen `storage`
  anges. Bordstjänsten måste därför alltid skicka med sin egen lagring.

### 2. Värdskapet följer platsen och flyttar

- Värdskapet är `isHost` på en plats, som idag. Den som har platsens token har rättigheterna.
- **Flytt:** är värden frånkopplad i 60 sekunder eller lämnar sin plats, går `isHost` till nästa
  anslutna människa i platsordning. Alla får en ny `lobby` där det syns, och den nya värden ser en
  kort banner: "Du är värd nu."
- Finns ingen ansluten människa behålls `isHost` där det är, och flytten görs när någon ansluter.
- **Den förra värden** får tillbaka sin plats med sin token, men inte värdskapet.
- **Nästa runda och Spela igen** får göras av alla anslutna spelare på servern, inte bara av
  värden (alternativ `anyoneAdvances: true`). Då står partiet aldrig still medan värdskapet
  flyttar. Övriga värdkommandon, även "Tillbaka till lobbyn", är bara för värden.
- Kontrollen görs i `tick()`, så den fungerar i både fliken och tjänsten.
- I ett rum i fliken är värden alltid den som håller partiet. Där stängs flytten av med ett
  alternativ (`hostTransfer: false`).

### 3. Lämna en plats

```ts
| { t: 'leave' }
```

- **I lobbyn:** platsen tas bort (som `removeSeat`, även för värden; värdskapet flyttar först).
- **Under partiet:** platsen blir kvar och AI:n spelar resten av partiet. Token slutar gälla, så
  att samma plats inte kan tas tillbaka med en gammal flik.
- Knappen "Lämna bordet" i spelet skickar `leave`. Pilen tillbaka gör det inte: den bara kopplar
  ner, så att man kan komma tillbaka.

### 4. Övrigt

| Ändring | Varför |
|---|---|
| `humansConnected(): number` och `lastHumanAt: number` | Tables behöver dem för att stänga tomma bord. *Byggt:* `lastHumanAt` ligger på bordet i `Tables`, och `GameHost.lastActiveAt` (senaste drag, kommando, röst eller nya plats) styr gränsen för stilla bord. |
| `createdAt` i snapshot | 12-timmarsgränsen överlever en omstart. |
| Texter: "Rummet är fullt" blir neutralt, t.ex. "Bordet är fullt" via ett alternativ `label: 'rum' \| 'bord'` | Samma kod används för båda. |
| `Snapshot` version 3 | Se ovan. |

Inget av detta rör regelmotorn eller spelen.

## Ändringar i gränssnittet

| Del | Ändring |
|---|---|
| `router.ts` | Ny route `{ name: 'bord', code }` för `#bord=KOD`, bredvid `rum`. |
| Startsidan och "Skapa rum" | Två val när `VITE_BORD_URL` finns och `/halsa` svarar inom 3 s: **"På servern"** (standard; partiet fortsätter om du stänger fliken) och **"I din flik"** (dagens rum). Svarar servern inte visas bara "I din flik", med en rad om att servern inte nås. Utan `VITE_BORD_URL` ser allt ut som idag. |
| "Gå med" | Tar emot både `#rum=` och `#bord=` och kod med eller utan länk. En ensam kod provas först som bord, sedan som rum. |
| `Lobby` | Värdens knappar anropar ett `HostControls`-gränssnitt i stället för `GameHost` direkt. I fliken pekar det på `GameHost`, på servern skickar det `cmd`. Samma komponent för båda. `isHost` räknas ut från lobbyn (`seats.find(s => s.id === you)?.isHost`), så knapparna dyker upp hos den som får värdskapet. |
| `TableView` (ny, i `Room.tsx` eller egen fil) | Som `ClientRoomView`, men med `openTable` och värdkontroller när man är värd. Banners för `tappad`, `server-borta`, `saknas` och "Bordet stängs om 10 minuter". |
| `GameTable` | `host`-propen (Nästa runda, Spela igen) skickas för den som är värd, via `HostControls`. |
| Lagring | Token per bord i `kille.bordtoken.<KOD>` (localStorage och sessionStorage, som för rum). Inget parti sparas i webbläsaren för bord. |
| Delningslänken | `…/#bord=KOD`. |

## Serverns adress

- Servern har ingen domän. Reläet för Midsommarnattens tjuv löser det med
  [sslip.io](https://sslip.io): namnet `<ip-med-bindestreck>.sslip.io` pekar på IP-adressen, och
  Caddy hämtar ett vanligt Let's Encrypt-certifikat för namnet och förnyar det själv. Kille delar
  samma namn och samma webbplatsblock: `wss://<ip-med-bindestreck>.sslip.io/kille`. Något
  IP-certifikat behövs inte. (Undersökt 2026-12-12: certifikatet från Let's Encrypt är giltigt
  och `/health` svarar.)
- Sidan på GitHub Pages körs över `https`, och då tillåter webbläsaren bara `wss://`, inte `ws://`.
- Adressen läses vid bygget från `VITE_BORD_URL`.
- I GitHub Actions kommer den från en hemlighet med samma namn, som skickas till byggsteget i
  `deploy.yml` (`VITE_BORD_URL: ${{ secrets.VITE_BORD_URL }}`), som TURN-variablerna.
- Lokalt sätts den på kommandoraden eller i `.env.local` (redan utesluten genom `*.local` i
  `.gitignore`).
- **Viktigt:** hemligheten håller adressen borta från repot, men den byggs in i JavaScript-filen på
  GitHub Pages, och webbläsaren ansluter till den öppet. Vem som helst som öppnar sidan kan se den.
  Skyddet mot missbruk är gränserna ovan, inte att adressen är hemlig.

## Servern

Servern heter **github pages server** i Hetzners konsol (namnbytt 2026-12-12).

Undersökt 2026-12-12 (bara läst, inget ändrat): Ubuntu 26.04, x86_64, 4 GB minne, Node 22 och
Caddy 2.6. Brandväggen släpper in 22, 80, 443 och reläets 8661. Reläet lyssnar på
127.0.0.1:8660 och nås via `/net`, `/health` och `/mac*`.

Sedan 2026-12-14 ägs grunden av serverns eget repo, `thohig-server-hetzner`: Ubuntu, Node, Caddy
med alla spelens vägar (också `/kille*` till 127.0.0.1:8787) och brandväggen
([gemensam-server.md](gemensam-server.md)). Kille äger bara tjänsten, utläggningen och koden.
Filerna finns i [`deploy/`](../deploy):

| Fil | Hamnar i | Gör |
|---|---|---|
| `kille-bord.service` | `/etc/systemd/system/` | Kör `/opt/kille-bord/main.mjs` med `DynamicUser`, på 127.0.0.1:8787, högst 256 MB och en processor (`CPUQuota=100%`). `IPAccounting=yes` låter trafikvakten i serverrepot se tjänstens trafik. Borden sparas i `/var/lib/kille-bord/bord` (`StateDirectory`, mode 700). Startar först när `main.mjs` finns. |
| `kille-bord-deploy` | `/usr/local/bin/` | Det enda utläggningsnyckeln får köra (se nedan). |
| `installera.sh` | körs en gång | Skapar `kille-deploy`, mappar, sudo-regeln och tjänsten. Rör inte Caddy, men säger till om Caddy inte skickar `/kille` vidare. Går att köra igen. |

Ingen ny port öppnas: allt går genom Caddy på 443.

**Reläet och Ormtornet påverkas inte.** Varken installationen eller utläggningarna av Kille rör
Caddy. En omladdning av Caddy stänger pågående WebSocket-förbindelser i alla spel; den görs bara
från serverrepot, med `caddy/installera.sh` där, som väntar tills hälsan i alla tre spelen visar
att ingen spelar (för Kille `"bord":0` i `/kille/halsa`).

Byggs servern om sätts grunden upp från serverrepot först. Vägen `/kille*` finns då redan, och
`installera.sh` körs som vanligt.

## Utläggning med GitHub Actions

Nya versioner av tjänsten läggs ut från GitHub Actions över SSH, i jobbet `bordstjanst` i
[`deploy.yml`](../.github/workflows/deploy.yml). Jobbet byggs så att en läckt nyckel kan göra så
lite som möjligt:

- **Körs efter testerna** vid varje push till `main`, men hoppas över (med en notis) så länge
  hemligheterna saknas. Är filen oförändrad startas tjänsten inte om, så ändringar som bara rör
  sidan stör inga partier.
- **Bygget görs i Actions** med `npm run bord:build`. `ws` packas in, så resultatet är en enda fil,
  `dist-server/main.mjs` (ungefär 290 kB). Servern behöver bara Node: ingen `git`, ingen källkod
  och ingen `npm install`.
- **Egen användare för utläggningen**, `kille-deploy`, skild från användaren som kör tjänsten
  (`DynamicUser`). Den får bara skriva i `/opt/kille-bord` och köra
  `sudo systemctl restart kille-bord`, inget annat.
- **SSH-nyckeln är låst** i `authorized_keys` med `restrict,command="/usr/local/bin/kille-bord-deploy"`.
  Vad klienten än ber om körs bara skriptet, som läser filen från stdin (högst 4 MB), kontrollerar
  den med `node --check`, sparar den förra versionen och startar om tjänsten. Svarar `/halsa` inte
  inom 15 sekunder läggs den förra versionen tillbaka och jobbet misslyckas.
- **Serverns värdnyckel** ligger i en hemlighet (`KILLE_SSH_KNOWN_HOSTS`) och jobbet kör med
  `StrictHostKeyChecking=yes`, så att det vägrar ansluta till fel maskin.
- **Hemligheterna** (`KILLE_SSH_KEY`, `KILLE_SSH_KNOWN_HOSTS`, `KILLE_SSH_HOST`) ligger i
  GitHub-*environment* `bordstjanst`, som bör begränsas till `main`. `VITE_BORD_URL` är en vanlig
  repo-hemlighet eftersom byggjobbet behöver den. IP-adressen står alltså inte i repot.
- **Kontroll efteråt:** jobbet anropar `<VITE_BORD_URL>/halsa` utifrån och misslyckas om tjänsten
  inte svarar.
- **Data rörs aldrig:** borden ligger i `/var/lib/kille-bord`, utanför programmappen. Tjänsten
  sparar alla bord vid `SIGTERM`, så pågående partier överlever en utläggning (klienterna
  återansluter själva).

### Första uppsättningen

Görs en gång. Steg 1–3 ändrar servern och GitHub, och görs bara efter ägarens klartecken.

1. **Nyckel för utläggningen**, skapad lokalt och bara för det här:
   `ssh-keygen -t ed25519 -N '' -C kille-deploy -f kille-deploy`.
2. **Servern:** kopiera `deploy/` dit och kör `sh installera.sh "$(cat kille-deploy.pub)"` som root.
   Caddy rörs inte; vägen `/kille*` kommer från serverrepot.
3. **GitHub:** skapa environment `bordstjanst` (bara `main`) med `KILLE_SSH_KEY` (innehållet i
   `kille-deploy`), `KILLE_SSH_HOST` (IP-adressen) och `KILLE_SSH_KNOWN_HOSTS`
   (`ssh-keyscan -t ed25519 <ip>`, jämfört med serverns egen nyckel). Lägg till repo-hemligheten
   `VITE_BORD_URL` = `wss://<ip-med-bindestreck>.sslip.io/kille`. Radera sedan den lokala
   privata nyckeln.
4. **Första utläggningen:** kör workflowen (push till `main` eller *Run workflow*). Kontrollera
   `https://<ip-med-bindestreck>.sslip.io/kille/halsa` och att "På servern" syns på sidan.

**Gå tillbaka:** `systemctl disable --now kille-bord`. Vägen i Caddy får stå kvar och svarar 502
utan tjänsten, så Caddy behöver inte laddas om. Utan `VITE_BORD_URL` byggs sidan som förut, med
bara rum.

## Säkerhet

Inget spel om pengar, och det enda personliga är namnet man skriver. Målet är att ingen ska kunna
se andras kort, ta någons plats eller lägga ner tjänsten.

**Vem som är betrodd.** I ett rum i fliken håller värdens webbläsare hela partiet, och värden kan
se allas kort i utvecklarverktygen. På servern håller tjänsten partiet. Varje spelare, även värden,
får bara sin egen vy. Värdens rättigheter gäller lobbyn och kommandona i `HostCommand`, aldrig
korten.

**Token.** Varje plats har en token på 96 slumpbitar. Den är nyckeln till platsen och, för
värdplatsen, till värdskapet. Att gissa en är i praktiken omöjligt.

| Var token kan läcka | Skydd |
|---|---|
| Webbläsarens lagring (`kille.bordtoken.<KOD>`) | Inget utöver webbläsaren. Se delad origin nedan. |
| På vägen | Bara `wss://` utanför localhost. Tjänsten lyssnar på `127.0.0.1` och Caddy sköter TLS. |
| Länken | Token står aldrig i länken; den skickas i `hello`. Länken ger bara en ny plats eller en åskådarplats. |
| Filerna på servern | Rättigheter `600`, egen användare för tjänsten. Den som tar sig in på servern kan ändå allt. |
| Loggar | Tjänsten loggar aldrig innehållet i `hello` eller `skapat`. |

En stulen värdtoken ger platsen och värdskapet vid ett enda bord, högst 12 timmar. `leave` gör
token ogiltig.

**Delad origin.** Alla projekt under `https://thohig.github.io/` delar origin och därmed
localStorage. En sårbarhet eller främmande kod i ett annat projekt där kan läsa Killes tokens.
Det gäller redan dagens rum. En egen domän för sidan tar bort risken; det är ett eget beslut och
inte en del av nivå 3.

**Bordskoden** är lättare att gissa än en token men ger bara en ny plats i lobbyn eller en
åskådarplats. Privata bord har 8 tecken, och gränsen för okända koder per IP och per /48 gör
gissning dyr.

**Missbruk av tjänsten.** Serverns adress syns i sidans JavaScript, så skyddet är gränserna (se
tabellen ovan): antal bord, förbindelser och nya bord per IP och per IPv6-/48, tak för hela
tjänsten, stilla bord som stängs, platser per IP vid öppna bord, meddelandestorlek och -takt.
Origin-kontrollen stoppar andra webbplatser men inte skript utanför en webbläsare. Platser i lobbyn
som ingen är ansluten till tas bort (se tabellen), så att ett skript inte kan ta alla platser vid
öppna bord och snabbbord utan att ansluta.

**Indata.** Allt från klienten kontrolleras: drag mot spelets `legal()` (som idag), värdkommandon
mot kända värden och regler genom `withDefaults`. Felaktig JSON eller okänd typ stänger
förbindelsen. Namn kortas och rensas med `cleanName` som idag.

## Prova lokalt

Skript i `package.json`:

```json
"bord": "KILLE_PARKERADE=tillat tsx watch server/main.ts",
"bord:build": "vite build --ssr server/main.ts --outDir dist-server && mv dist-server/main.js dist-server/main.mjs"
```

`tsx` är ett utvecklingsberoende, `ws` ett beroende som bara tjänsten använder. Alla
miljövariabler finns i [utveckling.md](utveckling.md#bordstjänstens-inställningar).

**Två terminaler:**

```bash
KILLE_ORIGINS=http://localhost:5173 npm run bord
```

```bash
VITE_BORD_URL=ws://localhost:8787/kille npm run dev
```

**Saker att prova för hand**, i två flikar (bordets token ligger i `sessionStorage`, så varje flik
blir en egen spelare) eller två webbläsare:

1. Skapa ett bord, gå med från den andra webbläsaren, fyll en plats med bot, starta.
2. Stäng värdens flik mitt i partiet. Partiet fortsätter, AI:n spelar åt värden efter 10 s och
   värdskapet flyttar efter 60 s.
3. Öppna länken igen som den förra värden: platsen kommer tillbaka, värdskapet inte.
4. Stoppa tjänsten med Ctrl-C och starta den igen. Båda webbläsarna återansluter och partiet
   fortsätter där det var.
5. Stoppa tjänsten och ladda om startsidan: Spela startar ett parti mot botar i fliken, Skapa rum
   (`#skapa-rum`) säger att servern inte svarar och gör ett rum i fliken, och rum med WebRTC
   fungerar som förut.
6. Starta tjänsten med `KILLE_MAX_BORD=2 KILLE_TOM_MIN=1` och se att gränserna och städningen
   slår till.

**Automatiska tester** (`npm test`, inga ändringar i CI):

- `host.test.ts`: värdkommandon, rättigheter, flytt av värdskap, `leave`, version 3 av snapshot.
- `server/tables.test.ts`: gränser, städning, återställning från filer i en tillfällig mapp.
- `server/ws.test.ts`: riktig tjänst på port 0, klienter med Nodes egen `WebSocket`. Ett helt parti
  med botar, återanslutning med token, origin som avvisas, för stora meddelanden, att ingen vy
  innehåller andras dolda kort.

## Beslut

Tagna av ägaren 2026-12-12.

| # | Fråga | Beslut |
|---|---|---|
| 1 | Värdnyckel | Värdplatsens token är nyckeln. Rättigheterna följer platsen (`isHost`); ingen egen hemlighet. |
| 2 | När räknas värden som borta? | Efter 60 sekunder utan anslutning, eller direkt vid `leave`. |
| 3 | Får den förra värden tillbaka värdskapet? | Nej, bara sin plats. |
| 4 | Vem får trycka "Nästa runda" och "Spela igen"? | Alla anslutna spelare, på servern. |
| 5 | Räknas åskådare för 10-minutersgränsen? | Nej, bara anslutna spelare på en plats. |
| 6 | Är "På servern" förvalt när servern svarar? | Ja. "I din flik" finns kvar som reserv (sedan 2026-12-12 inte längre som eget val, se [beslut.md](beslut.md)). |
| 7 | Adress på Hetzner | Den fasta IP-adressen, ingen domän. `wss://` via sslip.io-namnet som reläet redan använder (se [Serverns adress](#serverns-adress)). |
| 8 | Hur läggs tjänsten ut på servern? | GitHub Actions över SSH (se [Utläggning](#utläggning-med-github-actions)). |
| 9 | Nya beroenden | Ja: `ws` för tjänsten och `tsx` för utveckling. |
| 10 | Bordskodens form | Samma som rumskoden: 6 tecken, slumpas på servern. *Ändrat 2026-12-12:* privata bord får 8 tecken. |


## Steg i den ordning de byggs

Varje steg går att testa för sig och lämnar rum i fliken orörda.

1. **Värdkommandon i protokollet.** `HostCommand`, `cmd` i `attach` med kontroll av rättigheter,
   tester. Rum i fliken fortsätter anropa `GameHost` direkt.
2. **`HostControls` i gränssnittet.** `Lobby` och `GameTable` går via gränssnittet. Rum i fliken
   ser likadana ut och fungerar som förut (provspelas). *Byggt:* värden i fliken skickar sina
   kommandon genom sin egen förbindelse, och `loadRules` släpper nycklar som spelet inte känner
   till, så att äldre sparade regler inte avvisas.
3. **Värdskap som flyttar och `leave`.** I `GameHost`, avstängt för rum i fliken, med tester och
   falsk klocka. *Byggt:* `hostTransfer` (av som standard), `HOST_AWAY_MS` = 60 s, `leave` och
   `left` i `SeatInfo`. Bannern "Du är värd nu" och knappen "Lämna bordet" kommer i steg 6.
4. **`ws.ts` och bordstjänsten utan lagring.** `hostLinkFromSocket`, `openTable`, `createTable`,
   `server/main.ts`, `Tables` med gemensam klocka, origin och gränser. `npm run bord`.
   `server/ws.test.ts` spelar ett helt parti.
   *Byggt.* Avvikelser och fynd:
   - Koden ligger i `server/app.ts` (`startServer`, används av testerna) och `server/main.ts`
     (läser miljövariablerna). Hälsan finns på `<KILLE_PATH>/halsa`, alltså `/kille/halsa`, så att
     Caddy kan skicka allt under `/kille` vidare utan att skriva om sökvägen.
   - Förbindelser utan `Origin` avvisas också. Webbläsare skickar alltid `Origin`.
   - Varje förbindelse har en `error`-lyssnare. Utan den blev ett för stort meddelande ett ofångat
     undantag som tog ner hela processen (hittat av testerna).
   - `GameHost` tar nu emot `storage: undefined` som "ingen lagring", så att tjänsten aldrig
     använder Nodes eget `localStorage`.
   - Rumskoden ligger i `src/net/code.ts`, så att tjänsten inte drar in Trystero.
   - Bord som stängs för att de är tomma eller gamla får ett `error` med förklaring innan
     förbindelsen stängs. Varningen 10 minuter innan kommer i steg 6.
   - Utan lagring försvinner alla bord vid omstart; klienterna får då `saknas`.
5. **Lagring per bord.** `FileStorage`, snapshot version 3, återställning vid start, städning.
   Tester med tillfällig mapp.
   *Byggt.* `server/fileStorage.ts` skriver efter 500 ms via en `.tmp`-fil, med mappen 700 och
   filerna 600. `Tables.restoreAll()` körs när tjänsten startar och tar bort trasiga och för gamla
   bord. Vid avslut (SIGTERM, Ctrl-C) sparas alla bord; bord som stängs för att de är tomma eller
   gamla tas bort från disk. Efter en omstart räknas ingen som ansluten förrän de återansluter, så
   tomma bord stängs som vanligt efter 10 minuter. Snapshot version 3 har `createdAt`; version 1
   och 2 från webbläsaren läses som förut. Provat på riktigt: ett bord överlever att tjänsten
   stoppas och startas igen, och klienten återansluter till samma plats.
6. **Gränssnittet för bord.** Route `#bord=KOD`, valet i "Skapa rum", "Gå med", `TableView`,
   banners, `/halsa` och fallback till rum. Provas lokalt enligt listan ovan.
   *Byggt.* `ui/Bord.tsx` (laddas för sig, utan Trystero), `ui/Lobby.tsx` (gemensam lobby),
   `ui/server.ts` (adress och hälsa). Provat i webbläsaren mot en lokal tjänst: skapa bord, gå med
   från en annan flik, starta, stänga värdens flik (AI:n spelar, värdskapet flyttar och bannern
   visas), starta om tjänsten mitt i partiet (fliken återansluter och spelar vidare), kod som bord,
   okänd kod som rum, bord som saknas och tjänst som är nere. Provet i webbläsaren hittade att `onStatus` kunde
   missa `ansluten`; nu får en ny lyssnare den aktuella statusen direkt.
   Varningen 10 minuter innan ett bord stängs kom senare: `closing` i `HostMsg`, `CLOSING_WARNING_MS`
   i `server/app.ts` och en banner i `ui/Bord.tsx`. Inte gjort: "Lämna bordet" (med `confirm`) är bara
   provat i enhetstesterna, inte i webbläsaren. Lokalt: starta tjänsten med
   `KILLE_ORIGINS=http://localhost:5173 npm run bord` och sidan med
   `VITE_BORD_URL=ws://localhost:8787/kille npm run dev`.
7. **Dokumentation.** `natverk.md`, `utveckling.md`, `beslut.md` och README.
   *Byggt.* Även `arkitektur.md` och `granssnitt.md`. Miljövariablerna står i `utveckling.md`.
8. **Hetzner.** Se först hur Caddy och reläet för Midsommarnattens tjuv är uppsatta, särskilt
   certifikatet för IP-adressen. Sedan bygge med `bord:build`, systemd-tjänst under en egen
   användare, datamapp, sökvägen `/kille` i Caddy med `wss` och hemligheten `VITE_BORD_URL` i
   GitHub. Sist jobbet som lägger ut tjänsten över SSH (se
   [Utläggning](#utläggning-med-github-actions)).
   *Förberett.* Servern är undersökt och reläet använder sslip.io, så inget IP-certifikat behövs.
   Filerna i `deploy/` och jobbet `bordstjanst` finns. Utläggningsskriptet är provat lokalt (ny
   fil, oförändrad fil, trasig fil, för stor fil och tjänst som inte startar, som läggs tillbaka).
   *Uppsatt 2026-12-12.* `installera.sh` kördes (ingen spelade på reläet, så Caddy laddades om
   direkt; reläet svarade hela tiden). Environment `bordstjanst` är begränsad till `main` och har
   de tre SSH-hemligheterna; `VITE_BORD_URL` är en repo-hemlighet. Värdnyckeln från `ssh-keyscan`
   stämde med serverns egen. Den låsta nyckeln provades: ett annat kommando (`id`) körde bara
   utläggningsskriptet, en utläggning lyckades och en till gav "oförändrad". Utifrån svarar
   `/kille/halsa`, och `wss` ger `bord-saknas` med rätt origin och 403 med fel. Den lokala privata
   nyckeln är raderad; den finns bara som hemlighet i GitHub.

Förslaget för nivå 4 finns i [oppna-bord.md](oppna-bord.md). Inför nivå 4 håller `Tables` redan reda på alla bord. Öppna bord blir en flagga per bord och en
lista över bord med lediga platser. Snabbspel blir ett nytt kuvertmeddelande (`{ t: 'snabbspel',
game }`) som väljer eller skapar ett bord. Inget i stegen ovan behöver göras om för det.
