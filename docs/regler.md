# Regler

Alla regler som spelet följer, med standardvärden för husreglerna. Standardvärdena är
bekräftade och kan ändras under **Husregler** före partiet. Samma texter, anpassade efter
partiets inställningar, visas i regelpanelen under spelet (knappen **?**).

## Enkortskille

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
[`src/engine/rules.ts`](../src/engine/rules.ts):

| Regel | Standard |
|---|---|
| Liv | 3 |
| Kille vid bytesförsök | Visas, bytet vägras |
| Gök vid bytesförsök | Visas, rundan stoppas och korten visas |
| Övriga kort | Bytet går igenom (kan ändras till vägra, stopp, förbi eller hugg) |
| Lika lägsta kort | Alla med lägsta kortet förlorar ett liv |
| Byta med utslagen spelare | Nej, utslagna hoppas över |
| Alla kvarvarande skulle åka ut | Rundan räknas inte |

## Esskille (vanlig kortlek)

Samma spel som Enkortskille, men med en vanlig kortlek med 52 kort. Engelskt namn: Chase the Ace.
Standardvärdena är **inte bekräftade av ägaren än**. Regler i
[`src/engine/rules.ts`](../src/engine/rules.ts) (`ESS_RULES`).

**Rang:** ess är lägst och kung högst; färgen spelar ingen roll.

> Kung, dam, knekt, 10, 9 … 2, ess

1. Varje spelare får ett dolt kort. Alla börjar med 3 liv.
2. Med början till vänster om given får var och en **behålla** eller **byta** med grannen till
   vänster.
3. **Kung vid bytesförsök:** kungen visas och bytet vägras (som Kille i killeleken).
4. Given spelar sist och får byta med översta kortet i leken.
5. Alla med lägsta kortet förlorar ett liv. Den som når 0 liv åker ut, och den som är kvar sist
   vinner.

Husreglerna är desamma som i Enkortskille: utslagna hoppas över, och rundan räknas inte om alla
kvarvarande skulle åka ut. 2–10 spelare, snabbspelsstorlek 5.

## Fler spel

Värden, botarna, rummen, timern och AI-övertagandet fungerar likadant för alla spel.
Standardvärdena nedan är bekräftade och kan ändras under Husregler före partiet.

## Vändåtta (vanlig kortlek) (parkerad)

Parkerad: syns bara under `npm run dev`. Pågående och sparade partier går att spela klart.

2–6 spelare. Regler i [`src/games/vandatta/`](../src/games/vandatta/):

- **Giv:** alla får 7 kort (färre om det skulle bli mindre än sju kort kvar i leken). Nästa kort
  vänds upp och börjar kasthögen; är det en åtta stoppas den tillbaka mitt i leken.
- **Tur:** spelaren till vänster om given börjar. Man lägger ett kort i samma färg eller valör som
  det översta i kasthögen. En **åtta** får läggas på vad som helst, och den som lägger den väljer
  färg.
- **Dra:** kan eller vill man inte lägga drar man ett kort ur leken, högst 3 per tur. Passar
  kortet får man lägga det. Efter tre dragna kort (eller när inget finns att dra) passar man.
- **Slut på leken:** kasthögen utom det översta kortet blandas till en ny lek.
- **Givens slut:** den som först lägger sitt sista kort vinner given. Kan ingen lägga eller dra
  (alla passar i rad utan att någon drar) slutar given ändå.
- **Straffpoäng** för korten man har kvar: åtta 50, kung, dam och knekt 10, ess 1, övriga
  valören. Partiet slutar när någon når 100; lägst poäng vinner.

| Regel | Standard |
|---|---|
| Kort per spelare | 7 |
| Kort man får dra per tur | 3 |
| Partiet slutar vid | 100 straffpoäng |

## Chicago (vanlig kortlek)

2–8 spelare. Regler i [`src/games/chicago/`](../src/games/chicago/):

- **Giv:** alla får 5 kort. Given har tre **byten**: med början till vänster om given lägger var
  och en bort 0–5 kort och får lika många nya. Räcker inte leken blandas de bortlagda korten in.
- **Pokerpoäng** efter första och andra bytet: den med bäst pokerhand får poäng. Par 1, två par
  2, triss 3, stege 4 (ess kan vara lägst), färg 5, kåk 6, fyrtal 7, färgstege 8 och royal
  straight flush 52. Exakt lika bästa händer, eller ingen med par eller bättre, ger ingen poäng.
- **Chicago:** efter tredje bytet får var och en i tur och ordning ropa Chicago. Den som ropar
  spelar ut och måste ta alla fem stick: +15 om det lyckas, −15 annars.
- **Stick:** spelaren till vänster om given spelar ut (eller den som ropade Chicago). Man måste
  bekänna färg; högst kort i utspelad färg tar sticket. Ingen trumf.
- **Efter sticken:** den som tar sista sticket får 5 poäng (inte när någon har ropat Chicago).
  Sedan visas alla händer och pokerpoängen delas ut en tredje gång.
- **46 poäng:** den som har 46 poäng eller mer får inte byta kort.
- **Slut:** så fort någon når 52 poäng slutar partiet. Flest poäng vinner; lika ger ingen vinnare.

| Regel | Standard |
|---|---|
| Partiet slutar vid | 52 poäng |
| Chicago får ropas | Ja |
| Inga byten från 46 poäng | Ja |

## Hjärter (vanlig kortlek) (parkerad)

Parkerad till förmån för Plump: syns bara under `npm run dev`. Pågående och sparade partier går att
spela klart.

4 spelare, 13 kort var ur en vanlig kortlek med 52 kort. Före varje giv ger alla tre kort,
samtidigt: till vänster, till höger, till den mitt emot, och var fjärde giv inget byte. Klöver 2
spelar ut. Man måste bekänna färg, och högst kort i utspelad färg tar sticket. Hjärter får inte
spelas ut förrän hjärter är brutet, och i första sticket får man inte lägga poängkort om man kan
undvika det. Varje hjärter ger 1 poäng och spader dam 13. Den som tar alla 26 får 0 och de
andra 26. Lägst poäng vinner. Regler i [`src/games/hjarter/`](../src/games/hjarter/):

| Regel | Standard |
|---|---|
| Partiet slutar vid | 100 poäng |
| Kortbyte före given | Ja |

Den vanliga kortleken ritas i varje kortlek: färgsymbol och valör i mitten, valör och
färgsymbol i hörnet (Kn, D, K och E för knekt, dam, kung och ess).

## Plump (vanlig kortlek)

Stickspel för 3–7 spelare där man bjuder på hur många stick man tar. Regler i
[`src/games/plump/`](../src/games/plump/):

- **Givar:** första given får alla `startCards` kort (standard 10, högst så många som räcker åt
  alla), sedan ett kort mindre per giv ner till 1. Husregel: ner till 1 och upp igen.
- **Bud:** med början till vänster om given säger alla hur många stick de ska ta; given bjuder sist.
  Standard är att **det inte får gå jämnt ut**: den som bjuder sist får inte göra summan av buden
  lika med antalet stick.
- **Stick:** den till vänster om given spelar ut. Man måste bekänna färg. Högst kort i utspelad
  färg tar sticket. Ess är högst.
- **Trumf** (husregel, av som standard): kortet efter utdelningen vänds och dess färg är trumf.
  Finns inget kort kvar spelas given utan trumf.
- **Poäng:** precis sitt bud ger 10 + budet (noll stick på budet 0 ger 5). Annars plump, 0 poäng.
- **Slut:** efter sista given vinner den med flest poäng. Lika ger ingen vinnare.

## Mahjong (brickor)

Förenklad Hongkong-stil för exakt 4 spelare. Standardvärdena är **inte bekräftade av ägaren
än**. Regler i [`src/games/mahjong/`](../src/games/mahjong/).

**Brickorna:** 136 st. Tre färger, bambu, cirklar och tecken (萬), 1–9 med fyra av varje, vindarna
öst, syd, väst och nord med fyra av varje, och drakarna röd (中), grön (發) och vit med fyra av
varje. Hörnet visar siffran, Ö/S/V/N för vindarna och R/G/V för drakarna.

**Så går en giv till**

1. Muren blandas med seedad slump. Alla får 13 brickor. Given är öst och börjar med att dra.
2. På din tur drar du en bricka och slänger en.
3. **Kombinationer:** chow (tre i följd i samma färg), pung (tre lika) och kong (fyra lika). Efter
   en kong drar man en ersättningsbricka från murens slut.
4. **Vinsthand:** fyra kombinationer och ett par.
5. **Anrop på en slängd bricka:** vinst och pung/kong får alla göra, chow bara nästa spelare.
   Vinst går före pung/kong, som går före chow. Vid flera vinstanrop vinner den som sitter
   närmast efter den som slängde. Efter en pung eller chow slänger man direkt; efter en kong drar
   man först en ersättningsbricka.
6. **Anropsfasen:** bara de som kan anropa tillfrågas, samtidigt, och har 5 sekunder på sig.
   Svarar man inte räknas det som pass. Kan ingen anropa går spelet vidare direkt.
7. **På egen tur** får man göra en dold kong (fyra lika på handen) eller lägga till en fjärde
   bricka till en synlig pung.
8. **Ingen vinnare:** tar muren slut blir det oavgjort, inga poäng delas ut och given går vidare.

**Poäng.** Handens värde är 1 plus summan av faan:

| Faan | Villkor |
|---|---|
| +1 | Själv-dragen vinst |
| +1 | Dold hand (inga anrop före vinsten) |
| +1 | Per drakpung eller drakkong |
| +1 | Pung eller kong i egen vind |
| +1 | Pung eller kong i varvets vind (öst) |
| +3 | Bara pungar och kongar |
| +3 | Blandad färg (en färg plus vindar och drakar) |
| +6 | Ren färg (bara en färg) |
| +1 | Egen blomma eller årstid (bara med husregeln blommor) |

Handen räknas på den uppdelning som ger flest faan. Vid vinst på en slängd bricka betalar den som
slängde 2 × värdet. Vid själv-dragen vinst betalar var och en av de tre andra värdet.

**Partiet:** ett östvarv med fyra givar. Given flyttar efter varje giv, också när given vinner.
Den med flest poäng vinner; lika ger ingen vinnare.

| Husregel | Standard |
|---|---|
| Blommor och årstider (144 brickor) | Av |
| Minsta antal faan för vinst | 0 (0–8) |
| Antal varv | 1 (1–4) |

**Förenklingar:** ingen död mur (ersättningsbrickor tas från murens slut), ingen rån av kong,
inga specialhänder (sju par, tretton föräldralösa), och given flyttar alltid. En dold kong läggs
fram med brickorna synliga.

## Harpan (patiens)

Harpan är det svenska namnet på Klondike. Här vänds **ett kort** åt gången. Motorn finns i
[`src/games/harpan/`](../src/games/harpan/) (den klarar också tre kort åt gången, som inte används).

- 52 kort. Sju högar med 1–7 kort där bara det översta är öppet; resten (24 kort) är leken.
- Fyra grundhögar, en per färg, som byggs från ess till kung.
- I högarna bygger man nedåt i växlande färg. Ett öppet kort flyttas med korten ovanpå, och ett
  dolt kort som blir överst vänds. Bara en kung får läggas på en tom hög.
- Bara det översta kortet i vändhögen går att spela. När leken är slut läggs vändhögen tillbaka,
  hur många gånger som helst.
- Kort på grundhögarna får tas ner igen.

**Tips** föreslår ett drag. Det föredrar att lägga upp kort och vända dolda kort, och föreslår att
vända från leken bara om ett kort i leken kan läggas någonstans. Följer man bara tipsen går ungefär
hälften av givarna ut.

## Spindelharpan (patiens)

Motorn finns i [`src/games/spindel/`](../src/games/spindel/).

- 104 kort: åtta följder ess–kung i **en** färg (spader), **två** (spader och hjärter, standard)
  eller **fyra**.
- Tio högar: de fyra första har 6 kort, resten 5. Bara det översta är öppet. Resten (50 kort) ges
  ut tio åt gången, ett till varje hög, och bara när ingen hög är tom (eller när det inte finns kort
  nog att fylla dem).
- Man bygger nedåt oavsett färg. Flera kort flyttas tillsammans bara om de ligger i följd i samma
  färg. Vilket kort som helst får läggas på en tom hög, och ett dolt kort som blir överst vänds.
- En hel följd kung–ess i samma färg läggs undan av sig själv. Patiensen går ut med åtta följder.

**Tips** föredrar drag som vänder dolda kort och som bygger i samma färg, och föreslår att ge bara
när inget sådant drag finns.

## Pyramiden (patiens)

Motorn finns i [`src/games/pyramiden/`](../src/games/pyramiden/).

- 28 kort i en pyramid med sju rader, alla öppna. Resten (24 kort) är leken.
- Ta bort två kort som tillsammans blir 13 (ess 1, knekt 11, dam 12), eller en kung ensam.
- Ett kort i pyramiden går att ta när båda korten i raden under är borta. Det översta kortet i
  vändhögen går också att ta.
- Leken vänds ett kort i taget och man får gå igenom den tre gånger.
- Patiensen går ut när pyramiden är tom.

## Cucù är inte med

Italienska Cucù hör till samma familj, men källorna går isär om grundreglerna (byte åt höger,
värdshuset som förhandlar, att man kan köpa sig tillbaka). Det blir ett annat spel snarare än en
variant, så det får vänta tills det finns en säker regelbeskrivning.

## Gemensamt för alla spel

- **Kortleken.** Enkortskille använder killeleken. Esskille, Chicago och Plump (och de parkerade
  Vändåtta och Hjärter) använder en vanlig kortlek med 52 kort. Mahjong använder egna brickor. Rangen är ett index och hålls skild från hur kortet ser ut och
  från eventuella poäng.
- **Hörnet på killekorten** visar en förkortning för klädda kort: K, G, H, Gr, Kv och V, och 0
  för Krans, Potta och Blare. Bekräftat 2026-12-11.
- **Tid per drag och AI-övertagande** beskrivs i [arkitektur.md](arkitektur.md#timer-och-ai).
