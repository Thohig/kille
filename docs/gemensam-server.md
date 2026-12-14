# Den gemensamma servern

Tre spel delar en server hos Hetzner: **Midsommarnattens tjuv** (arcadesv), **Kille** och
**Ormtornet**. Servern beskrivs i serverns eget repo, **`thohig-server-hetzner`** (privat), i
`docs/gemensam-server.md`. Där står också `cloud-init.yaml`, hela Caddyfile, portlistan och de
gemensamma reglerna.

**Gränsen:** serverrepot äger Ubuntu-grunden, Node, Caddy med alla vägar, `ufw`, portlistan och
trafikvakten för hela servern.
Kille äger bara sin tjänst, sitt utläggningsskript och sin kod: `deploy/kille-bord.service`, `deploy/kille-bord-deploy`, `deploy/installera.sh` och bordstjänsten.

- **Tjänsten följer de gemensamma reglerna**, bland annat en minnesgräns, en processorgräns
  (`CPUQuota`) och `IPAccounting=yes`, så att trafikvakten i serverrepot ser spelets trafik och kan
  stoppa just det spelet om servern skickar för mycket.
- **Caddy rörs aldrig härifrån.** Behövs en ny väg eller en ny port ändras det i serverrepot, och
  Caddy laddas om därifrån när ingen spelar.
- **Utläggningen** fungerar som förut: jobbet `bordstjanst` i `.github/workflows/deploy.yml` skickar den nya versionen över SSH ([server.md](server.md), Utläggning med GitHub Actions).
- **Byggs servern om** sätts grunden upp från serverrepot först, och spelet installeras sedan med
  `sh deploy/installera.sh "<publik nyckel>"` som root.

Läget 2026-12-14, efter att trafikvakten flyttade till serverrepot.
