import { cardName } from '../engine/cards';
import type { GameEvent, PlayerView, RoundResult } from '../engine/types';
import { pick, t } from '../i18n';

export function nameFn(view: PlayerView) {
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  return (id: string, form: 'subj' | 'obj' = 'subj') =>
    id === view.you ? (form === 'subj' ? t('Du') : t('dig')) : (names.get(id) ?? t('Okänd'));
}

export function describeEvent(e: GameEvent, view: PlayerView): string {
  const n = nameFn(view);
  const me = (id: string) => id === view.you;
  const yours = (id: string) => (me(id) ? pick('ditt', 'your') : pick('sitt', 'their'));
  switch (e.type) {
    case 'roundStarted':
      return me(e.dealer)
        ? t('Runda {n}. Du ger.', { n: e.round })
        : t('Runda {n}. {dealer} ger.', { n: e.round, dealer: n(e.dealer) });
    case 'kept':
      return t('{player} behöll {yours} kort.', { player: n(e.player), yours: yours(e.player) });
    case 'swapped':
      return t('{player} bytte med {target}.', { player: n(e.player), target: n(e.target, 'obj') });
    case 'swappedWithDeck':
      return t('{player} bytte med leken.', { player: n(e.player) });
    case 'dealerRedrew':
      return me(e.player)
        ? t('Du drog {card} – drar igen.', { card: cardName(e.card) })
        : t('{player} drog {card} – drar igen.', { player: n(e.player), card: cardName(e.card) });
    case 'revealedOnDeal':
      return me(e.player)
        ? t('Du knackar i bordet – {card}!', { card: cardName(e.card) })
        : t('{player} knackar i bordet – {card}!', { player: n(e.player), card: cardName(e.card) });
    case 'swapsUndone':
      return e.count ? t('Alla byten går tillbaka.') : t('Inga byten att ta tillbaka.');
    case 'reaction': {
      const shown = me(e.target)
        ? t('Du visade {card}', { card: cardName(e.card) })
        : t('{target} visade {card}', { target: n(e.target), card: cardName(e.card) });
      switch (e.reaction) {
        case 'refuse':
          return t('{shown} – bytet nekas.', { shown });
        case 'stop':
          return t('{shown} – stopp! Korten visas.', { shown });
        case 'skip':
          return t('{shown} – förbi! Bytet går vidare.', { shown });
        case 'penalty':
          return me(e.player)
            ? t('{shown} – hugg! Du förlorar ett liv.', { shown })
            : t('{shown} – hugg! {player} förlorar ett liv.', { shown, player: n(e.player) });
        case 'undo':
          return me(e.player)
            ? t('{shown} – mjau! Bytena går tillbaka och du förlorar ett liv.', { shown })
            : t('{shown} – mjau! Bytena går tillbaka och {player} förlorar ett liv.', { shown, player: n(e.player) });
      }
      return shown;
    }
    case 'lifeLost':
      return t('{player} förlorade ett liv.', { player: n(e.player) });
    case 'eliminated':
      return me(e.player) ? t('Du är ute.') : t('{player} är ute.', { player: n(e.player) });
    case 'showdown':
      return describeResult(e.result, view);
    case 'gameOver':
      return e.winner ? t('{winner} vann!', { winner: n(e.winner) }) : t('Ingen vann.');
  }
}

/** "X är ute." – i engelskan blir det "are out" för flera och för dig. */
export function outText(ids: string[], you: string, name: (id: string) => string): string {
  const names = joinNames(ids.map((id) => name(id)));
  return ids.length > 1 || ids[0] === you ? pick(`${names} är ute.`, `${names} are out.`) : t('{names} är ute.', { names });
}

export function describeResult(r: RoundResult, view: PlayerView): string {
  const n = nameFn(view);
  // Den som förlorade sista livet på ett hugg är ute även när visningen inte kostar någon något.
  const out = r.eliminated.length ? ` ${outText(r.eliminated, view.you, n)}` : '';
  if (r.voided) return t('Alla hade lika lågt på sista livet – rundan räknas inte.') + out;
  if (r.losers.length === 0) return t('Delat lägsta kort – ingen förlorar ett liv.') + out;
  // Gruppera förlorarna per kort (Narr-regeln i Gnav ger förlorare med olika kort).
  const groups = new Map<string, string[]>();
  for (const id of r.losers) {
    const c = cardName(r.cards[id]);
    groups.set(c, [...(groups.get(c) ?? []), n(id)]);
  }
  const verb =
    r.losers.length > 1
      ? t('förlorar var sitt liv')
      : r.losers[0] === view.you
        ? pick('förlorar ett liv', 'lose a life')
        : t('förlorar ett liv');
  if (groups.size === 1) {
    const [[card, names]] = [...groups];
    return t('{names} hade lägst ({card}) och {verb}.', { names: joinNames(names), card, verb }) + out;
  }
  const parts = [...groups].map(([card, names]) => `${joinNames(names)} (${card})`);
  return t('Narren drar med sig näst lägsta: {names} {verb}.', { names: joinNames(parts), verb }) + out;
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return t('{names} och {last}', { names: names.slice(0, -1).join(', '), last: names.at(-1)! });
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

export const cardsText = (n: number) => (n === 1 ? t('1 kort') : t('{n} kort', { n }));
export const tricksText = (n: number) => (n === 1 ? t('1 stick') : t('{tricks} stick', { tricks: n }));
export const pointsText = (n: number) => (n === 1 ? t('1 poäng') : t('{n} poäng', { n }));

/** "Annas tur", men "Lars tur": svenska namn på s, x och z får inget extra s. */
export function turnText(name: string): string {
  return pick(`${name}${/[sxz]$/i.test(name) ? '' : 's'} tur`, `${name}'s turn`);
}

/** "4 spelare" eller "3–7 spelare". */
export function playerRange(g: { minPlayers: number; maxPlayers: number }): string {
  if (g.minPlayers === g.maxPlayers) {
    return g.minPlayers === 1 ? t('1 spelare') : t('{n} spelare', { n: g.minPlayers });
  }
  return t('{min}–{max} spelare', { min: g.minPlayers, max: g.maxPlayers });
}

/** Bordets namn på servern: orten blir "Bordet i Gränna". Utan namn (äldre bordstjänst) koden. */
export function tableTitle(name: string | undefined, code: string): string {
  return name ? t('Bordet i {place}', { place: name }) : t('Bord {code}', { code });
}
