import { t } from '../i18n';
import type { CardKind } from '../engine/cards';
import { isNumberKind, type Theme } from './types';

// Pappersklipp: julleken. Röda silhuetter, som klippta ur papper, på vitt. Bara två färger:
// julrött och papper. Figurerna ritas i en ruta på 120×120. Går bara att välja i december
// (se SEASONAL i index.ts).

export const PAPER = '#FBF4EA';
export const RED = '#A61B1B';
/** Spader och klöver i vanliga leken: mörkt grått, så att färgerna skiljs från rött. */
export const DARK = '#2E2A28';

const r = `fill="${RED}"`;
const cut = (w = 1.6) => `fill="none" stroke="${PAPER}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const eye = (x: number, y: number, rad = 1.8) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${PAPER}"/>`;

const FIGURES: Record<string, string> = {
  // Tomten med luva, skägg och säck.
  tomte: [
    `<path d="M40 40 Q48 8 78 4 Q70 18 78 40 Z" ${r}/>`,
    `<circle cx="80" cy="4" r="4.5" ${r}/>`,
    `<rect x="36" y="38" width="48" height="8" rx="4" ${r}/>`,
    `<path d="M44 46 H76 V52 Q76 58 70 58 H50 Q44 58 44 52 Z" ${r}/>`,
    eye(54, 51, 1.8),
    eye(66, 51, 1.8),
    `<path d="M40 56 Q60 92 80 56 Q74 64 60 64 Q46 64 40 56 Z" ${r}/>`,
    `<path d="M52 68 q8 5 16 0 M50 75 q10 5 20 0" ${cut(1.4)}/>`,
    `<path d="M34 112 L38 78 Q42 70 50 74 L60 82 L70 74 Q78 70 82 78 L86 112 Z" ${r}/>`,
    `<path d="M36 98 H84" ${cut(2.4)}/><rect x="55" y="94" width="10" height="8" fill="none" stroke="${PAPER}" stroke-width="1.6"/>`,
    `<path d="M86 84 Q104 76 108 92 Q112 110 92 112 Z" ${r}/>`,
    `<path d="M92 84 l6 -8" stroke="${RED}" stroke-width="2.4" stroke-linecap="round"/>`,
  ].join(''),
  // Domherren på en kvist med rönnbär.
  domherre: [
    `<path d="M10 96 Q60 84 110 94" fill="none" stroke="${RED}" stroke-width="2.8" stroke-linecap="round"/>`,
    `<path d="M24 94 l-4 -11 M29 93 l4 -10 M92 92 l4 -11 M97 93 l9 -5" stroke="${RED}" stroke-width="1.6" stroke-linecap="round"/>`,
    `<circle cx="20" cy="82" r="3.2" ${r}/><circle cx="26" cy="80" r="2.6" ${r}/><circle cx="98" cy="80" r="3.2" ${r}/>`,
    `<ellipse cx="62" cy="66" rx="23" ry="21" ${r}/>`,
    `<circle cx="76" cy="42" r="13" ${r}/>`,
    `<path d="M88 40 L98 44 L88 48 Z" ${r}/>`,
    `<path d="M41 70 L18 80 L38 58 Z" ${r}/>`,
    `<path d="M58 56 Q70 70 63 84" ${cut(2)}/>`,
    eye(80, 40, 2),
    `<path d="M56 86 l-2 8 M66 86 l1 8" stroke="${RED}" stroke-width="2" stroke-linecap="round"/>`,
  ].join(''),
  // Pepparkaksgubben med kristyr.
  pepparkaka: [
    `<circle cx="60" cy="26" r="15" ${r}/>`,
    `<path d="M44 44 H76 Q98 40 104 52 Q104 60 94 60 L78 58 L80 80 L94 104 Q96 112 86 112 Q80 112 76 104 L60 86 L44 104 Q40 112 34 112 Q24 112 26 104 L40 80 L42 58 L26 60 Q16 60 16 52 Q22 40 44 44 Z" ${r}/>`,
    eye(54.5, 23, 2.2),
    eye(65.5, 23, 2.2),
    `<path d="M53 31 Q60 36 67 31" ${cut()}/>`,
    `<circle cx="60" cy="54" r="2.6" fill="${PAPER}"/><circle cx="60" cy="66" r="2.6" fill="${PAPER}"/>`,
    `<path d="M24 50 q3 4 0 8 M96 50 q-3 4 0 8 M32 104 q4 -3 8 0 M80 104 q4 -3 8 0" ${cut(1.4)}/>`,
  ].join(''),
  // Julgrisen med äpple.
  julgris: [
    `<path d="M22 70 Q14 66 18 58" fill="none" stroke="${RED}" stroke-width="2" stroke-linecap="round"/>`,
    `<ellipse cx="52" cy="66" rx="32" ry="21" ${r}/>`,
    `<path d="M32 84 v14 M44 86 v13 M62 86 v13 M74 84 v14" stroke="${RED}" stroke-width="5" stroke-linecap="round"/>`,
    `<circle cx="86" cy="56" r="15" ${r}/>`,
    `<path d="M80 44 L84 32 L92 44 Z" ${r}/>`,
    `<ellipse cx="100" cy="60" rx="6" ry="7.5" ${r}/>`,
    `<circle cx="99" cy="58" r="1.3" fill="${PAPER}"/><circle cx="102" cy="62" r="1.3" fill="${PAPER}"/>`,
    eye(88, 51, 2),
    `<circle cx="104" cy="74" r="6" ${r}/><path d="M104 68 q2 -4 5 -4" fill="none" stroke="${RED}" stroke-width="1.6"/>`,
    `<path d="M34 60 q10 -8 22 0 q10 8 20 0" ${cut()}/>`,
  ].join(''),
  // Julbocken av halm, med röda band.
  julbock: [
    `<path d="M24 54 H82 Q90 54 90 62 V68 Q90 74 82 74 H30 Q24 74 22 68 Z" ${r}/>`,
    `<path d="M30 74 L24 108 M42 74 L40 108 M70 74 L72 108 M82 74 L88 108" stroke="${RED}" stroke-width="5" stroke-linecap="round"/>`,
    `<path d="M80 56 L90 30 Q92 24 98 26 L104 30 Q108 34 102 38 L94 42 L92 58 Z" ${r}/>`,
    `<path d="M92 28 Q80 8 64 14 Q78 16 86 30 M98 26 Q104 8 118 10 Q106 16 100 28" fill="none" stroke="${RED}" stroke-width="3.4" stroke-linecap="round"/>`,
    `<path d="M24 56 Q10 58 12 72" fill="none" stroke="${RED}" stroke-width="3" stroke-linecap="round"/>`,
    `<path d="M40 54 v20 M60 54 v20 M90 40 l-8 6" ${cut(2.2)}/>`,
    eye(99, 31, 1.6),
  ].join(''),
  // Stugan i snön, med ljus i fönstret.
  stuga: [
    `<path d="M8 102 Q60 92 112 102 V112 H8 Z" ${r}/>`,
    `<path d="M22 96 V58 L60 28 L98 58 V96 Z" ${r}/>`,
    `<path d="M14 60 L60 22 L106 60" fill="none" stroke="${RED}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`,
    `<rect x="76" y="24" width="10" height="20" ${r}/>`,
    `<rect x="32" y="62" width="18" height="16" fill="${PAPER}"/><path d="M41 62 v16 M32 70 h18" stroke="${RED}" stroke-width="2"/>`,
    `<path d="M64 96 V68 Q64 62 70 62 H78 Q84 62 84 68 V96 Z" fill="${PAPER}"/>`,
    `<circle cx="79" cy="80" r="1.6" ${r}/>`,
    `<path d="M14 62 l-2 6 M24 54 l-1 6 M96 54 l1 6 M106 62 l2 6" ${cut(1.4)}/>`,
  ].join(''),
  // Adventskransen med fyra ljus.
  krans: [
    `<ellipse cx="60" cy="82" rx="44" ry="15" ${r}/>`,
    `<ellipse cx="60" cy="80" rx="28" ry="7" fill="${PAPER}"/>`,
    `<path d="M22 80 q6 -6 12 0 q6 6 12 0 M74 80 q6 -6 12 0 q6 6 12 0" ${cut()}/>`,
    ...[28, 48, 72, 92].map(
      (x, i) =>
        `<rect x="${x - 4}" y="${44 + (i % 2) * 6}" width="8" height="${30 - (i % 2) * 6}" ${r}/>` +
        `<path d="M${x} ${40 + (i % 2) * 6} q-4 -6 0 -12 q4 6 0 12 Z" ${r}/>`,
    ),
  ].join(''),
  // Glöggkastrullen med ånga.
  kastrull: [
    `<path d="M22 54 H86 V90 Q86 104 72 104 H36 Q22 104 22 90 Z" ${r}/>`,
    `<rect x="18" y="48" width="72" height="9" rx="4.5" ${r}/>`,
    `<path d="M88 60 H114 Q118 60 118 64 Q118 68 114 68 H88 Z" ${r}/>`,
    `<path d="M34 72 H74 M34 82 H74" ${cut(1.4)}/>`,
    `<path d="M38 40 q-6 -8 0 -16 q6 -8 0 -16 M54 40 q-6 -8 0 -16 q6 -8 0 -16 M70 40 q-6 -8 0 -16 q6 -8 0 -16" fill="none" stroke="${RED}" stroke-width="2.4" stroke-linecap="round"/>`,
  ].join(''),
  // Lussekatten: ett S med en spiral och ett russin i varje ände.
  lussekatt: [
    `<path d="M30 92 C14 92 10 74 22 66 C34 58 46 70 38 78 M30 92 C60 92 60 28 90 28 C106 28 110 46 98 54 C86 62 74 50 82 42" fill="none" stroke="${RED}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<circle cx="32" cy="76" r="3.4" fill="${PAPER}"/><circle cx="88" cy="44" r="3.4" fill="${PAPER}"/>`,
    `<path d="M52 72 q4 3 8 0 M62 52 q4 3 8 0" ${cut(1.4)}/>`,
  ].join(''),
  // Gnav: julkatten, ugglan och granen.
  katt: [
    `<path d="M38 104 Q32 72 46 60 L74 60 Q88 72 82 104 Z" ${r}/>`,
    `<path d="M82 100 Q100 100 96 80" fill="none" stroke="${RED}" stroke-width="5" stroke-linecap="round"/>`,
    `<path d="M40 46 L42 22 L54 34 Q60 32 66 34 L78 22 L80 46 Q81 64 60 65 Q39 64 40 46 Z" ${r}/>`,
    eye(51, 46, 3),
    eye(69, 46, 3),
    `<path d="M40 70 Q60 80 80 70" ${cut(2.4)}/>`,
  ].join(''),
  uggla: [
    `<path d="M60 22 Q88 24 88 64 Q88 98 60 100 Q32 98 32 64 Q32 24 60 22 Z" ${r}/>`,
    `<path d="M38 30 L44 14 L52 28 M68 28 L76 14 L82 30" ${r}/>`,
    `<circle cx="48" cy="48" r="9" fill="${PAPER}"/><circle cx="72" cy="48" r="9" fill="${PAPER}"/>`,
    `<circle cx="48" cy="48" r="4" ${r}/><circle cx="72" cy="48" r="4" ${r}/>`,
    `<path d="M44 74 q4 4 8 0 M56 80 q4 4 8 0 M68 74 q4 4 8 0" ${cut(1.8)}/>`,
    `<path d="M20 102 H100" stroke="${RED}" stroke-width="3" stroke-linecap="round"/>`,
  ].join(''),
  gran: [
    `<path d="M60 8 L68 24 L62 24 L80 46 L70 46 L92 72 L80 72 L104 98 H16 L40 72 L28 72 L50 46 L40 46 L58 24 L52 24 Z" ${r}/>`,
    `<rect x="54" y="98" width="12" height="14" ${r}/>`,
    `<path d="M48 40 Q60 46 72 40 M38 66 Q60 74 82 66 M28 92 Q60 100 92 92" ${cut(1.6)}/>`,
    `<circle cx="60" cy="56" r="2.4" fill="${PAPER}"/><circle cx="46" cy="82" r="2.4" fill="${PAPER}"/><circle cx="74" cy="82" r="2.4" fill="${PAPER}"/>`,
  ].join(''),
};

const FIGURE_OF: Partial<Record<CardKind, string>> = {
  kille: 'tomte',
  narr: 'tomte',
  gok: 'domherre',
  gjok: 'domherre',
  husar: 'pepparkaka',
  gris: 'julgris',
  kavall: 'julbock',
  hest: 'julbock',
  vardshus: 'stuga',
  hus: 'stuga',
  krans: 'krans',
  potta: 'kastrull',
  potte: 'kastrull',
  blare: 'lussekatt',
  katt: 'katt',
  ugle: 'uggla',
  dragon: 'gran',
};

/** Halmstjärnan på sifferkorten, i en ruta på 64×64. */
const STAR =
  `<g stroke="${RED}" stroke-width="4" stroke-linecap="round"><path d="M10 32 H54 M32 10 V54 M16 16 L48 48 M16 48 L48 16"/></g>` +
  `<circle cx="32" cy="32" r="6" ${r}/>`;

/** n symboler i ett mönster mitt på kortet (rutan 120×120); symbolen ritas i en ruta på 64×64. */
function pips(n: number, symbol: string = STAR): string {
  const cols = n <= 3 ? 1 : n <= 8 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const size = rows <= 2 ? 46 : rows === 3 ? 34 : rows === 4 ? 27 : 21;
  const gapY = Math.min(size + 2, 104 / rows);
  const gapX = Math.min(size + 6, 34);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const col = i % cols;
    const cx = 60 + (col - (inRow - 1) / 2) * gapX;
    const cy = 60 + (row - (rows - 1) / 2) * gapY;
    out.push(`<svg x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" viewBox="0 0 64 64">${symbol}</svg>`);
  }
  return out.join('');
}

/** Gnavs 0-kort: en snöstjärna. */
const ZERO = `<g transform="translate(60 60)" stroke="${RED}" stroke-width="3" stroke-linecap="round" fill="none">${[0, 60, 120]
  .map((a) => `<g transform="rotate(${a})"><path d="M0 -30 V30 M-7 -22 L0 -15 L7 -22 M-7 22 L0 15 L7 22"/></g>`)
  .join('')}</g>`;

function frame(inner: string): string {
  return `<svg class="kort-pappersklipp" viewBox="0 0 120 120" aria-hidden="true">${inner}</svg>`;
}

/** Sifferkort ur vanliga leken: lika många färgtecken som valören, utlagda som stjärnorna i killeleken. */
export function frenchPips(n: number, symbol: string): string {
  return frame(pips(n, symbol));
}

export const pappersklipp: Theme = {
  id: 'pappersklipp',
  name: t('Pappersklipp'),
  description: t('Julleken: röda silhuetter klippta ur papper. Går bara att välja i december.'),
  tokens: {
    cardBg: PAPER,
    cardText: RED,
    ink: RED,
    accent: RED,
    border: RED,
    outline: RED,
    outlineOffset: '-5px',
    radius: '6px',
    fontDisplay: "'Fraunces', Georgia, serif",
    fontValue: "'Fraunces', Georgia, serif",
  },
  fonts: ['Fraunces:opsz,wght@9..144,700'],
  pictures: {
    kille: t('Tomten'),
    gok: t('Domherren'),
    husar: t('Pepparkaksgubben'),
    gris: t('Julgrisen'),
    kavall: t('Julbocken'),
    vardshus: t('Stugan i snön'),
    krans: t('Adventskransen'),
    potta: t('Glöggkastrullen'),
    blare: t('Lussekatten'),
  },
  renderFace(kind) {
    if (isNumberKind(kind)) {
      const n = Number(kind);
      return frame(n === 0 ? ZERO : pips(n));
    }
    return frame(FIGURES[FIGURE_OF[kind]!]);
  },
  renderBack() {
    return `<svg class="kort-back-svg" viewBox="0 0 120 180" preserveAspectRatio="none" aria-hidden="true">
<rect width="120" height="180" fill="${RED}"/>
<rect x="8" y="8" width="104" height="164" rx="3" fill="none" stroke="${PAPER}" stroke-width="1.2" stroke-dasharray="4 3"/>
<path d="M60 30 L64 44 L60 40 L56 44 Z M60 150 L64 136 L60 140 L56 136 Z" fill="${PAPER}"/>
<path d="M60 64 C48 54 36 62 44 74 C36 78 40 92 52 88 C50 100 60 106 60 116 C60 106 70 100 68 88 C80 92 84 78 76 74 C84 62 72 54 60 64 Z" fill="${PAPER}"/>
<circle cx="60" cy="86" r="8" fill="${RED}"/>
<path d="M24 40 l4 4 l-4 4 l-4 -4 z M96 40 l4 4 l-4 4 l-4 -4 z M24 132 l4 4 l-4 4 l-4 -4 z M96 132 l4 4 l-4 4 l-4 -4 z" fill="${PAPER}"/>
<path d="M60 64 V56 M44 86 H36 M76 86 H84" stroke="${PAPER}" stroke-width="1.4"/></svg>`;
  },
};

/** Hela december, och bara då. */
export function isChristmasSeason(d: Date): boolean {
  return d.getMonth() === 11;
}
