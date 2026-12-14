import { t } from '../i18n';
import type { CardKind } from '../engine/cards';
import { isNumberKind, type Theme } from './types';

// Klassisk: i den gamla svenska spelkortsstilen. Platta tryckfärger (rött, blått, gult)
// med svart kontur. Personerna är dubbelhövdade: överkroppen ritas i övre halvan
// (y 0–60 i en ruta på 120×120) och samma bild vänd 180° i den nedre.
// Allt är nyritat; inget är kopierat från en befintlig kortlek.

export const PAPER = '#FBF7EE';
export const INK = '#1A1A1A';
const R = '#B8262E';
const B = '#2A4A94';
const Y = '#E1A92E';
const H = '#F3DCC2';

const ol = `stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"`;
const thin = `stroke="${INK}" stroke-width="0.9" stroke-linejoin="round"`;

const head = (cy = 30) =>
  `<circle cx="60" cy="${cy}" r="9" fill="${H}" ${ol}/>` +
  `<path d="M56 ${cy - 2} h1.6 M62.4 ${cy - 2} h1.6" stroke="${INK}" stroke-width="1.1" stroke-linecap="round"/>`;
const smile = (cy = 30) => `<path d="M56.5 ${cy + 4} Q60 ${cy + 6.5} 63.5 ${cy + 4}" fill="none" stroke="${INK}" stroke-width="1"/>`;

/** Överkroppar för den övre halvan (y 0–60). */
const BUSTS: Record<'kille' | 'gok' | 'husar' | 'kavall' | 'vardshus', string> = {
  // Narren: mössa med tre flikar och bjällror, pipkrage.
  kille: [
    `<path d="M50 23 Q40 6 26 9 Q37 13 44 25 Z" fill="${R}" ${ol}/>`,
    `<path d="M70 23 Q80 6 94 9 Q83 13 76 25 Z" fill="${Y}" ${ol}/>`,
    `<path d="M47 24 Q60 1 73 24 Z" fill="${B}" ${ol}/>`,
    `<circle cx="26" cy="9" r="3.2" fill="${Y}" ${thin}/><circle cx="94" cy="9" r="3.2" fill="${R}" ${thin}/><circle cx="60" cy="4" r="3" fill="${Y}" ${thin}/>`,
    head(31),
    smile(31),
    `<path d="M44 42 l4 -3.5 l4 3.5 l4 -3.5 l4 3.5 l4 -3.5 l4 3.5 l4 -3.5 l4 3.5 l-3 4 h-26 z" fill="${PAPER}" ${thin}/>`,
    `<path d="M16 60 Q16 48 34 46 H86 Q104 48 104 60 Z" fill="${R}" ${ol}/>`,
    `<path d="M60 46 V60 M49 48 L45 60 M71 48 L75 60" stroke="${Y}" stroke-width="2.2"/>`,
  ].join(''),
  // Kungen med göken på handen.
  gok: [
    `<path d="M48 22 L46 8 L53 14 L60 5 L67 14 L74 8 L72 22 Z" fill="${Y}" ${ol}/>`,
    `<circle cx="60" cy="5" r="2" fill="${R}" ${thin}/>`,
    head(29),
    `<path d="M51.5 32 Q60 47 68.5 32 Q64 35 60 35 Q56 35 51.5 32 Z" fill="${INK}"/>`,
    `<path d="M16 60 Q16 44 34 42 H86 Q104 44 104 60 Z" fill="${B}" ${ol}/>`,
    `<path d="M50 42 L60 56 L70 42 Z" fill="${R}" ${thin}/>`,
    `<path d="M39 52 H47 M73 52 H81" stroke="${Y}" stroke-width="2.2"/>`,
    `<circle cx="90" cy="50" r="4" fill="${H}" ${thin}/>`,
    `<ellipse cx="92" cy="41" rx="7" ry="4.5" fill="${Y}" ${thin} transform="rotate(-15 92 41)"/>`,
    `<circle cx="98" cy="36" r="3.6" fill="${Y}" ${thin}/>`,
    `<path d="M101 35 L106 36.5 L101 38 Z" fill="${INK}"/>`,
    `<path d="M85 43 L79 47 L86 45 Z" fill="${B}" ${thin}/>`,
  ].join(''),
  // Husaren: hög hatt med plym, mustasch, snörad dolma och päls över axeln.
  husar: [
    `<path d="M51 22 L53 5 H67 L69 22 Z" fill="${B}" ${ol}/>`,
    `<path d="M53 10 H67 M52 16 H68" stroke="${Y}" stroke-width="1.8"/>`,
    `<path d="M65 6 Q70 1 74 2 Q70 5 67 9 Z" fill="${R}" ${thin}/>`,
    head(30),
    `<path d="M52 35 Q56 32 60 35 Q64 32 68 35 Q64 38 60 36 Q56 38 52 35 Z" fill="${INK}"/>`,
    `<path d="M16 60 Q16 44 34 42 H86 Q104 44 104 60 Z" fill="${R}" ${ol}/>`,
    `<path d="M48 46 H72 M46 51 H74 M44 56 H76" stroke="${Y}" stroke-width="1.8"/>`,
    `<path d="M82 42 Q95 48 91 60 H85 Z" fill="${B}" ${ol}/>`,
    `<path d="M33 58 L24 34" stroke="${INK}" stroke-width="2"/><path d="M29 46 h-7" stroke="${Y}" stroke-width="2"/>`,
  ].join(''),
  // Kavaljeren: bredbrättad hatt med fjäder, spetskrage och skärp.
  kavall: [
    `<path d="M50 18 Q51 7 60 7 Q69 7 70 18 Z" fill="${INK}"/>`,
    `<ellipse cx="60" cy="18" rx="21" ry="4" fill="${INK}"/>`,
    `<path d="M68 14 Q84 2 94 9 Q84 8 72 17 Z" fill="${Y}" ${thin}/>`,
    `<path d="M50 22 Q46 34 50 42 M70 22 Q74 34 70 42" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    head(30),
    smile(30),
    `<path d="M46 41 H74 L70 47 H50 Z" fill="${PAPER}" ${thin}/>`,
    `<path d="M16 60 Q16 47 34 45 H86 Q104 47 104 60 Z" fill="${Y}" ${ol}/>`,
    `<path d="M44 47 L76 60" stroke="${B}" stroke-width="5"/>`,
  ].join(''),
  // Värdshusvärden: toppluva, förkläde och sejdel.
  vardshus: [
    `<path d="M50 23 Q49 10 60 10 Q72 10 76 18 L70 23 Z" fill="${R}" ${ol}/>`,
    `<circle cx="77" cy="17" r="3" fill="${Y}" ${thin}/>`,
    `<path d="M49 23 H71" stroke="${INK}" stroke-width="2.4"/>`,
    head(31),
    smile(31),
    `<circle cx="54" cy="34" r="2" fill="${R}" opacity="0.6"/><circle cx="66" cy="34" r="2" fill="${R}" opacity="0.6"/>`,
    `<path d="M16 60 Q16 45 34 43 H86 Q104 45 104 60 Z" fill="${B}" ${ol}/>`,
    `<path d="M50 43 H70 L73 60 H47 Z" fill="${PAPER}" ${thin}/>`,
    `<rect x="84" y="38" width="11" height="15" rx="1.5" fill="${Y}" ${ol}/>`,
    `<path d="M95 41 Q101 45 95 50" fill="none" stroke="${INK}" stroke-width="1.6"/>`,
    `<path d="M84 41 H95" stroke="${PAPER}" stroke-width="2"/>`,
  ].join(''),
};

/** Föremål och djur mitt i rutan på 120×120. */
const OBJECTS: Record<'gris' | 'krans' | 'potta' | 'blare' | 'katt' | 'ugle' | 'dragon' | 'hest', string> = {
  gris: [
    `<ellipse cx="60" cy="94" rx="40" ry="8" fill="${B}" ${ol}/>`,
    `<path d="M30 72 Q20 66 26 60" fill="none" stroke="${INK}" stroke-width="1.6"/>`,
    `<ellipse cx="56" cy="70" rx="28" ry="18" fill="${H}" ${ol}/>`,
    `<path d="M40 84 v8 M50 86 v7 M64 86 v7 M74 84 v8" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
    `<circle cx="84" cy="60" r="13" fill="${H}" ${ol}/>`,
    `<path d="M80 49 L84 40 L88 50 Z" fill="${H}" ${ol}/>`,
    `<ellipse cx="96" cy="63" rx="5" ry="6" fill="${H}" ${ol}/>`,
    `<circle cx="95" cy="62" r="1" fill="${INK}"/><circle cx="97.5" cy="64" r="1" fill="${INK}"/>`,
    `<circle cx="86" cy="56" r="1.5" fill="${INK}"/>`,
    `<circle cx="101" cy="72" r="5" fill="${R}" ${thin}/>`,
  ].join(''),
  krans: [
    `<circle cx="60" cy="58" r="30" fill="none" stroke="${INK}" stroke-width="12"/>`,
    `<circle cx="60" cy="58" r="30" fill="none" stroke="${B}" stroke-width="9.6"/>`,
    ...Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      const x = (60 + Math.cos(a) * 30).toFixed(1);
      const y = (58 + Math.sin(a) * 30).toFixed(1);
      return `<circle cx="${x}" cy="${y}" r="3" fill="${i % 2 ? Y : R}" ${thin}/>`;
    }),
    `<path d="M60 88 L46 104 L52 104 L60 94 L68 104 L74 104 Z" fill="${R}" ${ol}/>`,
    `<path d="M60 88 Q48 80 44 90 Q50 96 60 88 Q70 96 76 90 Q72 80 60 88 Z" fill="${Y}" ${ol}/>`,
  ].join(''),
  potta: [
    `<path d="M30 52 H90 L86 60 Q84 92 60 94 Q36 92 34 60 Z" fill="${B}" ${ol}/>`,
    `<path d="M36 68 Q60 74 84 68" fill="none" stroke="${Y}" stroke-width="4"/>`,
    `<path d="M88 62 Q104 64 100 78 Q96 86 84 82" fill="none" stroke="${INK}" stroke-width="5"/>`,
    `<path d="M88 62 Q104 64 100 78 Q96 86 84 82" fill="none" stroke="${B}" stroke-width="2.6"/>`,
    `<ellipse cx="60" cy="52" rx="30" ry="5" fill="${PAPER}" ${ol}/>`,
    `<ellipse cx="60" cy="100" rx="22" ry="4" fill="${INK}" opacity="0.25"/>`,
  ].join(''),
  // Blaren: en maskeradmask.
  blare: [
    `<path d="M22 54 Q24 40 42 42 Q52 44 60 50 Q68 44 78 42 Q96 40 98 54 Q96 74 76 72 Q66 70 60 62 Q54 70 44 72 Q24 74 22 54 Z" fill="${R}" ${ol}/>`,
    `<ellipse cx="42" cy="56" rx="9" ry="6" fill="${PAPER}" ${ol}/><ellipse cx="78" cy="56" rx="9" ry="6" fill="${PAPER}" ${ol}/>`,
    `<path d="M30 46 Q42 38 52 46 M68 46 Q78 38 90 46" fill="none" stroke="${Y}" stroke-width="2"/>`,
    `<path d="M22 54 Q12 62 16 80 M98 54 Q108 62 104 80" fill="none" stroke="${B}" stroke-width="2.6" stroke-linecap="round"/>`,
  ].join(''),
  katt: [
    `<path d="M38 100 Q32 72 46 60 L74 60 Q88 72 82 100 Z" fill="${INK}"/>`,
    `<path d="M82 96 Q100 96 96 78" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
    `<path d="M40 44 L42 22 L54 34 Q60 32 66 34 L78 22 L80 44 Q81 62 60 63 Q39 62 40 44 Z" fill="${INK}"/>`,
    `<ellipse cx="51" cy="44" rx="4.5" ry="3.5" fill="${Y}"/><ellipse cx="69" cy="44" rx="4.5" ry="3.5" fill="${Y}"/>`,
    `<path d="M51 41.5 V46.5 M69 41.5 V46.5" stroke="${INK}" stroke-width="2"/>`,
    `<path d="M58 52 H62 L60 54 Z" fill="${R}"/>`,
  ].join(''),
  ugle: [
    `<path d="M60 28 Q86 30 86 66 Q86 96 60 98 Q34 96 34 66 Q34 30 60 28 Z" fill="${Y}" ${ol}/>`,
    `<path d="M40 34 L46 22 L52 34 M68 34 L74 22 L80 34" fill="${Y}" ${ol}/>`,
    `<circle cx="49" cy="52" r="9" fill="${PAPER}" ${ol}/><circle cx="71" cy="52" r="9" fill="${PAPER}" ${ol}/>`,
    `<circle cx="49" cy="52" r="4" fill="${INK}"/><circle cx="71" cy="52" r="4" fill="${INK}"/>`,
    `<path d="M56 60 L60 68 L64 60 Z" fill="${R}" ${thin}/>`,
    `<path d="M46 76 q4 4 8 0 M56 80 q4 4 8 0 M66 76 q4 4 8 0" fill="none" stroke="${B}" stroke-width="2"/>`,
    `<path d="M48 98 v6 M72 98 v6" stroke="${INK}" stroke-width="2.4"/>`,
  ].join(''),
  // Draken: från sidan, med vinge, taggar och svans.
  dragon: [
    `<path d="M14 96 Q6 84 18 80 Q30 78 36 88 Q42 96 52 92" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`,
    `<path d="M14 96 Q6 84 18 80 Q30 78 36 88 Q42 96 52 92" fill="none" stroke="${R}" stroke-width="4.6" stroke-linecap="round"/>`,
    `<path d="M8 98 L14 92 L16 102 Z" fill="${R}" ${thin}/>`,
    `<path d="M44 92 Q40 66 62 62 Q80 60 84 48 L90 36 Q96 30 104 34 L110 40 Q112 46 104 46 L96 46 Q94 60 86 72 Q80 92 64 96 Q52 98 44 92 Z" fill="${R}" ${ol}/>`,
    `<path d="M50 70 L42 64 L52 64 Z M60 64 L56 56 L64 60 Z M72 62 L72 54 L78 60 Z M84 50 L86 42" fill="${Y}" ${thin}/>`,
    `<path d="M60 70 Q46 34 66 18 Q68 34 80 30 Q76 44 86 46 Q76 56 60 70 Z" fill="${B}" ${ol}/>`,
    `<path d="M62 64 Q60 42 68 26 M66 62 Q70 46 78 38" fill="none" stroke="${INK}" stroke-width="0.9"/>`,
    `<path d="M96 34 L94 24 L100 32 M102 34 L104 24 L106 34" fill="${Y}" ${thin}/>`,
    `<circle cx="100" cy="39" r="2" fill="${Y}" stroke="${INK}" stroke-width="0.8"/>`,
    `<path d="M110 44 Q116 42 118 38 M110 44 Q116 46 118 50" fill="none" stroke="${Y}" stroke-width="2" stroke-linecap="round"/>`,
    `<path d="M56 94 L54 104 L60 104 M74 92 L74 104 L80 104" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="M52 80 Q64 86 76 78" fill="none" stroke="${Y}" stroke-width="2"/>`,
  ].join(''),
  hest: [
    `<path d="M40 100 L44 70 Q40 46 58 32 L62 22 L68 32 Q86 36 92 58 Q94 66 86 68 Q78 66 74 60 L70 72 L76 100 Z" fill="${B}" ${ol}/>`,
    `<path d="M58 32 Q46 40 44 56 Q40 64 40 76" fill="none" stroke="${Y}" stroke-width="4"/>`,
    `<circle cx="76" cy="46" r="2.4" fill="${INK}"/>`,
    `<circle cx="88" cy="62" r="1.6" fill="${INK}"/>`,
    `<path d="M70 72 Q60 76 50 72" fill="none" stroke="${R}" stroke-width="3"/>`,
  ].join(''),
};

/** Rosetten på sifferkorten, i en ruta på 64×64. */
const ROSETTE =
  `<circle cx="32" cy="20" r="11" fill="${R}" stroke="${INK}" stroke-width="1.6"/>` +
  `<circle cx="32" cy="44" r="11" fill="${R}" stroke="${INK}" stroke-width="1.6"/>` +
  `<circle cx="20" cy="32" r="11" fill="${B}" stroke="${INK}" stroke-width="1.6"/>` +
  `<circle cx="44" cy="32" r="11" fill="${B}" stroke="${INK}" stroke-width="1.6"/>` +
  `<circle cx="32" cy="32" r="7" fill="${Y}" stroke="${INK}" stroke-width="1.6"/>`;

/** 1–12 rosetter i ett rutnät; nedre halvan vänd, som på gamla spelkort. */
function pips(n: number): string {
  const cols = n <= 3 ? 1 : n <= 8 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  // Rosetten fyller bara mitten av sin ruta, så rutorna får överlappa något.
  const size = rows <= 2 ? 46 : rows === 3 ? 38 : rows === 4 ? 30 : 24;
  const gapY = Math.min(size, 104 / rows);
  const gapX = Math.min(size + 4, 34);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, n - row * cols);
    const col = i % cols;
    const cx = 60 + (col - (inRow - 1) / 2) * gapX;
    const cy = 60 + (row - (rows - 1) / 2) * gapY;
    out.push(`<svg x="${cx - size / 2}" y="${cy - size / 2}" width="${size}" height="${size}" viewBox="0 0 64 64">${ROSETTE}</svg>`);
  }
  return out.join('');
}

/** Gnavs 0-kort: en tom kartusch. */
const ZERO = `<ellipse cx="60" cy="60" rx="24" ry="32" fill="none" stroke="${B}" stroke-width="3"/><ellipse cx="60" cy="60" rx="18" ry="26" fill="none" stroke="${R}" stroke-width="1.2"/>`;

const PERSONS: Partial<Record<CardKind, keyof typeof BUSTS>> = {
  kille: 'kille',
  narr: 'kille',
  gok: 'gok',
  gjok: 'gok',
  husar: 'husar',
  kavall: 'kavall',
  vardshus: 'vardshus',
  hus: 'vardshus',
};
const THINGS: Partial<Record<CardKind, keyof typeof OBJECTS>> = {
  gris: 'gris',
  krans: 'krans',
  potta: 'potta',
  potte: 'potta',
  blare: 'blare',
  katt: 'katt',
  ugle: 'ugle',
  dragon: 'dragon',
  hest: 'hest',
};

/** Ärmsömmar på de breda axlarna, så att överkroppen läses som en person. */
const SLEEVES = `<path d="M30 60 Q32 50 38 46 M90 60 Q88 50 82 46" fill="none" stroke="${INK}" stroke-width="0.9"/>`;

function frame(inner: string): string {
  return `<svg class="kort-klassisk" viewBox="0 0 120 120" aria-hidden="true"><rect x="0.6" y="0.6" width="118.8" height="118.8" fill="${PAPER}" stroke="${INK}" stroke-width="1.2"/>${inner}</svg>`;
}

/** Dubbelhövdad: överkroppen och samma bild vänd 180°, med en linje emellan. */
export function doubleHeaded(bust: string): string {
  return `<g>${bust}${SLEEVES}</g><g transform="rotate(180 60 60)">${bust}${SLEEVES}</g><path d="M0 60 H120" stroke="${INK}" stroke-width="1"/>`;
}

function lattice(): string {
  const lines: string[] = [];
  for (let i = -132; i <= 82; i += 7) {
    lines.push(`M${i} 0 L${i + 132} 132`, `M${i + 132} 0 L${i} 132`);
  }
  return `<path d="${lines.join(' ')}" stroke="${B}" stroke-width="1"/>`;
}

export const klassisk: Theme = {
  id: 'klassisk',
  name: t('Klassisk'),
  description: t('Dubbelhövdade figurer i rött, blått och gult, i den gamla svenska stilen.'),
  tokens: {
    cardBg: PAPER,
    cardText: INK,
    ink: INK,
    accent: R,
    border: INK,
    radius: '6px',
    fontDisplay: "'Old Standard TT', Georgia, serif",
    fontValue: "'Old Standard TT', Georgia, serif",
  },
  fonts: ['Old+Standard+TT:wght@400;700'],
  pictures: {
    kille: t('Narren'),
    gok: t('Kungen med göken på handen'),
    husar: t('Husaren'),
    gris: t('Grisen'),
    kavall: t('Kavaljeren'),
    vardshus: t('Värdshusvärden'),
    krans: t('Kransen'),
    potta: t('Pottan'),
    blare: t('Maskeradmasken'),
  },
  renderFace(kind) {
    if (isNumberKind(kind)) {
      const n = Number(kind);
      return frame(n === 0 ? ZERO : pips(n));
    }
    const person = PERSONS[kind];
    if (person) return frame(doubleHeaded(BUSTS[person]));
    return frame(OBJECTS[THINGS[kind]!]);
  },
  renderBack() {
    return `<svg class="kort-back-svg" viewBox="0 0 100 150" preserveAspectRatio="none" aria-hidden="true">
<rect width="100" height="150" fill="${PAPER}"/>
<svg x="9" y="9" width="82" height="132" viewBox="0 0 82 132">${lattice()}</svg>
<rect x="9" y="9" width="82" height="132" fill="none" stroke="${B}" stroke-width="2"/>
<rect x="5" y="5" width="90" height="140" fill="none" stroke="${INK}" stroke-width="0.8"/>
<ellipse cx="50" cy="75" rx="19" ry="26" fill="${PAPER}" stroke="${B}" stroke-width="2"/>
<ellipse cx="50" cy="75" rx="15" ry="22" fill="none" stroke="${R}" stroke-width="1"/>
<text x="50" y="84" text-anchor="middle" fill="${B}" font-family="'Old Standard TT', Georgia, serif" font-weight="700" font-size="24">K</text></svg>`;
  },
};
