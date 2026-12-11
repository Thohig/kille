import { useState } from 'preact/hooks';
import { PERSONALITIES, PERSONALITY_KEYS, type Personality } from '../bots/bot';
import { MAX_PLAYERS } from '../engine/game';
import { withDefaults, type Rules } from '../engine/rules';
import { RulesEditor } from './RulesEditor';
import { go } from './router';
import { startLocalGame } from './session';
import { loadName, saveName } from './storage';

const RULES_KEY = 'kille.regler';

export function loadRules(): Rules {
  try {
    return withDefaults(JSON.parse(localStorage.getItem(RULES_KEY) ?? 'null') ?? undefined);
  } catch {
    return withDefaults();
  }
}
export function saveRules(rules: Rules): void {
  try {
    localStorage.setItem(RULES_KEY, JSON.stringify(rules));
  } catch {
    /* ignoreras */
  }
}

/** Inställningar för spel mot botar ("botar") eller på samma enhet ("samma-enhet"). */
export function Setup({ mode }: { mode: 'botar' | 'samma-enhet' }) {
  const solo = mode === 'botar';
  const [names, setNames] = useState<string[]>(() => (solo ? [loadName()] : [loadName() || 'Spelare 1', 'Spelare 2']));
  const [bots, setBots] = useState<Personality[]>(solo ? ['forsiktig', 'slumpartad', 'berakande'] : []);
  const [rules, setRules] = useState<Rules>(loadRules);

  const total = names.length + bots.length;
  const canStart = total >= 2 && total <= MAX_PLAYERS && (solo || names.every((n) => n.trim()));

  const start = () => {
    if (names[0].trim()) saveName(names[0]);
    saveRules(rules);
    startLocalGame({ humans: names.map((n) => n.trim() || 'Du'), bots, rules });
    go('spel');
  };

  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label="Tillbaka">←</button>
        <h2>{solo ? 'Spela mot botar' : 'Spela på samma enhet'}</h2>
      </div>

      <section class="kort-ruta">
        <h3>{solo ? 'Ditt namn' : 'Spelare'}</h3>
        {names.map((n, i) => (
          <div class="rad" key={i}>
            <input
              type="text"
              class="vaxer"
              value={n}
              maxLength={20}
              placeholder={solo ? 'Ditt namn' : `Spelare ${i + 1}`}
              aria-label={`Namn på spelare ${i + 1}`}
              onInput={(e) => setNames(names.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)))}
            />
            {!solo && names.length > 2 && (
              <button class="btn btn-ikon" aria-label={`Ta bort ${n}`} onClick={() => setNames(names.filter((_, j) => j !== i))}>✕</button>
            )}
          </div>
        ))}
        {!solo && (
          <button class="btn btn-diskret" disabled={total >= MAX_PLAYERS} onClick={() => setNames([...names, `Spelare ${names.length + 1}`])}>
            + Lägg till spelare
          </button>
        )}
      </section>

      <section class="kort-ruta">
        <h3>Botar</h3>
        {bots.length === 0 && <p class="dampad liten">Inga botar.</p>}
        {bots.map((p, i) => (
          <div class="rad" key={i}>
            <span class="vaxer">Bot {i + 1}</span>
            <select style="width:auto" value={p} aria-label={`Personlighet för bot ${i + 1}`} onChange={(e) => setBots(bots.map((x, j) => (j === i ? ((e.target as HTMLSelectElement).value as Personality) : x)))}>
              {PERSONALITY_KEYS.map((k) => (
                <option value={k} key={k}>{PERSONALITIES[k].label}</option>
              ))}
            </select>
            <button class="btn btn-ikon" aria-label={`Ta bort bot ${i + 1}`} onClick={() => setBots(bots.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button class="btn btn-diskret" disabled={total >= MAX_PLAYERS} onClick={() => setBots([...bots, PERSONALITY_KEYS[bots.length % 3]])}>
          + Lägg till bot
        </button>
      </section>

      <RulesEditor rules={rules} onChange={(r) => setRules(withDefaults({ ...rules, ...r }))} />

      <button class="btn btn-primar btn-bred" disabled={!canStart} onClick={start}>
        Starta ({total} spelare)
      </button>
    </div>
  );
}
