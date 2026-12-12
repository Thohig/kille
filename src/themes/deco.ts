import { t } from '../i18n';
import { LINE_FIGURES, lineSvg } from './figures';
import { isNumberKind, type Theme } from './types';

const SAND = '#d9c38f';

export const deco: Theme = {
  id: 'deco',
  name: 'Deco',
  description: t('Art deco i grönt och sand, figurer i välvda fönster.'),
  tokens: {
    cardBg: '#1f3d33',
    cardText: SAND,
    ink: '#1f3d33',
    accent: SAND,
    border: 'transparent',
    radius: '10px',
    fontDisplay: "'Poiret One', 'Inter', sans-serif",
    fontValue: "'Inter', system-ui, sans-serif",
  },
  fonts: ['Poiret+One', 'Inter:wght@400;600;700'],
  renderFace(kind) {
    const inner = isNumberKind(kind) ? `<span class="kort-num">${kind}</span>` : lineSvg(LINE_FIGURES[kind], 2.5);
    return `<div class="kort-fonster">${inner}</div>`;
  },
  renderBack() {
    const rays = Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI * (i / 12);
      const x = 50 - Math.cos(a) * 60;
      const y = 120 - Math.sin(a) * 60;
      return `<path d="M50 120 L${x.toFixed(1)} ${y.toFixed(1)}"/>`;
    }).join('');
    return `<svg class="kort-back-svg" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
<rect width="100" height="150" fill="#1f3d33"/>
<g stroke="${SAND}" stroke-width="1" fill="none">${rays}
<path d="M20 120 A30 30 0 0 1 80 120"/><path d="M35 120 A15 15 0 0 1 65 120"/>
<rect x="6" y="6" width="88" height="138" rx="4"/></g></svg>`;
  },
};
