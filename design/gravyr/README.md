# Killekort i gravyrstil

Underlag för två nya kortteman, **Medeltiden** och **Svenskt 1700-tal**, i stilen "detaljrik
gravyr": en enda färg (sepia `#2B1D14`) på krämvitt papper (`#F4EBD8`), där ytorna byggs upp av
linjer och korsskraffering. Allt här är ritat material.

**Status:** inkopplat som lekarna `gravyr-medeltid` och `gravyr-1700`. Figurerna görs om till kod
med `node scripts/gravyr.mjs`. Se [docs/kortlekar.md](../../docs/kortlekar.md#gravyrlekarna).

Skisserna (med fler stilar) finns på designytan:
https://claude.ai/artifact/2nTp3YJyQfckRVm8A7EDBi

Öppna `forhandsvisning.html` för att se alla filer tillsammans.

## Filer

Varje temamapp (`medeltiden/`, `sjuttonhundratal/`) innehåller:

| Fil | Används för | Medeltiden | 1700-tal |
|---|---|---|---|
| `kille.svg` | Kille (Harlekin) | Hovnarren | Harlekinen |
| `gok.svg` | Gök | Kungen | Göken i rokokoram |
| `husar.svg` | Husar | Riddaren | Husaren |
| `gris.svg` | Gris | Draken | Grisen på fatet |
| `kavall.svg` | Kavall | Budbäraren till häst | Postryttaren |
| `vardshus.svg` | Värdshus | Tavernan | Gästgivargården |
| `krans.svg` | Krans | Majkransen | Lagerkransen |
| `potta.svg` | Potta | Mjödstopet | Punschbålen |
| `blare.svg` | Blare | Tunnhjälmen | Maskeradmasken |
| `pip-*.svg` | Symbol för sifferkorten | Silvermynt | Punschglas |
| `bakgrund-hoga.svg` | Bakom de höga korten (Värdshus–Kille) | Landskap med borg | Interiör med tapet och golv |
| `bakgrund-laga.svg` | Bakom sifferkorten och Krans/Potta/Blare | Rutmönster | Småblommigt mönster |

Figurerna har `viewBox="0 0 120 120"` (appens linjefigurer har 64) och transparent bakgrund.
Bakgrunderna är separata filer så att de kan läggas bakom figuren.

## Att tänka på vid integrationen

- **Tema-id:** förslag `gravyr-medeltid` och `gravyr-1700`. Lägg till i `ThemeId`
  (`src/themes/types.ts`) och `THEMES` (`src/themes/index.ts`), en fil per tema som de andra.
- **Typsnitt:** `IM Fell English SC` för namn och värden, `IM Fell English` (ital 0;1) för övrig
  text. `fonts` i temat: `['IM+Fell+English:ital@0;1', 'IM+Fell+English+SC']`. Lägg också till dem
  i `teman/index.html` om de inte laddas på annat sätt.
- **Föreslagna tokens:** `cardBg #F4EBD8`, `cardText #2B1D14`, `ink #2B1D14`, `border #2B1D14`,
  `outline #2B1D14` med `outlineOffset` ungefär `-5px` (dubbel ramlinje), `radius 4px`.
  Sepia mot papperet har gott om kontrast för testet på 4.5:1.
- **Sifferkort:** upprepa `pip-*.svg` 1–12 gånger, på samma sätt som `pips()` i `minimal.ts`. Gnavs
  0-kort kan vara en tom ring eller bara bakgrunden.
- **Mönster-id:** varje SVG har egna `<pattern>`-id:n (t.ex. `gm-husar-h1`). Samma kort kan ligga
  två gånger i DOM:en samtidigt, vilket ger dubbla id:n med samma innehåll. Det brukar fungera, men
  det är renare att lägga skrafferingsmönstren i ett gemensamt dolt `<svg><defs>` per tema, eller
  att göra id:na unika per instans.
- **Gnav:** `gjok` kan återanvända `gok.svg`, `hus` → `vardshus.svg`, `potte` → `potta.svg`,
  `narr` → `kille.svg`, `hest` → `kavall.svg`. I Medeltiden passar `gris.svg` (Draken) även som
  `dragon`. Följande saknas och behöver ritas i samma stil: `katt` och `ugle` i båda temana,
  `dragon` i 1700-talet. Det gäller också om Kille och Narr ska få olika figurer.
- **Baksida:** inte ritad. Förslag: sepia ram med dubbla linjer och en vinjett (❦) i mitten,
  Medeltiden med rutmönstret och 1700-talet med det småblommiga mönstret.
- **Snapshot-testet** i `src/themes/themes.test.ts` ändras när teman läggs till. Granska och kör
  sedan `npm test -- -u`.

## Stilregler för nya figurer

- `viewBox="0 0 120 120"`, konturer i `#2B1D14` med `stroke-width` ungefär 1.4.
- Ytor fylls med papper (`#F4EBD8`) eller med ett av tre skrafferingsmönster:
  - **h1, ljus ton:** enkla linjer 45°, avstånd 4, linjebredd 0.6
  - **h2, mellanton:** enkla linjer 45°, avstånd 3, linjebredd 0.9
  - **h3, mörk ton:** korsskraffering, avstånd 3, linjebredd 0.9
- Helt mörka detaljer (ögon, slitsar) fylls med sepia.

## Uppdrag till Claude Code

> Lägg till två nya kortteman, `gravyr-medeltid` och `gravyr-1700`, utifrån materialet i
> `design/gravyr/` (läs README.md där först). Använd SVG-filerna som figurer och bakgrunder, gör
> sifferkorten med pip-symbolen och rita det som saknas för Gnav samt baksidorna i samma stil.
> Följ mönstret i de befintliga temana i `src/themes/`, kör testerna och uppdatera snapshoten.
