import { playerRange } from './texts';
import { useState } from 'preact/hooks';
import { PERSONALITIES, PERSONALITY_KEYS, type Personality } from '../bots/bot';
import { canCreateGame, GAMES, getGame, type GameId } from '../games';
import { pick, t } from '../i18n';
import { TimerSelect } from './Extras';
import { GamePicker } from './GamePicker';
import { RulesFor } from './RulesFor';
import { GAMES_PARKED, go } from './router';
import { startLocalGame } from './session';
import { load, loadName, save, saveName } from './storage';

const rulesKey = (game: GameId) => `kille.regler.${game}`;
const GAME_KEY = 'kille.spel';

export function loadGameChoice(): GameId {
  const g = load(GAME_KEY);
  // Ett parkerat spel som valdes förut går inte att starta nytt i det byggda spelet.
  return canCreateGame(g, !GAMES_PARKED) ? g : 'enkortskille';
}
export function saveGameChoice(game: GameId): void {
  save(GAME_KEY, game);
}

export function loadRules(game: GameId): Record<string, unknown> {
  const defaults = getGame(game).withDefaults() as Record<string, unknown>;
  try {
    const saved = getGame(game).withDefaults(JSON.parse(load(rulesKey(game)) ?? 'null') ?? undefined) as Record<string, unknown>;
    // Bara nycklar som spelet känner till, så att värden inte avvisar äldre sparade regler.
    return Object.fromEntries(Object.keys(defaults).map((k) => [k, saved[k]]));
  } catch {
    return defaults;
  }
}
export function saveRules(game: GameId, rules: unknown): void {
  save(rulesKey(game), JSON.stringify(rules));
}

/** Inställningar för spel mot botar ("botar") eller på samma enhet ("samma-enhet"). */
export function Setup({ mode }: { mode: 'botar' | 'samma-enhet' }) {
  const solo = mode === 'botar';
  const [game, setGame] = useState<GameId>(loadGameChoice);
  const def = getGame(game);
  const [names, setNames] = useState<string[]>(() => (solo ? [loadName()] : [loadName() || pick('Spelare 1', 'Player 1'), pick('Spelare 2', 'Player 2')]));
  const [bots, setBots] = useState<Personality[]>(solo ? ['forsiktig', 'slumpartad', 'berakande'] : []);
  const [rules, setRules] = useState<Record<string, unknown>>(() => loadRules(game));
  const [turnSeconds, setTurnSeconds] = useState(0);

  const total = names.length + bots.length;
  const canStart = total >= def.minPlayers && total <= def.maxPlayers && (solo || names.every((n) => n.trim()));

  const pickGame = (g: GameId) => {
    setGame(g);
    setRules(loadRules(g));
    // Fyll på med botar om spelet kräver fler spelare.
    const need = getGame(g).minPlayers - names.length;
    if (bots.length < need) setBots([...bots, ...PERSONALITY_KEYS.slice(0, need - bots.length)]);
  };

  const start = () => {
    // Förifyllda 'Spelare 1', 'Spelare 2' … är bara etiketter, inte spelarens namn.
    const first = names[0].trim();
    if (first && (solo || !/^(Spelare|Player) \d+$/.test(first))) saveName(names[0]);
    saveRules(game, rules);
    saveGameChoice(game);
    startLocalGame({
      game,
      humans: names.map((n) => n.trim() || t('Du')),
      bots,
      rules,
      settings: { turnSeconds: solo ? turnSeconds : 0 },
    });
    go('spel');
  };

  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label={t('Tillbaka')}>←</button>
        <h2>{solo ? t('Spela mot botar') : t('Spela på samma enhet')}</h2>
      </div>

      <GamePicker value={game} onChange={pickGame} />

      <section class="kort-ruta">
        <h3>{solo ? t('Ditt namn') : pick('Spelare', 'Players')}</h3>
        {names.map((n, i) => (
          <div class="rad" key={i}>
            <input
              type="text"
              class="vaxer"
              value={n}
              maxLength={20}
              placeholder={solo ? t('Ditt namn') : pick(`Spelare ${i + 1}`, `Player ${i + 1}`)}
              aria-label={t('Namn på spelare {n}', { n: i + 1 })}
              onInput={(e) => setNames(names.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)))}
            />
            {!solo && names.length > 2 && (
              <button class="btn btn-ikon" aria-label={t('Ta bort {name}', { name: n })} onClick={() => setNames(names.filter((_, j) => j !== i))}>✕</button>
            )}
          </div>
        ))}
        {!solo && (
          <button class="btn btn-diskret" disabled={total >= def.maxPlayers} onClick={() => setNames([...names, pick(`Spelare ${names.length + 1}`, `Player ${names.length + 1}`)])}>
            {t('+ Lägg till spelare')}
          </button>
        )}
      </section>

      <section class="kort-ruta">
        <h3>{t('Botar')}</h3>
        {bots.length === 0 && <p class="dampad liten">{t('Inga botar.')}</p>}
        {bots.map((p, i) => (
          <div class="rad" key={i}>
            <span class="vaxer">Bot {i + 1}</span>
            <select style="width:auto" value={p} aria-label={t('Personlighet för bot {n}', { n: i + 1 })} onChange={(e) => setBots(bots.map((x, j) => (j === i ? ((e.target as HTMLSelectElement).value as Personality) : x)))}>
              {PERSONALITY_KEYS.map((k) => (
                <option value={k} key={k}>{PERSONALITIES[k].label}</option>
              ))}
            </select>
            <button class="btn btn-ikon" aria-label={t('Ta bort bot {n}', { n: i + 1 })} onClick={() => setBots(bots.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button class="btn btn-diskret" disabled={total >= def.maxPlayers} onClick={() => setBots([...bots, PERSONALITY_KEYS[bots.length % 3]])}>
          {t('+ Lägg till bot')}
        </button>
        <p class="dampad liten">{t('{game} spelas av {players}.', { game: def.name, players: playerRange(def) })}</p>
      </section>

      {solo && (
        <section class="kort-ruta">
          <TimerSelect value={turnSeconds} onChange={setTurnSeconds} />
        </section>
      )}

      <RulesFor game={game} rules={rules} onChange={(r) => setRules(def.withDefaults({ ...rules, ...r }))} />

      <button class="btn btn-primar btn-bred" disabled={!canStart} onClick={start}>
        {t('Starta {game} ({n} spelare)', { game: def.name, n: total })}
      </button>
    </div>
  );
}

export { GAMES };
