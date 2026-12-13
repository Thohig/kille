import { useEffect, useRef } from 'preact/hooks';
import type { GameEvent } from '../engine/types';
import type { GameEvent as ChicagoEvent } from '../games/chicago';
import type { GameEvent as HjEvent } from '../games/hjarter';
import type { GameEvent as MahjongEvent } from '../games/mahjong';
import type { GameEvent as PlumpEvent } from '../games/plump';
import type { GameEvent as VandattaEvent } from '../games/vandatta';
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

type CardEvent = HjEvent | PlumpEvent | VandattaEvent | ChicagoEvent;

/** Spelen med vanlig kortlek: utspel, vunna stick, bud, drag ur leken, byten och poäng. */
export function useTrickSounds(log: CardEvent[]): void {
  useLogSounds(log as AnyEvent[], (fresh) => {
    const out: SoundName[] = [];
    for (const e of fresh as CardEvent[]) {
      if (e.type === 'bid' || e.type === 'passed') out.push('pass');
      else if (e.type === 'cardsPassed' || e.type === 'drew' || (e.type === 'exchanged' && e.count > 0)) out.push('deal');
      else if (e.type === 'chicago') out.push('knock');
      else if (e.type === 'played') out.push('play');
      else if (e.type === 'trickWon') out.push('trick');
      else if (e.type === 'scored' && e.scoring.points !== 0) out.push('reveal');
    }
    // Hinner man inte se dem ändå: spela högst de tre senaste dragen.
    const moves = out.slice(-3);
    if ((fresh as CardEvent[]).some((e) => e.type === 'gameOver' && e.winner)) moves.push('win');
    return moves;
  });
}

/** Mahjong: kast, anrop, kong, blommor, vinst och oavgjort. */
export function useMahjongSounds(log: MahjongEvent[]): void {
  useLogSounds(log, (fresh) => {
    const out: SoundName[] = [];
    for (const e of fresh) {
      if (e.type === 'handStarted') out.push('deal');
      else if (e.type === 'discarded') out.push('play');
      else if (e.type === 'called' || e.type === 'kong') out.push('knock');
      else if (e.type === 'flower') out.push('deck');
      else if (e.type === 'won' || e.type === 'drawGame') out.push('reveal');
    }
    const moves = out.slice(-3);
    if (fresh.some((e) => e.type === 'gameOver' && e.winner)) moves.push('win');
    return moves;
  });
}
