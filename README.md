# Kille

Svenska Kille och dess släktingar i webbläsaren: **Enkortskille**, **Gnav**, **Femkortskille**
och **Krypkille** med killeleken, och **Hjärter** med vanlig kortlek. Spela mot botar, flera på
samma enhet eller med vänner via en länk. Allt körs statiskt på GitHub Pages, utan egen server.

**Spela:** https://thohig.github.io/kille/

## Spelen

| Spel | Spelare | I korthet |
|---|---|---|
| Enkortskille | 2–10 | Ett dolt kort var. Behåll eller byt med grannen; lägst kort förlorar ett liv. |
| Gnav | 2–10 | Norsk-dansk släkting med Gjøk, Dragon, Katt och Narr. |
| Femkortskille | 3–8 | Knacka och spela fem stick om potten; sista sticket vinner. |
| Krypkille | 3–7 | Ta över eller krypa; högst kort i sista sticket förlorar ett liv. |
| Hjärter | 4 | Undvik hjärter (1 poäng) och spader dam (13); lägst poäng vinner. |

Alla regler och husreglernas standardvärden: [docs/regler.md](docs/regler.md). Reglerna för
partiet som spelas finns också i spelet bakom knappen **?**.

## Funktioner

- **Spela mot botar** med tre personligheter: försiktig, slumpartad och beräknande. Botarna ser
  bara det en spelare får se.
- **Spela på samma enhet** med en "Lämna över till …"-skärm mellan turerna.
- **Rum med vänner** via länken `…/#rum=KOD`, med WebRTC direkt mellan webbläsarna. Värden kan
  fylla tomma platser med botar. Den som tappar anslutningen får tillbaka sin plats via samma länk.
- **Tid per drag** (15, 30 eller 60 sekunder) och **AI som tar över** vid inaktivitet i rum.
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

Varje push till `main` testas, byggs och publiceras till GitHub Pages med
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Mer om utveckling, deploy och
TURN: [docs/utveckling.md](docs/utveckling.md).

## Dokumentation

| Sida | Innehåll |
|---|---|
| [docs/regler.md](docs/regler.md) | Reglerna för alla spel och husreglernas standardvärden |
| [docs/arkitektur.md](docs/arkitektur.md) | Regelmotorn, `GameDef`, värden, timer och AI, botar, tester |
| [docs/natverk.md](docs/natverk.md) | Protokollet, rum, WebRTC och återanslutning |
| [docs/kortlekar.md](docs/kortlekar.md) | Kortlekarna, gravyrskriptet och den vanliga kortleken |
| [docs/granssnitt.md](docs/granssnitt.md) | Skärmar, spelborden, kortstorlekar, ljud och lagring |
| [docs/utveckling.md](docs/utveckling.md) | Köra lokalt, deploy, arbetssätt och kända begränsningar |
| [docs/beslut.md](docs/beslut.md) | Beslut som är svåra att ändra eller som har bestämts |

## Projektets struktur

```
src/
  engine/   Regelmotor för Enkortskille och Gnav, kortlekarna och seedad slump
  games/    Ett GameDef per spel: kille.ts, femkortskille/, krypkille/, hjarter/
  bots/     Botarna för Enkortskille och Gnav
  net/      Värden, klienten, protokollet, lokal transport och WebRTC (Trystero)
  themes/   Kortlekarnas utseende (används bara av ui/)
  ui/       Preact-komponenter, ljud, lagring och navigering
design/     Originalfilerna till gravyrlekarna
scripts/    gravyr.mjs gör om design/gravyr/ till kod
docs/       Dokumentationen
```
