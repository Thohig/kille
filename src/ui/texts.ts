import { cardName } from '../engine/cards';
import type { GameEvent, PlayerView, RoundResult } from '../engine/types';

export function nameFn(view: PlayerView) {
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  return (id: string, form: 'subj' | 'obj' = 'subj') =>
    id === view.you ? (form === 'subj' ? 'Du' : 'dig') : (names.get(id) ?? 'Okänd');
}

export function describeEvent(e: GameEvent, view: PlayerView): string {
  const n = nameFn(view);
  const yours = (id: string) => (id === view.you ? 'ditt' : 'sitt');
  switch (e.type) {
    case 'roundStarted':
      return `Runda ${e.round}. ${n(e.dealer)} ger.`;
    case 'kept':
      return `${n(e.player)} behöll ${yours(e.player)} kort.`;
    case 'swapped':
      return `${n(e.player)} bytte med ${n(e.target, 'obj')}.`;
    case 'swappedWithDeck':
      return `${n(e.player)} bytte med leken.`;
    case 'dealerRedrew':
      return `${n(e.player)} drog ${cardName(e.card)} – drar igen.`;
    case 'revealedOnDeal':
      return `${n(e.player)} knackar i bordet – ${cardName(e.card)}!`;
    case 'swapsUndone':
      return e.count ? 'Alla byten går tillbaka.' : 'Inga byten att ta tillbaka.';
    case 'reaction': {
      const shown = `${n(e.target)} visade ${cardName(e.card)}`;
      switch (e.reaction) {
        case 'refuse':
          return `${shown} – bytet nekas.`;
        case 'stop':
          return `${shown} – stopp! Korten visas.`;
        case 'skip':
          return `${shown} – förbi! Bytet går vidare.`;
        case 'penalty':
          return `${shown} – hugg! ${n(e.player)} förlorar ett liv.`;
        case 'undo':
          return `${shown} – mjau! Bytena går tillbaka och ${n(e.player, 'subj').toLowerCase() === 'du' ? 'du' : n(e.player)} förlorar ett liv.`;
      }
      return shown;
    }
    case 'lifeLost':
      return `${n(e.player)} förlorade ett liv.`;
    case 'eliminated':
      return `${n(e.player)} är ute.`;
    case 'showdown':
      return describeResult(e.result, view);
    case 'gameOver':
      return e.winner ? `${n(e.winner)} vann!` : 'Ingen vann.';
  }
}

export function describeResult(r: RoundResult, view: PlayerView): string {
  const n = nameFn(view);
  if (r.voided) return 'Alla hade lika lågt på sista livet – rundan räknas inte.';
  if (r.losers.length === 0) {
    return 'Delat lägsta kort – ingen förlorar ett liv.';
  }
  const out = r.eliminated.length ? ` ${joinNames(r.eliminated.map((id) => n(id)))} är ute.` : '';
  // Gruppera förlorarna per kort (Narr-regeln i Gnav ger förlorare med olika kort).
  const groups = new Map<string, string[]>();
  for (const id of r.losers) {
    const c = cardName(r.cards[id]);
    groups.set(c, [...(groups.get(c) ?? []), n(id)]);
  }
  const verb = r.losers.length > 1 ? 'förlorar var sitt liv' : 'förlorar ett liv';
  if (groups.size === 1) {
    const [[card, names]] = [...groups];
    return `${joinNames(names)} hade lägst (${card}) och ${verb}.${out}`;
  }
  const parts = [...groups].map(([card, names]) => `${joinNames(names)} (${card})`);
  return `Narren drar med sig näst lägsta: ${joinNames(parts)} ${verb}.${out}`;
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} och ${names.at(-1)}`;
}

/** Rundans senaste händelser (utan visning och livsförluster i visningen). */
export function roundEventTexts(view: PlayerView, max = 3): string[] {
  const out: string[] = [];
  for (let i = view.log.length - 1; i >= 0 && out.length < max; i--) {
    const e = view.log[i];
    if (e.type === 'roundStarted') {
      if (out.length === 0) out.push(describeEvent(e, view));
      break;
    }
    if (e.type === 'showdown' || e.type === 'gameOver' || e.type === 'eliminated') continue;
    if (e.type === 'lifeLost' && e.reason === 'showdown') continue;
    out.push(describeEvent(e, view));
  }
  return out.reverse();
}

/** Senaste händelsen som är värd att visa. */
export function lastEventText(view: PlayerView): string {
  for (let i = view.log.length - 1; i >= 0; i--) {
    const e = view.log[i];
    if (e.type === 'lifeLost' || e.type === 'eliminated' || e.type === 'gameOver') continue;
    return describeEvent(e, view);
  }
  return '';
}

/** "4 spelare" eller "3–7 spelare". */
export function playerRange(g: { minPlayers: number; maxPlayers: number }): string {
  return g.minPlayers === g.maxPlayers ? `${g.minPlayers} spelare` : `${g.minPlayers}–${g.maxPlayers} spelare`;
}
