import { en, messages } from './en';

/**
 * Språk. Texterna skrivs på svenska direkt i koden och slås upp i en engelsk ordlista med den
 * svenska texten som nyckel: `t('Runda {n}', { n: 3 })`. Saknas en översättning visas svenskan.
 *
 * Språket läses en gång när sidan laddas: ett sparat val först, annars svenska om webbläsaren är
 * inställd på svenska och engelska i övrigt. Byte sparas och laddar om sidan. På servern (utan
 * localStorage) är det alltid svenska, så meddelanden från servern är svenska och översätts hos
 * klienten med `translateMessage`.
 */
export type Lang = 'sv' | 'en';

export const LANG_KEY = 'kille.sprak';

/** Svenska när webbläsarens främsta språk är svenska (sv, sv-SE, sv-FI …), annars engelska. */
export function browserLang(languages: readonly string[]): Lang {
  return /^sv(-|$)/i.test(languages[0] ?? '') ? 'sv' : 'en';
}

function readLang(): Lang {
  if (typeof window === 'undefined') return 'sv';
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === 'sv' || saved === 'en') return saved;
  } catch {
    /* ignoreras */
  }
  const nav = window.navigator;
  return browserLang(nav?.languages?.length ? nav.languages : [nav?.language ?? '']);
}

let current: Lang = readLang();

export function lang(): Lang {
  return current;
}

/** Byter språk för den här körningen (tester). I webbläsaren: använd `chooseLang`. */
export function setLang(l: Lang): void {
  current = l;
}

/** Sparar språket och laddar om sidan, så att alla texter byts. */
export function chooseLang(l: Lang): void {
  try {
    window.localStorage.setItem(LANG_KEY, l);
  } catch {
    /* ignoreras */
  }
  location.reload();
}

export type Params = Record<string, string | number>;

function fill(text: string, params?: Params): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

/** Översätter en svensk text. Platshållare skrivs `{namn}` och fylls från `params`. */
export function t(sv: string, params?: Params): string {
  return fill(current === 'en' ? (en[sv] ?? sv) : sv, params);
}

/** Väljer text efter språk direkt, när meningarna är för olika för en ordlista. */
export function pick<T>(sv: T, enText: T): T {
  return current === 'en' ? enText : sv;
}

let patterns: { re: RegExp; keys: string[]; text: string }[] | null = null;

/**
 * Översätter ett färdigt meddelande, till exempel ett fel från servern, där värdena redan är
 * ifyllda. Provar först texten som den är och sedan varje nyckel med platshållare som mönster.
 */
export function translateMessage(message: string): string {
  if (current === 'sv') return message;
  if (en[message]) return en[message];
  // Bara meddelandenas nycklar: korta gränssnittsnycklar som '{a} och {b}' skulle annars matcha vad som helst.
  patterns ??= Object.entries(messages)
    .filter(([k]) => /\{\w+\}/.test(k))
    .map(([k, text]) => {
      const keys: string[] = [];
      const src = k
        .split(/(\{\w+\})/)
        .map((part) => {
          const m = /^\{(\w+)\}$/.exec(part);
          if (m) {
            keys.push(m[1]);
            return '(.+?)';
          }
          return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        })
        .join('');
      return { re: new RegExp(`^${src}$`), keys, text };
    });
  for (const p of patterns) {
    const m = p.re.exec(message);
    // Spelets namn är också en svensk text ("Hjärter"); övriga värden är antal och id.
    if (m) return fill(p.text, Object.fromEntries(p.keys.map((k, i) => [k, k === 'game' ? (en[m[i + 1]] ?? m[i + 1]) : m[i + 1]])));
  }
  return message;
}
