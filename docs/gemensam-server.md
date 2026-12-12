# Den gemensamma servern

Tre spel delar en server hos Hetzner: **Midsommarnattens tjuv** (arcadesv), **Kille** och
**Ormtornet**. Det här dokumentet är likadant i alla tre repona (`docs/gemensam-server.md`). Ändras
något som rör servern: ändra här och kopiera filen till de andra två repona.

Varje spels egen del står i dess repo:

| Spel | Repo | Spelets egen beskrivning |
|---|---|---|
| Midsommarnattens tjuv | arcadesv | `docs/NATVERK.md`, `docs/PLAN_MEDSPELARE.md`, `tools/relay/` |
| Kille | kille | `docs/server.md`, `docs/oppna-bord.md`, `deploy/` |
| Ormtornet | ormtornet | `docs/server.md`, `docs/niva4.md`, `docs/salen.md`, `deploy/` |

Läget 2026-12-12.

## Servern

- **Hetzner Cloud CX23** i Helsingfors (hel1): 2 delade vCPU, 4 GB minne, 40 GB disk och
  20 TB utgående trafik i månaden. Heter "github pages server" i Hetzners konsol.
- **Ubuntu 26.04** på x86_64, **Node 22** och **Caddy 2.6**, installerade av reläets
  `cloud-init.yaml`.
- **Namnet** är `<ip-med-bindestreck>.sslip.io`. Tjänsten sslip.io pekar namnet på IP-adressen,
  och Caddy hämtar och förnyar ett vanligt Let's Encrypt-certifikat för det. Ingen egen domän.
- **Adressen står aldrig i något repo.** Den finns bara i hemligheterna i GitHub Actions och
  på din egen dator. Den syns ändå för den som tittar i webbläsarens nätverksflik; skyddet är
  gränserna nedan, inte att adressen är hemlig.

## Tjänsterna

Spelens filer kommer alltid från GitHub Pages. Servern tar bara emot spelens meddelanden.

| | Midsommarnattens tjuv | Kille | Ormtornet |
|---|---|---|---|
| Tjänst i systemd | `msnt-relay` | `kille-bord` | `ormtornet` (tornväktaren och tornen) |
| Lyssnar på | 127.0.0.1:8660, och TCP 8661 utåt för Macen | 127.0.0.1:8787 | 127.0.0.1:8790, tornen på unix-uttag |
| Vägar genom Caddy | `/net`, `/health`, `/mac*` | `/kille*` | `/ormtornet*` |
| Hälsa | `/health` | `/kille/halsa` | `/ormtornet/halsa` |
| Minnesgräns | 256 MB | 256 MB (`MemoryMax`) | 1 GB för allt (`MemoryMax`), `GOMEMLIMIT=48MiB` per torn |
| Sparar på disk | Rapporter om spel som gått isär | Ett bord per fil i `/var/lib/kille-bord/bord` | Annaler och repriser i `/var/lib/ormtornet`, högst 200 MB och 30 dagar |
| Överlever en omstart | Nej, pågående partier bryts | Ja, borden läses in igen | Nej, pågående vandringar bryts; annalerna och repriserna finns kvar |
| Om servern ligger nere | Spel på samma nät, och AppleTalk på Mac | Rum i fliken (WebRTC) som reserv | Bara Mac-programmet |

Alla tre tjänsterna körs med `DynamicUser`, `Restart=always` och skydden i systemd
(`ProtectSystem=strict`, `NoNewPrivileges` och så vidare). Tillsammans får de högst cirka 1,5 GB av
4 GB. Hela servern använde 641 MB med bara reläet igång (2026-12-12), och ett torn i Ormtornet
ungefär 20 MB.

## Caddy

- **Ett enda webbplatsblock** för sslip.io-namnet, skrivet av reläets `cloud-init.yaml`.
  Reläets vägar står direkt i blocket. Kille och Ormtornet läggs till med en rad var:
  `import /etc/caddy/kille.caddy` och `import /etc/caddy/ormtornet.caddy`. Raderna skrivs av
  respektive `deploy/installera.sh`.
- **Vanlig http** skickas vidare till https, utom `/mac`, som en gammal Macs webbläsare måste
  nå utan https.
- **En omladdning av Caddy stänger alla pågående WebSocket-förbindelser** genom Caddy, i alla
  tre spelen. Macarna går direkt till 8661 och märker inget. Ladda därför bara om Caddy när ingen
  spelar: `installera.sh` i Kille och Ormtornet väntar själva tills hälsan visar att ingen är
  ansluten. Gör likadant för hand.
- **Allt nytt i ett spel läggs helst bakom spelets befintliga väg**, så att Caddy inte behöver
  laddas om. Midsommarnattens tjuv lade hela "hitta en medspelare" bakom `/net` av det skälet.

## Brandväggen

`ufw` på servern släpper in **22, 80, 443 och 8661**. Inget annat. Tjänsterna lyssnar bara på
127.0.0.1 och nås genom Caddy, utom reläets 8661 för Macen.

## Gemensamma regler för spelen

- Tjänsterna tar bara emot anslutningar med `Origin` `https://thohig.github.io`.
- Gränser per IP-adress: antal förbindelser, nya rum, bord eller torn per timme, och plats i
  öppna listor. IPv6 räknas per /64, och för Kille också per /48 med fyra gånger gränsen. Caddy sätter `X-Forwarded-For`, som tjänsterna litar på
  bara när anslutningen kommer från 127.0.0.1.
- Inga konton. Spelare, och i Ormtornet tornen, får slumpade namn. Ingen fritext går mellan
  spelare som inte känner varandra.
- Målet är att IP-adresser bara hålls i minnet och aldrig sparas i spelens filer. Reläets
  rapporter har inga adresser.
- Varje tjänst har en hälsoadress som svarar utan att något ändras.

## Hemligheterna i GitHub Actions

| Repo | Hemligheter | Till |
|---|---|---|
| arcadesv | `MSNT_RELAY_IP` | Reläets adress, inbyggd i webben och i Mac-versionen |
| kille | `VITE_BORD_URL` | Bordstjänstens adress i sidan |
| kille | `KILLE_SSH_HOST`, `KILLE_SSH_KEY`, `KILLE_SSH_KNOWN_HOSTS` | Utläggningen av bordstjänsten |
| ormtornet | `ORMTORNET_MOLN` | Tornväktarens adress i sidan |
| ormtornet | `ORMTORNET_SSH_HOST`, `ORMTORNET_SSH_KEY`, `ORMTORNET_SSH_KNOWN_HOSTS` | Utläggningen av tornväktaren |

**Byts serverns IP-adress** ändras sslip.io-namnet också. Då måste alla adresshemligheterna i
alla tre repona ändras och alla tre sidorna byggas om. Mac-versionen av Midsommarnattens tjuv
har adressen inbyggd och behöver en ny utgåva.

## Utläggning

Spelen lägger ut på två olika sätt:

- **Midsommarnattens tjuv: servern hämtar.** En timer hämtar en ny `relay.mjs` från GitHub
  varje timme, och byter bara när ingen spelar. `msnt-relay-update.service` gör det direkt.
  Reläet hämtar dessutom den senaste Mac-versionen från Pages var trettionde minut.
- **Kille och Ormtornet: GitHub skickar.** Ett jobb i Pages-workflowen skickar den nya versionen
  över SSH till användaren `kille-deploy` eller `ormtornet-deploy`. Nyckeln får bara köra ett
  tvingat kommando (`/usr/local/bin/kille-bord-deploy` eller `ormtornet-deploy`), som
  kontrollerar filen, byter och startar om. Svarar tjänsten inte inom 15 sekunder läggs förra
  versionen tillbaka. Ormtornets tornväktare byter version med SIGHUP, och tornen som pågår kör
  vidare på sin gamla version.

Ändras protokollet mellan sidan och tjänsten läggs tjänsten ut före sidan.

## Bygga upp servern igen

Ordningen om servern måste göras om från början:

1. **Ny server** hos Hetzner med reläets `cloud-init.yaml`. Den ger Ubuntu, Node, Caddy med
   webbplatsblocket, `ufw`, reläet och dess timer. **Filen ligger i `tools/relay/hetzner/` i
   arcadesv, som git hoppar över, och finns alltså bara på din egen dator.** Ha en kopia
   någon annanstans.
2. **Ny IP-adress:** ändra adresshemligheterna i alla tre repona (se ovan).
3. **Kille:** kör `sh deploy/installera.sh "<publik nyckel>"` som root, med filerna i
   `deploy/` bredvid. Lägg den privata nyckeln och serverns värdnyckel i `KILLE_SSH_*`. Pusha
   till `main`.
4. **Ormtornet:** samma sak med `deploy/installera.sh` och `ORMTORNET_SSH_*`. Pusha till
   `main`.
5. **Kontrollera** `/health`, `/kille/halsa` och `/ormtornet/halsa` genom sslip.io-namnet.

Annalerna, repriserna och Killes sparade bord följer inte med en ny server. De finns bara i
`/var/lib/` på den gamla.

## Att lägga till fler spel

**Följ mönstret från Kille och Ormtornet:**

- En egen tjänst i systemd med `DynamicUser`, minnesgräns och skydden i systemd.
- En ledig port på 127.0.0.1. Upptagna: 8660, 8661, 8787 och 8790.
- En egen väg i en `<spel>.caddy`, importerad i webbplatsblocket, och allt nytt i spelet bakom
  den vägen. Varje omladdning av Caddy bryter pågående partier i alla spel, så Caddy laddas om
  bara en gång, när spelet läggs till, och bara när ingen spelar.
- En `installera.sh` som går att köra igen och som väntar på att ingen spelar på någon av
  tjänsterna innan Caddy laddas om.
- En utläggningsnyckel som bara får köra ett tvingat kommando, och som lägger tillbaka förra
  versionen om den nya inte svarar.
- En hälsoadress, och samma regler som de andra: `Origin`, gränser per IP-adress, slumpade namn
  och ingen fritext mellan spelare som inte känner varandra.
- Hemligheter i spelets repo för adressen och utläggningen, inte i koden.
- Uppdatera den här filen och kopiera den till alla repon.

**Det som blir dyrare för varje spel:**

- **Minnet.** Tjänsterna får idag högst cirka 1,5 GB av 4 GB. Ett spel där servern räknar själv
  tar mer än ett kortspel. Mät med robotar innan gränsen sätts, som Ormtornet gjorde.
- **Processorn delas.** CX23 har 2 delade vCPU. Turordningsspel märks knappt, men ett realtidsspel
  som skickar 20–60 uppdateringar i sekunden kan påverka de andra. Ge tunga tjänster en gräns för
  processortid (`CPUQuota`).
- **Fler spel som kräver servern.** Övervakning och säkerhetskopior blir viktigare för varje spel.
  Ge gärna varje spel en reserv när servern ligger nere, som Killes rum i fliken.
- **Mer att hålla ordning på.** Varje spel ger fler hemligheter, fler nycklar och fler steg när
  servern byggs upp igen (se ovan).

**När det är dags att tänka större:**

- När minnet närmar sig 3 GB, eller ett spel behöver mycket processorkraft: uppgradera servern i
  Hetzners konsol, eller ge det tunga spelet en egen server.
- När IP-adressen ska bytas, eller spelen blir fler än tre eller fyra: en egen domän gör att
  tjänster kan flyttas mellan servrar utan att spelen byggs om.

## Kvar att göra

- **Extern övervakning** av de tre hälsoadresserna, med larm till telefonen. Viktigast, eftersom
  Ormtornet nu kräver servern.
- **Säkerhetskopior** av `/var/lib/ormtornet` (annalerna) och `/var/lib/kille-bord`, till
  exempel med Hetzners säkerhetskopior.
- **En kopia av `cloud-init.yaml`** utanför den egna datorn, och gärna så att den också skriver
  Kille- och Ormtornet-raderna i Caddyfile.
- **Automatiska säkerhetsuppdateringar** med omstarter nattetid.
- **Kontrollera SSH:** port 22 bara från din egen IP-adress (till exempel med Hetzners Cloud
  Firewall utanför `ufw`), och ingen inloggning med lösenord.
- **sslip.io är ett beroende** som alla tre spelen delar. En egen domän tar bort det och gör det
  möjligt att byta server utan att bygga om spelen.
