import { describe, expect, it } from 'vitest';
import { createDeck, GNAV_KINDS, KINDS, kindOf } from '../engine/cards';
import { contrast } from './contrast';
import { cardFaceHtml, THEMES } from './index';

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
