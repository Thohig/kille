import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { cardName, SUIT_NAME, type Card as CardT } from '../engine/cards';
import type { View as FemkortView } from '../games/femkortskille';
import type { View as HjView } from '../games/hjarter';
import type { View as KrypView } from '../games/krypkille';
import type { View as PlumpView } from '../games/plump';
import type { ActionMsg } from '../net/protocol';
import { arcStyle } from './arc';
import { Card } from './Card';
import { RulesToggle } from './RulesPanel';
import { SoundToggle } from './SoundToggle';
import { useTrickSounds } from './useSwapSounds';
import { AiBanner, AutoNoteText, isAi, isBot, NextRoundIn, NO_EXTRAS, TurnTimer, type Extras } from './Extras';
import type { HostControls } from './Table';
import { joinNames, outText } from './texts';
import { pick, t } from '../i18n';

type View = FemkortView | KrypView | HjView | PlumpView;

interface Props {
  game: 'femkortskille' | 'krypkille' | 'hjarter' | 'plump';
  view: View;
  onAct?: (action: ActionMsg) => void;
  host?: HostControls | null;
  extras?: Extras;
  onLeave: () => void;
  onTheme: () => void;
  waitingFor?: (name: string) => string;
  footer?: ComponentChildren;
}

interface Play {
  player: string;
  card: CardT;
}

const PASS_LABEL: Record<string, string> = {
  left: t('ge tre kort till vänster'),
  right: t('ge tre kort till höger'),
  across: t('ge tre kort till den mitt emot'),
  none: t('ingen byter den här given'),
};

const DECISION_LABEL: Record<string, string> = { knock: t('Knackar'), pass: t('Passar'), check: t('Avvaktar') };

function lastTrickOf(view: View): { plays: Play[]; winner: string | null } | null {
  const lt = view.lastTrick as unknown as { plays?: Play[]; cards?: Play[]; winner: string | null } | null;
  if (!lt) return null;
  return { plays: lt.plays ?? lt.cards ?? [], winner: lt.winner };
}

/** Spelbord för stickspelen Femkortskille och Krypkille. */
export function TrickTable({ game, view, onAct, host, extras = NO_EXTRAS, onLeave, onTheme, waitingFor, footer }: Props) {
  useTrickSounds(view.log);
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  const name = (id: string) => (id === view.you ? t('Du') : (names.get(id) ?? t('Okänd')));
  const me = view.players.find((p) => p.id === view.you);
  const opponents = view.players.filter((p) => p.id !== view.you);
  const fem = game === 'femkortskille' ? (view as FemkortView) : null;
  const kryp = game === 'krypkille' ? (view as KrypView) : null;
  const hj = game === 'hjarter' ? (view as HjView) : null;
  const pl = game === 'plump' ? (view as PlumpView) : null;
  const bids = pl ? (pl.legalActions as { type: string; bid?: number }[]).filter((a) => a.type === 'bid').map((a) => a.bid!) : [];
  // Hjärter: alla väljer sina tre kort samtidigt, inte bara den som värden väntar på.
  const canPass = !!hj && hj.stage === 'pass' && (hj.legalActions as { type: string }[]).some((a) => a.type === 'pass');
  const [passSel, setPassSel] = useState<number[]>([]);
  useEffect(() => setPassSel([]), [hj?.roundNumber, hj?.stage]);
  const received = new Set(hj && hj.trickNumber <= 2 ? hj.received.map((c) => c.id) : []);
  const myTurn = view.currentPlayer === view.you && view.legalActions.length > 0;
  const playable = new Set(
    (view.legalActions as { type: string; card?: number }[]).filter((a) => a.type === 'play').map((a) => a.card!),
  );
  const decisions = hj || pl ? [] : (view.legalActions as { type: string }[]).filter((a) => a.type !== 'play').map((a) => a.type);
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => setSelected(null), [view.currentPlayer, view.hand.length]);

  const lastTrick = lastTrickOf(view);
  const showingLast = view.trick.length === 0 && lastTrick && view.phase === 'playing';
  const trickPlays: Play[] = showingLast ? lastTrick!.plays : (view.trick as Play[]);

  // ── Status ──
  let status = '';
  if (view.phase === 'gameOver') status = view.winner ? (view.winner === view.you ? t('Du vann!') : t('{winner} vann!', { winner: name(view.winner) })) : t('Partiet är slut.');
  else if (view.phase === 'roundOver') status = t('Given är avgjord');
  else if (canPass) status = hj!.passTo ? t('Välj tre kort att ge till {name}', { name: name(hj!.passTo) }) : t('Välj tre kort');
  else if (hj?.stage === 'pass') status = t('Väntar på att alla ger sina kort…');
  else if (pl?.stage === 'bid' && myTurn) status = t('Hur många stick tar du?');
  else if (myTurn) {
    if (fem?.stage === 'decide') status = t('Knacka, avvakta eller passa?');
    else if (kryp?.isFinalTrick) status = t('Sista sticket – din tur');
    else status = t('Din tur');
  } else if (view.currentPlayer) {
    const n = name(view.currentPlayer);
    status = waitingFor ? waitingFor(n) : t('{name} funderar…', { name: n });
  }

  const trickInfo = fem
    ? fem.stage === 'tricks'
      ? t('Stick {n} av {total}', { n: fem.trickNumber, total: 5 })
      : fem.stage === 'decide'
        ? t('Knackningsrunda')
        : ''
    : kryp
      ? kryp.isFinalTrick
        ? t('Stick {n} av {total} – sista!', { n: kryp.trickNumber, total: kryp.tricksTotal })
        : t('Stick {n} av {total}', { n: kryp.trickNumber, total: kryp.tricksTotal })
      : hj
        ? hj.stage === 'pass'
          ? t('Kortbyte: {dir}', { dir: PASS_LABEL[hj.passDirection] })
          : `${t('Stick {n} av {total}', { n: hj.trickNumber, total: hj.tricksTotal })}${hj.heartsBroken ? ` · ${t('hjärter är brutet')}` : ''}`
        : pl
          ? `${pl.stage === 'bid' ? t('Budgivning · {n} stick', { n: pl.tricksTotal }) : t('Stick {n} av {total}', { n: pl.trickNumber, total: pl.tricksTotal })} · ${t('bjudet {n}', { n: bidSum(pl) })} · ${pl.trump ? t('trumf {suit}', { suit: SUIT_NAME[pl.trump].toLowerCase() }) : t('utan trumf')}`
          : '';

  const resultText = describeResult(game, view, name);
  const togglePass = (id: number) =>
    setPassSel((sel) => (sel.includes(id) ? sel.filter((x) => x !== id) : sel.length < 3 ? [...sel, id] : sel));
  const givePass = () => {
    onAct?.({ type: 'pass', cards: [...passSel].sort((a, b) => a - b) } as ActionMsg);
    setPassSel([]);
  };
  const play = (id: number) => {
    onAct?.({ type: 'play', card: id });
    setSelected(null);
  };

  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={onLeave} aria-label={t('Lämna partiet')}>←</button>
        <h2 class="liten dampad" style="font-family:var(--font-text);font-size:0.9rem">
          {pl ? t('Giv {n} av {total}', { n: view.roundNumber, total: pl.roundsTotal }) : t('Giv {n}', { n: view.roundNumber })}
          {fem && ` · ${t('Potten {pot}', { pot: fem.pot })}`}
        </h2>
        <SoundToggle />
        <RulesToggle />
        <button class="btn btn-ikon" onClick={onTheme} aria-label={t('Välj kortlek')}>⚙︎</button>
      </div>

      <section class={`motspelare ${opponents.length <= 8 ? 'motspelare-bage' : ''}`} aria-label={t('Motspelare')}>
        {opponents.map((p, i) => {
          const pp = p as View['players'][number] & { chips?: number; lives?: number; decision?: string | null };
          return (
            <div class={`chip ${view.currentPlayer === p.id ? 'chip-tur' : ''} ${p.out ? 'chip-ute' : ''}`} key={p.id} style={arcStyle(i, opponents.length)} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
              <span class="chip-namn">{p.name}</span>
              {pp.chips !== undefined && <span class="liten" aria-label={t('{n} marker', { n: pp.chips })}>● {pp.chips}</span>}
              {pp.lives !== undefined && <Lives lives={pp.lives} max={Math.max(1, (view.rules as { startingLives?: number }).startingLives ?? 1)} />}
              {pl && <span class="liten" aria-label={t('{n} poäng', { n: (pp as { score?: number }).score ?? 0 })}>{(pp as { score?: number }).score} p</span>}
              {pl && <span class="liten">{(pp as { bid?: number | null }).bid === null ? t('inget bud än') : t('bud {n}', { n: (pp as { bid?: number }).bid ?? 0 })}</span>}
              {hj && <span class="liten" aria-label={t('{n} poäng', { n: (pp as { score?: number }).score ?? 0 })}>{(pp as { score?: number }).score} p{(pp as { roundPoints?: number }).roundPoints ? ` (+${(pp as { roundPoints?: number }).roundPoints})` : ''}</span>}
              <span class="liten dampad">{t('{cards} kort · {tricks} stick', { cards: p.cardCount, tricks: p.tricksWon })}</span>
              <span class="etiketter">
                {p.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
                {p.out && <span class="etikett etikett-ute">{t('Ute')}</span>}
                {hj?.stage === 'pass' && (pp as { hasPassed?: boolean }).hasPassed && <span class="etikett etikett-bot">{t('Har gett')}</span>}
                {pp.decision && <span class={`etikett ${pp.decision === 'knock' ? 'etikett-granne' : 'etikett-bot'}`}>{DECISION_LABEL[pp.decision]}</span>}
                {isAi(extras, p.id) && <span class="etikett etikett-ai">AI</span>}
                {isBot(extras, p.id) && !p.isDealer && !p.out && !pp.decision && <span class="etikett etikett-bot">Bot</span>}
              </span>
            </div>
          );
        })}
      </section>

      <section class="bord-mitt">
        <p class="status" aria-live="polite">{status}</p>
        {view.phase === 'playing' && <TurnTimer extras={extras} you={view.you} nameOf={name} />}
        <AutoNoteText extras={extras} nameOf={name} you={view.you} />
        {trickInfo && <p class="dampad liten">{trickInfo}</p>}

        <div class={`stick ${showingLast ? 'stick-forra' : ''}`} aria-label={showingLast ? t('Förra sticket') : t('Sticket')}>
          {trickPlays.length === 0 && <p class="dampad liten">{fem?.stage === 'decide' ? t('Ingen spelar ännu.') : t('Sticket är tomt.')}</p>}
          {trickPlays.map((tp) => (
            <figure class="stick-kort tona-in" key={tp.card.id}>
              <Card card={tp.card} size="md" class="vand" />
              <figcaption class={`liten ${lastTrick && showingLast && lastTrick.winner === tp.player ? 'stick-vinnare' : ''}`}>{name(tp.player)}</figcaption>
            </figure>
          ))}
        </div>
        {showingLast && lastTrick?.winner && <p class="dampad liten">{t('{name} tog förra sticket.', { name: name(lastTrick.winner) })}</p>}
      </section>

      <AiBanner extras={extras} you={view.you} />

      {me && view.hand.length > 0 && (
        <section class="hand" aria-label={t('Din hand')}>
          {view.hand.map((c, i) => {
            const can = canPass || (myTurn && playable.has(c.id));
            const chosen = canPass ? passSel.includes(c.id) : selected === c.id;
            return (
              <button
                key={c.id}
                class={`hand-kort ${can ? 'spelbart' : ''} ${chosen ? 'vald' : ''} ${received.has(c.id) ? 'hand-kort-ny' : ''}`}
                style={arcStyle(i, view.hand.length)}
                disabled={!can}
                aria-pressed={chosen}
                aria-label={`${cardName(c)}${received.has(c.id) ? ` (${t('fick vid bytet')})` : ''}${can ? '' : ` (${t('kan inte spelas nu')})`}`}
                onClick={() => (canPass ? togglePass(c.id) : selected === c.id ? play(c.id) : setSelected(c.id))}
              >
                <Card card={c} size="sm" />
              </button>
            );
          })}
        </section>
      )}

      {me && (
        <div class="rad" style="min-height:auto;justify-content:center">
          <strong>{me.name}</strong>
          {(me as { chips?: number }).chips !== undefined && <span>● {t('{n} marker', { n: (me as { chips: number }).chips })}</span>}
          {(hj || pl) && <span>{t('{n} poäng', { n: (me as { score: number }).score })}</span>}
          {pl && (me as { bid: number | null }).bid !== null && <span>{t('bud {bid} · {tricks} stick', { bid: (me as { bid: number }).bid, tricks: me.tricksWon })}</span>}
          {(me as { lives?: number }).lives !== undefined && (
            <Lives lives={(me as { lives: number }).lives} max={Math.max(1, (view.rules as { startingLives?: number }).startingLives ?? 1)} />
          )}
          {me.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
        </div>
      )}

      {myTurn && decisions.length > 0 && (
        <div class="drag tona-in">
          {decisions.includes('pass') && <button class="btn btn-kontur" onClick={() => onAct?.({ type: 'pass' })}>{t('Passa')}</button>}
          {decisions.includes('check') && <button class="btn btn-diskret" onClick={() => onAct?.({ type: 'check' })}>{t('Avvakta')}</button>}
          {decisions.includes('knock') && <button class="btn btn-primar" onClick={() => onAct?.({ type: 'knock' })}>{t('Knacka')}</button>}
        </div>
      )}
      {pl && myTurn && bids.length > 0 && (
        <div class="drag drag-bud tona-in" role="group" aria-label={t('Ditt bud')}>
          {Array.from({ length: pl.tricksTotal + 1 }, (_, b) => (
            <button
              key={b}
              class="btn btn-kontur"
              disabled={!bids.includes(b)}
              onClick={() => onAct?.({ type: 'bid', bid: b })}
              aria-label={bids.includes(b) ? t('Bjud {n}', { n: b }) : t('{n} går inte (det får inte gå jämnt ut)', { n: b })}
            >
              {b}
            </button>
          ))}
        </div>
      )}
      {pl && myTurn && pl.forbiddenBid !== null && <p class="dampad liten" style="text-align:center">{t('Du bjuder sist och får inte bjuda {n}: det får inte gå jämnt ut.', { n: pl.forbiddenBid })}</p>}
      {pl?.trumpCard && view.phase === 'playing' && pl.stage === 'bid' && (
        <p class="dampad liten" style="text-align:center">{t('Vänt kort: {card}.', { card: cardName(pl.trumpCard).toLowerCase() })}</p>
      )}
      {canPass && (
        <button class="btn btn-primar btn-bred tona-in" disabled={passSel.length !== 3} onClick={givePass}>
          {passSel.length === 3 ? t('Ge tre kort till {name}', { name: hj!.passTo ? name(hj!.passTo) : '…' }) : t('Välj {n} kort till', { n: 3 - passSel.length })}
        </button>
      )}
      {hj?.stage === 'pass' && hj.yourPass && (
        <p class="dampad liten" style="text-align:center">{t('Du ger {cards}.', { cards: joinNames(hj.yourPass.map(cardName).map((n) => n.toLowerCase())) })}</p>
      )}
      {hj && hj.stage === 'play' && hj.trickNumber === 1 && hj.received.length > 0 && (
        <p class="dampad liten" style="text-align:center">{t('Du fick {cards} (markerade).', { cards: joinNames(hj.received.map(cardName).map((n) => n.toLowerCase())) })}</p>
      )}
      {myTurn && selected !== null && (
        <button class="btn btn-primar btn-bred tona-in" onClick={() => play(selected)}>
          {t('Spela {card}', { card: cardName(view.hand.find((c) => c.id === selected)!) })}
        </button>
      )}
      {myTurn && selected === null && playable.size > 0 && <p class="dampad liten" style="text-align:center">{t('Tryck på ett kort för att välja det.')}</p>}

      {view.phase !== 'playing' && (
        <div class="resultat knappar tona-in">
          {resultText && <p class="info">{resultText}</p>}
          {view.phase === 'roundOver' &&
            (host ? (
              <>
                <button class="btn btn-primar" onClick={host.nextRound}>{t('Nästa giv')}</button>
                <NextRoundIn extras={extras} word="giv" />
              </>
            ) : (
              <>
                <p class="dampad">{t('Väntar på att värden startar nästa giv…')}</p>
                <NextRoundIn extras={extras} word="giv" />
              </>
            ))}
          {view.phase === 'gameOver' && (
            <>
              {host ? <button class="btn btn-primar" onClick={host.restart}>{t('Spela igen')}</button> : <p class="dampad">{t('Värden kan starta ett nytt parti.')}</p>}
              <button class="btn btn-kontur" onClick={onLeave}>{t('Till start')}</button>
            </>
          )}
        </div>
      )}
      {footer}
    </div>
  );
}

function bidSum(v: PlumpView): number {
  return v.players.reduce((n, p) => n + (p.bid ?? 0), 0);
}

function Lives({ lives, max }: { lives: number; max: number }) {
  return (
    <span class="liv" role="img" aria-label={lives === 1 ? t('1 liv kvar') : t('{n} liv kvar', { n: lives })}>
      {Array.from({ length: Math.max(max, lives) }, (_, i) => (
        <i key={i} class={i < lives ? '' : 'tomt'} />
      ))}
    </span>
  );
}

function describeResult(game: string, view: View, name: (id: string) => string): string {
  if (!view.result) return '';
  if (game === 'hjarter') {
    const r = (view as HjView).result!;
    if (r.moonShooter) {
      const who = r.moonShooter === view.you ? t('Du') : name(r.moonShooter);
      return t('{name} tog hem alla 26 poäng! Alla andra får 26.', { name: who });
    }
    const got = view.players
      .filter((p) => r.added[p.id] > 0)
      .map((p) => `${name(p.id)} ${r.added[p.id]}`);
    const totals = view.players.map((p) => `${name(p.id)} ${r.scores[p.id]}`).join(', ');
    return `${got.length ? t('Poäng den här given: {list}.', { list: joinNames(got) }) : t('Inga poäng den här given.')} ${t('Ställning: {totals}.', { totals })}`;
  }
  if (game === 'plump') {
    const r = (view as PlumpView).result!;
    const hit = view.players.filter((p) => r.added[p.id] > 0).map((p) => `${name(p.id)} +${r.added[p.id]}`);
    const plumped = view.players.filter((p) => r.added[p.id] === 0).map((p) => name(p.id));
    const totals = view.players.map((p) => `${name(p.id)} ${r.scores[p.id]}`).join(', ');
    const parts = [hit.length ? t('Fick sitt bud: {list}.', { list: joinNames(hit) }) : t('Ingen fick sitt bud.'), plumped.length ? `Plump: ${joinNames(plumped)}.` : ''];
    return `${parts.filter(Boolean).join(' ')} ${t('Ställning: {totals}.', { totals })}`;
  }
  if (game === 'femkortskille') {
    const r = (view as FemkortView).result!;
    const out = r.eliminated.length ? ` ${outText(r.eliminated, view.you, name)}` : '';
    if (r.kind === 'void') return t('Ingen knackade – potten ({pot}) står kvar till nästa giv.', { pot: r.potAfter }) + out;
    if (r.kind === 'single') {
      const won =
        r.winner === view.you
          ? t('Du knackade ensam och tar potten ({pot}).', { pot: r.potWon })
          : t('{name} knackade ensam och tar potten ({pot}).', { name: name(r.winner!), pot: r.potWon });
      return won + out;
    }
    const paid = r.payments.filter((p) => p.amount > 0);
    const pays = paid.length
      ? ` ${joinNames(paid.map((p) => (p.player === view.you ? t('Du betalar {n}', { n: p.amount }) : t('{name} betalar {n}', { name: name(p.player), n: p.amount }))))}.`
      : '';
    const won =
      r.winner === view.you
        ? t('Du tog sista sticket och vinner potten ({pot}).', { pot: r.potWon })
        : t('{name} tog sista sticket och vinner potten ({pot}).', { name: name(r.winner!), pot: r.potWon });
    return `${won}${pays}${out}`;
  }
  const r = (view as KrypView).result!;
  const top = r.finalTrick.filter((tp) => r.highest.includes(tp.player));
  const card = top[0] ? cardName(top[0].card) : '';
  if (r.voided) return t('Alla som var kvar hade högst ({card}) – given räknas inte.', { card });
  const out = r.eliminated.length ? ` ${outText(r.eliminated, view.you, name)}` : '';
  const names = joinNames(r.losers.map(name));
  const lost =
    r.losers.length > 1 || r.losers[0] === view.you
      ? pick(
          `${names} hade högst kort i sista sticket (${card}) och förlorar ett liv.`,
          `${names} had the highest card in the last trick (${card}) and lose a life.`,
        )
      : t('{names} hade högst kort i sista sticket ({card}) och förlorar ett liv.', { names, card });
  return lost + out;
}
