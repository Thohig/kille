import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';
import type { GameId } from '../games';
import { getGame, isOneCardGame } from '../games';
import { t } from '../i18n';
import { GENERAL_TERMS, NEIGHBOUR_TERM, rulesDoc } from './rulesText';
import { load, save } from './storage';

const KEY = 'kille.regelpanel';
/** Panelen ligger bredvid spelet. Samma gräns som i styles.css; annars fälls den ut över spelet. */
const WIDE = '(min-width: 960px) and (min-height: 500.02px)';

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
      aria-label={open ? t('Dölj reglerna') : t('Visa reglerna')}
      title={open ? t('Dölj reglerna') : t('Visa reglerna')}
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
  const kille = isOneCardGame(game);
  const terms = GENERAL_TERMS.filter((term) => kille || term !== NEIGHBOUR_TERM);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !matchMedia(WIDE).matches) setRulesOpen(false);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open]);

  // Över spelet: fokus till ✕ när panelen öppnas, och tillbaka dit det var när den stängs.
  useEffect(() => {
    if (!open || matchMedia(WIDE).matches) return;
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => before?.focus?.();
  }, [open]);

  if (!open) return null;
  return (
    <>
      <div class="regel-bakgrund" onClick={() => setRulesOpen(false)} aria-hidden="true" />
      <aside id="regelpanel" class="regelpanel tona-in" aria-label={t('Regler för {game}', { game: getGame(game).name })}>
        <div class="regel-huvud">
          <h2>{getGame(game).name}</h2>
          <button ref={closeRef} class="btn btn-ikon" onClick={() => setRulesOpen(false)} aria-label={t('Dölj reglerna')}>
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
                {s.items.map((item) => (
                  <Item key={item} text={item} />
                ))}
              </List>
            </section>
          );
        })}
        {doc.ranking.length > 0 && <section>
          <h3>{t('Kortens rang')}</h3>
          <p class="dampad liten">{game === 'enkortskille' ? t('Högst till vänster, lägst till höger. Det finns två av varje.') : t('Högst till vänster, lägst till höger.')}</p>
          <ol class="rang-lista">
            {doc.ranking.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ol>
        </section>}
        <section>
          <h3>{t('Ord i spelet')}</h3>
          <ul>
            {terms.map((term) => (
              <Item key={term} text={term} />
            ))}
          </ul>
        </section>
      </aside>
    </>
  );
}
