import { useState } from 'preact/hooks';
import { t } from '../i18n';
import { Card } from './Card';
import { getTheme } from '../themes';
import { activeTheme } from './themeStore';
import { deckEntries, essDeckEntries, ESS_INTRO, FRENCH_INTRO, frenchDeckEntries } from './deckText';
import { go, showThemePicker } from './router';

/** Sidan Kortleken: alla kort från högst till lägst, med förklaringar för de spel som går att välja. */
type Tab = 'kille' | 'ess' | 'hjarter';

const INTRO: Record<Tab, () => string> = {
  kille: () => t('Leken har 42 kort: 21 sorter, två av varje. Här står de från högst till lägst, med vad varje kort gör i spelen.'),
  ess: () => ESS_INTRO,
  hjarter: () => FRENCH_INTRO,
};

/** Bara första bokstaven, så att egennamn längre in behåller sin ("The May wreath"). */
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function Deck() {
  const [deck, setDeck] = useState<Tab>('kille');
  const theme = getTheme(activeTheme.value);
  const entries = deck === 'hjarter' ? frenchDeckEntries() : deck === 'ess' ? essDeckEntries() : deckEntries('kille');
  return (
    <div class="sida sida-bred">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label={t('Tillbaka')}>←</button>
        <h2>{t('Kortleken')}</h2>
        <button class="btn btn-ikon" onClick={() => (showThemePicker.value = true)} aria-label={t('Välj kortlek')}>⚙︎</button>
      </div>

      <p class="dampad">{INTRO[deck]()}</p>

      <div class="flikar" role="group" aria-label={t('Vilken lek')}>
        <button class="flik" aria-pressed={deck === 'kille'} onClick={() => setDeck('kille')}>
          {t('Killeleken')}
          <span class="liten dampad">Enkortskille</span>
        </button>
        <button class="flik" aria-pressed={deck === 'ess'} onClick={() => setDeck('ess')}>
          {t('Vanlig kortlek')}
          <span class="liten dampad">{t('Esskille')}</span>
        </button>
        <button class="flik" aria-pressed={deck === 'hjarter'} onClick={() => setDeck('hjarter')}>
          {t('Vanlig kortlek')}
          <span class="liten dampad">{t('Hjärter')}</span>
        </button>
      </div>

      <ol class="lek-forklaring" key={deck}>
        {entries.map((e) => (
          <li class="kort-ruta lek-post tona-in" key={e.title}>
            <div class={`lek-post-kort ${e.kinds.length > 1 ? 'flera' : ''}`}>
              {e.kinds.map((k) => (
                <Card key={k} kind={k} size={e.kinds.length > 1 ? 'sm' : 'md'} />
              ))}
            </div>
            <div class="lek-post-text">
              <div class="rad" style="min-height:auto;align-items:baseline">
                <h3 class="vaxer">{e.title}</h3>
                <span class="etikett etikett-bot etikett-plats">{e.place}</span>
              </div>
              <p>{e.about}</p>
              {deck === 'kille' && e.kinds.length === 1 && theme.pictures?.[e.kinds[0]] && (
                <p class="dampad liten">{t('Bilden i {deck}: {picture}.', { deck: theme.name, picture: lowerFirst(theme.pictures[e.kinds[0]]!) })}</p>
              )}
              <ul>
                {e.effects.map((text) => {
                  const i = text.indexOf(': ');
                  return (
                    <li key={text}>
                      <strong>{text.slice(0, i)}:</strong> {text.slice(i + 2)}
                    </li>
                  );
                })}
              </ul>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
