# Kille

Det svenska kortspelet Kille (Enkortskille) i webbläsaren. Spela mot botar, flera på samma
enhet eller med vänner via en länk. Allt körs statiskt på GitHub Pages, utan egen server.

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

**Husregler** ställs in före partiet. Standardvärdena är förslag som ska stämmas av och är
markerade `BEKRÄFTA` i [`src/engine/rules.ts`](src/engine/rules.ts):

| Regel | Standard |
|---|---|
| Liv | 3 |
| Kille vid bytesförsök | Visas, bytet vägras |
| Gök vid bytesförsök | Visas, rundan stoppas och korten visas |
| Övriga kort | Bytet går igenom (kan ändras till vägra, stopp, förbi eller hugg) |
| Lika lägsta kort | Alla med lägsta kortet förlorar ett liv |
| Byta med utslagen spelare | Nej, utslagna hoppas över |
| Alla kvarvarande skulle åka ut | Rundan räknas inte |

## Spellägen

- **Spela mot botar:** tre personligheter (försiktig, slumpartad, beräknande). Botarna räknar på
  sannolikheter utifrån kort de sett och kortleken, aldrig på dolda kort.
- **Spela på samma enhet:** pass-and-play. En "Lämna över till …"-skärm visas mellan turerna.
- **Skapa rum / Gå med i rum:** värden får en länk `…/#rum=KOD`. Lobbyn visar vilka som är
  anslutna, och värden kan fylla tomma platser med botar.
- **Välj kortlek:** fem lekar (Original, Kurbits, Minimal, Natt, Deco). Valet gäller bara på din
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
  engine/   Regelmotor: rena funktioner utan DOM eller nätverk.
            createGame, applyAction, legalActions, viewFor. Seedad slump (mulberry32).
  bots/     Botarnas beslut utifrån en PlayerView.
  net/      GameHost (håller statet och validerar), protokoll,
            LocalTransport (botar, pass-and-play) och WebRTCTransport (Trystero).
  themes/   Kortlekarna. Importeras aldrig av engine/ eller net/.
  ui/       Preact-komponenter.
```

- **Värden styr.** Värdens webbläsare håller hela statet. Klienter skickar förfrågningar, värden
  kontrollerar dem med `legalActions` och skickar `viewFor(state, spelare)` till var och en.
  Andras dolda kort skickas aldrig. Ett test spelar 200 slumpade partier och kontrollerar det.
- **Transporter.** `LocalTransport` och `WebRTCTransport` har samma gränssnitt
  (`HostLink`/`ClientLink`), så värden vet inte vilken som används.
- **Trystero** använder strategin Nostr. All nätverkskod finns i
  [`src/net/webrtc.ts`](src/net/webrtc.ts). Byt strategi genom att ändra importen där.
