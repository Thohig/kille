import { computed, effect, signal } from '@preact/signals';
import { AVAILABLE_THEMES, DEFAULT_THEME, getTheme, isAvailableTheme, themeCss, type Theme, type ThemeId, installGravyrDefs } from '../themes';
import { load, save } from './storage';

const KEY = 'kille.theme';

/** Ett sparat val av en parkerad lek ger standardleken. */
function initial(): ThemeId {
  const saved = load(KEY);
  return isAvailableTheme(saved) ? saved : DEFAULT_THEME;
}

/** Sparat val. */
export const theme = signal<ThemeId>(initial());
/** Tillfälligt val medan "Välj kortlek" är öppen. */
export const previewTheme = signal<ThemeId | null>(null);
export const activeTheme = computed(() => previewTheme.value ?? theme.value);

const RANK_KEY = 'kille.rang';
/** Sparat val: visa hur högt korten är ("10 av 21") i Kille och Esskille. Av som standard. */
export const rankSetting = signal<boolean>(load(RANK_KEY) === 'ja');
/** Tillfälligt val medan "Välj kortlek" är öppen. */
export const previewRank = signal<boolean | null>(null);
export const showRank = computed(() => previewRank.value ?? rankSetting.value);
export function saveShowRank(on: boolean): void {
  rankSetting.value = on;
  previewRank.value = null;
  save(RANK_KEY, on ? 'ja' : 'nej');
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
  AVAILABLE_THEMES.forEach(loadFonts);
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
