import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { cardName, type Card as CardT } from '../engine/cards';
import type { View as FemkortView } from '../games/femkortskille';
import type { View as KrypView } from '../games/krypkille';
import type { ActionMsg } from '../net/protocol';
import { arcStyle } from './arc';
import { Card } from './Card';
import { RulesToggle } from './RulesPanel';
import { SoundToggle } from './SoundToggle';
import { useTrickSounds } from './useSwapSounds';
import { AiBanner, AutoNoteText, isAi, isBot, NextRoundIn, NO_EXTRAS, TurnTimer, type Extras } from './Extras';
import type { HostControls } from './Table';
import { joinNames } from './texts';

type View = FemkortView | KrypView;

interface Props {
  game: 'femkortskille' | 'krypkille';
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

const DECISION_LABEL: Record<string, string> = { knock: 'Knackar', pass: 'Passar', check: 'Avvaktar' };

function lastTrickOf(view: View): { plays: Play[]; winner: string | null } | null {
  const lt = view.lastTrick as unknown as { plays?: Play[]; cards?: Play[]; winner: string | null } | null;
  if (!lt) return null;
  return { plays: lt.plays ?? lt.cards ?? [], winner: lt.winner };
}

/** Spelbord för stickspelen Femkortskille och Krypkille. */
export function TrickTable({ game, view, onAct, host, extras = NO_EXTRAS, onLeave, onTheme, waitingFor, footer }: Props) {
  useTrickSounds(view.log);
  const names = new Map(view.players.map((p) => [p.id, p.name]));
  const name = (id: string) => (id === view.you ? 'Du' : (names.get(id) ?? 'Okänd'));
  const me = view.players.find((p) => p.id === view.you);
  const opponents = view.players.filter((p) => p.id !== view.you);
  const fem = game === 'femkortskille' ? (view as FemkortView) : null;
  const kryp = game === 'krypkille' ? (view as KrypView) : null;
  const myTurn = view.currentPlayer === view.you && view.legalActions.length > 0;
  const playable = new Set(
    (view.legalActions as { type: string; card?: number }[]).filter((a) => a.type === 'play').map((a) => a.card!),
  );
  const decisions = (view.legalActions as { type: string }[]).filter((a) => a.type !== 'play').map((a) => a.type);
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => setSelected(null), [view.currentPlayer, view.hand.length]);

  const lastTrick = lastTrickOf(view);
  const showingLast = view.trick.length === 0 && lastTrick && view.phase === 'playing';
  const trickPlays: Play[] = showingLast ? lastTrick!.plays : (view.trick as Play[]);

  // ── Status ──
  let status = '';
  if (view.phase === 'gameOver') status = view.winner ? (view.winner === view.you ? 'Du vann!' : `${name(view.winner)} vann!`) : 'Partiet är slut.';
  else if (view.phase === 'roundOver') status = 'Given är avgjord';
  else if (myTurn) {
    if (fem?.stage === 'decide') status = 'Knacka, avvakta eller passa?';
    else if (kryp?.isFinalTrick) status = 'Sista sticket – din tur';
    else status = 'Din tur';
  } else if (view.currentPlayer) {
    const n = name(view.currentPlayer);
    status = waitingFor ? waitingFor(n) : `${n} funderar…`;
  }

  const trickInfo = fem
    ? fem.stage === 'tricks'
      ? `Stick ${fem.trickNumber} av 5`
      : fem.stage === 'decide'
        ? 'Knackningsrunda'
        : ''
    : kryp
      ? `Stick ${kryp.trickNumber} av ${kryp.tricksTotal}${kryp.isFinalTrick ? ' – sista!' : ''}`
      : '';

  const resultText = describeResult(game, view, name);
  const play = (id: number) => {
    onAct?.({ type: 'play', card: id });
    setSelected(null);
  };

  return (
    <div class="sida">
      <div class="topprad">
        <button class="btn btn-ikon" onClick={onLeave} aria-label="Lämna partiet">←</button>
        <h2 class="liten dampad" style="font-family:var(--font-text);font-size:0.9rem">
          Giv {view.roundNumber}
          {fem && ` · Potten ${fem.pot}`}
        </h2>
        <SoundToggle />
        <RulesToggle />
        <button class="btn btn-ikon" onClick={onTheme} aria-label="Välj kortlek">⚙︎</button>
      </div>

      <section class={`motspelare ${opponents.length <= 8 ? 'motspelare-bage' : ''}`} aria-label="Motspelare">
        {opponents.map((p, i) => {
          const pp = p as View['players'][number] & { chips?: number; lives?: number; decision?: string | null };
          return (
            <div class={`chip ${view.currentPlayer === p.id ? 'chip-tur' : ''} ${p.out ? 'chip-ute' : ''}`} key={p.id} style={arcStyle(i, opponents.length)} aria-current={view.currentPlayer === p.id ? 'true' : undefined}>
              <span class="chip-namn">{p.name}</span>
              {pp.chips !== undefined && <span class="liten" aria-label={`${pp.chips} marker`}>● {pp.chips}</span>}
              {pp.lives !== undefined && <Lives lives={pp.lives} max={Math.max(1, (view.rules as { startingLives?: number }).startingLives ?? 1)} />}
              <span class="liten dampad">{p.cardCount} kort · {p.tricksWon} stick</span>
              <span class="etiketter">
                {p.isDealer && <span class="etikett etikett-giv">Giv</span>}
                {p.out && <span class="etikett etikett-ute">Ute</span>}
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

        <div class={`stick ${showingLast ? 'stick-forra' : ''}`} aria-label={showingLast ? 'Förra sticket' : 'Sticket'}>
          {trickPlays.length === 0 && <p class="dampad liten">{fem?.stage === 'decide' ? 'Ingen spelar ännu.' : 'Sticket är tomt.'}</p>}
          {trickPlays.map((t) => (
            <figure class="stick-kort tona-in" key={t.card.id}>
              <Card card={t.card} size="md" class="vand" />
              <figcaption class={`liten ${lastTrick && showingLast && lastTrick.winner === t.player ? 'stick-vinnare' : ''}`}>{name(t.player)}</figcaption>
            </figure>
          ))}
        </div>
        {showingLast && lastTrick?.winner && <p class="dampad liten">{name(lastTrick.winner)} tog förra sticket.</p>}
      </section>

      <AiBanner extras={extras} you={view.you} />

      {me && view.hand.length > 0 && (
        <section class="hand" aria-label="Din hand">
          {view.hand.map((c, i) => {
            const can = myTurn && playable.has(c.id);
            return (
              <button
                key={c.id}
                class={`hand-kort ${can ? 'spelbart' : ''} ${selected === c.id ? 'vald' : ''}`}
                style={arcStyle(i, view.hand.length)}
                disabled={!can}
                aria-pressed={selected === c.id}
                aria-label={`${cardName(c)}${can ? '' : ' (kan inte spelas nu)'}`}
                onClick={() => (selected === c.id ? play(c.id) : setSelected(c.id))}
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
          {(me as { chips?: number }).chips !== undefined && <span>● {(me as { chips: number }).chips} marker</span>}
          {(me as { lives?: number }).lives !== undefined && (
            <Lives lives={(me as { lives: number }).lives} max={Math.max(1, (view.rules as { startingLives?: number }).startingLives ?? 1)} />
          )}
          {me.isDealer && <span class="etikett etikett-giv">Giv</span>}
        </div>
      )}

      {myTurn && decisions.length > 0 && (
        <div class="drag tona-in">
          {decisions.includes('pass') && <button class="btn btn-kontur" onClick={() => onAct?.({ type: 'pass' })}>Passa</button>}
          {decisions.includes('check') && <button class="btn btn-diskret" onClick={() => onAct?.({ type: 'check' })}>Avvakta</button>}
          {decisions.includes('knock') && <button class="btn btn-primar" onClick={() => onAct?.({ type: 'knock' })}>Knacka</button>}
        </div>
      )}
      {myTurn && selected !== null && (
        <button class="btn btn-primar btn-bred tona-in" onClick={() => play(selected)}>
          Spela {cardName(view.hand.find((c) => c.id === selected)!)}
        </button>
      )}
      {myTurn && selected === null && playable.size > 0 && <p class="dampad liten" style="text-align:center">Tryck på ett kort för att välja det.</p>}

      {view.phase !== 'playing' && (
        <div class="resultat knappar tona-in">
          {resultText && <p class="info">{resultText}</p>}
          {view.phase === 'roundOver' &&
            (host ? (
              <>
                <button class="btn btn-primar" onClick={host.nextRound}>Nästa giv</button>
                <NextRoundIn extras={extras} word="giv" />
              </>
            ) : (
              <>
                <p class="dampad">Väntar på att värden startar nästa giv…</p>
                <NextRoundIn extras={extras} word="giv" />
              </>
            ))}
          {view.phase === 'gameOver' && (
            <>
              {host ? <button class="btn btn-primar" onClick={host.restart}>Spela igen</button> : <p class="dampad">Värden kan starta ett nytt parti.</p>}
              <button class="btn btn-kontur" onClick={onLeave}>Till start</button>
            </>
          )}
        </div>
      )}
      {footer}
    </div>
  );
}

function Lives({ lives, max }: { lives: number; max: number }) {
  return (
    <span class="liv" role="img" aria-label={`${lives} liv kvar`}>
      {Array.from({ length: Math.max(max, lives) }, (_, i) => (
        <i key={i} class={i < lives ? '' : 'tomt'} />
      ))}
    </span>
  );
}

function describeResult(game: string, view: View, name: (id: string) => string): string {
  if (!view.result) return '';
  if (game === 'femkortskille') {
    const r = (view as FemkortView).result!;
    const out = r.eliminated.length ? ` ${joinNames(r.eliminated.map(name))} är ute.` : '';
    if (r.kind === 'void') return `Ingen knackade – potten (${r.potAfter}) står kvar till nästa giv.${out}`;
    if (r.kind === 'single') return `${name(r.winner!)} knackade ensam och tar potten (${r.potWon}).${out}`;
    const paid = r.payments.filter((p) => p.amount > 0);
    const pays = paid.length ? ` ${joinNames(paid.map((p) => `${name(p.player)} betalar ${p.amount}`))}.` : '';
    return `${name(r.winner!)} tog sista sticket och vinner potten (${r.potWon}).${pays}${out}`;
  }
  const r = (view as KrypView).result!;
  const top = r.finalTrick.filter((t) => r.highest.includes(t.player));
  const card = top[0] ? cardName(top[0].card) : '';
  if (r.voided) return `Alla som var kvar hade högst (${card}) – given räknas inte.`;
  const out = r.eliminated.length ? ` ${joinNames(r.eliminated.map(name))} är ute.` : '';
  return `${joinNames(r.losers.map(name))} hade högst kort i sista sticket (${card}) och förlorar ett liv.${out}`;
}
