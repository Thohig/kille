import { t } from '../i18n';
import { LINE_FIGURES, lineSvg } from './figures';
import { isNumberKind, type Theme } from './types';

export const original: Theme = {
  id: 'original',
  name: 'Original',
  description: t('Papper, röda linjefigurer och ockra Kille.'),
  tokens: {
    cardBg: '#f6f1e7',
    cardText: '#14213d',
    ink: '#c8372d',
    accent: '#e0a526',
    border: 'transparent',
    radius: '10px',
    fontDisplay: "'Young Serif', Georgia, serif",
    fontValue: "'Inter', system-ui, sans-serif",
  },
  fonts: ['Young+Serif', 'Inter:wght@400;600;700'],
  renderFace(kind) {
    if (isNumberKind(kind)) return `<span class="kort-num">${kind}</span>`;
    return lineSvg(LINE_FIGURES[kind], 3);
  },
  renderBack() {
    return `<svg class="kort-back-svg" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
<defs><pattern id="kb-original" width="20" height="20" patternUnits="userSpaceOnUse">
<path d="M10 2 L18 10 L10 18 L2 10 Z" fill="none" stroke="#e0a526" stroke-width="1.5" stroke-linejoin="round"/>
<circle cx="10" cy="10" r="1.5" fill="#e0a526"/></pattern></defs>
<rect width="100" height="150" fill="#1f3160"/>
<rect x="7" y="7" width="86" height="136" rx="4" fill="url(#kb-original)" stroke="#e0a526" stroke-width="2"/></svg>`;
  },
};
