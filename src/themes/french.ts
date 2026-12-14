import { frenchShort, RED_SUITS, suitOf, SUIT_SYMBOL, valueOf, type FrenchKind, type Suit } from '../engine/cards';
import { frenchPips } from './pappersklipp';
import type { ThemeId } from './types';

// Den vanliga kortleken (Hjärter) i varje tema: färgsymbol och valör i mitten,
// valör och färgsymbol i hörnet. Röda färger får en egen röd per tema.

interface SuitColors {
  /** Röd färgsymbol i mitten. */
  red: string;
  /** Svart färgsymbol i mitten. */
  black: string;
  /** Röd text i hörnet (mot kortets bakgrund, minst 4.5:1). */
  cornerRed: string;
  /**
   * Svart text i hörnet och i namnet, när lekens textfärg inte duger (Pappersklipp har röd
   * text, så spader och klöver skulle se röda ut). Saknas den används lekens textfärg.
   */
  cornerBlack?: string;
}

export const SUIT_COLORS: Record<ThemeId, SuitColors> = {
  original: { red: '#c8372d', black: '#14213d', cornerRed: '#b8322a' },
  kurbits: { red: '#a3261d', black: '#3a1f14', cornerRed: '#a3261d' },
  minimal: { red: '#c8372d', black: '#111111', cornerRed: '#b8322a' },
  natt: { red: '#ef8a78', black: '#e0b85a', cornerRed: '#ef8a78' },
  // Deco: symbolen ligger i det ljusa fönstret, hörnet mot mörkgrönt.
  deco: { red: '#a3261d', black: '#1f3d33', cornerRed: '#f2a48f' },
  'gravyr-medeltid': { red: '#8e2a1e', black: '#2B1D14', cornerRed: '#8e2a1e' },
  'gravyr-1700': { red: '#8e2a1e', black: '#2B1D14', cornerRed: '#8e2a1e' },
  klassisk: { red: '#B8262E', black: '#1A1A1A', cornerRed: '#B8262E' },
  pappersklipp: { red: '#A61B1B', black: '#2E2A28', cornerRed: '#A61B1B', cornerBlack: '#2E2A28' },
};

/** Färgsymbolerna i en ruta på 64×64. */
export const SUIT_PATHS: Record<Suit, string> = {
  hj: '<path d="M32 56 C14 42 6 31 6 21 C6 12 13 6 20 6 C26 6 30 10 32 15 C34 10 38 6 44 6 C51 6 58 12 58 21 C58 31 50 42 32 56 Z"/>',
  ru: '<path d="M32 4 L54 32 L32 60 L10 32 Z"/>',
  sp: '<path d="M32 5 C22 18 8 26 8 37 C8 45 14 50 21 50 C25 50 28 48 30 45 C29 51 27 55 22 59 H42 C37 55 35 51 34 45 C36 48 39 50 43 50 C50 50 56 45 56 37 C56 26 42 18 32 5 Z"/>',
  kl: '<circle cx="32" cy="18" r="11"/><circle cx="18" cy="36" r="11"/><circle cx="46" cy="36" r="11"/><path d="M29 34 C29 46 27 53 22 59 H42 C37 53 35 46 35 34 Z"/>',
};

export function isRed(kind: FrenchKind): boolean {
  return RED_SUITS.includes(suitOf(kind));
}

/** Mitten av kortet: färgsymbol ovanför valören. */
export function frenchArt(themeId: ThemeId, kind: FrenchKind): string {
  const c = SUIT_COLORS[themeId];
  const suit = suitOf(kind);
  const red = isRed(kind);
  const color = red ? c.red : c.black;
  const gravyr = themeId.startsWith('gravyr');
  // Gravyr: svarta färger skrafferade, röda handkolorerade, båda med sepiakontur.
  const fill = gravyr && !red ? 'url(#grv-h3)' : color;
  const stroke = gravyr ? ` stroke="${c.black}" stroke-width="2"` : '';
  // Minimal och Natt är linjeteman: konturer i stället för fyllda symboler.
  const outline = themeId === 'minimal' || themeId === 'natt';
  const shape = outline
    ? `fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"`
    : `fill="${fill}"${stroke}`;
  const label = frenchShort(kind);
  const court = valueOf(kind) >= 11;
  // Julleken: sifferkorten 2–10 får lika många färgtecken som valören, som i killeleken.
  // Tecknen krymps i sin ruta, annars går de ihop (stjärnorna är glesa, färgtecknen fyllda).
  if (themeId === 'pappersklipp' && !court) return frenchPips(valueOf(kind), `<g transform="translate(10 10) scale(0.69)" ${shape}>${SUIT_PATHS[suit]}</g>`);
  const svg =
    `<svg class="kort-svg kort-farg" viewBox="0 0 64 64" aria-hidden="true">` +
    `<g transform="translate(14 0) scale(0.56)" ${shape}>${SUIT_PATHS[suit]}</g>` +
    `<text x="32" y="61" text-anchor="middle" fill="${color}" font-size="${label.length > 1 ? 22 : 25}"` +
    ` style="font-family:var(--card-font-display);font-weight:${court ? 400 : 600}">${label}</text></svg>`;
  return themeId === 'deco' ? `<div class="kort-fonster">${svg}</div>` : svg;
}

/** Textfärgen för kortets färg: röd för hjärter och ruter, annars lekens egen svarta om den har en. */
export function frenchTextColor(themeId: ThemeId, kind: FrenchKind): string | undefined {
  const c = SUIT_COLORS[themeId];
  return isRed(kind) ? c.cornerRed : c.cornerBlack;
}

/** Hörnet: valör och färgsymbol, i färgens kulör. */
export function frenchCorner(themeId: ThemeId, kind: FrenchKind): string {
  const color = frenchTextColor(themeId, kind) ?? 'var(--card-text)';
  return `<span class="kort-value kort-value-farg" style="color:${color}">${frenchShort(kind)}<span class="kort-symbol">${SUIT_SYMBOL[suitOf(kind)]}</span></span>`;
}
