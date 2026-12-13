// Namn och förkortningar för Mahjongbrickorna, och texterna för faan och resultat.
import type { FaanKey } from '../games/mahjong';
import { pick, t } from '../i18n';

const WIND_NAMES = () => [t('Östan'), t('Sunnan'), t('Västan'), t('Nordan')];
const SEAT_WINDS = () => [t('Öst'), t('Syd'), t('Väst'), t('Nord')];

/** "Bambu 3", "Röd drake", "Östanvind". */
export function tileName(kind: string): string {
  const n = Number(kind.slice(1));
  switch (kind[0]) {
    case 'b':
      return t('Bambu {n}', { n });
    case 'c':
      return t('Cirklar {n}', { n });
    case 't':
      return t('Tecken {n}', { n });
    case 'w':
      return t('{wind}vind', { wind: WIND_NAMES()[n - 1] });
    case 'd':
      return [t('Röd drake'), t('Grön drake'), t('Vit drake')][n - 1];
    case 'f':
      return n <= 4 ? t('Blomma {n}', { n }) : t('Årstid {n}', { n: n - 4 });
    default:
      return t('Okänd bricka');
  }
}

/** Hörnmarkeringen för nybörjare: siffra, Ö/S/V/N (E/S/W/N) eller R/G/V (R/G/W). */
export function tileCorner(kind: string): string {
  const n = Number(kind.slice(1));
  if (kind[0] === 'w') return pick(['Ö', 'S', 'V', 'N'], ['E', 'S', 'W', 'N'])[n - 1];
  if (kind[0] === 'd') return pick(['R', 'G', 'V'], ['R', 'G', 'W'])[n - 1];
  if (kind[0] === 'f') return String(n <= 4 ? n : n - 4);
  return String(n);
}

/** Öst, Syd, Väst, Nord. */
export function windName(n: number): string {
  return SEAT_WINDS()[n - 1] ?? '';
}

export function faanLabel(key: FaanKey): string {
  switch (key) {
    case 'selfDrawn':
      return t('Själv-dragen vinst');
    case 'concealed':
      return t('Dold hand');
    case 'dragon':
      return t('Drakpung');
    case 'seatWind':
      return t('Pung i egen vind');
    case 'roundWind':
      return t('Pung i varvets vind');
    case 'allPungs':
      return t('Bara pungar');
    case 'halfFlush':
      return t('Blandad färg');
    case 'fullFlush':
      return t('Ren färg');
    case 'flower':
      return t('Egen blomma eller årstid');
  }
}
