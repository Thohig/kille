import type { Card as CardT, CardKind } from '../engine/cards';
import { kindOf } from '../engine/cards';
import { cardFaceHtml, getTheme, kindName, type ThemeId } from '../themes';
import { activeTheme } from './themeStore';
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
}

/** Ett kort i valt tema. Utan kort (eller faceDown) visas baksidan. */
export function Card({ card, kind, faceDown, size = 'md', theme, class: cls = '', label }: Props) {
  const th = getTheme(theme ?? activeTheme.value);
  const k = kind ?? (card ? kindOf(card) : undefined);
  const hidden = faceDown || !k;
  const html = hidden ? th.renderBack() : cardFaceHtml(th, k!);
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
