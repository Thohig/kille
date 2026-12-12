import type { ComponentChildren } from 'preact';
import type { Card as CardT } from '../engine/cards';
import type { PlayerSummary, PlayerView } from '../engine/types';
import { arcStyle } from './arc';
import { Card } from './Card';
import { RulesToggle } from './RulesPanel';
import { SoundToggle } from './SoundToggle';
import { useSwapSounds } from './useSwapSounds';
import { AiBanner, AutoNoteText, isAi, isBot, NextRoundIn, NO_EXTRAS, TurnTimer, type Extras } from './Extras';
import { describeResult, nameFn, roundEventTexts } from './texts';

/** Det spelbordet behöver av värden: gå vidare och spela igen. */
export type HostControls = Pick<import('./hostControls').HostControls, 'nextRound' | 'restart'>;

interface Props {
  view: PlayerView;
  onAct?: (action: 'keep' | 'swap') => void;
  host?: HostControls | null;
  /** Klocka, AI/bot-markeringar och automatiska drag från värden. */
  extras?: Extras;
  onLeave: () => void;
  onTheme: () => void;
  /** Text när det inte är din tur (t.ex. pass-and-play). */
  waitingFor?: (name: string) => string;
  footer?: ComponentChildren;
  /** Visa inte eget kort (pass-and-play mellan turer). */
  hideOwn?: boolean;
}

function Lives({ lives, max, label }: { lives: number; max: number; label?: string }) {
  return (
    <span class="liv" role="img" aria-label={label ?? `${lives} liv kvar`}>
      {Array.from({ length: max }, (_, i) => (
        <i key={i} class={i < lives ? '' : 'tomt'} />
      ))}
    </span>
  );
}

function involved(view: PlayerView): Set<string> {
  const e = view.log.at(-1);
  const out = new Set<string>();
  if (!e) return out;
  if ('player' in e && e.player) out.add(e.player);
  if ('target' in e && e.target) out.add(e.target);
  return out;
}

export function Table({ view, onAct, host, extras = NO_EXTRAS, onLeave, onTheme, waitingFor, footer, hideOwn }: Props) {
  const name = nameFn(view);
  useSwapSounds(view.log);
  const me = view.players.find((p) => p.id === view.you);
  const opponents = view.players.filter((p) => p.id !== view.you);
  const max = Math.max(view.rules.startingLives, ...view.players.map((p) => p.lives));
  const myTurn = view.currentPlayer === view.you && view.legalActions.length > 0;
  const result = view.result;
  const flash = involved(view);
  const events = roundEventTexts(view);

  const cardFor = (p: PlayerSummary): { card: CardT | null; known: boolean } => {
    if (result?.cards[p.id]) return { card: result.cards[p.id], known: false };
    const k = view.known[p.id];
    return { card: k ?? null, known: !!k };
  };

  let status: string;
  if (view.phase === 'gameOver') {
    status = view.winner ? (view.winner === view.you ? 'Du vann!' : `${name(view.winner)} vann!`) : 'Partiet är slut.';
  } else if (view.phase === 'roundOver') {
    status = 'Korten visas';
  } else if (myTurn) {
    status = view.you === view.dealer ? 'Din tur – du ger och spelar sist' : 'Din tur';
  } else if (view.currentPlayer) {
    const n = name(view.currentPlayer);
    status = waitingFor ? waitingFor(n) : `${n} funderar…`;
  } else status = '';

  const swapLabel =
    view.swapTarget === 'deck' ? 'Byt med leken' : view.swapTarget ? `Byt med ${name(view.swapTarget)}` : 'Byt';

  const ownCard = me && !hideOwn ? (view.yourCard ?? (result ? result.cards[view.you] : null)) : null;
  const loser = (id: string) => !!result?.losers.includes(id);

  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={onLeave} aria-label="Lämna partiet">←</button>
        <h2 class="liten dampad" style="font-family:var(--font-text);font-size:0.9rem">Runda {view.roundNumber}</h2>
        <SoundToggle />
        <RulesToggle />
        <button class="btn btn-ikon" onClick={onTheme} aria-label="Välj kortlek">⚙︎</button>
      </div>

      <section class={`motspelare ${opponents.length <= 8 ? 'motspelare-bage' : ''}`} aria-label="Motspelare">
        {opponents.map((p, i) => {
          const { card, known } = cardFor(p);
          const isTarget = view.phase === 'playing' && view.swapTarget === p.id;
          const cls = [
            'chip',
            isTarget ? 'chip-granne' : '',
            view.currentPlayer === p.id ? 'chip-tur' : '',
            p.eliminated ? 'chip-ute' : '',
            loser(p.id) ? 'chip-forlorare' : '',
            flash.has(p.id) ? 'chip-flash' : '',
          ].join(' ');
          return (
            <div class={cls} key={p.id} style={arcStyle(i, opponents.length)} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
              <span class="chip-namn">{p.name}</span>
              <Lives lives={p.lives} max={max} />
              {p.hasCard ? (
                <Card card={card} faceDown={!card} size="sm" class={card ? 'vand' : ''} key={card ? card.id : 'dold'} />
              ) : (
                <div class="chip-tomt-kort" />
              )}
              {known && <span class="kand" title="Du vet vilket kort">känt</span>}
              <span class="etiketter">
                {p.isDealer && <span class="etikett etikett-giv">Giv</span>}
                {p.eliminated && <span class="etikett etikett-ute">Ute</span>}
                {isTarget && <span class="etikett etikett-granne">Granne</span>}
                {isAi(extras, p.id) && <span class="etikett etikett-ai">AI</span>}
                {isBot(extras, p.id) && !p.isDealer && !p.eliminated && !isTarget && <span class="etikett etikett-bot">Bot</span>}
              </span>
            </div>
          );
        })}
      </section>

      <section class="bord-mitt">
        <p class="status" aria-live="polite">{status}</p>
        {view.phase === 'playing' && <TurnTimer extras={extras} you={view.you} nameOf={(id) => name(id)} />}
        <AutoNoteText extras={extras} nameOf={(id) => name(id)} you={view.you} />
        <ol class="handelser" aria-live="polite" aria-label="Senaste händelser">
          {events.map((t, i) => (
            <li key={`${view.log.length}-${i}`} class={i === events.length - 1 ? 'senast tona-in' : ''}>{t}</li>
          ))}
        </ol>

        {me && (
          <div class="min-plats">
            {ownCard ? (
              <Card card={ownCard} size="lg" class={view.log.at(-1)?.type === 'swapped' || view.log.at(-1)?.type === 'swappedWithDeck' ? 'byt-in' : 'vand'} key={ownCard.id} />
            ) : (
              <Card faceDown size="lg" />
            )}
            <div class="rad" style="min-height:auto">
              <strong>{me.name}</strong>
              <Lives lives={me.lives} max={max} />
              {me.isDealer && <span class="etikett etikett-giv">Giv</span>}
              {me.eliminated && <span class="etikett etikett-ute">Ute</span>}
            </div>
          </div>
        )}
        {view.phase === 'playing' && <p class="leken">{view.deckCount} kort kvar i leken</p>}
      </section>

      <AiBanner extras={extras} you={view.you} />
      {view.phase === 'playing' && myTurn && onAct && (
        <div class="drag tona-in">
          <button class="btn btn-kontur" onClick={() => onAct('keep')}>Behåll</button>
          <button class="btn btn-primar" disabled={!view.legalActions.includes('swap')} onClick={() => onAct('swap')}>
            {swapLabel}
          </button>
        </div>
      )}

      {view.phase !== 'playing' && (
        <div class="resultat knappar tona-in">
          {result && <p class="info">{describeResult(result, view)}</p>}
          {view.phase === 'roundOver' &&
            (host ? (
              <>
                <button class="btn btn-primar" onClick={host.nextRound}>Nästa runda</button>
                <NextRoundIn extras={extras} />
              </>
            ) : (
              <>
                <p class="dampad">Väntar på att värden startar nästa runda…</p>
                <NextRoundIn extras={extras} />
              </>
            ))}
          {view.phase === 'gameOver' && (
            <>
              {host ? (
                <button class="btn btn-primar" onClick={host.restart}>Spela igen</button>
              ) : (
                <p class="dampad">Värden kan starta ett nytt parti.</p>
              )}
              <button class="btn btn-kontur" onClick={onLeave}>Till start</button>
            </>
          )}
        </div>
      )}
      {footer}
    </div>
  );
}
