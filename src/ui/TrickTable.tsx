import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { cardName, type Card as CardT } from '../engine/cards';
import type { View } from '../games/hjarter';
import type { ActionMsg } from '../net/protocol';
import { arcStyle } from './arc';
import { Card } from './Card';
import { RulesToggle } from './RulesPanel';
import { SoundToggle } from './SoundToggle';
import { useTrickSounds } from './useSwapSounds';
import { AiBanner, AutoNoteText, isAi, isBot, NextRoundIn, NO_EXTRAS, TurnTimer, type Extras } from './Extras';
import type { HostControls } from './Table';
import { cardsText, joinNames, pointsText, tricksText } from './texts';
import { t } from '../i18n';

interface Props {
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

function lastTrickOf(view: View): { plays: Play[]; winner: string | null } | null {
  const lt = view.lastTrick as unknown as { plays?: Play[]; cards?: Play[]; winner: string | null } | null;
  if (!lt) return null;
  return { plays: lt.plays ?? lt.cards ?? [], winner: lt.winner };
}

/** Spelbord för stickspelet Hjärter. */
export function TrickTable({ view, onAct, host, extras = NO_EXTRAS, onLeave, onTheme, waitingFor, footer }: Props) {
  useTrickSounds(view.log);
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  const name = (id: string) => (id === view.you ? t('Du') : (names.get(id) ?? t('Okänd')));
  const me = view.players.find((p) => p.id === view.you);
  const opponents = view.players.filter((p) => p.id !== view.you);
  // Alla väljer sina tre kort samtidigt, inte bara den som värden väntar på.
  const canPass = view.stage === 'pass' && (view.legalActions as { type: string }[]).some((a) => a.type === 'pass');
  const [passSel, setPassSel] = useState<number[]>([]);
  useEffect(() => setPassSel([]), [view.roundNumber, view.stage]);
  // Korten man fick vid bytet markeras i första sticket och medan det syns som sista stick.
  const received = new Set(view.trickNumber <= 2 ? view.received.map((c) => c.id) : []);
  const myTurn = view.currentPlayer === view.you && view.legalActions.length > 0;
  const playable = new Set(
    (view.legalActions as { type: string; card?: number }[]).filter((a) => a.type === 'play').map((a) => a.card!),
  );
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => setSelected(null), [view.currentPlayer, view.hand.length]);
  // Effekten ovan körs först efter ritningen. Har kortet spelats automatiskt under tiden finns det inte kvar.
  const selectedCard = myTurn ? view.hand.find((c) => c.id === selected && playable.has(c.id)) : undefined;

  const lastTrick = lastTrickOf(view);
  // Efter given visas sista sticket kvar, så att man ser hur den avgjordes.
  const showingLast = view.trick.length === 0 && !!lastTrick && (view.phase !== 'playing' || view.stage === 'play');
  const trickPlays: Play[] = showingLast ? lastTrick!.plays : (view.trick as Play[]);

  // ── Status ──
  let status = '';
  if (view.phase === 'gameOver') status = view.winner ? (view.winner === view.you ? t('Du vann!') : t('{winner} vann!', { winner: name(view.winner) })) : t('Partiet är slut.');
  else if (view.phase === 'roundOver') status = t('Given är avgjord');
  else if (canPass) status = view.passTo ? t('Välj tre kort att ge till {name}', { name: name(view.passTo) }) : t('Välj tre kort');
  else if (view.stage === 'pass') status = t('Väntar på att alla ger sina kort…');
  else if (myTurn) status = t('Din tur');
  else if (view.currentPlayer) {
    const n = name(view.currentPlayer);
    status = waitingFor ? waitingFor(n) : t('{name} funderar…', { name: n });
  }

  const trickInfo =
    view.stage === 'pass'
      ? t('Kortbyte: {dir}', { dir: PASS_LABEL[view.passDirection] })
      : `${t('Stick {n} av {total}', { n: view.trickNumber, total: view.tricksTotal })}${view.heartsBroken ? ` · ${t('hjärter är brutet')}` : ''}`;

  const resultText = describeResult(view, name);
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
          {t('Giv {n}', { n: view.roundNumber })}
        </h2>
        <SoundToggle />
        <RulesToggle />
        <button class="btn btn-ikon" onClick={onTheme} aria-label={t('Välj kortlek')}>⚙︎</button>
      </div>

      <section class={`motspelare ${opponents.length <= 8 ? 'motspelare-bage' : ''}`} aria-label={t('Motspelare')}>
        {opponents.map((p, i) => {
          return (
            <div class={`chip ${view.currentPlayer === p.id ? 'chip-tur' : ''} ${p.out ? 'chip-ute' : ''}`} key={p.id} style={arcStyle(i, opponents.length)} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
              <span class="chip-namn">{p.name}</span>
              <span class="liten" aria-label={pointsText(p.score)}>{p.score} p{p.roundPoints ? ` (+${p.roundPoints})` : ''}</span>
              <span class="liten dampad chip-rader">
                <span>{cardsText(p.cardCount)}</span> <span>{tricksText(p.tricksWon)}</span>
              </span>
              <span class="etiketter">
                {p.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
                {p.out && <span class="etikett etikett-ute">{t('Ute')}</span>}
                {view.stage === 'pass' && p.hasPassed && <span class="etikett etikett-bot">{t('Har gett')}</span>}
                {isAi(extras, p.id) && <span class="etikett etikett-ai">AI</span>}
                {isBot(extras, p.id) && !p.isDealer && !p.out && <span class="etikett etikett-bot">Bot</span>}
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
          {trickPlays.length === 0 && <p class="dampad liten">{t('Sticket är tomt.')}</p>}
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
            const chosen = canPass ? passSel.includes(c.id) : selectedCard?.id === c.id;
            return (
              <button
                key={c.id}
                class={`hand-kort ${can ? 'spelbart' : ''} ${chosen ? 'vald' : ''} ${received.has(c.id) ? 'hand-kort-ny' : ''}`}
                style={arcStyle(i, view.hand.length)}
                data-ny={received.has(c.id) ? t('ny') : undefined}
                disabled={!can}
                aria-pressed={chosen}
                aria-label={`${cardName(c)}${received.has(c.id) ? ` (${t('fick vid bytet')})` : ''}${can ? '' : ` (${t('kan inte spelas nu')})`}`}
                onClick={() => (canPass ? togglePass(c.id) : selectedCard?.id === c.id ? play(c.id) : setSelected(c.id))}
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
          <span>{pointsText(me.score)}{me.roundPoints ? ` (+${me.roundPoints})` : ''}</span>
          <span class="dampad">{tricksText(me.tricksWon)}</span>
          {me.isDealer && <span class="etikett etikett-giv">{t('Giv')}</span>}
        </div>
      )}

      {view.stage === 'pass' && view.yourPass && (
        <p class="dampad liten" style="text-align:center">{t('Du ger {cards}.', { cards: joinNames(view.yourPass.map(cardName).map((n) => n.toLowerCase())) })}</p>
      )}
      {view.stage === 'play' && view.trickNumber <= 2 && view.received.length > 0 && (
        <p class="dampad liten" style="text-align:center">{t('Du fick {cards} (markerade).', { cards: joinNames(view.received.map(cardName).map((n) => n.toLowerCase())) })}</p>
      )}
      {/* Knappen stannar i nederkanten (.drag), så den syns även när handen tar två rader i mobilen. */}
      {canPass && (
        <div class="drag tona-in">
          <button class="btn btn-primar" disabled={passSel.length !== 3} onClick={givePass}>
            {passSel.length === 3 ? t('Ge tre kort till {name}', { name: view.passTo ? name(view.passTo) : '…' }) : t('Välj {n} kort till', { n: 3 - passSel.length })}
          </button>
        </div>
      )}
      {selectedCard && (
        <div class="drag tona-in">
          <button class="btn btn-primar" onClick={() => play(selectedCard.id)}>
            {t('Spela {card}', { card: cardName(selectedCard) })}
          </button>
        </div>
      )}
      {myTurn && !selectedCard && playable.size > 0 && <p class="dampad liten" style="text-align:center">{t('Tryck på ett kort för att välja det.')}</p>}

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

function describeResult(view: View, name: (id: string) => string): string {
  const r = view.result;
  if (!r) return '';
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
