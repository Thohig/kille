import type { GameId } from '../games';

// Etiketter för stickspelens regler. Okända fält visas inte.
const NUMBER_FIELDS: Record<string, { label: string; min: number; max: number; step?: number }> = {
  startingLives: { label: 'Liv per spelare', min: 1, max: 9 },
  startingChips: { label: 'Marker per spelare', min: 5, max: 200, step: 5 },
  ante: { label: 'Insats per giv', min: 1, max: 10 },
  endScore: { label: 'Partiet slutar vid poäng', min: 25, max: 200, step: 25 },
  startCards: { label: 'Kort i första given', min: 1, max: 13 },
};
const BOOL_FIELDS: Record<string, string> = {
  mustHead: 'Måste ta över sticket om man kan (annars får man krypa)',
  passing: 'Ge tre kort före varje giv (vänster, höger, mitt emot, ingen)',
  noEvenBids: 'Det får inte gå jämnt ut (den som bjuder sist får inte göra summan lika med antalet stick)',
  trump: 'Spela med trumf (kortet efter utdelningen vänds)',
};
const SELECT_FIELDS: Record<string, { label: string; options: { value: string; label: string }[] }> = {
  order: {
    label: 'Antal kort per giv',
    options: [
      { value: 'ner', label: 'Ett mindre varje giv, ner till 1' },
      { value: 'nerUpp', label: 'Ner till 1 och upp igen' },
    ],
  },
  loserPaymentsTo: {
    label: 'Förlorarnas betalning går till',
    options: [
      { value: 'winner', label: 'Vinnaren' },
      { value: 'nextPot', label: 'Nästa pott' },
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
        <h3 class="vaxer">Husregler</h3>
      </summary>
      {Object.entries(rules).map(([key, value]) => {
        const num = NUMBER_FIELDS[key];
        if (num && typeof value === 'number') {
          const step = num.step ?? 1;
          return (
            <div class="rad" key={key}>
              <span class="vaxer">{num.label}</span>
              <div class="stegare">
                <button class="btn btn-ikon" disabled={ro || value - step < num.min} onClick={() => onChange?.({ [key]: value - step })} aria-label={`Minska ${num.label.toLowerCase()}`}>−</button>
                <output aria-live="polite">{value}</output>
                <button class="btn btn-ikon" disabled={ro || value + step > num.max} onClick={() => onChange?.({ [key]: value + step })} aria-label={`Öka ${num.label.toLowerCase()}`}>+</button>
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
