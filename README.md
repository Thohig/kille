# Kille

Kortspel i webbläsaren: svenska **Enkortskille** med killeleken och **Esskille** med vanlig
kortlek. **Chicago**, **Plump**, **Mahjong**, **Hjärter** och **Vändåtta** är parkerade, liksom
patienserna **Harpan**, **Spindelharpan** och **Pyramiden**: koden finns kvar men spelen syns bara
under `npm run dev`. Startsidan har ett enda läge,
**Snabbspel**: ett bord på servern med andra, och ett parti mot botar när servern inte svarar. Sidan körs statiskt på GitHub Pages. Bord med vänner kan
dessutom köras i en liten bordstjänst på en egen server.
Allt finns på svenska och engelska; språket väljs längst ned på startsidan.

**Spela:** https://thohig.github.io/kille/

## Spelen

| Spel | Spelare | I korthet |
|---|---|---|
| Enkortskille | 2–10 | Ett dolt kort var. Behåll eller byt med grannen; lägst kort förlorar ett liv. |
| Esskille | 2–10 | Enkortskille med vanlig kortlek: ess är lägst, och kungen vägrar byte. |
| Chicago (parkerad) | 2–8 | Tre byten med pokerpoäng, sedan fem stick där sista sticket ger 5. Först till 52. |
| Plump (parkerad) | 3–7 | Bjud på hur många stick du tar; precis rätt ger 10 + budet, annars plump. |
| Mahjong (parkerad) | 4 | Dra och släng brickor; bilda fyra kombinationer och ett par. Ett östvarv med fyra givar. |
| Hjärter (parkerad) | 4 | Undvik hjärter (1 poäng) och spader dam (13); lägst poäng vinner. |
| Vändåtta (parkerad) | 2–6 | Lägg samma färg eller valör; åttan byter färg. Först utan kort vinner given. |
| Harpan (parkerad) | 1 | Patiens: bygg fyra grundhögar från ess till kung. |
| Spindelharpan (parkerad) | 1 | Patiens med två lekar: bygg åtta följder kung–ess i samma färg. |
| Pyramiden (parkerad) | 1 | Patiens: ta bort kort parvis som blir 13. |

Alla regler och husreglernas standardvärden: [docs/regler.md](docs/regler.md). Reglerna för
partiet som spelas finns också i spelet bakom knappen **?**.

## Funktioner

- **Spela mot botar** (`#botar`) och **på samma enhet** (`#samma-enhet`) finns kvar bakom sina
  adresser men har inga knappar på startsidan. Botarna har tre personligheter: försiktig, slumpartad och beräknande. Botarna ser
  bara det en spelare får se.
  Samma enhet visar en "Lämna över till …"-skärm mellan turerna.
- **Bord på servern** via länken `…/#bord=KOD`. Partiet fortsätter även när den som skapade bordet
  stänger fliken: värdskapet går vidare till nästa spelare, och borden överlever att tjänsten
  startas om. Finns när sidan byggs med `VITE_BORD_URL` ([docs/server.md](docs/server.md)).
- **Snabbspel** är det enda läget på startsidan. När servern svarar sätter det dig vid ett bord med
  andra som väntar. Ni röstar om när partiet ska börja (över hälften räcker) och hur många botar
  som ska vara med; botarna har ingen röst. Under knappen finns
  partier att titta på. Svarar servern inte, eller är den full, blir det i stället ett parti mot
  botar i fliken med samma antal spelare, standardregler och 30 sekunder per drag. Vid öppna bord får alla ett slumpat
  namn, och en åskådare kan ta en bots plats när partiet är slut
  ([docs/oppna-bord.md](docs/oppna-bord.md)).
- **Rum i fliken** via länken `…/#rum=KOD`, med WebRTC direkt mellan webbläsarna. Det är en
  reserv: Skapa rum (`#skapa-rum`, ingen knapp på startsidan) gör ett rum bara när servern inte
  svarar eller är full. Den som tappar
  anslutningen får tillbaka sin plats via samma länk. Värden kan fylla tomma platser med botar, både i rum och på bord.
- **Tid per drag** (15, 30 eller 60 sekunder) och **AI som tar över** vid inaktivitet i rum och på bord.
- **Två kortlekar i gravyrstil:** Medeltiden (standard) och Svenskt 1700-tal. Valet gäller bara på
  din skärm. Fem äldre lekar är parkerade men finns kvar i koden.
- **Regelpanel** bredvid spelet, **Korten förklarade** från startsidan och **ljudeffekter** som
  skapas direkt i webbläsaren.
- **Större kort på stora skärmar**, motspelarna i en båge, handen som en solfjäder och förstoring
  när muspekaren vilar på ett kort.
- Pågående partier sparas i webbläsaren och fortsätter efter en omladdning.

## Kör lokalt

Kräver Node 22 eller senare.

```bash
npm install
npm run dev        # http://localhost:5173/kille/
npm test           # alla tester
npm run build      # typkontroll och bygge till dist/
```

Med bord på servern, i två terminaler:

```bash
KILLE_ORIGINS=http://localhost:5173 npm run bord
VITE_BORD_URL=ws://localhost:8787/kille npm run dev
```

`npm run bord` sätter `KILLE_PARKERADE=tillat`, så att den lokala servern också tillåter de
parkerade spelen, som `npm run dev` gör. Den utlagda tjänsten vägrar dem.

Varje push till `main` testas, byggs och publiceras till GitHub Pages med
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Mer om utveckling, deploy och
TURN: [docs/utveckling.md](docs/utveckling.md).

## Dokumentation

| Sida | Innehåll |
|---|---|
| [docs/regler.md](docs/regler.md) | Reglerna för alla spel och husreglernas standardvärden |
| [docs/arkitektur.md](docs/arkitektur.md) | Regelmotorn, `GameDef`, värden, timer och AI, botar, tester |
| [docs/natverk.md](docs/natverk.md) | Protokollet, rum, bord, WebRTC och återanslutning |
| [docs/server.md](docs/server.md) | Bordstjänsten: hur den är byggd, gränser, säkerhet och utläggning |
| [docs/oppna-bord.md](docs/oppna-bord.md) | Öppna bord, snabbspel, slumpade namn och botplats |
| [docs/kortlekar.md](docs/kortlekar.md) | Kortlekarna, gravyrskriptet och den vanliga kortleken |
| [docs/granssnitt.md](docs/granssnitt.md) | Skärmar, spelborden, kortstorlekar, ljud och lagring |
| [docs/utveckling.md](docs/utveckling.md) | Köra lokalt, deploy, arbetssätt och kända begränsningar |
| [docs/beslut.md](docs/beslut.md) | Beslut som är svåra att ändra eller som har bestämts |

## Projektets struktur

```
src/
  engine/   Regelmotor för Enkortskille och Esskille, kortlekarna och seedad slump
  games/    Ett GameDef per spel: kille.ts (Enkortskille, Esskille), chicago/, plump/, mahjong/,
            och de parkerade vandatta/ och hjarter/
  bots/     Botarna för Enkortskille och Esskille
  net/      Värden, klienten, protokollet och transporterna: lokal, WebRTC (Trystero) och WebSocket
  themes/   Kortlekarnas och Mahjongbrickornas utseende (används bara av ui/)
  ui/       Preact-komponenter, ljud, lagring och navigering
server/     Bordstjänsten (Node): bord, WebSocket och lagring per bord
design/     Originalfilerna till gravyrlekarna
scripts/    gravyr.mjs gör om design/gravyr/ till kod
docs/       Dokumentationen
```
