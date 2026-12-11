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
