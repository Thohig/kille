# Utveckling

## Kom igång

Kräver Node 22 eller senare.

```bash
npm install
npm run dev        # http://localhost:5173/kille/
npm test           # alla tester (Vitest)
npm run build      # typkontroll (tsc) och bygge till dist/
npm run bord       # bordstjänsten på http://127.0.0.1:8787/kille (se server.md)
npm run bord:build # bygger bordstjänsten till dist-server/main.js
npm run preview    # visa det byggda resultatet
```

- **Dev-galleriet** `http://localhost:5173/kille/teman/` visar hela leken i alla kortlekar, även de
  parkerade. Det byggs inte med till Pages.
- **Rum med två flikar:** skapa ett rum i den ena fliken och öppna länken i den andra. Låt
  värdfliken vara öppen; flikarna delar `localStorage` (se [natverk.md](natverk.md)).
- **Bord på servern lokalt**, i två terminaler:

  ```bash
  KILLE_ORIGINS=http://localhost:5173 npm run bord
  ```

  ```bash
  VITE_BORD_URL=ws://localhost:8787/kille npm run dev
  ```

  Utan `VITE_BORD_URL` visar sidan bara rum i fliken. Två flikar i samma webbläsare blir två
  spelare, eftersom bordets token också ligger i `sessionStorage`. Vad som är värt att prova står i
  [server.md](server.md#prova-lokalt).

### Bordstjänstens inställningar

[`server/main.ts`](../server/main.ts) läser miljövariabler:

| Variabel | Standard | Betydelse |
|---|---|---|
| `KILLE_PORT` | `8787` | Port |
| `KILLE_HOST` | `127.0.0.1` | Adress att lyssna på. Bakom Caddy räcker `127.0.0.1`. |
| `KILLE_PATH` | `/kille` | Sökväg för WebSocket; hälsan ligger på `<sökväg>/halsa` |
| `KILLE_ORIGINS` | `https://thohig.github.io` | Tillåtna origins, kommaseparerade |
| `KILLE_MAX_BORD` | `200` | Högsta antal bord samtidigt |
| `KILLE_TOM_MIN` | `10` | Minuter utan anslutna spelare innan ett bord stängs |
| `KILLE_STILLA_MIN` | `30` | Minuter utan drag eller kommando från en människa innan ett bord stängs |
| `KILLE_MAX_TIMMAR` | `12` | Hur länge ett bord får finnas |
| `KILLE_DATA` | `./data/bord` | Mapp med en fil per bord (`data/` ligger i `.gitignore`) |

## Teknik

| Del | Val |
|---|---|
| Bygge | Vite 8, TypeScript 7 (`tsc --noEmit` i `npm run build`) |
| UI | Preact 11 och `@preact/signals` |
| Tester | Vitest 5, tidsgräns 60 s per test (fuzz-testerna tar tid på en belastad dator) |
| Nätverk | Trystero 0.27 med Nostr, laddas först i ett rum. WebSocket mot bordstjänsten |
| Bordstjänst | Node med `ws` 8; `tsx` under utveckling, `vite build --ssr` till `dist-server/` |
| Typsnitt | Google Fonts: Young Serif och Inter för appen, IM Fell English och IM Fell English SC för gravyrlekarna |

`vite.config.ts` sätter `base` från `VITE_BASE` (repots namn i GitHub Actions, annars `/kille/`).

## Deploy

[`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) kör testerna, bygger och
publicerar till GitHub Pages vid varje push till `main`. Pages ska vara inställt på
**GitHub Actions** under Settings → Pages. Sidan finns på https://thohig.github.io/kille/.

**TURN (valfritt).** Spelet fungerar med enbart publika STUN-servrar. Bakom strikta brandväggar
kan en TURN-server behövas:

```bash
VITE_TURN_URLS="turn:turn.example.com:3478" VITE_TURN_USERNAME="…" VITE_TURN_CREDENTIAL="…" npm run build
```

I GitHub Actions läggs värdena in som secrets och skickas som `env` till byggsteget.

**Bord på servern.** Sidan visar bara bord när den byggs med `VITE_BORD_URL` (till exempel
`wss://<ip>/kille`). Adressen får aldrig stå i repot: den läggs in som secret i GitHub och skickas
till byggsteget på samma sätt som TURN-värdena. Utan den byggs sidan precis som förut. Själva
tjänsten och utläggningen beskrivs i [server.md](server.md).

## Arbetssätt i projektet

- **Texten skrivs på svenska i koden** och går genom `t()` från [`src/i18n`](../src/i18n/index.ts)
  när den visas, så att den också finns på engelska. Den svenska texten är nyckeln, och den
  engelska står i `src/i18n/en/<del>.ts`. Platshållare skrivs `{namn}`:
  `t('Runda {n}', { n })`. När meningarna är för olika (böjning, plural, du/dig) används
  `pick(sv, en)`. Testet `src/i18n/i18n.test.ts` kräver en översättning för varje `t('…')` och samma
  platshållare på båda språken.
  - **Servern och regelmotorerna pratar svenska.** Deras fel får inte gå genom `t()`. De står i
    `en/net.ts` och `en/games.ts` (mallar med `{x}`), och klienten översätter dem där de visas med
    `translateMessage`.
  - Text som används i logik (t.ex. `message.startsWith('Servern är full')`) översätts aldrig.
  - Kortnamnen i Kille- och Gnav-leken, spelarnas slumpade namn och botarnas namn är svenska även
    på engelska. Spelnamnen också, utom Esskille (Chase the Ace), Vändåtta (Crazy Eights), Hjärter (Hearts), Harpan (Klondike), Spindelharpan (Spider)
    och Pyramiden (Pyramid). Mahjongbrickornas namn och hörn (E/S/W/N, R/G/W) översätts.
- **Regelmotorn är ren:** inga DOM-anrop, inget nätverk, ingen `Date.now()` eller `Math.random()`.
  Slumpen kommer från seeden i statet.
- **Husregler** har standardvärden i ett `rules`-objekt per spel. Ett nytt antagande som behöver
  bekräftas markeras med `BEKRÄFTA` i koden tills det är bestämt. Standardreglerna för Esskille och
  Mahjong är inte bekräftade av ägaren än (se [beslut.md](beslut.md)).
- **Ingen läcka:** varje spel har ett test som spelar många slumpade partier och kontrollerar att
  `viewFor` aldrig visar andras dolda kort.
- **Snapshot-testet för kortlekarna** uppdateras med `npx vitest run src/themes -u`. Granska diffen:
  ett nytt kort eller en ny lek ska bara ge tillägg.
- **Commits** skrivs på svenska. Varje push till `main` publicerar direkt.

## Lägga till ett spel

1. Skapa `src/games/<spel>/` med `types.ts`, `engine.ts`, `bot.ts`, `index.ts` och
   `engine.test.ts` (Plump och Chicago är bra förlagor).
2. Exportera ett `GameDef` från `index.ts` och lägg till det i `GAMES`, id:t i `GameId` och
   snabbspelsstorleken i `QUICK_SIZE` (`net/host.ts`). Sätt `parked: true` tills bordet i UI:t
   fungerar, så att ett halvfärdigt spel aldrig syns i det byggda spelet.
3. Välj bord: kille-spel använder `Table.tsx`, enkla stickspel `TrickTable.tsx` (lägg till spelets
   status, information om sticket och resultattext där). Spel med andra moment får ett eget bord,
   som `ChicagoTable.tsx` och `MahjongTable.tsx`, och kopplas in i `GameTable.tsx`. Behöver en fas
   en egen tidsgräns, som Mahjongs anrop, används `turnLimit` och `timeoutAction` i `GameDef`.
4. Lägg till regeltexter i `rulesText.ts` och fält för husreglerna i `TrickRulesEditor.tsx`.
5. Lägg till spelets händelser i `useSwapSounds.ts` om de ska låta.
6. Testa: regler, poäng, partiets slut, att `viewFor` aldrig läcker och att botarnas drag alltid är
   tillåtna. Provspela mot botar på mobilbredd och på bred skärm.
7. Beskriv reglerna i [regler.md](regler.md) och spelet i README.

## Kända begränsningar

- **Rum i fliken** (reserven när servern inte svarar): värden måste ha fliken öppen, och stängs
  den stannar partiet tills värden öppnar rummet igen. Vid bord på servern flyttar värdskapet.
- **Mahjong** är förenklat: ingen död mur (ersättningsbrickor tas från murens slut), ingen rån av
  kong, inga specialhänder (sju par, tretton föräldralösa), given flyttar alltid, och vilken bricka
  en dold kong består av syns för alla. Det är tydligt för alla när spelet väntar på ett anrop,
  men inte vem som tillfrågas. Mahjong i ett rum med flera flikar är inte provat.
- **Hjärter** (parkerad) spelas bara av fyra. Varianterna för tre och fem spelare, ruter knekt (−10) och
  "ta hem allt" som minuspoäng finns inte. Hjärter i ett rum med två flikar är inte provat.
- **Vändåtta** (parkerad) har inga specialkort utom åttan (inga tvåor som tvingar nästa att dra, inga ess
  som hoppar över), och man lägger ett kort åt gången.
- **Chicago** har inte varianten där sista sticket med en tvåa ger dubbla poäng, och pokerhänderna
  visas inte när någon får poäng efter ett byte (bara vilken sorts hand det var).
- **Cucù** är inte med (se [regler.md](regler.md#cucù-är-inte-med)).
- **Ljuden** är syntetiska och har bara kontrollerats tekniskt, inte lyssnats på av en människa i
  projektet.
- **Startsidan** laddar ungefär 53 kB (gzip), främst gravyrfigurerna och reglerna för alla spel.
