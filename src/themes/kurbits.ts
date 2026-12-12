import { t } from '../i18n';
import { isNumberKind, type FigureKind, type Theme } from './types';

const R = '#a3261d';
const G = '#2f5d3a';
const O = '#e0a526';
const C = '#f3e6cc';

// Fyllda former i kurbitsstil: röd, grön och ockra.
const FILLED_KILLE = {
  kille: `<path d="M32 4 L54 32 L32 60 L10 32 Z" fill="${R}"/><path d="M32 16 L44 32 L32 48 L20 32 Z" fill="${O}"/><circle cx="32" cy="32" r="5" fill="${G}"/>`,
  gok: `<path d="M30 30 Q50 28 58 46 Q40 50 22 42 Q16 38 18 32 Z" fill="${G}"/><circle cx="24" cy="26" r="10" fill="${R}"/><path d="M15 23 L5 27 L15 31 Z" fill="${O}"/><circle cx="22" cy="24" r="2.5" fill="${C}"/><path d="M36 36 Q44 36 50 42" stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  husar: `<path d="M10 50 L48 10 L52 14 L14 54 Z" fill="${R}"/><path d="M54 50 L16 10 L12 14 L50 54 Z" fill="${G}"/><circle cx="12" cy="52" r="5" fill="${O}"/><circle cx="52" cy="52" r="5" fill="${O}"/>`,
  gris: `<path d="M16 24 L13 10 L26 18 Z M48 24 L51 10 L38 18 Z" fill="${G}"/><ellipse cx="32" cy="34" rx="21" ry="16" fill="${R}"/><ellipse cx="32" cy="38" rx="8" ry="6" fill="${O}"/><circle cx="29" cy="38" r="1.6" fill="${R}"/><circle cx="35" cy="38" r="1.6" fill="${R}"/>`,
  kavall: `<path d="M6 56 L54 8 L58 12 L10 60 Z" fill="${O}"/><path d="M19 13 H45 V34 Q45 49 32 56 Q19 49 19 34 Z" fill="${G}"/><path d="M32 20 L38 32 L32 44 L26 32 Z" fill="${R}"/>`,
  vardshus: `<path d="M16 28 H48 V56 H16 Z" fill="${O}"/><path d="M8 32 L32 10 L56 32 Z" fill="${R}"/><path d="M26 56 V42 Q32 36 38 42 V56 Z" fill="${G}"/>`,
  krans: `<g fill="${G}">${[0, 45, 90, 135, 180, 225, 270, 315]
    .map((a) => `<ellipse cx="32" cy="12" rx="5" ry="9" transform="rotate(${a} 32 32)"/>`)
    .join('')}</g><circle cx="32" cy="32" r="12" fill="${C}"/>${[22, 112, 202, 292]
    .map((a) => `<circle cx="32" cy="14" r="4" fill="${R}" transform="rotate(${a} 32 32)"/>`)
    .join('')}<circle cx="32" cy="32" r="5" fill="${O}"/>`,
  blare: `<circle cx="32" cy="9" r="5" fill="${G}"/><path d="M12 46 Q18 16 32 13 Q46 16 52 46 Z" fill="${R}"/><circle cx="14" cy="50" r="5" fill="${O}"/><circle cx="50" cy="50" r="5" fill="${O}"/><path d="M22 34 Q32 28 42 34" stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  potta: `<path d="M32 26 Q22 6 14 12 Q20 24 32 26 Z M32 26 Q42 6 50 12 Q44 24 32 26 Z" fill="${G}"/><path d="M14 32 H50 L45 58 H19 Z" fill="${R}"/><path d="M10 26 H54 V33 H10 Z" fill="${O}"/>`,
};

const FILLED: Record<FigureKind, string> = {
  ...FILLED_KILLE,
  gjok: FILLED_KILLE.gok,
  hus: FILLED_KILLE.vardshus,
  potte: FILLED_KILLE.potta,
  dragon: `<path d="M16 42 Q16 16 32 14 Q48 16 48 42 Z" fill="${R}"/><path d="M32 14 Q40 2 56 6 Q46 12 34 18 Z" fill="${G}"/><rect x="10" y="40" width="44" height="6" rx="3" fill="${O}"/><path d="M24 46 H40 V50 Q32 56 24 50 Z" fill="${G}"/>`,
  katt: `<path d="M14 34 Q14 56 32 56 Q50 56 50 34 L48 10 L38 20 Q32 18 26 20 L16 10 Z" fill="${G}"/><ellipse cx="25" cy="34" rx="4" ry="5" fill="${O}"/><ellipse cx="39" cy="34" rx="4" ry="5" fill="${O}"/><path d="M29 42 H35 L32 46 Z" fill="${R}"/>`,
  hest: `<path d="M22 58 L24 40 Q12 36 10 28 Q10 18 22 14 L28 6 L33 13 Q48 18 52 34 L52 58 Z" fill="${R}"/><path d="M33 13 Q40 22 42 32 Q44 40 46 48 L52 48 L52 34 Q48 18 33 13 Z" fill="${G}"/><circle cx="23" cy="23" r="2.5" fill="${C}"/><circle cx="16" cy="31" r="2" fill="${O}"/>`,
  ugle: `<path d="M12 14 L24 22 L18 26 Z M52 14 L40 22 L46 26 Z" fill="${G}"/><ellipse cx="32" cy="37" rx="19" ry="21" fill="${O}"/><circle cx="25" cy="31" r="6" fill="${C}"/><circle cx="39" cy="31" r="6" fill="${C}"/><circle cx="25" cy="31" r="2.5" fill="${R}"/><circle cx="39" cy="31" r="2.5" fill="${R}"/><path d="M29 38 L32 44 L35 38 Z" fill="${R}"/>`,
  narr: `<path d="M16 44 Q20 28 10 14 Q26 20 32 10 Q38 20 54 14 Q44 28 48 44 Z" fill="${R}"/><path d="M32 10 Q38 20 54 14 Q44 28 48 44 H32 Z" fill="${G}"/><circle cx="10" cy="12" r="4" fill="${O}"/><circle cx="32" cy="8" r="4" fill="${O}"/><circle cx="54" cy="12" r="4" fill="${O}"/><rect x="13" y="44" width="38" height="8" rx="2" fill="${O}"/>`,
};

const TULIP = `<svg class="kort-tulpan" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 13 V22" stroke="${G}" stroke-width="2" stroke-linecap="round"/><path d="M12 19 Q7 17 6 13 Q10 14 12 17" fill="${G}"/><path d="M6 4 L9 7 L12 3 L15 7 L18 4 Q19 12 12 14 Q5 12 6 4 Z" fill="${R}"/></svg>`;

export const kurbits: Theme = {
  id: 'kurbits',
  name: 'Kurbits',
  description: t('Fyllda dalablommor i rött, grönt och ockra.'),
  tokens: {
    cardBg: C,
    cardText: '#3a1f14',
    ink: R,
    accent: O,
    border: R,
    outline: G,
    outlineOffset: '-9px',
    radius: '10px',
    fontDisplay: "'Young Serif', Georgia, serif",
    fontValue: "'Inter', system-ui, sans-serif",
    nameColor: R,
  },
  fonts: ['Young+Serif', 'Inter:wght@400;600;700'],
  renderFace(kind) {
    if (isNumberKind(kind)) return `${TULIP}<span class="kort-num">${kind}</span>`;
    return `<svg class="kort-svg" viewBox="0 0 64 64" aria-hidden="true">${FILLED[kind]}</svg>`;
  },
  renderBack() {
    return `<svg class="kort-back-svg" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
<defs><pattern id="kb-kurbits" width="25" height="25" patternUnits="userSpaceOnUse">
<path d="M12.5 13 V22" stroke="${C}" stroke-width="1.5" stroke-linecap="round"/>
<path d="M7 5 L9.5 7.5 L12.5 4 L15.5 7.5 L18 5 Q19 12 12.5 14 Q6 12 7 5 Z" fill="${C}"/></pattern></defs>
<rect width="100" height="150" fill="${R}"/>
<rect x="7" y="7" width="86" height="136" rx="4" fill="url(#kb-kurbits)" stroke="${C}" stroke-width="2"/></svg>`;
  },
};
