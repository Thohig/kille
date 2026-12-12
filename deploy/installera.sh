#!/bin/sh
# Ställer in servern för bordstjänsten. Körs en gång som root, och går att köra igen.
#
#   sh installera.sh "<publik nyckel för utläggningen>"
#
# Filerna kille-bord.service, kille.caddy och kille-bord-deploy ska ligga i samma mapp som
# skriptet. Reläet för Midsommarnattens tjuv och resten av Caddyfile lämnas orörda; bara en
# import-rad läggs till i webbplatsblocket. Själva tjänsten (main.mjs) kommer med första
# utläggningen från GitHub Actions.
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

# 3. Caddy: /kille* till tjänsten, i samma webbplatsblock som reläet.
install -m 644 kille.caddy /etc/caddy/kille.caddy
CF=/etc/caddy/Caddyfile
if ! grep -q 'import /etc/caddy/kille.caddy' "$CF"; then
  cp "$CF" "$CF.fore-kille"
  # Första webbplatsblocket med ett namn (inte http://).
  awk 'done != 1 && /^[^#[:space:]][^[:space:]]* \{$/ && $0 !~ /^http:/ { print; print "\timport /etc/caddy/kille.caddy"; done = 1; next } { print }' "$CF.fore-kille" > "$CF"
  if ! grep -q 'import /etc/caddy/kille.caddy' "$CF" || ! caddy validate --config "$CF" --adapter caddyfile > /dev/null 2>&1; then
    cp "$CF.fore-kille" "$CF"
    echo "Kunde inte lägga till Kille i Caddyfile; den är återställd." >&2
    exit 1
  fi
fi
caddy validate --config "$CF" --adapter caddyfile > /dev/null 2>&1

# Redan inläst? Då behövs ingen omladdning.
if curl -fsS -m 3 "${CADDY_ADMIN:-http://127.0.0.1:2019}/config/" 2> /dev/null | grep -q '127.0.0.1:8787'; then
  echo "Caddy skickar redan /kille till tjänsten."
  echo "Klart. Tjänsten startar vid första utläggningen."
  exit 0
fi

# En omladdning stänger pågående WebSocket-förbindelser genom Caddy, även reläets webbspelare
# (Macarna går direkt till 8661 och märker inget). Vänta därför tills ingen spelar, som reläets
# egen uppdatering gör. Svarar reläet inte alls spelar ingen heller.
RELA="${RELA_HALSA:-http://127.0.0.1:8660/health}"
MAX_MIN="${KILLE_VANTA_MIN:-120}"
SLUT=$(( $(date +%s) + MAX_MIN * 60 ))
while :; do
  SVAR=$(curl -fsS -m 3 "$RELA" 2> /dev/null || true)
  if [ -z "$SVAR" ] || printf '%s' "$SVAR" | grep -q '"connections":0[,}]'; then break; fi
  if [ "$(date +%s)" -ge "$SLUT" ]; then
    echo "Någon spelar fortfarande på reläet efter $MAX_MIN minuter. Caddy är inte omladdad;" >&2
    echo "kör skriptet igen senare. (Caddyfile är redan ändrad och kontrollerad.)" >&2
    exit 2
  fi
  echo "Någon spelar på reläet; väntar…"
  sleep "${KILLE_VANTA_SEK:-30}"
done
systemctl reload caddy

echo "Klart. Tjänsten startar vid första utläggningen."
