import { isFrenchKind, isKnownKind, kindName as engineKindName, type CardKind, type FrenchKind } from '../engine/cards';
import { frenchArt, frenchCorner, SUIT_COLORS, frenchTextColor } from './french';
import { deco } from './deco';
import { gravyr1700, gravyrMedeltid } from './gravyr';
import { klassisk } from './klassisk';
import { kurbits } from './kurbits';
import { minimal } from './minimal';
import { natt } from './natt';
import { original } from './original';
import { isChristmasSeason, pappersklipp } from './pappersklipp';
import { isNumberKind, type Theme, type ThemeId } from './types';

export type { Theme, ThemeId } from './types';

export const THEMES: Theme[] = [original, kurbits, minimal, natt, deco, gravyrMedeltid, gravyr1700, klassisk, pappersklipp];

export { installGravyrDefs } from './gravyr/defs';

/**
 * Parkerade lekar (2026-12-11): koden, testerna och dev-galleriet finns kvar, men de
 * går inte att välja. Ta bort en lek ur listan för att ta tillbaka den.
 */
export const PARKED_THEMES: readonly ThemeId[] = ['original', 'kurbits', 'minimal', 'natt', 'deco'];
/** Säsongslekar: går bara att välja när funktionen säger ja. Ett sparat val utanför säsongen ger standardleken. */
export const SEASONAL: Partial<Record<ThemeId, (d: Date) => boolean>> = {
  pappersklipp: isChristmasSeason,
};

/** Lekarna som går att välja ett visst datum. */
export function availableThemes(d: Date = new Date()): Theme[] {
  return THEMES.filter((t) => !PARKED_THEMES.includes(t.id) && (SEASONAL[t.id]?.(d) ?? true));
}
/** Lekarna som går att välja nu (när sidan laddades). */
export const AVAILABLE_THEMES: Theme[] = availableThemes();
export const DEFAULT_THEME: ThemeId = 'gravyr-medeltid';

export function isAvailableTheme(id: string | null | undefined): id is ThemeId {
  return AVAILABLE_THEMES.some((t) => t.id === id);
}

export function getTheme(id: string | null | undefined): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES.find((t) => t.id === DEFAULT_THEME) ?? original;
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

/** Namnet på ett kort ur vanliga leken; i lekar med egen svart (Pappersklipp) i färgens kulör. */
function nameSpan(theme: Theme, kind: FrenchKind): string {
  const color = SUIT_COLORS[theme.id].cornerBlack ? frenchTextColor(theme.id, kind) : undefined;
  return `<span class="kort-name kort-name-fransk"${color ? ` style="color:${color}"` : ''}>${kindName(kind)}</span>`;
}

/** Hela kortets framsida som HTML. Används av kortkomponenten och testerna. */
export function cardFaceHtml(theme: Theme, kind: CardKind): string {
  // Sorten byggs in i HTML:en. En okänd sort (t.ex. från en värd som ändrat sin klient) visas som baksida.
  if (!isKnownKind(kind)) return theme.renderBack();
  if (isFrenchKind(kind)) {
    return (
      frenchCorner(theme.id, kind) +
      `<div class="kort-art">${frenchArt(theme.id, kind)}</div>` +
      nameSpan(theme, kind)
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
