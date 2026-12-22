import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { en, messages } from './en';
import { browserLang, setLang, t, translateMessage } from '.';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'i18n' ? [] : files(p);
    return /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : [];
  });
}

/** Alla t('…')-anrop med en bokstavlig text, i hela src/. */
function usedKeys(): { key: string; file: string }[] {
  const out: { key: string; file: string }[] = [];
  const re = /\bt\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
  for (const file of files('src')) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(re)) {
      if (m[1] === '`' && m[2].includes('${')) continue;
      out.push({ key: m[2].replace(/\\(['"`\\])/g, '$1').replace(/\\n/g, '\n'), file });
    }
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('språk', () => {
  afterEach(() => setLang('sv'));

  it('webbläsarens främsta språk avgör: svenska bara när det är svenska', () => {
    expect(browserLang(['sv-SE', 'en-US'])).toBe('sv');
    expect(browserLang(['sv'])).toBe('sv');
    expect(browserLang(['SV-fi'])).toBe('sv');
    expect(browserLang(['en-US', 'sv-SE'])).toBe('en');
    expect(browserLang(['de-DE'])).toBe('en');
    expect(browserLang(['svx'])).toBe('en');
    expect(browserLang([])).toBe('en');
  });

  it('svenska fyller platshållare', () => {
    expect(t('Runda {n}', { n: 3 })).toBe('Runda 3');
  });

  it('varje text i t() har en engelsk översättning', () => {
    const missing = [...new Set(usedKeys().filter(({ key }) => !(key in en)).map(({ key, file }) => `${file}: ${key}`))];
    expect(missing).toEqual([]);
  });

  it('översättningarna har samma platshållare som svenskan', () => {
    const wrong = Object.entries(en).filter(([k, v]) => placeholders(k).join() !== placeholders(v).join()).map(([k]) => k);
    expect(wrong).toEqual([]);
  });

  it('översätter meddelanden med ifyllda värden', () => {
    setLang('en');
    expect(t('Språk')).toBe('Language');
    const key = Object.keys(messages).find((k) => /\{\w+\}/.test(k));
    if (key) {
      const sv = key.replace(/\{(\w+)\}/g, 'X');
      expect(translateMessage(sv)).toBe(en[key].replace(/\{(\w+)\}/g, 'X'));
    }
    expect(translateMessage('Hjärter kräver minst 4 spelare.')).toBe('Hearts needs at least 4 players.');
    expect(translateMessage('Helt okänd text')).toBe('Helt okänd text');
  });
});
