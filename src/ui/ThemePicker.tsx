import { useEffect } from 'preact/hooks';
import { THEMES, getTheme } from '../themes';
import { Card } from './Card';
import { activeTheme, hasChosenTheme, loadAllFonts, prefersDark, previewTheme, saveTheme, theme } from './themeStore';

/** "Välj kortlek". Valet förhandsvisas direkt; tillbaka utan att spara återställer. */
export function ThemePicker({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    loadAllFonts();
    previewTheme.value = theme.value;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cancel();
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('keydown', onKey);
      previewTheme.value = null;
    };
  }, []);

  const cancel = () => {
    previewTheme.value = null;
    onClose();
  };
  const confirm = () => {
    saveTheme(activeTheme.value);
    onClose();
  };

  const suggestNatt = !hasChosenTheme() && prefersDark();
  const selected = getTheme(activeTheme.value);

  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="lek-rubrik">
      <div class="sida">
        <div class="topprad">
          <button class="btn btn-ikon" onClick={cancel} aria-label="Tillbaka utan att spara">←</button>
          <h2 id="lek-rubrik">Välj kortlek</h2>
        </div>

        {suggestNatt && (
          <p class="info">Din enhet använder mörkt läge. Leken <strong>Natt</strong> passar bra då.</p>
        )}

        <div class="lek-lista">
          {THEMES.map((t) => (
            <button
              key={t.id}
              class="lek-rad"
              aria-pressed={activeTheme.value === t.id}
              onClick={() => (previewTheme.value = t.id)}
            >
              <span class="lek-minikort" aria-hidden="true">
                <Card kind="kille" size="xs" theme={t.id} />
                <Card kind="husar" size="xs" theme={t.id} />
                <Card kind="7" size="xs" theme={t.id} />
              </span>
              <span class="lek-text">
                <strong>{t.name}</strong>
                <span class="dampad liten">{t.description}</span>
              </span>
              <span class="radio" aria-hidden="true" />
            </button>
          ))}
        </div>

        <div class="forhandsvisning">
          <Card kind="kille" size="lg" theme={selected.id} key={selected.id} class="vand" />
          <p class="dampad liten">Valet gäller bara på din skärm. De andra spelarna ser sin egen lek.</p>
        </div>

        <div class="knapprad">
          <button class="btn btn-kontur" onClick={cancel}>Avbryt</button>
          <button class="btn btn-primar" onClick={confirm}>Spara</button>
        </div>
      </div>
    </div>
  );
}
