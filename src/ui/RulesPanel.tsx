import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { GameId } from '../games';
import { getGame } from '../games';
import { GENERAL_TERMS, rulesDoc } from './rulesText';
import { load, save } from './storage';

const KEY = 'kille.regelpanel';
const WIDE = '(min-width: 960px)';

function initial(): boolean {
  const saved = load(KEY);
  if (saved === 'visa') return true;
  if (saved === 'dolj') return false;
  // Första gången: visa på bred skärm, dölj på mobil där panelen täcker spelet.
  return typeof matchMedia !== 'undefined' && matchMedia(WIDE).matches;
}

export const rulesOpen = signal(initial());

export function setRulesOpen(open: boolean): void {
  rulesOpen.value = open;
  save(KEY, open ? 'visa' : 'dolj');
}

/** Knapp i spelets topprad. */
export function RulesToggle() {
  const open = rulesOpen.value;
  return (
    <button
      class={`btn btn-ikon regel-knapp ${open ? 'aktiv' : ''}`}
      onClick={() => setRulesOpen(!open)}
      aria-expanded={open}
      aria-controls="regelpanel"
      aria-label={open ? 'Dölj reglerna' : 'Visa reglerna'}
      title={open ? 'Dölj reglerna' : 'Visa reglerna'}
    >
      ?
    </button>
  );
}

function Item({ text }: { text: string }) {
  const i = text.indexOf(': ');
  if (i > 0 && i < 40) {
    return (
      <li>
        <strong>{text.slice(0, i)}:</strong> {text.slice(i + 2)}
      </li>
    );
  }
  return <li>{text}</li>;
}

/** Regler med förklaringar. Till höger om spelet på bred skärm, som en utfällbar panel på mobil. */
export function RulesPanel({ game, rules }: { game: GameId; rules: unknown }) {
  const open = rulesOpen.value;
  const closeRef = useRef<HTMLButtonElement>(null);
  const doc = rulesDoc(game, rules);
  const trick = game === 'femkortskille' || game === 'krypkille' || game === 'hjarter' || game === 'plump';
  const terms = GENERAL_TERMS.filter((t) => !(trick && t.startsWith('Granne')));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !matchMedia(WIDE).matches) setRulesOpen(false);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;
  return (
    <>
      <div class="regel-bakgrund" onClick={() => setRulesOpen(false)} aria-hidden="true" />
      <aside id="regelpanel" class="regelpanel tona-in" aria-label={`Regler för ${getGame(game).name}`}>
        <div class="regel-huvud">
          <h2>{getGame(game).name}</h2>
          <button ref={closeRef} class="btn btn-ikon" onClick={() => setRulesOpen(false)} aria-label="Dölj reglerna">
            ✕
          </button>
        </div>
        <p class="regel-intro">{doc.intro}</p>
        {doc.sections.map((s) => {
          const List = s.ordered ? 'ol' : 'ul';
          return (
            <section key={s.title}>
              <h3>{s.title}</h3>
              <List>
                {s.items.map((t) => (
                  <Item key={t} text={t} />
                ))}
              </List>
            </section>
          );
        })}
        <section>
          <h3>Kortens rang</h3>
          <p class="dampad liten">Högst till vänster, lägst till höger. Det finns två av varje.</p>
          <ol class="rang-lista">
            {doc.ranking.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
        </section>
        <section>
          <h3>Ord i spelet</h3>
          <ul>
            {terms.map((t) => (
              <Item key={t} text={t} />
            ))}
          </ul>
        </section>
      </aside>
    </>
  );
}
