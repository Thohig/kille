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

## Teknik

| Del | Val |
|---|---|
| Bygge | Vite 8, TypeScript 7 (`tsc --noEmit` i `npm run build`) |
| UI | Preact 11 och `@preact/signals` |
| Tester | Vitest 5, tidsgräns 60 s per test (fuzz-testerna tar tid på en belastad dator) |
| Nätverk | Trystero 0.27 med Nostr, laddas först i ett rum |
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

## Arbetssätt i projektet

- **Allt UI och all text på svenska**, även felmeddelanden från regelmotorn.
- **Regelmotorn är ren:** inga DOM-anrop, inget nätverk, ingen `Date.now()` eller `Math.random()`.
  Slumpen kommer från seeden i statet.
- **Husregler** har standardvärden i ett `rules`-objekt per spel. Ett nytt antagande som behöver
  bekräftas markeras med `BEKRÄFTA` i koden tills det är bestämt. Just nu finns inga sådana.
- **Ingen läcka:** varje spel har ett test som spelar många slumpade partier och kontrollerar att
  `viewFor` aldrig visar andras dolda kort.
- **Snapshot-testet för kortlekarna** uppdateras med `npx vitest run src/themes -u`. Granska diffen:
  ett nytt kort eller en ny lek ska bara ge tillägg.
- **Commits** skrivs på svenska. Varje push till `main` publicerar direkt.

## Lägga till ett spel

1. Skapa `src/games/<spel>/` med `types.ts`, `engine.ts`, `bot.ts`, `index.ts` och
   `engine.test.ts` (Krypkille och Hjärter är bra förlagor).
2. Exportera ett `GameDef` från `index.ts` och lägg till det i `GAMES` och id:t i `GameId`.
3. Välj bord: kille-spel använder `Table.tsx`, stickspel `TrickTable.tsx` (lägg till spelets
   status, information om sticket och resultattext där).
4. Lägg till regeltexter i `rulesText.ts` och fält för husreglerna i `TrickRulesEditor.tsx`.
5. Lägg till spelets händelser i `useTrickSounds` om de ska låta.
6. Testa: regler, poäng, partiets slut, att `viewFor` aldrig läcker och att botarnas drag alltid är
   tillåtna. Provspela mot botar på mobilbredd och på bred skärm.
7. Beskriv reglerna i [regler.md](regler.md) och spelet i README.

## Kända begränsningar

- **Värden måste ha fliken öppen.** Stängs den stannar partiet tills värden öppnar rummet igen.
  Flytt av värdskap finns inte.
- **Hjärter** spelas bara av fyra. Varianterna för tre och fem spelare, ruter knekt (−10) och
  "ta hem allt" som minuspoäng finns inte. Hjärter i ett rum med två flikar är inte provat.
- **Femkortskille** har ingen variant med auktion eller poker.
- **Cucù** är inte med (se [regler.md](regler.md#cucù-är-inte-med)).
- **Ljuden** är syntetiska och har bara kontrollerats tekniskt, inte lyssnats på av en människa i
  projektet.
- **Startsidan** laddar ungefär 53 kB (gzip), främst gravyrfigurerna och reglerna för alla spel.
