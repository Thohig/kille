import { isKnownKind } from '../engine/cards';
import { cardFaceHtml, getTheme, kindName, type ThemeId } from '../themes';

// Förstoring av ett kort när muspekaren vilar på det. Bara på enheter med mus
// (hover och fin pekare), så att mobilen inte påverkas. Förstoringen är en egen
// kopia i ett fast lager ovanpå sidan, så att den inte klipps av rader som scrollar.

const DELAY_MS = 250;
const ZOOM_WIDTH = 210; // px, kortets bredd i förstoringen
const GAP = 12;

let layer: HTMLDivElement | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let current: HTMLElement | null = null;

function hide(): void {
  clearTimeout(timer);
  current = null;
  if (layer) layer.hidden = true;
}

/** Överkanten på synliga knapprader i nederkanten av skärmen. */
function buttonBarTops(): number[] {
  const tops: number[] = [];
  for (const el of document.querySelectorAll<HTMLElement>('.drag')) {
    const r = el.getBoundingClientRect();
    if (r.height > 0 && r.top < innerHeight && r.bottom > innerHeight / 2) tops.push(r.top);
  }
  return tops;
}

function show(card: HTMLElement): void {
  const kind = card.dataset.kind;
  // Sorten byggs in i HTML:en nedan, så bara kända sorter.
  if (!isKnownKind(kind)) return;
  const rect = card.getBoundingClientRect();
  // Redan stort nog: ingen förstoring.
  if (rect.width >= ZOOM_WIDTH * 0.85) return;
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'kort-zoom-lager';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  const theme = getTheme(card.dataset.theme as ThemeId);
  const s = ZOOM_WIDTH / 120;
  // Rangstapeln ("17 av 21") följer med; den har kortkomponenten själv byggt.
  const rank = card.querySelector('.kort-rang')?.outerHTML ?? '';
  layer.innerHTML = `<div class="kort kort-zoom" data-theme="${theme.id}" data-kind="${kind}" style="--s:${s}" title="${kindName(kind)}">${cardFaceHtml(theme, kind)}${rank}</div>`;
  const w = ZOOM_WIDTH;
  const h = 180 * s;
  // Helst till höger om kortet, annars till vänster, annars ovanför.
  let x = rect.right + GAP;
  let y = rect.top + rect.height / 2 - h / 2;
  if (x + w > innerWidth - 8) x = rect.left - GAP - w;
  if (x < 8) {
    x = rect.left + rect.width / 2 - w / 2;
    y = rect.top - GAP - h;
    if (y < 8) y = rect.bottom + GAP;
  }
  x = Math.max(8, Math.min(x, innerWidth - w - 8));
  // Aldrig över knapparna i nederkanten (Spela, Byt, Ge tre kort …).
  const bottom = Math.min(innerHeight, ...buttonBarTops()) - 8;
  y = Math.max(8, Math.min(y, bottom - h));
  layer.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  layer.hidden = false;
}

export function installCardZoom(): void {
  if (typeof matchMedia === 'undefined' || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const card = (e.target as Element | null)?.closest?.('.kort:not(.kort-baksida):not(.kort-zoom)') as HTMLElement | null;
    if (card === current) return;
    hide();
    if (!card) return;
    current = card;
    timer = setTimeout(() => {
      if (current === card && card.isConnected) show(card);
    }, DELAY_MS);
  });
  // Försvinner när man klickar, scrollar, byter flik eller lämnar fönstret.
  document.addEventListener('pointerdown', hide, true);
  addEventListener('scroll', hide, true);
  addEventListener('blur', hide);
  document.addEventListener('pointerleave', hide);
}
