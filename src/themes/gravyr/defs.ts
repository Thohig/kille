import { ART as ART_1700 } from './art-1700';
import { ART as ART_MEDELTID } from './art-medeltid';

export const SEPIA = '#2B1D14';
export const PAPER = '#F4EBD8';

/**
 * Skrafferingsmönstren som alla gravyrfigurer använder, en gång för hela sidan.
 * Samma kort kan ligga flera gånger i DOM:en; med gemensamma id:n blir det aldrig
 * dubbletter, och mönstren finns kvar även om ett av korten är dolt.
 * Baksidornas mönster är de låga korten bakgrunder, nerskalade.
 */
export const GRAVYR_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<pattern id="grv-wh" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><path d="M0 0 V4" stroke="#1E1B18" stroke-width="1.1"/></pattern>
<pattern id="grv-h1" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="4" fill="${PAPER}"/><path d="M0 0 V4" stroke="${SEPIA}" stroke-width="0.6"/></pattern>
<pattern id="grv-h2" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" fill="${PAPER}"/><path d="M0 0 V3" stroke="${SEPIA}" stroke-width="0.9"/></pattern>
<pattern id="grv-h3" width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="3" fill="${PAPER}"/><path d="M0 0 V3 M0 0 H3" stroke="${SEPIA}" stroke-width="0.9"/></pattern>
<pattern id="grv-back-medeltid" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="scale(0.5)">${ART_MEDELTID.bgLaga}</pattern>
<pattern id="grv-back-1700" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="scale(0.5)">${ART_1700.bgLaga}</pattern>
</defs></svg>`;

/** Lägger in mönstren i dokumentet (en gång). */
export function installGravyrDefs(doc: Document = document): void {
  if (doc.getElementById('grv-defs')) return;
  const holder = doc.createElement('div');
  holder.id = 'grv-defs';
  holder.innerHTML = GRAVYR_DEFS;
  doc.body.prepend(holder);
}
