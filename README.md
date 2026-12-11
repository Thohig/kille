# Kille

Det svenska kortspelet Kille i webbläsaren, i fyra varianter: Enkortskille, Gnav,
Femkortskille och Krypkille, och dessutom Hjärter med vanlig kortlek. Spela mot botar, flera på samma enhet eller med vänner via en
länk. Allt körs statiskt på GitHub Pages, utan egen server.

**Spela:** https://thohig.github.io/kille/

## Regler – Enkortskille

**Kortleken** har 42 kort, två av varje sort. Från högst till lägst:

> Kille (Harlekin), Gök, Husar, Gris, Kavall, Värdshus, 12, 11, 10 … 1, Krans, Potta, Blare

**Så går en runda till**

1. Varje spelare får ett dolt kort. Alla börjar med 3 liv.
2. Med början till vänster om given får var och en i tur och ordning **behålla** sitt kort eller
   **byta** med grannen till vänster.
3. Given spelar sist och får byta med översta kortet i leken.
4. Sedan visas korten. Den som har lägst kort förlorar ett liv, och den som når 0 liv åker ut.
5. Given flyttas ett steg åt vänster. Den som är kvar sist vinner.

**Husregler** ställs in före partiet. Standardvärdena finns i
[`src/engine/rules.ts`](src/engine/rules.ts):

| Regel | Standard |
|---|---|
| Liv | 3 |
| Kille vid bytesförsök | Visas, bytet vägras |
| Gök vid bytesförsök | Visas, rundan stoppas och korten visas |
| Övriga kort | Bytet går igenom (kan ändras till vägra, stopp, förbi eller hugg) |
| Lika lägsta kort | Alla med lägsta kortet förlorar ett liv |
| Byta med utslagen spelare | Nej, utslagna hoppas över |
| Alla kvarvarande skulle åka ut | Rundan räknas inte |

## Fler spel

Värden, botarna, rummen, timern och AI-övertagandet fungerar likadant för alla spel.
Standardvärdena nedan är bekräftade och kan ändras under Husregler före partiet.

### Gnav (Norge och Danmark)

Samma spel som Enkortskille, men med Gnavs lek: Gjøk, Dragon, Katt, Hest, Hus, 12 … 0, Potte,
Ugle och Narr (högst till lägst). Regler i [`src/engine/rules.ts`](src/engine/rules.ts) (`GNAV_RULES`):

| Kort | Vid bytesförsök |
|---|---|
| Gjøk | Stopp – rundan avbryts och korten visas |
| Dragon | Hugg – frågaren förlorar ett liv |
| Katt | Mjau – alla byten i rundan går tillbaka och frågaren förlorar ett liv |
| Hest, Hus | Förbi – frågaren byter med nästa spelare i stället |

- **Narr** visas direkt när den delas ut. Har Narren lägst kort förlorar även den/de med näst lägst.
- Given som drar **Hest** eller **Hus** ur leken drar igen.

### Femkortskille (stickspel om marker)

3–8 spelare, 20 marker var och insats 1 per giv. Alla får tre kort och väljer i tur och ordning
att **knacka**, **avvakta** eller **passa**. De som knackar får två kort till och spelar fem stick;
man måste ta över sticket om man kan, och lika högt tar över. Den som tar sista sticket vinner
potten. Regler i [`src/games/femkortskille/`](src/games/femkortskille/):

| Regel | Standard |
|---|---|
| Ingen knackar | Given är ogiltig, potten står kvar |
| En enda knackar | Vinner potten direkt |
| Förlorande knackare | Betalar pottens storlek (högst vad hen har) |
| Förlorarnas betalning | Till vinnaren (kan ändras till nästa pott) |

### Krypkille (stickspel om liv)

3–7 spelare. Hela leken delas ut. Man spelar stick: antingen tar man över med ett lika högt eller
högre kort, eller så "kryper" man med sitt lägsta. Den som har högst kort i **sista sticket**
förlorar ett liv. Regler i [`src/games/krypkille/`](src/games/krypkille/):

| Regel | Standard |
|---|---|
| Liv | 1 |
| Måste ta över om man kan | Nej |
| Första utspel | Spelaren efter given |

### Hjärter (vanlig kortlek)

4 spelare, 13 kort var ur en vanlig kortlek med 52 kort. Före varje giv ger alla tre kort,
samtidigt: till vänster, till höger, till den mitt emot, och var fjärde giv inget byte. Klöver 2
spelar ut. Man måste bekänna färg, och högst kort i utspelad färg tar sticket. Hjärter får inte
spelas ut förrän hjärter är brutet, och i första sticket får man inte lägga poängkort om man kan
undvika det. Varje hjärter ger 1 poäng och spader dam 13. Den som tar alla 26 får 0 och de
andra 26. Lägst poäng vinner. Regler i [`src/games/hjarter/`](src/games/hjarter/):

| Regel | Standard |
|---|---|
| Partiet slutar vid | 100 poäng |
| Kortbyte före given | Ja |

Den vanliga kortleken finns i alla sju kortlekar: färgsymbol och valör i mitten, valör och
färgsymbol i hörnet (Kn, D, K och E för knekt, dam, kung och ess).

### Cucù är inte med

Italienska Cucù hör till samma familj, men källorna går isär om grundreglerna (byte åt höger,
värdshuset som förhandlar, att man kan köpa sig tillbaka). Det blir ett annat spel snarare än en
variant, så det får vänta tills det finns en säker regelbeskrivning.

## Timer och AI-övertagande

- **Tid per drag** väljs i lobbyn eller inställningarna: ingen, 15, 30 eller 60 sekunder (rum: 30 som
  standard). När tiden går ut gör värden ett drag åt spelaren med den beräknande botens logik.
- **AI tar över** efter två timeouts i rad, eller om en spelare tappar anslutningen när det är hens
  tur (efter 10 sekunders frist). Platsen märks "AI" för alla. Spelaren får en knapp
  **Ta tillbaka**, och ett eget drag ger också tillbaka kontrollen.
- **Nästa runda** startar av sig själv efter 8 sekunder när timern är på.
- På samma enhet tar AI:n aldrig över; där är timern bara en påminnelse.
- Värden räknar med tidsstämplar, så en flik som webbläsaren bromsat i bakgrunden kommer ikapp så
  fort den vaknar. **Värden måste ändå ha fliken öppen** – stängs den stannar partiet.

## Spellägen

- **Spela mot botar:** tre personligheter (försiktig, slumpartad, beräknande). Botarna räknar på
  sannolikheter utifrån kort de sett och kortleken, aldrig på dolda kort.
- **Spela på samma enhet:** pass-and-play. En "Lämna över till …"-skärm visas mellan turerna.
- **Skapa rum / Gå med i rum:** värden får en länk `…/#rum=KOD`. Lobbyn visar vilka som är
  anslutna, och värden kan fylla tomma platser med botar.
- **Välj kortlek:** gravyrlekarna Medeltiden (standard) och Svenskt 1700-tal. Lekarna
  Original, Kurbits, Minimal, Natt och Deco är parkerade: koden finns kvar men de går inte
  att välja (se `PARKED_THEMES` i [`src/themes/index.ts`](src/themes/index.ts)). Valet gäller bara på din
  egen skärm och skickas aldrig över nätverket.

Ett pågående parti sparas i `localStorage`. En spelare som tappar anslutningen kommer tillbaka
till sin plats via samma länk. Om värden försvinner får de andra ett meddelande, och partiet
fortsätter när värden öppnar rummet igen.

## Kör lokalt

Kräver Node 22 eller senare.

```bash
npm install
npm run dev        # http://localhost:5173/kille/
npm test           # regelmotor, botar, värd och kortlekar
npm run build      # typkontroll och bygge till dist/
```

I utvecklingsläge finns `http://localhost:5173/kille/teman/`, som visar hela leken i alla teman.

**Testa rum med två flikar:** skapa ett rum i den ena fliken och öppna länken i den andra. Låt
värdfliken vara öppen. Flikar i samma webbläsare delar `localStorage`, så om värdfliken stängs
blir nästa flik som öppnar länken värd.

## Deploy

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) kör tester, bygger och publicerar
till GitHub Pages vid varje push till `main`. Repots namn används automatiskt som bas-sökväg
(`VITE_BASE`). Pages ska vara inställt på **GitHub Actions** under Settings → Pages.

**TURN (valfritt).** Spelet fungerar med enbart publika STUN-servrar. Bakom strikta brandväggar
kan en TURN-server behövas. Sätt den vid bygget:

```bash
VITE_TURN_URLS="turn:turn.example.com:3478" VITE_TURN_USERNAME="…" VITE_TURN_CREDENTIAL="…" npm run build
```

I GitHub Actions lägger du in dem som secrets och skickar dem som `env` till byggsteget.

## Arkitektur

```
src/
  engine/   Regelmotor för Enkortskille och Gnav: rena funktioner utan DOM eller nätverk.
            createGame, applyAction, legalActions, viewFor. Seedad slump (mulberry32).
  games/    Ett GameDef per spel (samma gränssnitt), plus femkortskille/ och krypkille/.
  bots/     Botarnas beslut utifrån en PlayerView.
  net/      GameHost (håller statet och validerar), protokoll,
            LocalTransport (botar, pass-and-play) och WebRTCTransport (Trystero).
  themes/   Kortlekarna. Importeras aldrig av engine/ eller net/.
            gravyr/art-*.ts genereras från design/gravyr/ med `node scripts/gravyr.mjs`.
  ui/       Preact-komponenter.
```

- **Ett gränssnitt för alla spel.** `GameDef` i [`src/games/types.ts`](src/games/types.ts) har
  `create`, `apply`, `legal`, `view` och `bot`. Värden, timern och AI:n känner bara till det.
- **Värden styr.** Värdens webbläsare håller hela statet. Klienter skickar förfrågningar, värden
  kontrollerar dem med `legalActions` och skickar `viewFor(state, spelare)` till var och en.
  Andras dolda kort skickas aldrig. Ett test spelar 200 slumpade partier och kontrollerar det.
- **Transporter.** `LocalTransport` och `WebRTCTransport` har samma gränssnitt
  (`HostLink`/`ClientLink`), så värden vet inte vilken som används.
- **Trystero** använder strategin Nostr. All nätverkskod finns i
  [`src/net/webrtc.ts`](src/net/webrtc.ts). Byt strategi genom att ändra importen där.
