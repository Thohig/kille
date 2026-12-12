import { signal } from '@preact/signals';

export type Route =
  | { name: 'start' }
  | { name: 'botar' }
  | { name: 'samma-enhet' }
  | { name: 'spel' }
  | { name: 'skapa-rum' }
  | { name: 'ga-med' }
  | { name: 'kortleken' }
  | { name: 'harpan' }
  | { name: 'spindelharpan' }
  | { name: 'pyramiden' }
  | { name: 'rum'; code: string }
  | { name: 'bord'; code: string };

export function parseHash(hash: string): Route {
  const h = decodeURIComponent(hash.replace(/^#\/?/, ''));
  const rum = /(?:^|&)rum=([A-Za-z0-9]{4,12})/.exec(h);
  if (rum) return { name: 'rum', code: rum[1].toUpperCase() };
  const bord = /(?:^|&)bord=([A-Za-z0-9]{4,12})/.exec(h);
  if (bord) return { name: 'bord', code: bord[1].toUpperCase() };
  switch (h) {
    case 'botar':
    case 'samma-enhet':
    case 'spel':
    case 'skapa-rum':
    case 'ga-med':
    case 'kortleken':
    case 'harpan':
    case 'spindelharpan':
    case 'pyramiden':
      return { name: h };
    default:
      return { name: 'start' };
  }
}

export const route = signal<Route>(parseHash(location.hash));
addEventListener('hashchange', () => (route.value = parseHash(location.hash)));

export function go(hash: string): void {
  location.hash = hash;
}

export const showThemePicker = signal(false);
