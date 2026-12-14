# Gränssnitt

Allt UI är Preact med signaler, och all text är på svenska. Mobilen kommer först (390 px bred,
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
**Spela**. Därunder finns, bara under utveckling, rutan **Patiens** med Harpan, Spindelharpan och Pyramiden (parkerade), och sist Korten förklarade och Välj kortlek.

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

**Plump och Hjärter (parkerad)** ([`TrickTable.tsx`](../src/ui/TrickTable.tsx))

- Motspelarna med poäng, antal kort och stick.
- Sticket i mitten (eller förra sticket, nedtonat, tills nästa kort spelas).
- Handen: tryck en gång för att välja ett kort och en gång till (eller på knappen) för att spela.
  Kort som inte får spelas är nedtonade.
- Hjärter: välj tre kort och tryck **Ge tre kort till <namn>**. Korten du fick är markerade "ny"
  under första sticket. Efter given visas poängen och ställningen.
- Plump: buden och poängen vid varje namn. Budgivningen visar knappar 0 till antalet stick, där
  budet som skulle få det att gå jämnt ut är avstängt. Raden under sticket visar summan av buden och trumf.

**Vändåtta (parkerad)** ([`VandattaTable.tsx`](../src/ui/VandattaTable.tsx))

- Motspelarna med straffpoäng och antal kort; märket "Sista kortet" när någon har ett kort kvar.
- Leken (tryck för att dra) och kasthögen med färgen som gäller.
- Handen: kort som passar är upplysta. Väljer man en åtta visas fyra färgknappar. Knapparna
  **Dra ett kort** och **Passa** visas när de går att använda.

**Mahjong** ([`MahjongTable.tsx`](../src/ui/MahjongTable.tsx))

- Bordet ses från din plats: motspelaren mitt emot överst med liggande baksidor, de andra till
  vänster och höger med baksidor från sidan. Namn, vind, poäng och märket Giv vid varje plats, och
  synliga kombinationer under de dolda brickorna.
- I mitten muren som en ring av staplar runt en ruta med varv, giv och antal brickor kvar. Varje
  slänghög ligger mellan muren och spelaren, och den senast slängda brickan har en ockra ram.
- Din hand nederst med stora brickor och den nyss dragna för sig längst till höger. Tryck en gång
  för att välja och en gång till (eller på **Släng …**) för att slänga. **Mahjong!** och
  **Kong: …** visas när de går.
- Anropsfasen: brickan, nedräkningen från 5 sekunder och knapparna **Pung**, **Kong**, **Chow**,
  **Mahjong!** och **Passa**. Anrop som inte går är nedtonade. Kan du bilda flera chow får du
  välja vilken.
- Efter given: vinnarens hand, faan, värdet och betalningarna.
- **Mobil:** handen ligger på en rad som skrollas i sidled när den inte får plats; brickornas
  storlek följer skärmbredden.

**Chicago** ([`ChicagoTable.tsx`](../src/ui/ChicagoTable.tsx))

- Motspelarna med poäng och hur många kort de bytte (under sticken: antal stick). Märket "Byter
  inte" för den som har 46 poäng eller mer.
- Byte: tryck på korten som ska bytas och sedan **Byt N kort** (eller **Behåll alla kort**).
  Under handen står vilken pokerhand man har.
- Chicago-frågan med **Nej** och **Chicago!**, sedan sticken som i de andra stickspelen.
- Givens poäng listas under bordet. Efter given visas allas händer.

**Pass-and-play** visar "Lämna över till <namn>" mellan turerna, så att ingen ser någon annans kort.

**Gemensamt:** knappen ← lämnar partiet, högtalarknappen slår av och på ljudet, **?** visar reglerna och ⚙︎
öppnar Välj kortlek (partiet pausas inte). Timern visas som en stapel som blir ockra de sista
10 sekunderna.

## Regelpanelen

[`RulesPanel.tsx`](../src/ui/RulesPanel.tsx) visar reglerna för spelet som spelas, med texter från
[`rulesText.ts`](../src/ui/rulesText.ts) som följer partiets husregler.

- **Från 960 px bredd** ligger panelen till höger om spelet. På mindre skärmar fälls den ut över
  spelet och stängs med ✕, Esc eller ett tryck bredvid.
- Avsnitt: Så går en runda/giv till, Särskilda kort eller Att spela ett stick, Husregler i det här
  partiet (eller Poäng för Hjärter och Mahjong), Kortens rang och Ord i spelet. Mahjong har
  Kombinationer och anrop i stället för Kortens rang.
- Valet visa/dölj sparas (`kille.regelpanel`). Första gången visas panelen på bred skärm men inte
  på mobil.

## Korten förklarade

[`Deck.tsx`](../src/ui/Deck.tsx) och [`deckText.ts`](../src/ui/deckText.ts) förklarar korten i de
spel som går att välja:

- **Killeleken** (Enkortskille): högst först, med en beskrivning per klätt kort och vad det gör
  i spelet. Texten om vad kortet gör hämtas från reglerna. Sifferkorten visas i en grupp.
- **Vanlig kortlek** (Esskille): kung, dam och knekt i alla fyra färger, sifferkorten 10–2 i en
  grupp och sist esset, med vad valören gör enligt Esskilles standardregler.
- **Hjärter** (parkerat, bara under `npm run dev`): spader dam och klöver 2 för sig, sedan en rad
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
| `kort-sm` | 0,42 | Motspelarnas kort, handen på mobil |
| `kort-md` | 0,6 | Sticket |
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
- Handen i stickspelen ligger som en solfjäder på en rad. Överlappet och vridningen anpassas efter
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
| `deck` | Given byter med leken; en blomma läggs fram i Mahjong |
| `knock` | Ett kort vägrar, stoppar, hugger eller tar tillbaka bytena; någon ropar Chicago; ett anrop eller en kong i Mahjong |
| `reveal` | Korten visas i slutet av rundan (Enkortskille, Esskille); pokerpoäng i Chicago; vinst eller oavgjort i Mahjong |
| `play` | Ett kort spelas i sticket; en bricka slängs i Mahjong |
| `trick` | Någon tar ett stick |
| `pass` | Ett bud i Plump, ett pass i Vändåtta |
| `deal` | Korten byts i Hjärter och Chicago, ett kort dras i Vändåtta, en ny giv i Mahjong |
| `out` | Någon åker ut |
| `win` | Någon vinner partiet |

- Flera händelser samtidigt spelas efter varandra. I stickspelen spelas högst de tre senaste dragen.
- Händelser som redan hade hänt när bordet visades spelas inte upp.
- Vyns logg är kapad till 50 händelser, så [`newEvents.ts`](../src/ui/newEvents.ts) hittar nya
  händelser genom att matcha slutet av den förra loggen.
- Ljudknappen sparar valet (`kille.ljud`: `pa` eller `av`). Ljudet är på från början.

## Lagring

Allt sparas i `localStorage` med prefixet `kille.` ([`storage.ts`](../src/ui/storage.ts) fångar
fel, till exempel i privat läge).

| Nyckel | Innehåll |
|---|---|
| `kille.theme` | Vald kortlek |
| `kille.ljud` | `pa` eller `av` |
| `kille.regelpanel` | `visa` eller `dolj` |
| `kille.namn` | Ditt namn |
| `kille.spel` | Senast valda spel |
| `kille.regler.<spel>` | Senaste husreglerna per spel |
| `kille.parti.lokalt` | Pågående parti på den här enheten (värdens snapshot) |
| `kille.rum.<KOD>` | Värdens snapshot för ett rum |
| `kille.token.<KOD>` | Din token i ett rum, för att få tillbaka din plats |
| `kille.bordtoken.<KOD>` | Din token vid ett bord på servern (även i `sessionStorage`, så att två flikar blir två spelare) |
| `kille.snabbspel` | Senast valda spel för Snabbspel |
| `kille.oppet.<KOD>` | Bara i `sessionStorage`: bordet är öppet, så sidan frågar inte efter namn |
| `kille.sprak` | `en` för engelska, annars svenska. Väljs med knappen 🌐 längst ned på startsidan, som laddar om sidan |

## Tillgänglighet

- Knappar och kortrader är riktiga `<button>` med `aria-pressed` där det passar. Kort har
  `role="img"` och namnet som `aria-label`.
- Status och händelser läses upp med `aria-live`.
- Kontrast minst 4.5:1 för värde och namn på korten (testas).
- `prefers-reduced-motion` stänger av animationer, även i förstoringen.
