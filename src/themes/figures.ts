import type { FigureKind } from './types';

// Basfigurerna från skisserna (viewBox 0 0 64 64). Färgen är currentColor
// så att varje tema kan sätta sin egen färg och linjebredd.
const BASE = {
  kille:
    '<path d="M32 6 L52 32 L32 58 L12 32 Z"/><path d="M22 19 L42 45 M42 19 L22 45"/><circle cx="32" cy="32" r="4" fill="currentColor"/>',
  gok: '<circle cx="24" cy="26" r="9"/><path d="M33 28 Q50 30 56 44 Q40 48 22 40 Q16 36 16 30"/><path d="M15 24 L7 27 L15 30"/><circle cx="22" cy="24" r="1.5" fill="currentColor"/>',
  husar: '<path d="M12 52 L50 12"/><path d="M52 52 L14 12"/><path d="M8 46 L18 56 M56 46 L46 56"/>',
  gris: '<ellipse cx="32" cy="34" rx="20" ry="15"/><ellipse cx="32" cy="37" rx="7" ry="5"/><path d="M18 22 L14 12 L24 19 M46 22 L50 12 L40 19"/>',
  kavall: '<path d="M20 14 H44 V34 Q44 48 32 54 Q20 48 20 34 Z"/><path d="M8 56 L56 8"/>',
  vardshus: '<path d="M10 30 L32 12 L54 30"/><path d="M16 26 V54 H48 V26"/><path d="M27 54 V40 H37 V54"/>',
  krans:
    '<circle cx="32" cy="32" r="18"/><path d="M32 8 q6 5 0 10 q-6 -5 0 -10 M32 46 q6 5 0 10 q-6 -5 0 -10 M8 32 q5 -6 10 0 q-5 6 -10 0 M46 32 q5 -6 10 0 q-5 6 -10 0"/>',
  blare:
    '<path d="M14 44 Q20 18 32 14 Q44 18 50 44 Z"/><circle cx="14" cy="48" r="4"/><circle cx="50" cy="48" r="4"/><circle cx="32" cy="9" r="4"/>',
  // Ny (saknades i skisserna): blomkruka med en planta.
  potta:
    '<path d="M14 30 H50 L45 56 H19 Z"/><path d="M11 24 H53 V30 H11 Z"/><path d="M32 24 V12"/><path d="M32 16 Q24 8 20 14 Q26 18 32 16 M32 13 Q40 5 44 11 Q38 15 32 13"/>',
};

// Gnav: nya figurer i samma linjestil. Gjøk, Hus och Potte delar figur med Kille-lekens
// Gök, Värdshus och Potta.
const GNAV = {
  dragon:
    '<path d="M16 42 Q16 18 32 16 Q48 18 48 42 Z"/><path d="M12 42 H52"/><path d="M32 16 Q38 6 52 8"/><path d="M24 42 V50 Q32 56 40 50 V42"/>',
  katt:
    '<path d="M14 34 Q14 54 32 54 Q50 54 50 34 L48 12 L38 22 Q32 20 26 22 L16 12 Z"/><circle cx="25" cy="34" r="2" fill="currentColor"/><circle cx="39" cy="34" r="2" fill="currentColor"/><path d="M30 42 L32 44 L34 42 M8 40 L22 42 M8 46 L22 44 M56 40 L42 42 M56 46 L42 44"/>',
  hest:
    '<path d="M22 56 L24 40 Q14 36 12 28 Q12 20 22 16 L28 8 L32 14 Q46 18 50 34 L50 56"/><circle cx="24" cy="24" r="1.8" fill="currentColor"/><path d="M32 14 Q38 22 40 32 Q42 40 44 46"/>',
  ugle:
    '<path d="M14 16 L22 24 M50 16 L42 24"/><ellipse cx="32" cy="36" rx="18" ry="20"/><circle cx="25" cy="31" r="5"/><circle cx="39" cy="31" r="5"/><path d="M30 38 L32 43 L34 38 M24 50 Q32 46 40 50"/>',
  narr:
    '<path d="M16 44 Q20 28 10 14 Q26 20 32 10 Q38 20 54 14 Q44 28 48 44 Z"/><circle cx="10" cy="12" r="3"/><circle cx="32" cy="8" r="3"/><circle cx="54" cy="12" r="3"/><path d="M14 44 H50 V52 H14 Z"/>',
};

export const LINE_FIGURES: Record<FigureKind, string> = {
  ...BASE,
  ...GNAV,
  gjok: BASE.gok,
  hus: BASE.vardshus,
  potte: BASE.potta,
};

export function lineSvg(body: string, strokeWidth: number, extra = ''): string {
  return `<svg class="kort-svg" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${extra}${body}</svg>`;
}
