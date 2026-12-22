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

/** Patienserna är parkerade: koden finns kvar men de nås bara under utveckling (npm run dev). */
export const PATIENCE_PARKED = !import.meta.env.DEV;
/**
 * Parkerade spel (just nu inga): syns inte i spelväljarna och nya partier med dem går inte att skapa
 * i det byggda spelet. Under `npm run dev` syns de, märkta "parkerad".
 */
export const GAMES_PARKED = !import.meta.env.DEV;

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#\/?/, '');
  let h = raw;
  try {
    h = decodeURIComponent(raw);
  } catch {
    // Ett trasigt %-tecken i en delad länk ska inte stoppa appen.
  }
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
      return { name: h };
    case 'harpan':
    case 'spindelharpan':
    case 'pyramiden':
      return PATIENCE_PARKED ? { name: 'start' } : { name: h };
    default:
      return { name: 'start' };
  }
}

export const route = signal<Route>(parseHash(location.hash));
addEventListener('hashchange', () => (route.value = parseHash(location.hash)));

export function go(hash: string): void {
  // Ligger Välj kortlek öppen tar den nya sidan över rutans plats i historiken.
  if (isPickerEntry()) location.replace(`#${hash}`);
  else location.hash = hash;
}

/**
 * Som go, men ersätter adressen i historiken. För omdirigeringar: annars leder webbläsarens Bakåt
 * till sidan som genast skickar vidare igen.
 */
export function redirect(hash: string): void {
  history.replaceState(null, '', `#${hash}`);
  route.value = parseHash(location.hash);
}

export const showThemePicker = signal(false);

/**
 * Välj kortlek har en egen plats i historiken, så att webbläsarens Bakåt stänger rutan och inte
 * lämnar bordet under.
 */
export function pushPickerEntry(): void {
  history.pushState({ kortlek: true }, '');
}
function isPickerEntry(): boolean {
  return (history.state as { kortlek?: boolean } | null)?.kortlek === true;
}
// Efter en omladdning är rutan stängd men platsen kvar. Utan det här gjorde nästa Bakåt ingenting.
if (isPickerEntry()) history.back();
