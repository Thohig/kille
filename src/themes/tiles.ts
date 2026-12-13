// Mahjongbrickor i gravyrstil, som matchar Medeltiden och Svenskt 1700-tal: sepia på papper,
// skraffering med grv-h1 och grv-h3 (gravyr/defs.ts) och två dämpade accenter. Rostrött för 萬,
// mitten av cirkel 1 och röd drake; olivgrönt för bambu och grön drake. Bambu 1 är en fågel och
// vit drake en dubbel ram. Baksidan lånar killekortens baksidesmönster, och en skrafferad kant
// nertill visar brickans tjocklek. Rena strängfunktioner: UI:t lägger in dem i sidan.
import { PAPER, SEPIA } from './gravyr/defs';

export const TILE_COLORS = {
  sepia: SEPIA,
  paper: PAPER,
  rust: '#8E3B26',
  olive: '#4F5A2E',
} as const;

const { sepia, paper, rust, olive } = TILE_COLORS;

/** Brickans mått i viewBox: framsidan är 60×78, och kanten under gör den 86 hög. */
export const TILE_W = 60;
export const TILE_H = 86;

const CJK = `'Noto Serif SC','Noto Serif CJK SC','Songti SC','STSong','SimSun',serif`;
const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
const WINDS = ['東', '南', '西', '北'];

function shell(inner: string, face = `fill="${paper}"`): string {
  return (
    `<svg viewBox="0 0 ${TILE_W} ${TILE_H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
    // Tjockleken: en skrafferad kant under framsidan.
    `<rect x="0.6" y="7" width="58.8" height="78.4" rx="6" fill="url(#grv-h3)" stroke="${sepia}" stroke-width="1.2"/>` +
    `<rect x="0.6" y="0.6" width="58.8" height="77" rx="6" ${face} stroke="${sepia}" stroke-width="1.2"/>` +
    inner +
    `</svg>`
  );
}

function corner(text: string, color: string): string {
  return `<text x="5" y="13" font-family="'IM Fell English SC',Georgia,serif" font-size="11" fill="${color}">${text}</text>`;
}

/** Hörnmarkeringens färg (kontrollerad mot papperet i themes.test.ts). */
export function cornerColor(kind: string): string {
  if (kind === 'd1') return rust;
  if (kind === 'd2') return olive;
  return sepia;
}

// ── Cirklar ──────────────────────────────────────────────────────────

const CIRCLE_POS: Record<number, [number, number][]> = {
  2: [[30, 28], [30, 60]],
  3: [[17, 24], [30, 44], [43, 64]],
  4: [[19, 30], [41, 30], [19, 58], [41, 58]],
  5: [[18, 26], [42, 26], [30, 44], [18, 62], [42, 62]],
  6: [[19, 24], [41, 24], [19, 44], [41, 44], [19, 64], [41, 64]],
  7: [[14, 21], [30, 27], [46, 33], [19, 50], [41, 50], [19, 66], [41, 66]],
  8: [[19, 21], [41, 21], [19, 36], [41, 36], [19, 51], [41, 51], [19, 66], [41, 66]],
  9: [[16, 26], [30, 26], [44, 26], [16, 44], [30, 44], [44, 44], [16, 62], [30, 62], [44, 62]],
};
const CIRCLE_R: Record<number, number> = { 2: 10, 3: 8.5, 4: 9, 5: 8, 6: 7.2, 7: 6.4, 8: 6.2, 9: 6.2 };

function pip(cx: number, cy: number, r: number): string {
  return (
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#grv-h1)" stroke="${sepia}" stroke-width="1"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${(r * 0.55).toFixed(2)}" fill="${paper}" stroke="${sepia}" stroke-width="0.8"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${(r * 0.2).toFixed(2)}" fill="${sepia}"/>`
  );
}

function circles(n: number): string {
  if (n === 1) {
    const dots = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return `<circle cx="${(30 + Math.cos(a) * 15.5).toFixed(2)}" cy="${(44 + Math.sin(a) * 15.5).toFixed(2)}" r="1.3" fill="${sepia}"/>`;
    }).join('');
    return (
      `<circle cx="30" cy="44" r="20" fill="url(#grv-h1)" stroke="${sepia}" stroke-width="1.2"/>` +
      `<circle cx="30" cy="44" r="13" fill="${paper}" stroke="${sepia}" stroke-width="1"/>` +
      dots +
      `<circle cx="30" cy="44" r="8" fill="${rust}" stroke="${sepia}" stroke-width="0.8"/>` +
      `<circle cx="30" cy="44" r="2.4" fill="${paper}"/>`
    );
  }
  return CIRCLE_POS[n].map(([x, y]) => pip(x, y, CIRCLE_R[n])).join('');
}

// ── Bambu ────────────────────────────────────────────────────────────

const STICK_POS: Record<number, [number, number][]> = {
  2: [[30, 29], [30, 59]],
  3: [[30, 29], [20, 59], [40, 59]],
  4: [[20, 29], [40, 29], [20, 59], [40, 59]],
  5: [[17, 29], [43, 29], [30, 44], [17, 59], [43, 59]],
  6: [[16, 30], [30, 30], [44, 30], [16, 58], [30, 58], [44, 58]],
  7: [[30, 23], [16, 44], [30, 44], [44, 44], [16, 64], [30, 64], [44, 64]],
  8: [[13, 30], [24, 30], [36, 30], [47, 30], [13, 58], [24, 58], [36, 58], [47, 58]],
  9: [[16, 24], [30, 24], [44, 24], [16, 44], [30, 44], [44, 44], [16, 64], [30, 64], [44, 64]],
};

function stick(cx: number, cy: number, h: number): string {
  const y = cy - h / 2;
  return (
    `<rect x="${cx - 3.2}" y="${y}" width="6.4" height="${h}" rx="2.6" fill="url(#grv-h1)" stroke="${olive}" stroke-width="1.1"/>` +
    `<path d="M${cx - 3.2} ${cy} H${cx + 3.2} M${cx - 2} ${y + 2.5} V${y + h - 2.5}" stroke="${olive}" stroke-width="0.8" fill="none"/>`
  );
}

function bamboo(n: number): string {
  if (n === 1) {
    // Bambu 1 är en fågel.
    return (
      `<g stroke="${olive}" stroke-width="1.2" stroke-linejoin="round">` +
      `<path d="M14 54 C17 38 34 31 43 35 C50 38 50 46 44 50 C37 56 24 59 14 54 Z" fill="url(#grv-h1)"/>` +
      `<path d="M23 46 C29 37 39 37 42 43 C36 46 29 48 23 46 Z" fill="${paper}"/>` +
      `<circle cx="45" cy="31" r="6.2" fill="url(#grv-h1)"/>` +
      `<path d="M14 54 L5 61 M16 56 L8 66 M19 57 L13 69" fill="none"/>` +
      `<path d="M29 58 L27 69 M36 56 L37 69 M24 69 H31 M33 69 H40" fill="none" stroke="${sepia}"/>` +
      `</g>` +
      `<path d="M50.5 29.5 L57 31.5 L50.5 33.5 Z" fill="${sepia}"/>` +
      `<circle cx="46.4" cy="30" r="1.3" fill="${sepia}"/>`
    );
  }
  const h = n >= 7 ? 17 : n === 5 ? 15 : 22;
  return STICK_POS[n].map(([x, y]) => stick(x, y, h)).join('');
}

// ── Tecken, vindar, drakar och blommor ───────────────────────────────

function glyph(text: string, y: number, size: number, color: string): string {
  return `<text x="30" y="${y}" text-anchor="middle" font-family="${CJK}" font-size="${size}" fill="${color}">${text}</text>`;
}

function flower(n: number): string {
  // Blommor (1–4) har 5–8 kronblad, årstider (5–8) en sol med 8–14 strålar. Siffran står i hörnet.
  if (n <= 4) {
    const count = n + 4;
    const petals = Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2;
      const x = (30 + Math.cos(a) * 9).toFixed(2);
      const y = (40 + Math.sin(a) * 9).toFixed(2);
      return `<ellipse cx="${x}" cy="${y}" rx="6.5" ry="4" transform="rotate(${((i * 360) / count).toFixed(1)} ${x} ${y})" fill="url(#grv-h1)" stroke="${olive}" stroke-width="1"/>`;
    }).join('');
    return `${petals}<circle cx="30" cy="40" r="4.5" fill="${rust}" stroke="${sepia}" stroke-width="0.8"/><path d="M30 52 C29 60 31 66 30 72" stroke="${olive}" stroke-width="1.3" fill="none"/>`;
  }
  const count = 8 + (n - 5) * 2;
  const rays = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return `<path d="M${(30 + Math.cos(a) * 12).toFixed(2)} ${(44 + Math.sin(a) * 12).toFixed(2)} L${(30 + Math.cos(a) * 19).toFixed(2)} ${(44 + Math.sin(a) * 19).toFixed(2)}" stroke="${sepia}" stroke-width="1.2"/>`;
  }).join('');
  return `${rays}<circle cx="30" cy="44" r="10" fill="url(#grv-h1)" stroke="${sepia}" stroke-width="1.1"/>`;
}

/** Mitten av brickan för en sort. Okända sorter ger en tom bricka. */
function faceArt(kind: string): string {
  const n = Number(kind.slice(1));
  switch (kind[0]) {
    case 'c':
      return circles(n);
    case 'b':
      return bamboo(n);
    case 't':
      return glyph(NUMERALS[n - 1], 38, 24, sepia) + glyph('萬', 68, 24, rust);
    case 'w':
      return glyph(WINDS[n - 1], 56, 36, sepia);
    case 'd':
      if (n === 1) return glyph('中', 57, 38, rust);
      if (n === 2) return glyph('發', 57, 36, olive);
      // Vit drake: en dubbel ram.
      return (
        `<rect x="12" y="17" width="36" height="54" rx="3" fill="url(#grv-h1)" stroke="${sepia}" stroke-width="1.4"/>` +
        `<rect x="17" y="22" width="26" height="44" rx="2" fill="${paper}" stroke="${sepia}" stroke-width="1.4"/>`
      );
    case 'f':
      return flower(n);
    default:
      return '';
  }
}

/** Hela framsidan. `cornerText` är hörnmarkeringen (siffra, Ö/S/V/N, R/G/V) på spelarens språk. */
export function tileFaceSvg(kind: string, cornerText: string): string {
  return shell(faceArt(kind) + corner(cornerText, cornerColor(kind)));
}

/** Baksidan, med killekortens baksidesmönster för leken som är vald. */
export function tileBackSvg(back: 'medeltid' | '1700' = 'medeltid'): string {
  return shell(`<rect x="5" y="5" width="50" height="68" rx="3" fill="none" stroke="${sepia}" stroke-width="0.9"/>`, `fill="url(#grv-back-${back})"`);
}
