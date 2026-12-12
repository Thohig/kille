import { t } from '../i18n';
import { LINE_FIGURES, lineSvg } from './figures';
import { isNumberKind, type Theme } from './types';

const GOLD = '#e0b85a';
const LINE = '#c9a24a';

// Extra detaljlinje: en tunn streckad ring bakom figuren.
const DETAIL = '<circle cx="32" cy="32" r="30" stroke-width="0.8" stroke-dasharray="2 3" opacity="0.6"/>';

export const natt: Theme = {
  id: 'natt',
  name: t('Natt'),
  description: t('Guld på mörkblått. Passar mörkt läge.'),
  tokens: {
    cardBg: '#101a33',
    cardText: GOLD,
    ink: GOLD,
    accent: GOLD,
    border: LINE,
    outline: LINE,
    outlineOffset: '-7px',
    radius: '10px',
    fontDisplay: "'Young Serif', Georgia, serif",
    fontValue: "'Inter', system-ui, sans-serif",
  },
  fonts: ['Young+Serif', 'Inter:wght@400;600;700'],
  renderFace(kind) {
    if (isNumberKind(kind)) return `<span class="kort-num">${kind}</span>`;
    return lineSvg(LINE_FIGURES[kind], 2, DETAIL);
  },
  renderBack() {
    return `<svg class="kort-back-svg" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
<defs><pattern id="kb-natt" width="16" height="24" patternUnits="userSpaceOnUse">
<path d="M8 0 L16 12 L8 24 L0 12 Z" fill="none" stroke="${LINE}" stroke-width="0.8"/>
<path d="M8 6 L12 12 L8 18 L4 12 Z" fill="none" stroke="${LINE}" stroke-width="0.8"/></pattern></defs>
<rect width="100" height="150" fill="#101a33"/>
<rect x="6" y="6" width="88" height="138" rx="4" fill="url(#kb-natt)" stroke="${LINE}" stroke-width="1"/></svg>`;
  },
};
