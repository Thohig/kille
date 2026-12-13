import type { GameId } from '../games';
import { t } from '../i18n';

// Etiketter för stickspelens regler. Okända fält visas inte.
const NUMBER_FIELDS: Record<string, { label: string; min: number; max: number; step?: number }> = {
  startingLives: { label: t('Liv per spelare'), min: 1, max: 9 },
  startingChips: { label: t('Marker per spelare'), min: 5, max: 200, step: 5 },
  ante: { label: t('Insats per giv'), min: 1, max: 10 },
  endScore: { label: t('Partiet slutar vid poäng'), min: 25, max: 200, step: 25 },
  startCards: { label: t('Kort i första given'), min: 1, max: 13 },
  handSize: { label: t('Kort per spelare'), min: 3, max: 10 },
  maxDraws: { label: t('Kort man får dra per tur'), min: 1, max: 10 },
  targetScore: { label: t('Partiet slutar vid poäng'), min: 12, max: 200, step: 4 },
  minFaan: { label: t('Minsta antal faan för vinst'), min: 0, max: 8 },
  rounds: { label: t('Antal varv (fyra givar var)'), min: 1, max: 4 },
};
const BOOL_FIELDS: Record<string, string> = {
  mustHead: t('Måste ta över sticket om man kan (annars får man krypa)'),
  passing: t('Ge tre kort före varje giv (vänster, höger, mitt emot, ingen)'),
  noEvenBids: t('Det får inte gå jämnt ut (den som bjuder sist får inte göra summan lika med antalet stick)'),
  trump: t('Spela med trumf (kortet efter utdelningen vänds)'),
  chicago: t('Chicago: den som ropar och tar alla fem stick får 15 poäng (annars −15)'),
  lockAt46: t('Den som har 46 poäng eller mer får inte byta kort'),
  flowers: t('Blommor och årstider (144 brickor)'),
};
const SELECT_FIELDS: Record<string, { label: string; options: { value: string; label: string }[] }> = {
  order: {
    label: t('Antal kort per giv'),
    options: [
      { value: 'ner', label: t('Ett mindre varje giv, ner till 1') },
      { value: 'nerUpp', label: t('Ner till 1 och upp igen') },
    ],
  },
  loserPaymentsTo: {
    label: t('Förlorarnas betalning går till'),
    options: [
      { value: 'winner', label: t('Vinnaren') },
      { value: 'nextPot', label: t('Nästa pott') },
    ],
  },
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
        const sel = SELECT_FIELDS[key];
        if (sel && typeof value === 'string') {
          return (
            <label class="falt" key={key}>
              <span>{sel.label}</span>
              <select disabled={ro} value={value} onChange={(e) => onChange?.({ [key]: (e.target as HTMLSelectElement).value })}>
                {sel.options.map((o) => (
                  <option value={o.value} key={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
          );
        }
        return null;
      })}
    </details>
  );
}
