import { useEffect } from 'preact/hooks';
import { t } from '../i18n';
import { AVAILABLE_THEMES, getTheme } from '../themes';
import { Card } from './Card';
import { pushPickerEntry } from './router';
import { activeTheme, loadAllFonts, previewRank, previewTheme, rankSetting, saveShowRank, saveTheme, showRank, theme } from './themeStore';

/** "Välj kortlek". Valet förhandsvisas direkt; tillbaka utan att spara återställer. */
export function ThemePicker({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    loadAllFonts();
    previewTheme.value = theme.value;
    previewRank.value = rankSetting.value;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && cancel();
    addEventListener('keydown', onKey);
    // Bakåt stänger rutan. Byter appen sida under den (ett bord blev klart) ligger den kvar.
    const { href } = location;
    let left = false;
    const onPop = () => {
      const back = left || location.href === href;
      left = true;
      if (back) cancel();
    };
    pushPickerEntry();
    addEventListener('popstate', onPop);
    return () => {
      removeEventListener('popstate', onPop);
      if (!left) history.back();
      removeEventListener('keydown', onKey);
      previewTheme.value = null;
      previewRank.value = null;
    };
  }, []);

  const cancel = () => {
    previewTheme.value = null;
    previewRank.value = null;
    onClose();
  };
  const confirm = () => {
    saveShowRank(showRank.value);
    saveTheme(activeTheme.value);
    onClose();
  };

  const selected = getTheme(activeTheme.value);

  return (
    <div class="overlay" role="dialog" aria-modal="true" aria-labelledby="lek-rubrik">
      <div class="sida">
        <div class="topprad">
          <button class="btn btn-ikon" onClick={cancel} aria-label={t('Tillbaka utan att spara')}>←</button>
          <h2 id="lek-rubrik">{t('Välj kortlek')}</h2>
        </div>

        <div class="lek-lista">
          {AVAILABLE_THEMES.map((th) => (
            <button
              key={th.id}
              class="lek-rad"
              aria-pressed={activeTheme.value === th.id}
              onClick={() => (previewTheme.value = th.id)}
            >
              <span class="lek-minikort" aria-hidden="true">
                <Card kind="kille" size="xs" theme={th.id} />
                <Card kind="husar" size="xs" theme={th.id} />
                <Card kind="7" size="xs" theme={th.id} />
              </span>
              <span class="lek-text">
                <strong>{th.name}</strong>
                <span class="dampad liten">{th.description}</span>
              </span>
              <span class="radio" aria-hidden="true" />
            </button>
          ))}
        </div>

        <label class="kryss">
          <input type="checkbox" checked={showRank.value} onChange={(e) => (previewRank.value = (e.target as HTMLInputElement).checked)} />
          <span>{t('Visa hur högt korten är, som "21 av 21", i Kille och Esskille')}</span>
        </label>

        <div class="forhandsvisning">
          <Card kind="kille" size="lg" theme={selected.id} key={selected.id} class="vand" rank={{ value: 21, of: 21 }} />
          <p class="dampad liten">{t('Valet gäller bara på din skärm. De andra spelarna ser sin egen lek.')}</p>
        </div>

        <div class="knapprad">
          <button class="btn btn-kontur" onClick={cancel}>{t('Avbryt')}</button>
          <button class="btn btn-primar" onClick={confirm}>{t('Spara')}</button>
        </div>
      </div>
    </div>
  );
}
