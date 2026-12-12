# Nätverk och rum

Spel med vänner går direkt mellan webbläsarna med WebRTC. Det finns ingen egen server:
[Trystero](https://github.com/dmotz/trystero) hittar de andra i rummet via publika
Nostr-reläer, och sedan går all trafik direkt mellan webbläsarna.

## Transporter

Värden och klienterna pratar genom två gränssnitt i
[`src/net/protocol.ts`](../src/net/protocol.ts):

- `HostLink`: värdens ände av en förbindelse (`send`, `onMessage`, `onClose`, `close`).
- `ClientLink`: klientens ände (`send`, `onMessage`, `close`).

| Transport | Fil | Används för |
|---|---|---|
| Lokal | [`net/local.ts`](../src/net/local.ts) | Botar, partier mot botar och pass-and-play. Ett par länkar i samma flik. |
| WebRTC | [`net/webrtc.ts`](../src/net/webrtc.ts) | Rum med vänner. |
| WebSocket | [`net/ws.ts`](../src/net/ws.ts) | Bord i bordstjänsten (`server/`), länken `#bord=KOD`. Bara när sidan byggs med `VITE_BORD_URL`; se [server.md](server.md). |

`GameHost` vet inte vilken transport en klient använder. Botar är alltid lokala klienter, även i
ett rum, och körs i värdens flik.

## Protokollet

Alla meddelanden är JSON. Klienten skickar aldrig vem den är i ett drag; värden vet det från
förbindelsen.

**Klient → värd (`ClientMsg`)**

| Meddelande | Betydelse |
|---|---|
| `{ t: 'hello', name, token? }` | Gå med. Med en token från förut får man tillbaka sin plats. |
| `{ t: 'act', action }` | Ett drag, till exempel `{ type: 'swap' }` eller `{ type: 'play', card: 17 }`. |
| `{ t: 'takeBack' }` | Ta tillbaka kontrollen från AI:n. |
| `{ t: 'leave' }` | Lämna platsen för gott. I lobbyn tas platsen bort; under partiet spelar AI:n resten och token slutar gälla. Värden kan bara lämna när värdskapet kan flytta (`hostTransfer`, inte i rum i fliken). |
| `{ t: 'cmd', cmd }` | Värdkommando: `setGame`, `addBot`, `removeSeat`, `setRules`, `setSettings`, `start`, `restart`, `backToLobby`, `nextRound`. Bara värdens plats får ge dem (med `anyoneAdvances` får alla spelare ge `nextRound` och `restart`). Varje fält kontrolleras; husregler med [`sanitize.ts`](../src/net/sanitize.ts). Även värden i ett rum i fliken skickar dem genom sin egen lokala förbindelse ([`ui/hostControls.ts`](../src/ui/hostControls.ts)). |

**Värd → klient (`HostMsg`)**

| Meddelande | Betydelse |
|---|---|
| `{ t: 'welcome', seat, token }` | Din plats och din token (spara den). `seat: null` betyder åskådare. |
| `{ t: 'lobby', lobby }` | Spel, platser (anslutna, botar, AI), husregler, inställningar, om partiet har börjat. |
| `{ t: 'view', view, seq }` | Din vy av partiet. `seq` räknas upp vid varje ändring. |
| `{ t: 'clock', clock }` | Vems drag som tidsätts och hur många millisekunder som är kvar; när nästa runda startar. |
| `{ t: 'auto', seat, reason, seq }` | Värden gjorde ett drag åt någon (`timeout`, `ai` eller `disconnected`). |
| `{ t: 'error', message }` | Ett drag avvisades, rummet är fullt eller partiet har redan börjat. Texten är på svenska. |

## Rum

1. **Skapa rum.** Värden får en kod med 4–12 tecken och länken `…/#rum=KOD`. Värden är själv
   spelare och håller partiet i sin flik.
2. **Gå med.** Länken öppnar rummet. Klienten väntar tills någon säger att den är värd och
   pratar sedan bara med den.
3. **Lobbyn** visar alla platser. Värden kan fylla tomma platser med botar, ändra husregler och
   tid per drag och starta när det finns tillräckligt många spelare.
4. **Under partiet** kan nya besökare bara titta (åskådarvy). Rummet rymmer högst 10 platser.

### Anslutning i detalj ([`webrtc.ts`](../src/net/webrtc.ts))

| Inställning | Värde |
|---|---|
| Strategi | Nostr (`STRATEGY = 'nostr'`) |
| App-id | `kille-enkortskille-v1` |
| Rumsnamn och lösenord | `rum-<KOD>` och `kille-<KOD>` |
| STUN | `stun.l.google.com:19302` och `stun.cloudflare.com:3478` |
| TURN | Valfritt, via `VITE_TURN_URLS`, `VITE_TURN_USERNAME` och `VITE_TURN_CREDENTIAL` vid bygget |
| Hjärtslag från värden | Var tredje sekund |
| Värden räknas som borta | Efter 8 sekunder utan hjärtslag |

Allt som rör Trystero finns i den filen. För att byta strategi: installera till exempel
`@trystero-p2p/mqtt` eller `@trystero-p2p/torrent` och ändra importen där. Resten av spelet
påverkas inte. Trystero laddas först när man går in i ett rum, så startsidan blir mindre.

## Återanslutning och värdens frånvaro

- **En spelare tappar anslutningen.** Platsen står kvar. Om det blir spelarens tur tar AI:n över
  efter 10 sekunder (om AI-övertagande är på). Spelaren öppnar samma länk och får tillbaka sin
  plats med sin sparade token (`kille.token.<KOD>`). En banner visar "AI spelar åt dig – Ta tillbaka".
- **Samma token från en annan flik** medan platsen är ansluten räknas som en ny spelare, så att två
  flikar inte kan styra samma plats.
- **Värden försvinner.** Klienterna visar "Värden har tappat anslutningen" efter ungefär 8 sekunder.
  Värden sparar partiet i `kille.rum.<KOD>`; öppnar värden rummet igen fortsätter partiet där det
  var, och klienterna kopplar upp sig på nytt. Flytt av värdskap finns inte.
- **Två flikar i samma webbläsare** delar `localStorage`. Om värdfliken stängs blir nästa flik som
  öppnar länken värd. På olika enheter spelar det ingen roll.

## Säkerhet och integritet

- Andras dolda kort skickas aldrig. Varje spelare får bara sin egen vy, och testerna kontrollerar
  det för alla spel (även vad andra ger bort i Hjärter).
- Kortlekens utseende väljs lokalt och skickas aldrig över nätverket.
- Värden är betrodd: den håller hela statet. Ett spel om pengar mellan främlingar skulle kräva en
  annan modell.
