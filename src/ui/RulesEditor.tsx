import { DECKS, type CardKind } from '../engine/cards';
import type { Rules, SwapReaction } from '../engine/rules';
import { t } from '../i18n';

const REACTIONS: { value: SwapReaction | ''; label: string }[] = [
  { value: '', label: t('Byte går igenom') },
  { value: 'refuse', label: t('Vägrar byte') },
  { value: 'stop', label: t('Stopp – korten visas') },
  { value: 'skip', label: t('Förbi – nästa spelare') },
  { value: 'penalty', label: t('Hugg – frågaren förlorar liv') },
  { value: 'undo', label: t('Mjau – byten går tillbaka, frågaren förlorar liv') },
];

interface Props {
  rules: Rules;
  onChange?: (rules: Partial<Rules>) => void;
}

/** Husregler. Utan onChange visas de bara (för klienter i ett rum). */
export function RulesEditor({ rules, onChange }: Props) {
  const ro = !onChange;
  const figureKinds = DECKS[rules.deck].filter((k) => k.figure).slice().reverse();
  const setReaction = (kind: CardKind, value: string) => {
    const next = { ...rules.swapReactions };
    if (value) next[kind] = value as SwapReaction;
    else delete next[kind];
    onChange?.({ swapReactions: next });
  };

  return (
    <details class="kort-ruta">
      <summary class="rad" style="cursor:pointer">
        <h3 class="vaxer">{t('Husregler')}</h3>
      </summary>

      <div class="rad">
        <span class="vaxer">{t('Liv per spelare')}</span>
        <div class="stegare">
          <button class="btn btn-ikon" disabled={ro || rules.startingLives <= 1} onClick={() => onChange?.({ startingLives: rules.startingLives - 1 })} aria-label={t('Färre liv')}>−</button>
          <output aria-live="polite">{rules.startingLives}</output>
          <button class="btn btn-ikon" disabled={ro || rules.startingLives >= 9} onClick={() => onChange?.({ startingLives: rules.startingLives + 1 })} aria-label={t('Fler liv')}>+</button>
        </div>
      </div>

      <label class="falt">
        <span>{t('Lika lägsta kort')}</span>
        <select disabled={ro} value={rules.tieRule} onChange={(e) => onChange?.({ tieRule: (e.target as HTMLSelectElement).value as Rules['tieRule'] })}>
          <option value="allLose">{t('Alla med lägsta kortet förlorar ett liv')}</option>
          <option value="noneLose">{t('Ingen förlorar ett liv')}</option>
        </select>
      </label>

      <label class="kryss">
        <input type="checkbox" disabled={ro} checked={rules.swapWithEliminated} onChange={(e) => onChange?.({ swapWithEliminated: (e.target as HTMLInputElement).checked })} />
        <span>{t('Utslagna får kort och kan bytas med')}</span>
      </label>

      <p class="dampad liten">{t('När någon vill byta med en spelare som har kortet:')}</p>
      {figureKinds.map((k) => (
        <label class="rad" key={k.key}>
          <span class="vaxer">{k.name}</span>
          <select style="width:auto;max-width:62%" disabled={ro} value={rules.swapReactions[k.key as CardKind] ?? ''} onChange={(e) => setReaction(k.key as CardKind, (e.target as HTMLSelectElement).value)}>
            {REACTIONS.map((r) => (
              <option value={r.value} key={r.value}>{r.label}</option>
            ))}
          </select>
        </label>
      ))}
    </details>
  );
}
