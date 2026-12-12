import { useState } from 'preact/hooks';
import { t } from '../i18n';
import { Card } from './Card';
import { deckEntries, FRENCH_INTRO, frenchDeckEntries, TRICK_NOTE } from './deckText';
import { go, showThemePicker } from './router';

/** Sidan Kortleken: alla kort från högst till lägst, med förklaringar. */
type Tab = 'kille' | 'gnav' | 'fransk';

export function Deck() {
  const [deck, setDeck] = useState<Tab>('kille');
  const entries = deck === 'fransk' ? frenchDeckEntries() : deckEntries(deck);
  return (
    <div class="sida sida-bred">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={() => go('')} aria-label={t('Tillbaka')}>←</button>
        <h2>{t('Kortleken')}</h2>
        <button class="btn btn-ikon" onClick={() => (showThemePicker.value = true)} aria-label={t('Välj kortlek')}>⚙︎</button>
      </div>

      <p class="dampad">
        {deck === 'fransk'
          ? FRENCH_INTRO
          : t('Leken har 42 kort: 21 sorter, två av varje. Här står de från högst till lägst, med vad varje kort gör i spelen.')}
      </p>

      <div class="flikar" role="group" aria-label={t('Vilken lek')}>
        <button class="flik" aria-pressed={deck === 'kille'} onClick={() => setDeck('kille')}>
          {t('Killeleken')}
          <span class="liten dampad">Enkortskille, Femkortskille, Krypkille</span>
        </button>
        <button class="flik" aria-pressed={deck === 'gnav'} onClick={() => setDeck('gnav')}>
          {t('Gnavleken')}
          <span class="liten dampad">Gnav</span>
        </button>
        <button class="flik" aria-pressed={deck === 'fransk'} onClick={() => setDeck('fransk')}>
          {t('Vanlig kortlek')}
          <span class="liten dampad">{t('Hjärter')}</span>
        </button>
      </div>

      {deck === 'kille' && <p class="info liten">{TRICK_NOTE}</p>}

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
