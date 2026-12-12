import { useEffect, useRef } from 'preact/hooks';
import type { GameEvent } from '../engine/types';
import type { GameEvent as FemkortEvent } from '../games/femkortskille';
import type { GameEvent as KrypEvent } from '../games/krypkille';
import type { GameEvent as HjEvent } from '../games/hjarter';
import type { GameEvent as PlumpEvent } from '../games/plump';
import { newEvents } from './newEvents';
import { play, SOUND_LENGTH, type SoundName } from './sound';

type AnyEvent = { type: string };

/**
 * Spelar ljud för nya händelser i loggen. Inget ljud för det som redan hänt när bordet
 * visas. `pick` får de nya händelserna och returnerar ljuden som ska spelas, i ordning.
 */
function useLogSounds<E extends AnyEvent>(log: E[], pick: (fresh: E[]) => SoundName[]): void {
  const seen = useRef<E[] | null>(null);
  useEffect(() => {
    const fresh = newEvents(seen.current, log);
    seen.current = log;
    if (fresh.length === 0) return;
    // Spela ljuden efter varandra.
    let at = 0;
    for (const name of pick(fresh)) {
      play(name, at);
      at += SOUND_LENGTH[name] + 0.05;
    }
  }, [log]);
}

/** Enkortskille och Gnav: byten, drag ur leken och kort som reagerar. */
export function useSwapSounds(log: GameEvent[]): void {
  useLogSounds(log, (fresh) => {
    const out: SoundName[] = [];
    // Ett ljud för draget räcker: välj det viktigaste.
    if (fresh.some((e) => (e.type === 'reaction' && e.reaction !== 'skip') || e.type === 'swapsUndone')) out.push('knock');
    else if (fresh.some((e) => e.type === 'swapped')) out.push('swap');
    else if (fresh.some((e) => e.type === 'swappedWithDeck' || e.type === 'dealerRedrew')) out.push('deck');
    // Sedan visningen och ev. utslagning.
    if (fresh.some((e) => e.type === 'showdown')) out.push('reveal');
    if (fresh.some((e) => e.type === 'eliminated')) out.push('out');
    if (fresh.some((e) => e.type === 'gameOver' && e.winner)) out.push('win');
    return out;
  });
}

/** Stickspelen: utspel, vunna stick och (i Femkortskille) knacka, avvakta och passa. */
export function useTrickSounds(log: (FemkortEvent | KrypEvent | HjEvent | PlumpEvent)[]): void {
  useLogSounds(log as AnyEvent[], (fresh) => {
    const out: SoundName[] = [];
    for (const e of fresh as (FemkortEvent | KrypEvent | HjEvent | PlumpEvent)[]) {
      if (e.type === 'decision') out.push(e.decision === 'knock' ? 'knock' : 'pass');
      else if (e.type === 'bid') out.push('pass');
      else if (e.type === 'extraCards' || e.type === 'cardsPassed') out.push('deal');
      else if (e.type === 'played') out.push('play');
      else if (e.type === 'trickWon') out.push('trick');
    }
    // Hinner man inte se dem ändå: spela högst de tre senaste dragen.
    const moves = out.slice(-3);
    if (fresh.some((e) => e.type === 'eliminated')) moves.push('out');
    if ((fresh as (FemkortEvent | KrypEvent | HjEvent | PlumpEvent)[]).some((e) => e.type === 'gameOver' && e.winner)) moves.push('win');
    return moves;
  });
}
