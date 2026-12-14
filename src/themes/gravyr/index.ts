import { t } from '../../i18n';
import type { CardKind } from '../../engine/cards';
import { isNumberKind, type Theme, type ThemeId } from '../types';
import { ART as ART_1700 } from './art-1700';
import { ART as ART_MEDELTID } from './art-medeltid';
import { PAPER, SEPIA } from './defs';
import { EXTRA_1700, EXTRA_MEDELTID, ZERO } from './extra';

type Art = Record<string, string>;

// Höga kort (Värdshus–Kille och Gnavs Hus–Gjøk) har den höga bakgrunden.
const HIGH = new Set<CardKind>(['kille', 'gok', 'husar', 'gris', 'kavall', 'vardshus', 'gjok', 'dragon', 'katt', 'hest', 'hus']);

/** Vilken fil varje figur hämtas från. Gnav lånar från killeleken där det passar. */
function figureKey(kind: CardKind, art: Art): string {
  const borrowed: Partial<Record<CardKind, string>> = {
    gjok: 'gok',
    hus: 'vardshus',
    potte: 'potta',
    narr: 'kille',
    hest: 'kavall',
    dragon: 'dragon' in art ? 'dragon' : 'gris',
  };
  return borrowed[kind] ?? kind;
}

/** 1–12 symboler i ett rutnät ovanpå den låga bakgrunden. */
function pips(n: number, pip: string): string {
  const cols = n <= 3 ? 1 : n <= 8 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const size = rows <= 2 ? 34 : rows === 3 ? 28 : rows === 4 ? 24 : 20;
  const gapY = Math.min(size + 4, 100 / rows);
  const gapX = size + 8;
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const col = i % cols;
    const cx = 60 + (col - (inRow - 1) / 2) * gapX;
    const cy = 60 + (row - (rows - 1) / 2) * gapY;
    out.push(`<svg x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" viewBox="0 0 64 64">${pip}</svg>`);
  }
  return out.join('');
}

function frame(inner: string): string {
  return `<svg class="kort-gravyr" viewBox="0 0 120 120" aria-hidden="true">${inner}</svg>`;
}

function back(patternId: string): string {
  return `<svg class="kort-back-svg" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
<rect width="100" height="150" fill="${PAPER}"/>
<rect x="9" y="9" width="82" height="132" fill="url(#${patternId})"/>
<g fill="none" stroke="${SEPIA}"><rect x="4" y="4" width="92" height="142" stroke-width="1.2"/><rect x="7" y="7" width="86" height="136" stroke-width="0.6"/><rect x="9" y="9" width="82" height="132" stroke-width="0.8"/></g>
<ellipse cx="50" cy="75" rx="20" ry="26" fill="${PAPER}" stroke="${SEPIA}" stroke-width="1"/>
<ellipse cx="50" cy="75" rx="17" ry="23" fill="none" stroke="${SEPIA}" stroke-width="0.5"/>
<text x="50" y="84" text-anchor="middle" fill="${SEPIA}" font-family="'IM Fell English', Georgia, serif" font-size="26">❦</text></svg>`;
}

function makeTheme(opts: { id: ThemeId; name: string; description: string; art: Art; backPattern: string; pictures: Theme['pictures'] }): Theme {
  const { art } = opts;
  return {
    id: opts.id,
    name: opts.name,
    description: opts.description,
    tokens: {
      cardBg: PAPER,
      cardText: SEPIA,
      ink: SEPIA,
      accent: SEPIA,
      border: SEPIA,
      outline: SEPIA,
      outlineOffset: '-5px',
      radius: '4px',
      fontDisplay: "'IM Fell English SC', 'IM Fell English', Georgia, serif",
      fontValue: "'IM Fell English SC', 'IM Fell English', Georgia, serif",
    },
    fonts: ['IM+Fell+English:ital@0;1', 'IM+Fell+English+SC'],
    renderFace(kind) {
      if (isNumberKind(kind)) {
        const n = Number(kind);
        return frame(art.bgLaga + (n === 0 ? ZERO : pips(n, art.pip)));
      }
      const fig = art[figureKey(kind, art)];
      return frame((HIGH.has(kind) ? art.bgHoga : art.bgLaga) + fig);
    },
    renderBack: () => back(opts.backPattern),
    pictures: opts.pictures,
  };
}

export const gravyrMedeltid = makeTheme({
  id: 'gravyr-medeltid',
  name: t('Medeltiden'),
  description: t('Gravyr i sepia: hovnarr, kung, riddare och drake.'),
  art: { ...ART_MEDELTID, ...EXTRA_MEDELTID },
  backPattern: 'grv-back-medeltid',
  pictures: {
    kille: t('Hovnarren'),
    gok: t('Kungen'),
    husar: t('Riddaren'),
    gris: t('Draken'),
    kavall: t('Budbäraren till häst'),
    vardshus: t('Tavernan'),
    krans: t('Majkransen'),
    potta: t('Mjödstopet'),
    blare: t('Tunnhjälmen'),
  },
});

export const gravyr1700 = makeTheme({
  id: 'gravyr-1700',
  name: t('Svenskt 1700-tal'),
  description: t('Gravyr i sepia: harlekin, husar, postryttare och punsch.'),
  art: { ...ART_1700, ...EXTRA_1700 },
  backPattern: 'grv-back-1700',
  pictures: {
    kille: t('Harlekinen'),
    gok: t('Göken i rokokoram'),
    husar: t('Husaren'),
    gris: t('Grisen på fatet'),
    kavall: t('Postryttaren'),
    vardshus: t('Gästgivargården'),
    krans: t('Lagerkransen'),
    potta: t('Punschbålen'),
    blare: t('Maskeradmasken'),
  },
});
