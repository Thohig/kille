# Kortlekar (teman)

Varje spelare väljer själv hur korten ser ut. Valet är rent visuellt, sparas lokalt
(`kille.theme`) och skickas aldrig över nätverket. I ett rum kan alla ha olika lekar samtidigt.

## Lekar som går att välja

| Id | Namn | Stil |
|---|---|---|
| `gravyr-medeltid` | **Medeltiden** (standard) | Gravyr i sepia: hovnarr, kung, riddare och drake. Sifferkort med silvermynt. |
| `gravyr-1700` | **Svenskt 1700-tal** | Gravyr i sepia: harlekin, husar, postryttare och punsch. Sifferkort med punschglas. |

## Parkerade lekar

Sedan 2026-12-11 går bara gravyrlekarna att välja. De här fem finns kvar i koden, i testerna och i
dev-galleriet `/kille/teman/` (märkta "parkerad"), men visas inte i "Välj kortlek":

| Id | Namn | Stil |
|---|---|---|
| `original` | Original | Papper `#f6f1e7`, röda linjefigurer `#c8372d`, ockra inre ram på Kille. |
| `kurbits` | Kurbits | Fyllda dalablommor i rött, grönt och ockra; tulpan på sifferkorten. |
| `minimal` | Minimal | Vitt och svart, stora siffror, prickar på sifferkorten. |
| `natt` | Natt | Guld på mörkblått. |
| `deco` | Deco | Art deco i grönt och sand, figurer i välvda fönster. |

**Ta tillbaka en lek:** ta bort den ur `PARKED_THEMES` i
[`src/themes/index.ts`](../src/themes/index.ts). Den som har en parkerad lek sparad får
standardleken (`DEFAULT_THEME`).

## Hur en lek är uppbyggd

Varje lek är ett `Theme`-objekt ([`src/themes/types.ts`](../src/themes/types.ts)):

```ts
interface Theme {
  id: ThemeId;
  name: string;            // visningsnamn
  description: string;     // en rad i väljaren
  tokens: ThemeTokens;     // färger, typsnitt, ram, hörnradie
  fonts: string[];         // Google Fonts-familjer som laddas när leken används
  renderFace(kind): string; // mitten av kortet (SVG/HTML)
  renderBack(): string;     // baksidan
}
```

- `cardFaceHtml(theme, kind)` bygger hela framsidan: värdet i hörnet, figuren i mitten och namnet
  nertill. Kortkomponenten ([`ui/Card.tsx`](../src/ui/Card.tsx)) sätter `data-theme` på kortet.
- `themeCss()` gör om varje leks `tokens` till CSS-variabler för `[data-theme="…"]`. Att byta lek
  kräver därför ingen omritning av partiet.
- `installThemes()` i [`ui/themeStore.ts`](../src/ui/themeStore.ts) lägger in CSS:en och
  gravyrmönstren, och laddar bara de typsnitt som den valda leken behöver.
- Kortmått: 120×180 px i grundstorlek, skalat med `--s` (se
  [granssnitt.md](granssnitt.md#kortstorlek)).

## Gravyrlekarna

Originalfilerna ligger i [`design/gravyr/`](../design/gravyr/): en mapp per lek med figurer
(viewBox 120×120), en symbol för sifferkorten (64×64) och två bakgrunder.

```bash
node scripts/gravyr.mjs
```

[`scripts/gravyr.mjs`](../scripts/gravyr.mjs) läser SVG-filerna och skriver
`src/themes/gravyr/art-medeltid.ts` och `art-1700.ts`. Skriptet:

- tar bort `<metadata>` (ursprungsmärkningen C2PA, ungefär två tredjedelar av filstorleken),
  `<defs>` och det yttre `<svg>`,
- byter de per fil unika mönster-id:na mot gemensamma (`grv-h1`, `grv-h2`, `grv-h3`, `grv-wh`).

Mönstren definieras **en gång** i ett dolt `<svg>` som `installGravyrDefs()` lägger in i sidan
([`gravyr/defs.ts`](../src/themes/gravyr/defs.ts)). Samma kort kan då visas många gånger utan att
id:n krockar. Baksidornas mönster (`grv-back-medeltid`, `grv-back-1700`) ligger där också.

**Hur korten sätts ihop** ([`gravyr/index.ts`](../src/themes/gravyr/index.ts)):

- Höga kort (Värdshus–Kille, och Gnavs Hus–Gjøk) har den höga bakgrunden; övriga den låga.
- Sifferkort: 1–12 symboler i ett rutnät ovanpå den låga bakgrunden.
- Gnav lånar figurer: Gjøk = Gök, Hus = Värdshus, Potte = Potta, Narr = Kille, Hest = Kavall. Dragon
  är Draken (Gris) i Medeltiden och en egen dragonhjälm i 1700-talet.
- Ritade i efterhand i samma stil ([`gravyr/extra.ts`](../src/themes/gravyr/extra.ts)): Katt och
  Ugle i båda lekarna, Dragon i 1700-talet, Gnavs 0-kort (en tom kartusch) och baksidorna.
- Typsnitt: IM Fell English SC för värde och namn. Färger: sepia `#2B1D14` på `#F4EBD8`.

## Vanlig kortlek

Esskille, Chicago och Plump (och de parkerade Hjärter och Vändåtta) använder 52 kort med färg och valör (`kind` som `hj-12` för hjärter dam). Alla lekar ritar
dem på samma sätt med [`themes/french.ts`](../src/themes/french.ts):

- **Mitten:** färgsymbolen ovanför valören.
- **Hörnet:** valör och färgsymbol, så att kortet går att läsa när korten överlappar i handen.
  Klädda kort och ess: Kn, D, K och E.
- **Namn:** "Hjärter dam", "Spader 7".
- **Färger per lek** (`SUIT_COLORS`): röda och svarta färger i mitten, och en röd för hörnet som
  har minst 4.5:1 i kontrast mot kortet. I gravyrlekarna är svarta färger skrafferade och röda
  handkolorerade.

## Mahjongbrickor

Mahjong har egna brickor i [`themes/tiles.ts`](../src/themes/tiles.ts), ritade av
[`ui/Tile.tsx`](../src/ui/Tile.tsx). De ser likadana ut i båda lekarna, i samma gravyrstil:

- **Färger** (`TILE_COLORS`): sepia `#2B1D14` på papper `#F4EBD8`, rostrött `#8E3B26` för 萬,
  mitten av cirkel 1 och röd drake (中), olivgrönt `#4F5A2E` för bambu och grön drake (發).
  Skraffering med `grv-h1` och `grv-h3`.
- **Motiv:** cirklar och bambustavar efter antal, tecknen som kinesisk siffra över 萬, vindarna
  東南西北. Bambu 1 är en fågel och vit drake en dubbel ram. Blommor (kronblad) och årstider (sol)
  har olika antal blad och strålar.
- **Hörnet:** siffran, Ö/S/V/N för vindarna och R/G/V för drakarna (engelska E/S/W/N och R/G/W).
- **Tjocklek:** en skrafferad kant nertill. **Baksidan** lånar baksidesmönstret från vald lek.
- Okända sorter ritas som baksida.

## Kvalitetskrav

[`themes.test.ts`](../src/themes/themes.test.ts) kontrollerar att:

- varje sort i killeleken och Gnavleken har en figur i varje lek,
- alla 42 kort i båda lekarna och den vanliga kortleken ritas utan fel (snapshot),
- värde och namn har minst 4.5:1 i kontrast mot kortet i varje lek,
- bara Medeltiden och Svenskt 1700-tal går att välja, med Medeltiden som standard,
- alla Mahjongbrickor ritas, olika, och hörn och accenter har minst 4.5:1 mot papperet,
- regelmotor, botar och nätverk aldrig importerar något från `themes/`.

## Lägga till en ny lek

1. Skapa `src/themes/<id>.ts` som exporterar ett `Theme`.
2. Lägg till id:t i `ThemeId` och leken i `THEMES`.
3. Lägg till färger i `SUIT_COLORS` i `french.ts` (testerna kräver det för Hjärter).
4. Lägg typsnitten i `fonts`, och i `teman/index.html` för dev-galleriet.
5. Kör `npx vitest run src/themes -u` och kontrollera att snapshot-diffen bara är tillägg.
6. Granska leken i `/kille/teman/` och i ett parti på mobilbredd.
