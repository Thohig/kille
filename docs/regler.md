# Regler

Alla regler som spelet följer, med standardvärden för husreglerna. Standardvärdena är
bekräftade (utom Esskilles, se nedan) och kan ändras under **Husregler** före partiet. Vid
snabbbord gäller alltid standardvärdena. Samma texter, anpassade efter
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

## Hjärter (vanlig kortlek)

Värden, botarna, rummen, timern och AI-övertagandet fungerar likadant som för kille-spelen.
Standardvärdena nedan är bekräftade och kan ändras under Husregler före partiet.

4 spelare, 13 kort var ur en vanlig kortlek med 52 kort. Före varje giv ger alla tre kort,
samtidigt: till vänster, till höger, till den mitt emot, och var fjärde giv inget byte. Klöver 2
spelar ut. Man måste bekänna färg, och högst kort i utspelad färg tar sticket. Hjärter får inte
spelas ut förrän hjärter är brutet, och i första sticket får man inte lägga poängkort om man kan
undvika det. Varje hjärter ger 1 poäng och spader dam 13. Den som tar alla 26 får 0 och de
andra 26. Lägst poäng vinner. Snabbspelsstorlek 4. Regler i [`src/games/hjarter/`](../src/games/hjarter/):

| Regel | Standard |
|---|---|
| Partiet slutar vid | 100 poäng (25–200 i steg om 25) |
| Kortbyte före given | Ja |

Den vanliga kortleken ritas i varje kortlek: färgsymbol och valör i mitten, valör och
färgsymbol i hörnet (Kn, D, K och E för knekt, dam, kung och ess).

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
när inget sådant drag finns. Hindrar en tom hög nästa giv föreslås ett kort att fylla den med.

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

- **Kortleken.** Enkortskille använder killeleken. Esskille och Hjärter använder en vanlig kortlek
  med 52 kort. Patienserna använder också den vanliga kortleken. Rangen är ett index och hålls skild från hur kortet ser ut och
  från eventuella poäng.
- **Hörnet på killekorten** visar en förkortning för klädda kort: K, G, H, Gr, Kv och V, och 0
  för Krans, Potta och Blare. Bekräftat 2026-12-11.
- **Tid per drag och AI-övertagande** beskrivs i [arkitektur.md](arkitektur.md#timer-och-ai).
