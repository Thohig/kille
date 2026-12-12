// "Spela med andra" på startsidan: snabbspel, öppna bord och partier att titta på.
// Visas bara när bordstjänsten svarar; annars ser startsidan ut som förut.
import { useEffect, useState } from 'preact/hooks';
import { GAMES, getGame, type GameId } from '../games';
import { quickPlay, type Listing } from '../net/ws';
import { go } from './router';
import { BORD_URL, checkServer, fetchListing, openTableKey, serverState, tableTokenKey } from './server';
import { load, save, saveSession } from './storage';

const QUICK_GAME_KEY = 'kille.snabbspel';
/** Hur ofta listan hämtas medan startsidan är öppen och synlig. */
const POLL_MS = 5000;

function loadQuickGame(): GameId {
  const g = load(QUICK_GAME_KEY);
  return GAMES.some((x) => x.id === g) ? (g as GameId) : 'enkortskille';
}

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

/** Till ett öppet bord: där ger tjänsten namnet, så sidan frågar inte efter något. */
function toOpenTable(code: string) {
  saveSession(openTableKey(code), '1');
  go(`bord=${code}`);
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function PlayWithOthers() {
  useEffect(() => void checkServer(), []);
  if (!BORD_URL || serverState.value !== 'ja') return null;
  return <PlayWithOthersInner />;
}

function PlayWithOthersInner() {
  const listing = useListing();
  const [game, setGame] = useState<GameId>(loadQuickGame());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const quick = async () => {
    setBusy(true);
    setError(null);
    save(QUICK_GAME_KEY, game);
    try {
      const { code, token } = await quickPlay(BORD_URL!, game);
      saveSession(tableTokenKey(code), token);
      save(tableTokenKey(code), token);
      toOpenTable(code);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Snabbspelet gick inte att starta.');
      setBusy(false);
    }
  };

  const running = listing?.antal[game] ?? 0;
  return (
    <section class="kort-ruta andra" aria-labelledby="andra-rubrik">
      <h3 id="andra-rubrik">Spela med andra</h3>

      <div class="snabbspel">
        <label class="falt">
          <span>Spel</span>
          <select value={game} onChange={(e) => setGame((e.target as HTMLSelectElement).value as GameId)}>
            {GAMES.map((g) => (
              <option key={g.id} value={g.id}>{g.name}</option>
            ))}
          </select>
        </label>
        <button class="btn btn-primar" disabled={busy} onClick={() => void quick()}>{busy ? 'Letar bord…' : 'Snabbspel'}</button>
      </div>
      <p class="dampad liten">
        Du hamnar vid ett bord med andra som väntar. Efter 20 sekunder fyller botar de tomma platserna.
        {running > 0 && ` ${plural(running, 'parti', 'partier')} i ${getGame(game).name} pågår just nu.`}
      </p>
      {error && <p class="fel" role="alert">{error}</p>}

      <h4>Öppna bord</h4>
      {!listing ? (
        <p class="dampad liten">Hämtar…</p>
      ) : listing.lobby.length === 0 ? (
        <p class="dampad liten">Inga öppna bord just nu. Tryck på Snabbspel eller skapa ett öppet bord.</p>
      ) : (
        <ul class="bordlista">
          {listing.lobby.map((t) => (
            <li key={t.code}>
              <span class="vaxer">
                <strong>{getGame(t.game).name}</strong>
                <span class="dampad liten">
                  {' '}· {t.players}/{t.max} spelare · {t.turnSeconds ? `${t.turnSeconds} s per drag` : 'ingen timer'}
                </span>
                {t.quick && <span class="etikett etikett-bot">Snabbspel</span>}
                {t.customRules && <span class="etikett etikett-bot">Egna regler</span>}
              </span>
              <button class="btn btn-kontur" onClick={() => toOpenTable(t.code)} aria-label={`Sätt dig vid bordet ${t.code}, ${getGame(t.game).name}`}>Sätt dig</button>
            </li>
          ))}
        </ul>
      )}

      {listing && listing.pagar.length > 0 && (
        <>
          <h4>Pågår just nu</h4>
          <ul class="bordlista">
            {listing.pagar.map((t) => (
              <li key={t.code}>
                <span class="vaxer">
                  <strong>{getGame(t.game).name}</strong>
                  <span class="dampad liten"> · {plural(t.players, 'spelare', 'spelare')}, {plural(t.humans, 'människa', 'människor')}</span>
                </span>
                <button class="btn btn-diskret" onClick={() => toOpenTable(t.code)} aria-label={`Titta på bordet ${t.code}, ${getGame(t.game).name}`}>Titta</button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
