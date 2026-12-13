import { describe, expect, it } from 'vitest';
import { createDeck, createFrenchDeck, GNAV_KINDS, isKnownKind, KINDS, kindOf } from '../engine/cards';
import { SUIT_COLORS } from './french';
import { contrast } from './contrast';
import { cornerColor, TILE_COLORS, tileBackSvg, tileFaceSvg } from './tiles';
import { AVAILABLE_THEMES, cardFaceHtml, DEFAULT_THEME, getTheme, PARKED_THEMES, THEMES } from './index';

describe('kortlekar', () => {
  it('varje sort har en figur eller siffra i varje tema', () => {
    for (const theme of THEMES) {
      for (const k of [...KINDS, ...GNAV_KINDS]) {
        const face = theme.renderFace(k.key);
        expect(face.length, `${theme.id}/${k.key}`).toBeGreaterThan(20);
        expect(face).not.toContain('undefined');
      }
      expect(theme.renderBack()).toContain('<svg');
    }
  });

  it('renderar alla 42 kort i båda lekarna i alla teman', () => {
    const out: Record<string, string[]> = {};
    for (const theme of THEMES) {
      out[theme.id] = createDeck('kille').map((c) => cardFaceHtml(theme, kindOf(c)));
      out[`${theme.id}-gnav`] = createDeck('gnav').map((c) => cardFaceHtml(theme, kindOf(c)));
      expect(out[theme.id]).toHaveLength(42);
      expect(out[`${theme.id}-gnav`]).toHaveLength(42);
    }
    expect(out).toMatchSnapshot();
  });

  it('renderar vanliga kortleken (Hjärter) i alla teman', () => {
    const out: Record<string, string[]> = {};
    for (const theme of THEMES) {
      const faces = createFrenchDeck().map((c) => cardFaceHtml(theme, kindOf(c)));
      expect(faces).toHaveLength(52);
      for (const f of faces) {
        expect(f).toContain('<svg');
        expect(f).not.toContain('undefined');
      }
      out[theme.id] = faces.filter((_, i) => i % 13 === 0 || i % 13 === 10);
    }
    expect(out).toMatchSnapshot();
  });

  it('röda färger i hörnet har minst 4.5:1 i kontrast', () => {
    for (const t of THEMES) {
      expect(contrast(SUIT_COLORS[t.id].cornerRed, t.tokens.cardBg), t.id).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('bara Medeltiden och Svenskt 1700-tal går att välja; standard är Medeltiden', () => {
    expect(AVAILABLE_THEMES.map((t) => t.id)).toEqual(['gravyr-medeltid', 'gravyr-1700']);
    expect(DEFAULT_THEME).toBe('gravyr-medeltid');
    expect(getTheme('finns-inte').id).toBe('gravyr-medeltid');
    // Parkerade lekar finns kvar och kan fortfarande ritas.
    for (const id of PARKED_THEMES) expect(getTheme(id).id).toBe(id);
  });

  it('värde och namn har minst 4.5:1 i kontrast', () => {
    for (const t of THEMES) {
      const { cardBg, cardText, nameColor } = t.tokens;
      expect(contrast(cardText, cardBg), `${t.id} värde`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(nameColor ?? cardText, cardBg), `${t.id} namn`).toBeGreaterThanOrEqual(4.5);
    }
    // Minimal: gråa 0-kort.
    expect(contrast('#767676', '#ffffff')).toBeGreaterThanOrEqual(4.5);
  });

  it('regelmotorn och nätverket importerar inget från teman', async () => {
    const files = import.meta.glob(['../engine/**/*.ts', '../net/**/*.ts', '../bots/**/*.ts'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    expect(Object.keys(files).length).toBeGreaterThan(5);
    for (const [file, src] of Object.entries(files)) {
      expect(src, file).not.toMatch(/from ['"][^'"]*themes/);
    }
  });
});

describe('kort från en värd man inte kan lita på', () => {
  it('känner igen lekarnas sorter och inget annat', () => {
    for (const card of [...createDeck(), ...createFrenchDeck()]) expect(isKnownKind(kindOf(card))).toBe(true);
    for (const k of ['<img src=x onerror=alert(1)>', 'hj-1', 'hj-15', 'kille ', '', 'constructor', 7, null, {}]) {
      expect(isKnownKind(k), String(k)).toBe(false);
    }
  });

  it('ritar en okänd sort som baksida, så att den aldrig blir HTML', () => {
    const evil = '<img src=x onerror=alert(1)>' as never;
    for (const theme of THEMES) {
      const html = cardFaceHtml(theme, evil);
      expect(html).toBe(theme.renderBack());
      expect(html).not.toContain('onerror');
    }
  });
});

describe('mahjongbrickor', () => {
  const kinds = [
    ...['b', 'c', 't'].flatMap((s) => Array.from({ length: 9 }, (_, i) => `${s}${i + 1}`)),
    'w1', 'w2', 'w3', 'w4', 'd1', 'd2', 'd3',
    ...Array.from({ length: 8 }, (_, i) => `f${i + 1}`),
  ];

  it('ritar alla 42 sorter, var och en olika, med hörnmarkering och skrafferad kant', () => {
    const faces = kinds.map((k) => tileFaceSvg(k, 'X'));
    expect(new Set(faces).size).toBe(kinds.length);
    for (const f of faces) {
      expect(f).toContain('url(#grv-h3)');
      expect(f).toContain('>X</text>');
    }
    expect(tileFaceSvg('b1', '1')).toContain(TILE_COLORS.olive);
    expect(tileFaceSvg('t5', '5')).toContain('萬');
    expect(tileFaceSvg('t5', '5')).toContain(TILE_COLORS.rust);
    expect(tileFaceSvg('c1', '1')).toContain(TILE_COLORS.rust);
    expect(tileBackSvg('1700')).toContain('url(#grv-back-1700)');
  });

  it('hörnmarkeringar och accenter har minst 4.5:1 i kontrast mot papperet', () => {
    for (const k of kinds) expect(contrast(cornerColor(k), TILE_COLORS.paper), k).toBeGreaterThanOrEqual(4.5);
    for (const c of [TILE_COLORS.sepia, TILE_COLORS.rust, TILE_COLORS.olive]) expect(contrast(c, TILE_COLORS.paper), c).toBeGreaterThanOrEqual(4.5);
  });
});
