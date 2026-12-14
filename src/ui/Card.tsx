import type { Card as CardT, CardKind } from '../engine/cards';
import { isKnownKind, kindOf } from '../engine/cards';
import { cardFaceHtml, getTheme, kindName, type ThemeId } from '../themes';
import { activeTheme, showRank } from './themeStore';
import { t } from '../i18n';

export type CardSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface Props {
  card?: CardT | null;
  kind?: CardKind;
  faceDown?: boolean;
  size?: CardSize;
  theme?: ThemeId;
  class?: string;
  label?: string;
  /** Kortets plats i leken (1 = lägst), som visas om "Visa hur högt korten är" är på. */
  rank?: { value: number; of: number };
}

/** Ett kort i valt tema. Utan kort (eller faceDown) visas baksidan. */
export function Card({ card, kind, faceDown, size = 'md', theme, class: cls = '', label, rank }: Props) {
  const th = getTheme(theme ?? activeTheme.value);
  const k = kind ?? (card ? kindOf(card) : undefined);
  // En okänd sort, t.ex. från en värd som ändrat sin klient, visas som baksida.
  const hidden = faceDown || !k || !isKnownKind(k);
  let html = hidden ? th.renderBack() : cardFaceHtml(th, k!);
  if (!hidden && rank && showRank.value) {
    const { value, of } = rank;
    html += `<span class="kort-rang" style="--r:${(value / of).toFixed(3)}" title="${t('{n} av {of}', { n: value, of })}"><span>${t('{n} av {of}', { n: value, of })}</span></span>`;
  }
  return (
    <div
      class={`kort kort-${size} ${hidden ? 'kort-baksida' : ''} ${cls}`}
      data-theme={th.id}
      data-kind={hidden ? undefined : k}
      role="img"
      aria-label={label ?? (hidden ? t('Dolt kort') : kindName(k!))}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
