import { t } from '../i18n';
import { LINE_FIGURES, lineSvg } from './figures';
import { isNumberKind, type Theme } from './types';

/** Prickar i ett rutnät i stället för en stor siffra. */
function pips(n: number): string {
  if (n === 0) return `<svg class="kort-svg" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="9" fill="none" stroke="#111" stroke-width="2"/></svg>`;
  const cols = n <= 3 ? 1 : n <= 8 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const dots: string[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const col = i % cols;
    const x = 32 + (col - (inRow - 1) / 2) * 16;
    const y = 32 + (row - (rows - 1) / 2) * (rows > 4 ? 11 : 14);
    dots.push(`<circle cx="${x}" cy="${y}" r="4.5"/>`);
  }
  return `<svg class="kort-svg" viewBox="0 0 64 64" fill="#111" aria-hidden="true">${dots.join('')}</svg>`;
}

export const minimal: Theme = {
  id: 'minimal',
  name: 'Minimal',
  description: t('Vitt, svart och stora siffror. Prickar på sifferkorten.'),
  tokens: {
    cardBg: '#ffffff',
    cardText: '#111111',
    ink: '#111111',
    accent: '#c8372d',
    border: '#d6d6d6',
    radius: '8px',
    fontDisplay: "'Space Grotesk', system-ui, sans-serif",
    fontValue: "'Space Grotesk', system-ui, sans-serif",
    nameColor: '#555555',
  },
  fonts: ['Space+Grotesk:wght@400;700', 'Inter:wght@400;600;700'],
  renderFace(kind) {
    if (isNumberKind(kind)) return pips(Number(kind));
    return lineSvg(LINE_FIGURES[kind], 2);
  },
  renderBack() {
    return `<svg class="kort-back-svg" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
<rect width="100" height="150" fill="#111"/>
<rect x="7" y="7" width="86" height="136" rx="3" fill="none" stroke="#fff" stroke-width="1.5"/>
<path d="M50 62 L57 70 L50 78 L43 70 Z" fill="none" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>
<text x="50" y="96" text-anchor="middle" fill="#fff" font-family="'Space Grotesk', sans-serif" font-weight="700" font-size="9" letter-spacing="3">KILLE</text></svg>`;
  },
};
