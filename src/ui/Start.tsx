import { useEffect, useState } from 'preact/hooks';
import { PERSONALITY_KEYS } from '../bots/bot';
import { GAMES, getGame, type GameId } from '../games';
import { QUICK_SIZE } from '../net/host';
import { quickPlay } from '../net/ws';
import { Card } from './Card';
import { go, showThemePicker } from './router';
import { BORD_URL, checkServer, openTableKey, serverState, tableTokenKey } from './server';
import { startLocalGame } from './session';
import { load, loadName, save, saveSession } from './storage';

// Partier att titta på laddas för sig, och bara när det finns en bordstjänst.
type OthersModule = typeof import('./Andra');
let othersModule: OthersModule | null = null;

function Others({ game }: { game: GameId }) {
  const [mod, setMod] = useState(othersModule);
  useEffect(() => {
    if (!mod && BORD_URL) void import('./Andra').then((m) => setMod((othersModule = m)));
  }, []);
  return mod ? <mod.PlayWithOthers game={game} /> : null;
}

const QUICK_GAME_KEY = 'kille.snabbspel';

function loadQuickGame(): GameId {
  const g = load(QUICK_GAME_KEY);
  return GAMES.some((x) => x.id === g) ? (g as GameId) : 'enkortskille';
}

/** Reserven när servern inte nås: samma sorts parti som vid ett snabbbord, men mot botar i fliken. */
function startBotGame(game: GameId) {
  const size = Math.min(QUICK_SIZE[game], getGame(game).maxPlayers);
  startLocalGame({
    game,
    humans: [loadName().trim() || 'Du'],
    bots: Array.from({ length: size - 1 }, (_, i) => PERSONALITY_KEYS[i % PERSONALITY_KEYS.length]),
    rules: getGame(game).withDefaults() as Record<string, unknown>,
    settings: { turnSeconds: 30 },
  });
  go('spel');
}

export function Start() {
  const [game, setGame] = useState<GameId>(loadQuickGame);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => void checkServer(), []);
  const state = serverState.value;
  const offline = !BORD_URL || state === 'nej' || state === 'full';

  const quick = async () => {
    setBusy(true);
    setError(null);
    save(QUICK_GAME_KEY, game);
    await checkServer();
    if (serverState.value !== 'ja') return startBotGame(game);
    try {
      const { code, token } = await quickPlay(BORD_URL!, game);
      saveSession(tableTokenKey(code), token);
      save(tableTokenKey(code), token);
      // Vid ett snabbbord ger tjänsten namnet, så sidan frågar inte efter något.
      saveSession(openTableKey(code), '1');
      go(`bord=${code}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Snabbspelet gick inte att starta.';
      // Blev servern full eller slutade svara sedan sidan frågade spelar man mot botar, som när det syns i förväg.
      const fallback = message.startsWith('Servern är full') ? 'full' : message.startsWith('Servern svarar inte') ? 'nej' : null;
      if (fallback) {
        serverState.value = fallback;
        return startBotGame(game);
      }
      setError(message);
      setBusy(false);
    }
  };

  return (
    <div class="sida">
      <header class="start-hero">
        <div class="start-kort" aria-hidden="true">
          <Card kind="gok" size="md" />
          <Card kind="kille" size="md" />
          <Card kind="7" size="md" />
        </div>
        <h1>Kille</h1>
        <p class="dampad">Enkortskille, Gnav, Femkortskille, Krypkille, Hjärter och Plump – med andra eller mot botar.</p>
      </header>

      <section class="kort-ruta andra" aria-labelledby="snabbspel-rubrik">
        <h3 id="snabbspel-rubrik">Snabbspel</h3>
        <div class="snabbspel">
          <label class="falt">
            <span>Spel</span>
            <select value={game} onChange={(e) => setGame((e.target as HTMLSelectElement).value as GameId)}>
              {GAMES.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </label>
          <button class="btn btn-primar" disabled={busy} onClick={() => void quick()}>{busy ? 'Letar bord…' : 'Spela'}</button>
        </div>
        <p class="dampad liten">
          {offline
            ? state === 'full'
              ? 'Servern är full just nu, så du spelar mot botar här på enheten.'
              : BORD_URL
              ? 'Servern nås inte just nu, så du spelar mot botar här på enheten.'
              : 'Du spelar mot botar här på enheten.'
            : 'Du hamnar vid ett bord med andra som väntar. Efter 20 sekunder fyller botar de tomma platserna.'}
        </p>
        {error && <p class="fel" role="alert">{error}</p>}
        {state === 'ja' && <Others game={game} />}
      </section>

      <section class="kort-ruta" aria-labelledby="patiens-rubrik">
        <h3 id="patiens-rubrik">Patiens</h3>
        <div class="knapprad">
          <button class="btn btn-diskret" onClick={() => go('harpan')}>Harpan</button>
          <button class="btn btn-diskret" onClick={() => go('spindelharpan')}>Spindelharpan</button>
          <button class="btn btn-diskret" onClick={() => go('pyramiden')}>Pyramiden</button>
        </div>
        <p class="dampad liten">Patienser för en spelare med vanlig kortlek.</p>
      </section>

      <nav class="knappar" aria-label="Mer">
        <button class="btn btn-diskret" onClick={() => go('kortleken')}>Korten förklarade</button>
        <button class="btn btn-diskret" onClick={() => (showThemePicker.value = true)}>Välj kortlek</button>
      </nav>
    </div>
  );
}
