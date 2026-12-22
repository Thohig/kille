import { signal } from '@preact/signals';
import type { DeckId } from '../engine/cards';
import { t } from '../i18n';
import { isMobile } from './mobil';
import { load, save } from './storage';
import { showRank } from './themeStore';

// Tips första gången man spelar Kille eller Esskille. Visas tills man stänger dem.

const KEY = 'kille.tips';
const seen = signal<boolean>(load(KEY) === 'sett');

const ORDER: Record<DeckId, () => string> = {
  kille: () => t('Kille är högst och Blare lägst. Siffrorna ligger i mitten, med 12 högst.'),
  gnav: () => t('Gjøk är högst och Narr lägst. Siffrorna ligger i mitten, med 12 högst.'),
  french: () => t('Ess är lägst och kung högst. Färgen spelar ingen roll.'),
};

export function FirstTips({ deck, onTheme }: { deck: DeckId; onTheme: () => void }) {
  if (seen.value) return null;
  // På mobil ett lager över motspelarna och mitten, så att det egna kortet och knapparna står kvar.
  if (isMobile.value) return <div class="tips-lager"><Tips deck={deck} onTheme={onTheme} /></div>;
  return <Tips deck={deck} onTheme={onTheme} />;
}

function Tips({ deck, onTheme }: { deck: DeckId; onTheme: () => void }) {
  const close = () => {
    seen.value = true;
    save(KEY, 'sett');
  };
  return (
    <aside class="info forsta-tips tona-in" aria-label={t('Speltips')}>
      <p>
        <strong>{t('Tips:')}</strong> {t('Den som har lägst kort när korten visas förlorar ett liv. Behåll ett högt kort och byt bort ett lågt.')}{' '}
        {ORDER[deck]()}
      </p>
      {!showRank.value && (
        <p class="liten">
          {t('Under')}{' '}
          <button class="textknapp" onClick={onTheme}>
            {t('Välj kortlek')}
          </button>{' '}
          {t('kan du låta korten visa hur högt de är.')}
        </p>
      )}
      <button class="btn btn-kontur" onClick={close}>
        {t('Uppfattat')}
      </button>
    </aside>
  );
}
