// Figurer som saknades i design/gravyr/ och ritats här i samma stil:
// viewBox 0 0 120 120, konturer i sepia med linjebredd 1.4, ytor i papper eller
// skrafferingarna grv-h1 (ljus), grv-h2 (mellan) och grv-h3 (mörk, korsskrafferad).

const S = '#2B1D14';
const P = '#F4EBD8';
const line = `stroke="${S}" stroke-width="1.40" stroke-linejoin="round"`;
const thick = `stroke="${S}" stroke-width="2.10" stroke-linecap="round"`;
const f = (tone: 'h1' | 'h2' | 'h3' | 'p') => (tone === 'p' ? `fill="${P}"` : `fill="url(#grv-${tone})"`);

/** Medeltiden: kattens skugga på stengolv, katten sittande framifrån. */
const kattMedeltid = [
  `<ellipse cx="60" cy="104" rx="38" ry="6" ${f('h1')} ${line}/>`,
  `<path d="M84 100 Q106 96 100 74 Q96 64 104 58" fill="none" ${thick}/>`,
  `<path d="M36 102 Q30 70 46 56 L74 56 Q90 70 84 102 Z" ${f('h2')} ${line}/>`,
  `<path d="M50 102 Q52 80 60 76 Q68 80 70 102 Z" ${f('h1')} ${line}/>`,
  `<path d="M38 40 L40 18 L52 30 Q60 27 68 30 L80 18 L82 40 Q84 58 60 60 Q36 58 38 40 Z" ${f('h2')} ${line}/>`,
  `<path d="M42 22 L44 32 L49 29 Z M78 22 L76 32 L71 29 Z" ${f('h3')}/>`,
  `<ellipse cx="50" cy="40" rx="5" ry="4" ${f('p')} ${line}/><ellipse cx="70" cy="40" rx="5" ry="4" ${f('p')} ${line}/>`,
  `<path d="M50 37 V43 M70 37 V43" stroke="${S}" stroke-width="2.4"/>`,
  `<path d="M57 48 H63 L60 51 Z" fill="${S}"/>`,
  `<path d="M60 51 V54 M60 54 Q56 57 52 55 M60 54 Q64 57 68 55" fill="none" stroke="${S}" stroke-width="1"/>`,
  `<path d="M30 46 L48 49 M30 52 L48 52 M90 46 L72 49 M90 52 L72 52" stroke="${S}" stroke-width="0.8"/>`,
  `<path d="M44 102 v-5 M50 102 v-5 M70 102 v-5 M76 102 v-5" stroke="${S}" stroke-width="1"/>`,
].join('');

/** 1700-tal: katten på en tofsad kudde. */
const katt1700 = [
  `<path d="M14 96 Q60 84 106 96 Q108 106 100 108 Q60 114 20 108 Q12 106 14 96 Z" ${f('h1')} ${line}/>`,
  `<path d="M20 100 Q60 92 100 100" fill="none" stroke="${S}" stroke-width="0.8"/>`,
  `<path d="M14 96 l-4 10 M106 96 l4 10" ${thick}/><circle cx="9" cy="108" r="2.5" ${f('h3')}/><circle cx="111" cy="108" r="2.5" ${f('h3')}/>`,
  `<path d="M38 94 Q30 66 50 58 L72 58 Q90 66 84 94 Z" ${f('h2')} ${line}/>`,
  `<path d="M84 92 Q100 92 98 78 Q96 70 88 72" fill="none" ${thick}/>`,
  `<path d="M42 44 L44 22 L55 34 Q61 32 67 34 L78 22 L80 44 Q81 60 61 62 Q41 60 42 44 Z" ${f('h1')} ${line}/>`,
  `<path d="M46 26 L47 34 L52 32 Z M76 26 L75 34 L70 32 Z" ${f('h3')}/>`,
  `<ellipse cx="53" cy="44" rx="4.5" ry="3.5" ${f('p')} ${line}/><ellipse cx="69" cy="44" rx="4.5" ry="3.5" ${f('p')} ${line}/>`,
  `<path d="M53 41.5 V46.5 M69 41.5 V46.5" stroke="${S}" stroke-width="2.2"/>`,
  `<path d="M58 51 H64 L61 54 Z" fill="${S}"/>`,
  `<path d="M50 62 Q61 70 72 62 L70 68 Q61 74 52 68 Z" ${f('p')} ${line}/>`,
  `<circle cx="61" cy="71" r="2.6" ${f('h3')} ${line}/>`,
  `<path d="M34 50 L50 53 M34 56 L50 56 M88 50 L72 53 M88 56 L72 56" stroke="${S}" stroke-width="0.8"/>`,
].join('');

/** Medeltiden: ugglan på en kvist. */
const ugleMedeltid = [
  `<path d="M8 92 Q40 84 70 90 Q96 94 114 86" fill="none" stroke="${S}" stroke-width="3.2" stroke-linecap="round"/>`,
  `<path d="M86 92 q8 -6 14 -2 q-6 6 -14 2 Z M30 88 q-4 -8 2 -12 q4 6 -2 12 Z" ${f('h1')} ${line}/>`,
  `<path d="M60 22 Q90 24 88 60 Q86 88 60 92 Q34 88 32 60 Q30 24 60 22 Z" ${f('h3')} ${line}/>`,
  `<path d="M38 24 L44 12 L50 24 Z M82 24 L76 12 L70 24 Z" ${f('h3')} ${line}/>`,
  `<path d="M60 58 Q76 60 76 76 Q72 88 60 88 Q48 88 44 76 Q44 60 60 58 Z" ${f('h1')} ${line}/>`,
  `<path d="M50 66 l3 3 l3 -3 M58 72 l3 3 l3 -3 M64 66 l3 3 l3 -3 M52 78 l3 3 l3 -3 M64 78 l3 3 l3 -3" fill="none" stroke="${S}" stroke-width="0.9"/>`,
  `<circle cx="49" cy="42" r="11" ${f('p')} ${line}/><circle cx="71" cy="42" r="11" ${f('p')} ${line}/>`,
  `<circle cx="49" cy="42" r="5" fill="${S}"/><circle cx="71" cy="42" r="5" fill="${S}"/>`,
  `<circle cx="47.5" cy="40.5" r="1.4" fill="${P}"/><circle cx="69.5" cy="40.5" r="1.4" fill="${P}"/>`,
  `<path d="M56 50 L60 60 L64 50 Z" ${f('h2')} ${line}/>`,
  `<path d="M52 90 l-2 5 M56 91 l0 5 M64 91 l0 5 M68 90 l2 5" stroke="${S}" stroke-width="1.6" stroke-linecap="round"/>`,
].join('');

/** 1700-tal: ugglan på en trave böcker. */
const ugle1700 = [
  `<rect x="22" y="94" width="76" height="12" ${f('h2')} ${line}/>`,
  `<rect x="28" y="84" width="64" height="10" ${f('p')} ${line}/>`,
  `<path d="M28 89 H92 M22 100 H98" stroke="${S}" stroke-width="0.8"/>`,
  `<rect x="34" y="84" width="4" height="10" ${f('h3')}/><rect x="82" y="94" width="4" height="12" ${f('h3')}/>`,
  `<path d="M60 24 Q86 26 84 58 Q82 84 60 86 Q38 84 36 58 Q34 26 60 24 Z" ${f('h2')} ${line}/>`,
  `<path d="M42 26 L46 14 L52 26 Z M78 26 L74 14 L68 26 Z" ${f('h3')} ${line}/>`,
  `<path d="M60 58 Q74 60 74 74 Q70 84 60 84 Q50 84 46 74 Q46 60 60 58 Z" ${f('h1')} ${line}/>`,
  `<circle cx="50" cy="43" r="10" ${f('p')} ${line}/><circle cx="70" cy="43" r="10" ${f('p')} ${line}/>`,
  `<circle cx="50" cy="43" r="4.5" fill="${S}"/><circle cx="70" cy="43" r="4.5" fill="${S}"/>`,
  `<circle cx="48.6" cy="41.6" r="1.3" fill="${P}"/><circle cx="68.6" cy="41.6" r="1.3" fill="${P}"/>`,
  `<circle cx="50" cy="43" r="12.5" fill="none" stroke="${S}" stroke-width="1"/><circle cx="70" cy="43" r="12.5" fill="none" stroke="${S}" stroke-width="1"/>`,
  `<path d="M62.5 43 H57.5" stroke="${S}" stroke-width="1.4"/>`,
  `<path d="M56 52 L60 61 L64 52 Z" ${f('h3')} ${line}/>`,
].join('');

/** 1700-tal: dragonens hjälm med kam och hästtagelsvans, framför två korsade sablar. */
const dragon1700 = [
  // Korsade sablar bakom hjälmen.
  `<path d="M18 106 L98 30 M102 106 L22 30" stroke="${S}" stroke-width="2.6" stroke-linecap="round"/>`,
  `<path d="M14 102 l8 8 M106 102 l-8 8" ${thick}/>`,
  `<path d="M98 30 l6 -6 M22 30 l-6 -6" stroke="${S}" stroke-width="1.4"/>`,
  // Hästtagelsvansen faller bakåt.
  `<path d="M74 36 Q100 40 104 64 Q106 80 98 92 Q96 74 88 66 Q92 80 86 90 Q84 72 76 62 Z" ${f('h3')} ${line}/>`,
  // Kalotten.
  `<path d="M34 92 Q32 52 60 44 Q86 50 86 92 Z" ${f('h1')} ${line}/>`,
  // Kammen över hjälmen.
  `<path d="M42 58 Q50 30 74 34 Q80 36 80 46 Q66 40 56 50 Q50 54 46 64 Z" ${f('h2')} ${line}/>`,
  // Pannband med emblem och skärm.
  `<path d="M34 80 Q60 72 86 80 L86 90 Q60 82 34 90 Z" ${f('h3')} ${line}/>`,
  `<circle cx="60" cy="80" r="6" ${f('p')} ${line}/><path d="M57 80 H63 M60 77 V83" stroke="${S}" stroke-width="1"/>`,
  `<path d="M30 92 Q60 86 90 92 Q92 98 86 100 Q60 94 34 100 Q28 98 30 92 Z" ${f('h2')} ${line}/>`,
].join('');

/** Gnav 0: en tom kartusch. */
export const ZERO = `<ellipse cx="60" cy="60" rx="26" ry="32" ${f('p')} ${line}/><ellipse cx="60" cy="60" rx="21" ry="27" fill="none" stroke="${S}" stroke-width="0.8"/>`;

export const EXTRA_MEDELTID = { katt: kattMedeltid, ugle: ugleMedeltid };
export const EXTRA_1700 = { katt: katt1700, ugle: ugle1700, dragon: dragon1700 };
