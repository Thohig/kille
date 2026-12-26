# Gränssnitt

Allt UI är Preact med signaler. Texten skrivs på svenska i koden och visas på svenska eller engelska
(`t()` i [`src/i18n`](../src/i18n/index.ts), se [utveckling.md](utveckling.md#arbetssätt-i-projektet)). Mobilen kommer först (390 px bred,
knappar minst 48 px hög), och större skärmar får större kort och en bredare spelyta.

## Skärmar och adresser

Navigeringen sker med `#` i adressen ([`ui/router.ts`](../src/ui/router.ts)):

| Adress | Skärm | Komponent |
|---|---|---|
| `#` (tom) | Startsidan | `Start.tsx` |
| `#botar` | Spela mot botar: välj spel, namn, botar, tid per drag, husregler | `Setup.tsx` |
| `#samma-enhet` | Spela på samma enhet: flera namn, botar, husregler | `Setup.tsx` |
| `#spel` | Pågående parti på den här enheten | `LocalGame.tsx` |
| `#skapa-rum` | Namn och Privat eller Öppet; skapar ett bord på servern, eller ett rum i fliken om servern inte svarar | `Room.tsx` |
| `#ga-med` | Skriv in en kod eller länk. En ensam kod provas först som bord, sedan som rum | `Room.tsx` |
| `#rum=KOD` | Lobby och parti i ett rum i fliken | `Room.tsx` |
| `#bord=KOD` | Lobby och parti vid ett bord på servern | `Bord.tsx` |
| `#kortleken` | Korten förklarade | `Deck.tsx` |
| `#harpan`, `#spindelharpan`, `#pyramiden` | Patienserna; parkerade, så bara under utveckling (annars startsidan) | `Harpan.tsx`, `Spindel.tsx`, `Pyramiden.tsx` |

**Startsidan** har ett enda läge, **Snabbspel**: en spelväljare (som minns spelet) och knappen
**Spela**. Därunder finns, bara under utveckling, rutan **Patiens** med Harpan, Spindelharpan och Pyramiden (parkerade), och sist Korten förklarade, Välj kortlek och språkknappen (🌐 English eller Svenska, alltid det andra språket).

- När servern svarar och har plats ger Spela en plats vid ett snabbbord på servern.
- Annars (ingen `VITE_BORD_URL`, servern svarar inte eller är full) startar Spela ett parti mot
  botar i fliken: lika många spelare som vid ett snabbbord, standardregler och 30 s per drag.
  En rad under knappen säger vilket det blir.
- När servern svarar visas dessutom ([`Andra.tsx`](../src/ui/Andra.tsx)) hur många partier som
  pågår i det valda spelet och **Pågår just nu** med knappen **Titta**. Listan hämtas var 5:e
  sekund medan fliken syns, och delen laddas för sig.

Knapparna Fortsätt pågående parti, Spela mot botar, Spela på samma enhet, Skapa rum och Gå med i
rum är borttagna, liksom listan Öppna bord. Skärmarna finns kvar bakom sina adresser ovan.

**Rum och bord** delar lobbyn ([`Lobby.tsx`](../src/ui/Lobby.tsx)). Värdens knappar går via
[`hostControls.ts`](../src/ui/hostControls.ts) som kommandon, och visas för den vars plats är värd
just nu. Vid ett bord finns dessutom:

- i Skapa rum ett bord när servern svarar och har plats (se [`server.ts`](../src/ui/server.ts)).
  Annars blir det ett rum i fliken, med en rad om att servern inte nås;
- banners för "Anslutningen bröts. Försöker igen…", "Servern svarar inte", "Du är värd nu",
  "Bordet stängs om N minuter" (10 minuter innan bordet når 12 timmar) och bord som stängs;
- vid öppna bord en rad om att bordet syns för alla och att alla får ett slumpat namn, och ingen
  fråga om namn för den som kommer från startsidan;
- bordets namn, "Bordet i Gränna", under rubriken (bara bord på servern; samma namn står under bordet
  under partiet och i Pågår just nu);
- vid snabbbord rubriken Snabbspel, omröstningen (Redo att börja, hur många som är redo och hur
  många som behövs, antalet botar man vill ha och hur många partiet får, och reservklockan) och de
  fasta reglerna i stället för spelväljaren, timern och husreglerna. Bordskoden och länken
  (Dela) är parkerade vid snabbbord och syns bara under `npm run dev` (`QUICK_CODE_PARKED` i
  `Lobby.tsx`); åskådare i lobbyn får
  **Sätt dig vid bordet** när det finns plats;
- för åskådare vid ett öppet bord, när partiet är slut, knappen **Ta en bots plats i nästa parti**;
- **Nästa runda** och **Spela igen** för alla spelare, och **Lämna bordet** (med en fråga först);
- en egen sida när bordet inte finns.

`Bord.tsx` laddas för sig och drar inte in Trystero. Utan `VITE_BORD_URL` visas bara rum.

## Spelborden

**Patienserna** ([`Patiens.tsx`](../src/ui/Patiens.tsx), laddas för sig)

- Gemensamt ([`patiensKit.tsx`](../src/ui/patiensKit.tsx)): **Ångra** (upp till 300 drag), **Tips**
  (blinkar kortet och målet), **Ny giv** och **Dagens giv** (samma giv för alla samma dag). Kortstorleken
  följer bredden. Partiet och statistiken (vunna, spelade, vinster i rad) sparas per patiens i
  `localStorage` (`kille.patiens.harpan`, `kille.patiens.spindel-1/2/4`, `kille.patiens.pyramiden`).
  En påbörjad giv som byts ut räknas som förlorad.
- **Harpan:** leken, vändhögen och fyra grundhögar överst, sju högar under. Tryck på ett kort för
  att flytta det dit det passar (grundhögen först). Passar det ingenstans väljs det, och nästa tryck
  på en hög flyttar det dit. **Lägg upp alla** när alla kort är öppna.
- **Spindelharpan:** leken (en bunt per giv som är kvar) och åtta platser för färdiga följder överst,
  tio högar under. Tryck på ett kort för att flytta det och korten ovanpå (helst på samma färg).
  Svårigheten (en, två eller fyra färger) väljs nederst.
- **Pyramiden:** pyramiden överst, leken och vändhögen under. Tryck på en kung för att ta bort den,
  eller på två kort som blir 13. Täckta kort är lite mörkare.

[`GameTable.tsx`](../src/ui/GameTable.tsx) väljer bord efter spel och lägger regelpanelen bredvid.

**Enkortskille och Esskille** ([`Table.tsx`](../src/ui/Table.tsx))

- Motspelarna överst med namn, liv och kort. Märken: Giv, Granne (ockra ram), Ute, Bot, AI och
  "känt" när du vet vilket kort någon har.
- Ditt kort i mitten, de senaste händelserna i rundan, och knapparna **Behåll** (kontur) och
  **Byt med <namn>** (fylld ockra). Given får **Byt med leken**.
- Diskreta animationer för kortvändning och byte. `prefers-reduced-motion` stänger av dem.

**Hjärter** ([`TrickTable.tsx`](../src/ui/TrickTable.tsx))

- Motspelarna med poäng, antal kort och stick.
- Sticket i mitten (eller förra sticket, nedtonat, tills nästa kort spelas).
- Handen: tryck en gång för att välja ett kort och en gång till (eller på knappen) för att spela.
  Kort som inte får spelas är nedtonade.
- Kortbytet: välj tre kort och tryck **Ge tre kort till <namn>**. Korten du fick är markerade
  "ny" under första sticket. Efter given visas poängen och ställningen.

**Pass-and-play** visar "Lämna över till <namn>" mellan turerna, så att ingen ser någon annans kort.

**Gemensamt:** knappen ← lämnar partiet, högtalarknappen slår av och på ljudet, **?** visar reglerna och ⚙︎
öppnar Välj kortlek (på mobil ligger de tre i en meny; partiet pausas inte; webbläsarens Bakåt stänger rutan). Lämnar man ett parti på
enheten med Bakåt stannar det och fortsätter från det sparade när man kommer tillbaka. Timern visas som en stapel som blir ockra de sista
10 sekunderna.

### Mobilvyn

Under 768 px bredd, eller när fönstret är högst 500 px högt, ritas borden av
[`MobileTable.tsx`](../src/ui/MobileTable.tsx). Gränsen står i [`mobil.ts`](../src/ui/mobil.ts)
(signalen `isMobile`) och för liggande läge i `styles.css`. Sidan är exakt så hög som fönstret och
skrollar aldrig. Datorvyn ovanför gränsen är en egen gren i `Table.tsx` och `TrickTable.tsx`.

![Kille på mobil: första tipset, din tur, rundans slut och menyn](bilder/mobil-kille.png)

![Hjärter på mobil: kortbyte, valt kort och givens slut](bilder/mobil-hjarter.png)

- **Zonen** (`.zon`, `--zon`) ligger underst med eget kort eller hand, namn och liv eller poäng, och
  knapparna. Höjden är fast (380 px i Kille, 264 px i Hjärter, plus telefonens nedre säkra yta) och
  knappradens plats är alltid reserverad, så inget flyttas när turen byts eller ett kort väljs.
  Under 640 och 600 px höjd blir Killes kort och zon mindre.
- **Tiden** är en linje i zonens överkant. I Kille står också sekunderna i liten text; i Hjärter
  finns de för skärmläsare. Har någon tappat anslutningen står det i mitten.
- **Mitten** får höjden som blir över och är en CSS-container. Är den låg visas färre händelser, och
  korten i sticket blir mindre och till sist utan namn. Får inte allt plats (till exempel ett besked
  om anslutningen samtidigt som flera andra) skrollar bara mitten.
- **Motspelarna:** i Kille namn, liv, litet kort och etiketterna Granne, Giv, Ute, känt och AI. I
  Hjärter namn, poäng och stick. "Bot" står inte i rutorna utan i menyn. Får de inte plats dras
  raden i sidled.
- **Hjärters hand** ligger i två överlappande rader när den är större än sju kort (13 blir 7 + 6).
  Korten är 64×96 px, med cirka 50 px i sidled och 54 px mellan raderna. Ospelbara kort blir mörkare,
  inte genomskinliga. Det valda kortet lyfts men ligger kvar i ordningen, så grannens hörn syns.
- **Hjärters stick** ritas som ett bord i spelordning: nästa spelare till vänster, sedan uppe,
  höger och du nederst. Motspelarnas rutor ligger i samma ordning. Din tomma plats är streckad.
- **Menyn** i toppraden har ljud, regler, Välj kortlek, vilka som är botar, bordets namn och Lämna
  bordet. Den stängs med Esc och vid tryck utanför (trycket spelar inget kort).
- **Första tipset** är ett lager över motspelarna och mitten.
- **Liggande** (högst 500 px högt och bredare än högt) blir två spalter: toppraden, motspelarna och
  mitten till vänster, zonen i full höjd till höger. Det gäller både Kille och Hjärter.

![Liggande mobil: Kille och Hjärter](bilder/mobil-liggande.png)

Skärmarna runt bordet skickar bordets namn, besked och knappar var för sig
([`Around.tsx`](../src/ui/Around.tsx)). På dator visas de i en följd under bordet.

## Regelpanelen

[`RulesPanel.tsx`](../src/ui/RulesPanel.tsx) visar reglerna för spelet som spelas, med texter från
[`rulesText.ts`](../src/ui/rulesText.ts) som följer partiets husregler.

- **Från 960 px bredd** (och över 500 px höjd) ligger panelen vid fönstrets högerkant, och spelet står kvar i mitten så
  länge det finns plats (annars flyttas det åt vänster). På mindre skärmar fälls den ut över
  spelet och stängs med ✕, Esc eller ett tryck bredvid.
- Avsnitt: Så går en runda/giv till, Särskilda kort eller Att spela ett stick, Husregler i det här
  partiet (eller Poäng för Hjärter), Kortens rang och Ord i spelet.
- Valet visa/dölj sparas (`kille.regelpanel`). Första gången visas panelen på bred skärm men inte
  på mobil.

## Korten förklarade

[`Deck.tsx`](../src/ui/Deck.tsx) och [`deckText.ts`](../src/ui/deckText.ts) förklarar korten i de
spel som går att välja:

- **Killeleken** (Enkortskille): högst först, med en beskrivning per klätt kort, vad bilden föreställer i
  den valda leken (`Theme.pictures`) och vad det gör
  i spelet. Texten om vad kortet gör hämtas från reglerna. Sifferkorten visas i en grupp.
- **Vanlig kortlek** (Esskille): kung, dam och knekt i alla fyra färger, sifferkorten 10–2 i en
  grupp och sist esset, med vad valören gör enligt Esskilles standardregler.
- **Vanlig kortlek** (Hjärter): spader dam och klöver 2 för sig, sedan en rad
  per färg (13 kort) med vad färgen betyder i Hjärter.

**Från 1024 px bredd** använder sidan hela fönstrets bredd: enstaka kort i ett rutnät med flera
kolumner, och grupperna (sifferkorten, färgerna) på en egen rad där alla kort ligger bredvid
varandra. Korten är större (`--k` 1,25, och 1,5 från 1500 px). En hel färg ryms på en rad från
ungefär 1150 px; på smalare skärmar radbryts den.

## Välj kortlek

[`ThemePicker.tsx`](../src/ui/ThemePicker.tsx): en rad per lek med tre minikort, namn och
beskrivning, och en stor förhandsvisning av Kille. Byte förhandsvisas direkt; **Spara** bekräftar
och **Avbryt** återställer. Se [kortlekar.md](kortlekar.md).

## Kortstorlek

Kortens grundstorlek är 120×180 px. Storleksklasserna skalar den med `--s`, och i spelet skalas
allt dessutom med `--k` efter skärmen ([`styles.css`](../src/ui/styles.css)):

| Klass | `--s` | Används till |
|---|---|---|
| `kort-xs` | 0,34 | Minikort i väljaren |
| `kort-sm` | 0,42 | Motspelarnas kort (0,36 på mobil), handen på mobil (0,53) |
| `kort-md` | 0,6 | Sticket (0,26–0,75 på mobil, efter höjden) |
| `kort-lg` | 1 | Ditt kort i Enkortskille, förhandsvisningen i Välj kortlek |
| `kort-xl` | 1,3 | Finns men används inte just nu |

| Skärm (minst bredd × höjd) | `--k` | Spelytans bredd |
|---|---|---|
| Mindre | 1 | 480 px |
| 768 × 900 | 1,25 | 480 px |
| 1024 bred | (som ovan) | 760 px |
| 1100 × 980 | 1,5 | 760 px |
| 1500 bred | (som ovan) | 900 px |
| 1500 × 1060 | 1,75 | 900 px |

Höjdgränserna är valda så att en kille-runda med dragknapparna ryms utan att skrolla. I ett
lägre fönster stannar dragknapparna (`.drag`, `.resultat`) kvar i nederkanten.

**Från 1024 px bredd** dessutom:

- Motspelarna sitter i en båge runt bordet (upp till 8 motspelare; fler visas i en rad).
- Handen i Hjärter ligger som en solfjäder på en rad. Överlappet och vridningen anpassas efter
  antalet kort, så 13 kort ryms.
- Korten i sticket blir större (`--s` 0,75).

**Förstoring vid muspekaren** ([`cardZoom.ts`](../src/ui/cardZoom.ts)): på enheter med mus visas
en förstorad kopia (210 px bred) bredvid ett kort efter 250 ms. Bara framsidor som är mindre än
förstoringen; den försvinner vid klick, scroll och när fönstret tappar fokus.

## Ljud

Alla ljud skapas med Web Audio i [`sound.ts`](../src/ui/sound.ts); det finns inga ljudfiler.
[`useSwapSounds.ts`](../src/ui/useSwapSounds.ts) väljer ljud utifrån nya händelser i vyns logg.

| Ljud | När |
|---|---|
| `swap` | Byte med grannen (och när ett kort säger "förbi") |
| `deck` | Given byter med leken |
| `knock` | Ett kort vägrar, stoppar, hugger eller tar tillbaka bytena |
| `reveal` | Korten visas i slutet av rundan (Enkortskille, Esskille) |
| `play` | Ett kort spelas i sticket |
| `trick` | Någon tar ett stick |
| `deal` | Korten byts i Hjärter |
| `out` | Någon åker ut |
| `win` | Någon vinner partiet |

- Flera händelser samtidigt spelas efter varandra. I Hjärter spelas högst de tre senaste dragen.
- Händelser som redan hade hänt när bordet visades spelas inte upp.
- Vyns logg är kapad till 50 händelser, så [`newEvents.ts`](../src/ui/newEvents.ts) hittar nya
  händelser genom att matcha slutet av den förra loggen.
- Ljudknappen sparar valet (`kille.ljud`: `pa` eller `av`). Ljudet är på från början.
- Webbläsaren låser ljudet tills man har tryckt någonstans. Ljud före det släpps i stället för att köas.

## Lagring

Allt sparas i `localStorage` (några nycklar också eller bara i `sessionStorage`, se tabellen) med prefixet `kille.` ([`storage.ts`](../src/ui/storage.ts) fångar
fel, till exempel i privat läge).

| Nyckel | Innehåll |
|---|---|
| `kille.theme` | Vald kortlek |
| `kille.rang` | `ja` eller `nej`: om korten visar hur högt de är (tillvalet i Välj kortlek) |
| `kille.tips` | `sett` när första tipset om målet och ordningen har visats |
| `kille.ljud` | `pa` eller `av` |
| `kille.regelpanel` | `visa` eller `dolj` |
| `kille.namn` | Ditt namn |
| `kille.spel` | Senast valda spel |
| `kille.regler.<spel>` | Senaste husreglerna per spel |
| `kille.parti.lokalt` | Pågående parti på den här enheten (värdens snapshot). Sparas även i `sessionStorage`, och en omladdning läser flikens eget parti först, så två flikar med var sitt parti inte tar över varandras |
| `kille.rum.<KOD>` | Värdens snapshot för ett rum |
| `kille.token.<KOD>` | Din token i ett rum, för att få tillbaka din plats |
| `kille.bordtoken.<KOD>` | Din token vid ett bord på servern (även i `sessionStorage`, så att två flikar blir två spelare) |
| `kille.snabbspel` | Senast valda spel för Snabbspel |
| `kille.oppet.<KOD>` | Bara i `sessionStorage`: bordet är öppet, så sidan frågar inte efter namn |
| `kille.sprak` | `sv` eller `en`. Väljs med knappen 🌐 längst ned på startsidan, som laddar om sidan. Utan sparat val blir det svenska när webbläsarens främsta språk är svenska, annars engelska |
| `kille.patiens.<patiens>` | Pågående giv i en patiens (`harpan`, `spindel-1`, `spindel-2`, `spindel-4`, `pyramiden`) |
| `kille.patiens.<patiens>.statistik` | Vunna, spelade och vinster i rad för patiensen |
| `kille.patiens.spindel.farger` | Senast valda svårighet i Spindelharpan |

## Tillgänglighet

- Knappar och kortrader är riktiga `<button>` med `aria-pressed` där det passar. Kort har
  `role="img"` och namnet som `aria-label`.
- Status och händelser läses upp med `aria-live`.
- Kontrast minst 4.5:1 för värde och namn på korten (testas).
- `prefers-reduced-motion` stänger av animationer, även i förstoringen.
