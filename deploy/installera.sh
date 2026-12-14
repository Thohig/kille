#!/bin/sh
# Ställer in servern för bordstjänsten. Körs en gång som root, och går att köra igen.
#
#   sh installera.sh "<publik nyckel för utläggningen>"
#
# Filerna kille-bord.service och kille-bord-deploy ska ligga i samma mapp som skriptet. Servern
# ska redan vara uppsatt med cloud-init.yaml från serverrepot (thohig-server-hetzner), där Caddy
# redan skickar /kille* till 127.0.0.1:8787. Skriptet rör inte Caddy, ufw eller de andra spelen.
# Själva tjänsten (main.mjs) kommer med första utläggningen från GitHub Actions.
# docs/gemensam-server.md.
set -eu
cd "$(dirname "$0")"

KEY="${1:-}"
case "$KEY" in
  ssh-ed25519\ *) ;;
  *) echo "Ange den publika nyckeln (ssh-ed25519 …) som första argument." >&2; exit 1 ;;
esac
[ "$(id -u)" -eq 0 ] || { echo "Kör som root." >&2; exit 1; }
command -v node > /dev/null || { echo "Node saknas." >&2; exit 1; }

# 1. Användaren som lägger ut. Får bara köra kille-bord-deploy och starta om tjänsten.
if ! id kille-deploy > /dev/null 2>&1; then
  useradd --system --create-home --shell /bin/sh kille-deploy
fi
passwd -l kille-deploy > /dev/null
install -d -m 700 -o kille-deploy -g kille-deploy /home/kille-deploy/.ssh
printf 'restrict,command="/usr/local/bin/kille-bord-deploy" %s\n' "$KEY" > /home/kille-deploy/.ssh/authorized_keys
chown kille-deploy:kille-deploy /home/kille-deploy/.ssh/authorized_keys
chmod 600 /home/kille-deploy/.ssh/authorized_keys

install -m 755 kille-bord-deploy /usr/local/bin/kille-bord-deploy
install -d -m 755 -o kille-deploy -g kille-deploy /opt/kille-bord

SUDOERS=/etc/sudoers.d/kille-deploy
printf 'kille-deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart kille-bord\n' > "$SUDOERS.tmp"
chmod 440 "$SUDOERS.tmp"
visudo -cf "$SUDOERS.tmp" > /dev/null
mv "$SUDOERS.tmp" "$SUDOERS"

# 2. Tjänsten. Startar först när main.mjs finns.
install -m 644 kille-bord.service /etc/systemd/system/kille-bord.service
systemctl daemon-reload
systemctl enable kille-bord > /dev/null

# 3. Caddy hör till serverrepot och har vägen /kille* från början. Kontrollera bara att den finns.
if curl -fsS -m 3 "${CADDY_ADMIN:-http://127.0.0.1:2019}/config/" 2> /dev/null | grep -q '127.0.0.1:8787'; then
  echo "Caddy skickar /kille till tjänsten."
else
  echo "Obs: Caddy skickar inte /kille till 127.0.0.1:8787. Lägg ut Caddyfile från serverrepot" >&2
  echo "(caddy/installera.sh där); det här skriptet rör inte Caddy." >&2
fi

echo "Klart. Tjänsten startar vid första utläggningen."
