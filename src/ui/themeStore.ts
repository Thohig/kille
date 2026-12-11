import { computed, effect, signal } from '@preact/signals';
import { DEFAULT_THEME, getTheme, themeCss, THEMES, type Theme, type ThemeId, installGravyrDefs } from '../themes';
import { load, save } from './storage';

const KEY = 'kille.theme';

function initial(): ThemeId {
  return getTheme(load(KEY) ?? DEFAULT_THEME).id;
}

/** Sparat val. */
export const theme = signal<ThemeId>(initial());
/** Tillfälligt val medan "Välj kortlek" är öppen. */
export const previewTheme = signal<ThemeId | null>(null);
export const activeTheme = computed(() => previewTheme.value ?? theme.value);

export function hasChosenTheme(): boolean {
  return load(KEY) !== null;
}

export function prefersDark(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
}

export function saveTheme(id: ThemeId): void {
  theme.value = id;
  previewTheme.value = null;
  save(KEY, id);
}

const loadedFonts = new Set<string>(['Young+Serif', 'Inter:wght@400;600;700']);

/** Laddar bara de Google Fonts som temat behöver. */
export function loadFonts(t: Theme): void {
  for (const family of t.fonts) {
    if (loadedFonts.has(family)) continue;
    loadedFonts.add(family);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${family}&display=swap`;
    document.head.appendChild(link);
  }
}

export function loadAllFonts(): void {
  THEMES.forEach(loadFonts);
}

export function installThemes(): void {
  const style = document.createElement('style');
  style.id = 'kille-teman';
  style.textContent = themeCss();
  document.head.appendChild(style);
  installGravyrDefs();
  effect(() => {
    const t = getTheme(activeTheme.value);
    document.body.dataset.theme = t.id;
    loadFonts(t);
  });
}
