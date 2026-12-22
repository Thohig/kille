import type { ComponentChildren } from 'preact';
import { t } from '../i18n';
import type { Around } from './Around';
import { AiBanner, isAi, NextRoundIn, TurnTimer, useTurnLeft, type Extras } from './Extras';
import type { HostControls } from './Table';
import { TableHeader } from './TableHeader';

// Det Kille och Hjärter delar på mobil: toppraden, motspelarna och mitten överst (den delen krymper)
// och en fast zon med eget kort eller hand och knapparna underst. I liggande läge ligger zonen till höger.

interface Props extends Around {
  heading: string;
  extras: Extras;
  you: string;
  /** Sitter du med i partiet? Åskådare får en lägre zon. */
  seated: boolean;
  playing: boolean;
  /** Sekunderna i text i zonens hörn. Annars läses de bara upp. */
  showSeconds?: boolean;
  nameOf: (id: string) => string;
  onLeave: () => void;
  onTheme: () => void;
  opponents: ComponentChildren;
  /** Första tipset: ligger över motspelarna och mitten, aldrig över zonen. */
  tips?: ComponentChildren;
  middle: ComponentChildren;
  /** Eget kort eller hand. */
  own: ComponentChildren;
  /** Knappraden. Platsen är alltid reserverad när du sitter med. */
  actions: ComponentChildren;
  zoneClass: string;
}

export function MobileTable(p: Props) {
  const { extras, you, nameOf } = p;
  return (
    <div class="sida sida-mobil">
      <TableHeader heading={p.heading} title={p.title} extras={extras} onLeave={p.onLeave} onTheme={p.onTheme} onLeaveTable={p.onLeaveTable} />
      <div class="m-ovre">
        <section class="motspelare" aria-label={t('Motspelare')}>{p.opponents}</section>
        <section class="m-mitt">
          <div class="m-mitt-inre">
            {p.banner}
            {p.middle}
          </div>
        </section>
        {p.tips}
      </div>
      <section class={`zon ${p.zoneClass} ${p.seated ? '' : 'zon-askadare'}`} aria-label={p.seated ? t('Din plats') : t('Bordet')}>
        {p.playing && <TurnTimer extras={extras} you={you} nameOf={nameOf} line={p.showSeconds ? 'text' : 'dold'} />}
        {p.own}
        <div class="zon-knappar">
          {/* Spelar AI:n åt dig är "Ta tillbaka" det enda draget. */}
          {isAi(extras, you) && extras.onTakeBack && p.playing ? <AiBanner extras={extras} you={you} /> : p.actions}
        </div>
      </section>
    </div>
  );
}

/** Rundans och partiets slut: knapparna i zonens knapprad. */
export function EndActions({ phase, host, next, waiting, footer, onLeave }: {
  phase: string;
  host?: HostControls | null;
  next: string;
  waiting: string;
  footer?: ComponentChildren;
  onLeave: () => void;
}) {
  if (phase === 'roundOver') {
    return (
      <>
        {host ? <button class="btn btn-primar" onClick={host.nextRound}>{next}</button> : <p class="dampad liten">{waiting}</p>}
        {footer}
      </>
    );
  }
  return (
    <>
      {host ? <button class="btn btn-primar" onClick={host.restart}>{t('Spela igen')}</button> : <p class="dampad liten">{t('Värden kan starta ett nytt parti.')}</p>}
      {footer}
      <button class="btn btn-kontur" onClick={onLeave}>{t('Till start')}</button>
    </>
  );
}

/** Raden under eget kort vid rundans slut: hur lång tid det är kvar till nästa. */
export function EndNote({ phase, extras, word }: { phase: string; extras: Extras; word?: string }) {
  return phase === 'roundOver' ? <NextRoundIn extras={extras} word={word} /> : null;
}

/** Linjen i zonen har inte plats för texten om att någon har tappat anslutningen, så den står i mitten. */
export function LostConnection({ extras, nameOf }: { extras: Extras; nameOf: (id: string) => string }) {
  const turn = useTurnLeft(extras);
  if (turn?.reason !== 'disconnected') return null;
  return (
    <p class="dampad liten">
      {t('{name} har tappat anslutningen – AI tar över om {s} s', { name: nameOf(turn.seat), s: Math.ceil(turn.msLeft / 1000) })}
    </p>
  );
}
