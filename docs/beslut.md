# Beslut

Val som är svåra att ändra eller som har bestämts av projektets ägare, med datum.

| Datum | Beslut | Varför |
|---|---|---|
| 2026-12-11 | **Preact + signals** som UI-ramverk | Litet (cirka 4 kB) och gör lobby, pass-and-play och omritning vid nya vyer från värden enkla. |
| 2026-12-11 | **Trystero med Nostr** för WebRTC | Standardstrategin, många publika reläer, inga konton, fungerar från GitHub Pages. All nätverkskod i `src/net/webrtc.ts` så att strategin går att byta. |
| 2026-12-11 | **Värden styr** | Värdens webbläsare håller hela statet och validerar alla drag. Klienter får bara sin egen vy. |
| 2026-12-11 | **Husreglerna för Enkortskille** är bekräftade: 3 liv, Kille vägrar byte, Gök stoppar rundan, alla med lägsta kortet förlorar, utslagna hoppas över, rundan räknas inte om alla skulle åka ut | Ägaren: "Husreglerna stämmer, behåll standardvärdena". |
| 2026-12-11 | **Förkortningar i hörnet** på klädda kort (K, G, H, Gr, Kv, V; 0 för Krans, Potta, Blare) | Ägaren: "Behåll förkortningarna i hörnet". |
| 2026-12-11 | **Gnav, Femkortskille och Krypkille** tillagda, med bekräftade standardregler | Ägaren: "Reglerna stämmer, behåll standardvärdena". |
| 2026-12-11 | **Cucù** är inte med | Källorna går isär om grundreglerna. |
| 2026-12-11 | **Timer och AI-övertagande** ligger i värden, inte i regelmotorn | Regelmotorn förblir ren och kan spelas upp igen. |
| 2026-12-11 | **Gravyrlekarna** Medeltiden och Svenskt 1700-tal tillagda från `design/gravyr/` | Nya motiv från ägaren. Mappen `design/` ligger i det publika repot på ägarens begäran. |
| 2026-12-11 | **Hjärter** med fyra spelare och standardregler först | Varianter (3 eller 5 spelare, ruter knekt) kan läggas till som husregler senare. |
| 2026-12-11 | **Parkerade lekar:** bara Medeltiden och Svenskt 1700-tal går att välja; Medeltiden är standard | Ägaren: "parkera alla lekar förutom medeltiden och svenskt 1700-tal". Koden finns kvar. |
| 2026-12-12 | **Bord på servern** (nivå 3) planeras enligt [server.md](server.md): en bordstjänst i Node med WebSocket, länken `#bord=KOD`, rum i fliken finns kvar | Partiet ska fortsätta när värden stänger fliken, och det förbereder öppna bord och snabbspel. |
| 2026-12-12 | **Värdskapet på servern** följer platsens token, flyttar efter 60 s frånvaro eller vid "Lämna", och går inte tillbaka till den förra värden. Alla spelare får trycka "Nästa runda" och "Spela igen" | Ägaren valde de rekommenderade alternativen. En egen värdnyckel ger inget extra skydd. |
| 2026-12-12 | **Gränser för bord:** åskådare håller inte ett bord öppet; "På servern" är förvalt; bordskoden har samma form som rumskoden; `ws` och `tsx` får läggas till | Ägaren valde de rekommenderade alternativen. |
| 2026-12-12 | **Servern nås på Hetzners fasta IP-adress**, utan domän | Ägaren har ingen domän. Kräver ett IP-certifikat för `wss://`. |
| 2026-12-12 | **Bordstjänsten läggs ut med GitHub Actions över SSH**, med en låst nyckel och en egen användare för utläggningen | Ägaren valde Actions framför utläggning för hand. |
| 2026-12-12 | **Bord på servern byggda** (steg 1–7 i [server.md](server.md)): hälsan på `/kille/halsa`, förbindelser utan `Origin` avvisas, bordets token sparas i både `sessionStorage` och `localStorage`, en ensam kod i "Gå med" provas först som bord och sedan som rum | Så kan Caddy skicka allt under `/kille` vidare oförändrat, två flikar blir två spelare, och en kod fungerar oavsett var partiet körs. |
| 2026-12-12 | **`wss://` via sslip.io** i stället för ett IP-certifikat, i samma Caddy-block som reläet | Reläet för Midsommarnattens tjuv gör redan så och har ett giltigt certifikat. Inga kortlivade IP-certifikat att hålla reda på. |
| 2026-12-12 | **Tjänsten läggs ut som en enda fil** (`main.mjs` med `ws` inpackad) som SSH-nyckeln bara kan skicka till `kille-bord-deploy` | Servern behöver bara Node. En misslyckad utläggning läggs tillbaka automatiskt. |
| 2026-12-12 | **Öppna bord och snabbspel** (nivå 4) enligt [oppna-bord.md](oppna-bord.md): slumpade namn vid öppna bord, snabbbord utan värd med fasta regler, 20 s innan botar fyller, snabbspelsstorlek 5/5/4/4/4, åskådare får ta en botplats mellan partier, en snabbspelsknapp med spelväljare, egna husregler tillåtna vid öppna bord. Dagens parti byggs senare | Ägaren valde de rekommenderade alternativen. |
| 2026-12-12 | **Rum i fliken blir en reserv:** Skapa rum gör alltid ett bord när servern svarar och har plats, och ett rum med WebRTC bara när den inte gör det. Valet "I din flik" tas bort; länkar och koder till rum fungerar som förut | Ägaren valde att behålla WebRTC som reserv i stället för att ta bort det. En server ger säkrare anslutning än WebRTC utan TURN. |
| 2026-12-12 | **Harpan och Klondike** byggs som patiens med vanlig kortlek, utanför `GAMES` (ingen värd, inga botar, inget bord) och med en egen sida. Harpan vänder 1 kort, Klondike 3, båda med obegränsat antal varv | Ägaren valde vanlig kortlek och ville ha båda. Harpan är det svenska namnet på Klondike, så skillnaden ligger i hur många kort som vänds. |
| 2026-12-12 | **Snabbspel blir enda läget på startsidan.** Knapparna Fortsätt pågående parti, Spela mot botar, Spela på samma enhet, Skapa rum och Gå med i rum tas bort, liksom listan Öppna bord; Pågår just nu finns kvar. När servern inte svarar eller är full blir Snabbspel ett parti mot botar i fliken. Skärmarna och adresserna (`#botar`, `#samma-enhet`, `#skapa-rum`, `#ga-med`, `#rum=`, `#bord=`) finns kvar | Ägaren valde botparti som reserv, att behålla bara Pågår just nu, och att bara dölja knapparna. |
