import type { GameId } from '../games';
import { t } from '../i18n';

// Etiketter för Hjärters husregler. Okända fält visas inte.
const NUMBER_FIELDS: Record<string, { label: string; min: number; max: number; step?: number }> = {
  endScore: { label: t('Partiet slutar vid poäng'), min: 25, max: 200, step: 25 },
};
const BOOL_FIELDS: Record<string, string> = {
  passing: t('Ge tre kort före varje giv (vänster, höger, mitt emot, ingen)'),
};

interface Props {
  game: GameId;
  rules: Record<string, unknown>;
  onChange?: (rules: Record<string, unknown>) => void;
}

export function TrickRulesEditor({ rules, onChange }: Props) {
  const ro = !onChange;
  return (
    <details class="kort-ruta">
      <summary class="rad" style="cursor:pointer">
        <h3 class="vaxer">{t('Husregler')}</h3>
      </summary>
      {Object.entries(rules).map(([key, value]) => {
        const num = NUMBER_FIELDS[key];
        if (num && typeof value === 'number') {
          const step = num.step ?? 1;
          return (
            <div class="rad" key={key}>
              <span class="vaxer">{num.label}</span>
              <div class="stegare">
                <button class="btn btn-ikon" disabled={ro || value - step < num.min} onClick={() => onChange?.({ [key]: value - step })} aria-label={t('Minska {what}', { what: num.label.toLowerCase() })}>−</button>
                <output aria-live="polite">{value}</output>
                <button class="btn btn-ikon" disabled={ro || value + step > num.max} onClick={() => onChange?.({ [key]: value + step })} aria-label={t('Öka {what}', { what: num.label.toLowerCase() })}>+</button>
              </div>
            </div>
          );
        }
        const bool = BOOL_FIELDS[key];
        if (bool && typeof value === 'boolean') {
          return (
            <label class="kryss" key={key}>
              <input type="checkbox" disabled={ro} checked={value} onChange={(e) => onChange?.({ [key]: (e.target as HTMLInputElement).checked })} />
              <span>{bool}</span>
            </label>
          );
        }
        return null;
      })}
    </details>
  );
}
