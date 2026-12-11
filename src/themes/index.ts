import { isFrenchKind, kindName as engineKindName, type CardKind } from '../engine/cards';
import { frenchArt, frenchCorner } from './french';
import { deco } from './deco';
import { gravyr1700, gravyrMedeltid } from './gravyr';
import { kurbits } from './kurbits';
import { minimal } from './minimal';
import { natt } from './natt';
import { original } from './original';
import { isNumberKind, type Theme, type ThemeId } from './types';

export type { Theme, ThemeId } from './types';

export const THEMES: Theme[] = [original, kurbits, minimal, natt, deco, gravyrMedeltid, gravyr1700];

export { installGravyrDefs } from './gravyr/defs';
export const DEFAULT_THEME: ThemeId = 'original';

export function getTheme(id: string | null | undefined): Theme {
  return THEMES.find((t) => t.id === id) ?? original;
}

// Hörnet: sifferkort visar sin siffra (bekräftat 2026-12-11).
// Klädda kort visar en förkortning; de tre lägsta räknas som 0-kort.
const CORNER: Partial<Record<CardKind, string>> = {
  kille: 'K',
  gok: 'G',
  husar: 'H',
  gris: 'Gr',
  kavall: 'Kv',
  vardshus: 'V',
  krans: '0',
  potta: '0',
  blare: '0',
  // Gnav
  gjok: 'G',
  dragon: 'D',
  katt: 'K',
  hest: 'He',
  hus: 'Hu',
  potte: 'P',
  ugle: 'U',
  narr: 'N',
};

export function cornerValue(kind: CardKind): string {
  return CORNER[kind] ?? kind;
}

export function isZeroCard(kind: CardKind): boolean {
  return cornerValue(kind) === '0';
}

export function kindName(kind: CardKind): string {
  return engineKindName(kind);
}

/** Hela kortets framsida som HTML. Används av kortkomponenten och testerna. */
export function cardFaceHtml(theme: Theme, kind: CardKind): string {
  if (isFrenchKind(kind)) {
    return (
      frenchCorner(theme.id, kind) +
      `<div class="kort-art">${frenchArt(theme.id, kind)}</div>` +
      `<span class="kort-name kort-name-fransk">${kindName(kind)}</span>`
    );
  }
  const figure = !isNumberKind(kind);
  return (
    `<span class="kort-value${isZeroCard(kind) ? ' kort-zero' : ''}">${cornerValue(kind)}</span>` +
    `<div class="kort-art">${theme.renderFace(kind)}</div>` +
    `<span class="kort-name${figure ? ' kort-name-figur' : ''}">${kindName(kind)}</span>`
  );
}

/** CSS-variabler för alla teman, genererade från tokens (en källa). */
export function themeCss(): string {
  return THEMES.map((t) => {
    const k = t.tokens;
    return `[data-theme="${t.id}"]{--card-bg:${k.cardBg};--card-text:${k.cardText};--card-ink:${k.ink};--card-accent:${k.accent};--card-border:${k.border};--card-outline:${k.outline ?? 'transparent'};--card-outline-offset:${k.outlineOffset ?? '0px'};--card-radius:${k.radius};--card-font-display:${k.fontDisplay};--card-font-value:${k.fontValue};--card-name:${k.nameColor ?? k.cardText};}`;
  }).join('\n');
}
