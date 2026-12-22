import { signal } from '@preact/signals';

/**
 * Smal skärm, eller en telefon på högkant som har vridits (låg höjd). Då ritas spelborden med en
 * fast zon för eget kort och knappar. Liggande läge skiljer sig bara i CSS:en (`.sida-mobil`).
 * Samma gränser står i styles.css och måste följas åt.
 */
export const MOBILE = '(max-width: 767.98px), (max-height: 500px)';

const query = typeof matchMedia === 'undefined' ? null : matchMedia(MOBILE);

export const isMobile = signal(query?.matches ?? false);
query?.addEventListener('change', (e) => (isMobile.value = e.matches));
