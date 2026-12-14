# Kortlekar (teman)

Varje spelare väljer själv hur korten ser ut. Valet är rent visuellt, sparas lokalt
(`kille.theme`) och skickas aldrig över nätverket. I ett rum kan alla ha olika lekar samtidigt.

## Lekar som går att välja

| Id | Namn | Stil |
|---|---|---|
| `gravyr-medeltid` | **Medeltiden** (standard) | Gravyr i sepia: hovnarr, kung, riddare och drake. Sifferkort med silvermynt. |
| `gravyr-1700` | **Svenskt 1700-tal** | Gravyr i sepia: harlekin, husar, postryttare och punsch. Sifferkort med punschglas. |
| `klassisk` | **Klassisk** | I den gamla svenska spelkortsstilen: dubbelhövdade figurer i rött, blått och gult med svart kontur. Sifferkort med rosetter, blått rutmönster på baksidan. Allt nyritat i `src/themes/klassisk.ts`. |
| `pappersklipp` | **Pappersklipp** (jul) | Julleken: röda silhuetter på vitt (tomten, domherren, pepparkaksgubben, julgrisen, julbocken, stugan, adventskransen, glöggkastrullen, lussekatten), halmstjärnor på sifferkorten. Går bara att välja i december (`SEASONAL` i `src/themes/index.ts`); ett sparat val utanför säsongen ger standardleken. |

**Visa hur högt korten är:** under "Välj kortlek" finns ett tillval (`kille.rang`, av som
standard) som visar kortets plats i leken, till exempel "17 av 21", med en stapel uppe till höger
på korten i Enkortskille och Esskille. Det gäller alla lekar. Första gången man spelar visas
dessutom ett tips om målet och ordningen (`kille.tips`), med en länk till tillvalet.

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

Esskille, Hjärter och patienserna använder 52 kort med färg och valör (`kind` som `hj-12` för hjärter dam). Alla lekar ritar
dem på samma sätt med [`themes/french.ts`](../src/themes/french.ts):

- **Mitten:** färgsymbolen ovanför valören.
- **Hörnet:** valör och färgsymbol, så att kortet går att läsa när korten överlappar i handen.
  Klädda kort och ess: Kn, D, K och E.
- **Namn:** "Hjärter dam", "Spader 7".
- **Färger per lek** (`SUIT_COLORS`): röda och svarta färger i mitten, och en röd för hörnet som
  har minst 4.5:1 i kontrast mot kortet. I gravyrlekarna är svarta färger skrafferade och röda
  handkolorerade.
- **Undantag, Pappersklipp:** sifferkorten 2–10 visar lika många färgsymboler som valören,
  utlagda som halmstjärnorna i killeleken (`frenchPips` i `pappersklipp.ts`). Ess och klädda
  kort ritas som i de andra lekarna.

## Kvalitetskrav

[`themes.test.ts`](../src/themes/themes.test.ts) kontrollerar att:

- varje sort i killeleken och Gnavleken har en figur i varje lek,
- alla 42 kort i båda lekarna och den vanliga kortleken ritas utan fel (snapshot),
- värde och namn har minst 4.5:1 i kontrast mot kortet i varje lek,
- bara Medeltiden, Svenskt 1700-tal och Klassisk går att välja, och Pappersklipp i december, med Medeltiden som standard,
- regelmotor, botar och nätverk aldrig importerar något från `themes/`.

## Lägga till en ny lek

1. Skapa `src/themes/<id>.ts` som exporterar ett `Theme`.
2. Lägg till id:t i `ThemeId` och leken i `THEMES`.
3. Lägg till färger i `SUIT_COLORS` i `french.ts` (testerna kräver det för Hjärter).
4. Lägg typsnitten i `fonts`, och i `teman/index.html` för dev-galleriet.
5. Kör `npx vitest run src/themes -u` och kontrollera att snapshot-diffen bara är tillägg.
6. Granska leken i `/kille/teman/` och i ett parti på mobilbredd.
