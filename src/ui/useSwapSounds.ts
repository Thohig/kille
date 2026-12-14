import { useEffect, useRef } from 'preact/hooks';
import type { GameEvent } from '../engine/types';
import type { GameEvent as HjEvent } from '../games/hjarter';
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

/** Enkortskille: byten, drag ur leken och kort som reagerar. */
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

/** Hjärter: kortbyte, utspel och vunna stick. */
export function useTrickSounds(log: HjEvent[]): void {
  useLogSounds(log, (fresh) => {
    const out: SoundName[] = [];
    for (const e of fresh) {
      if (e.type === 'cardsPassed') out.push('deal');
      else if (e.type === 'played') out.push('play');
      else if (e.type === 'trickWon') out.push('trick');
    }
    // Hinner man inte se dem ändå: spela högst de tre senaste dragen.
    const moves = out.slice(-3);
    if (fresh.some((e) => e.type === 'gameOver' && e.winner)) moves.push('win');
    return moves;
  });
}
