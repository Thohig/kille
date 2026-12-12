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

## Fler spel

Värden, botarna, rummen, timern och AI-övertagandet fungerar likadant för alla spel.
Standardvärdena nedan är bekräftade och kan ändras under Husregler före partiet.

## Gnav (Norge och Danmark)

Samma spel som Enkortskille, men med Gnavs lek: Gjøk, Dragon, Katt, Hest, Hus, 12 … 0, Potte,
Ugle och Narr (högst till lägst). Regler i [`src/engine/rules.ts`](../src/engine/rules.ts) (`GNAV_RULES`):

| Kort | Vid bytesförsök |
|---|---|
| Gjøk | Stopp – rundan avbryts och korten visas |
| Dragon | Hugg – frågaren förlorar ett liv |
| Katt | Mjau – alla byten i rundan går tillbaka och frågaren förlorar ett liv |
| Hest, Hus | Förbi – frågaren byter med nästa spelare i stället |

- **Narr** visas direkt när den delas ut. Har Narren lägst kort förlorar även den/de med näst lägst.
- Given som drar **Hest** eller **Hus** ur leken drar igen.

## Femkortskille (stickspel om marker)

3–8 spelare, 20 marker var och insats 1 per giv. Alla får tre kort och väljer i tur och ordning
att **knacka**, **avvakta** eller **passa**. De som knackar får två kort till och spelar fem stick;
man måste ta över sticket om man kan, och lika högt tar över. Den som tar sista sticket vinner
potten. Regler i [`src/games/femkortskille/`](../src/games/femkortskille/):

| Regel | Standard |
|---|---|
| Ingen knackar | Given är ogiltig, potten står kvar |
| En enda knackar | Vinner potten direkt |
| Förlorande knackare | Betalar pottens storlek (högst vad hen har) |
| Förlorarnas betalning | Till vinnaren (kan ändras till nästa pott) |

## Krypkille (stickspel om liv)

3–7 spelare. Hela leken delas ut. Man spelar stick: antingen tar man över med ett lika högt eller
högre kort, eller så "kryper" man med sitt lägsta. Den som har högst kort i **sista sticket**
förlorar ett liv. Regler i [`src/games/krypkille/`](../src/games/krypkille/):

| Regel | Standard |
|---|---|
| Liv | 1 |
| Måste ta över om man kan | Nej |
| Första utspel | Spelaren efter given |

## Hjärter (vanlig kortlek)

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

## Harpan och Klondike (patiens)

Samma patiens under två namn. Harpan är det svenska namnet på Klondike. Här vänder **Harpan ett
kort** åt gången och **Klondike tre**. Motorn finns i [`src/games/harpan/`](../src/games/harpan/).

- 52 kort. Sju högar med 1–7 kort där bara det översta är öppet; resten (24 kort) är leken.
- Fyra grundhögar, en per färg, som byggs från ess till kung.
- I högarna bygger man nedåt i växlande färg. Ett öppet kort flyttas med korten ovanpå, och ett
  dolt kort som blir överst vänds. Bara en kung får läggas på en tom hög.
- Bara det översta kortet i vändhögen går att spela. När leken är slut läggs vändhögen tillbaka,
  hur många gånger som helst.
- Kort på grundhögarna får tas ner igen.

**Tips** föreslår ett drag. Det föredrar att lägga upp kort och vända dolda kort, och föreslår att
vända från leken bara om ett kort i leken kan läggas någonstans. Följer man bara tipsen går ungefär
hälften av givarna ut i Harpan och var åttonde i Klondike.

## Cucù är inte med

Italienska Cucù hör till samma familj, men källorna går isär om grundreglerna (byte åt höger,
värdshuset som förhandlar, att man kan köpa sig tillbaka). Det blir ett annat spel snarare än en
variant, så det får vänta tills det finns en säker regelbeskrivning.

## Gemensamt för alla spel

- **Kortleken.** Enkortskille, Femkortskille och Krypkille använder killeleken. Gnav har en egen
  lek med samma uppbyggnad (21 sorter, två av varje). Hjärter använder en vanlig kortlek med 52
  kort. Rangen är ett index och hålls skild från hur kortet ser ut och från eventuella poäng.
- **Hörnet på killekorten** visar en förkortning för klädda kort: K, G, H, Gr, Kv och V, och 0
  för Krans, Potta och Blare. Gnav: G, D, K, He, Hu, P, U och N. Bekräftat 2026-12-11.
- **Tid per drag och AI-övertagande** beskrivs i [arkitektur.md](arkitektur.md#timer-och-ai).
