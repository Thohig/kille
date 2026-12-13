// Under Snabbspel på startsidan: hur många partier som pågår, och partier att titta på.
// Visas bara när bordstjänsten svarar.
import { useEffect, useState } from 'preact/hooks';
import { getGame, type GameId } from '../games';
import { t } from '../i18n';
import type { Listing } from '../net/ws';
import { go } from './router';
import { tableTitle } from './texts';
import { fetchListing, openTableKey } from './server';
import { saveSession } from './storage';

/** Hur ofta listan hämtas medan startsidan är öppen och synlig. */
const POLL_MS = 5000;

/** Hämtar listan nu och sedan var 5:e sekund, men inte när fliken är dold. */
function useListing(): Listing | null {
  const [listing, setListing] = useState<Listing | null>(null);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      clearTimeout(timer);
      if (document.visibilityState === 'visible') {
        const l = await fetchListing();
        if (stopped) return;
        if (l) setListing(l);
      }
      timer = setTimeout(() => void poll(), POLL_MS);
    };
    const onVisible = () => document.visibilityState === 'visible' && void poll();
    void poll();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);
  return listing;
}

/** Till ett bord för att titta: där ger tjänsten namnet, så sidan frågar inte efter något. */
function watch(code: string) {
  saveSession(openTableKey(code), '1');
  go(`bord=${code}`);
}

export function PlayWithOthers({ game }: { game: GameId }) {
  const listing = useListing();
  const running = listing?.antal[game] ?? 0;
  return (
    <>
      {running > 0 && <p class="dampad liten">{t(running === 1 ? '{n} parti i {game} pågår just nu.' : '{n} partier i {game} pågår just nu.', { n: running, game: getGame(game).name })}</p>}
      {listing && listing.pagar.length > 0 && (
        <>
          <h4>{t('Pågår just nu')}</h4>
          <ul class="bordlista">
            {listing.pagar.map((row) => (
              <li key={row.code}>
                <span class="vaxer">
                  <strong>{tableTitle(row.name, row.code)}</strong>
                  <span class="dampad liten"> · {getGame(row.game).name} · {t(row.humans === 1 ? '{players} spelare, {humans} människa' : '{players} spelare, {humans} människor', { players: row.players, humans: row.humans })}</span>
                </span>
                <button class="btn btn-diskret" onClick={() => watch(row.code)} aria-label={t('Titta på {table}, {game}', { table: tableTitle(row.name, row.code), game: getGame(row.game).name })}>{t('Titta')}</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
