import { useEffect, useRef } from 'preact/hooks';
import type { GameEvent } from '../engine/types';
import type { GameEvent as FemkortEvent } from '../games/femkortskille';
import type { GameEvent as KrypEvent } from '../games/krypkille';
import { play, SOUND_LENGTH, type SoundName } from './sound';

type AnyEvent = { type: string };

/** Händelserna i innevarande runda (efter senaste startmarkering). */
function roundEvents<E extends AnyEvent>(log: E[], startType: string): E[] {
  let i = log.length - 1;
  while (i >= 0 && log[i].type !== startType) i--;
  return log.slice(i + 1);
}

/**
 * Spelar ljud för nya händelser i loggen. Inget ljud för det som redan hänt när bordet
 * visas. `pick` får de nya händelserna och returnerar ljuden som ska spelas, i ordning.
 */
function useLogSounds<E extends AnyEvent>(log: E[], round: number, startType: string, pick: (fresh: E[]) => SoundName[]): void {
  const seen = useRef<{ round: number; count: number } | null>(null);
  useEffect(() => {
    const events = roundEvents(log, startType);
    const prev = seen.current;
    seen.current = { round, count: events.length };
    if (!prev) return;
    const fresh = prev.round === round ? events.slice(prev.count) : events;
    if (fresh.length === 0) return;
    // Spela ljuden efter varandra.
    let at = 0;
    for (const name of pick(fresh)) {
      play(name, at);
      at += SOUND_LENGTH[name] + 0.05;
    }
  }, [log, round]);
}

/** Enkortskille och Gnav: byten, drag ur leken och kort som reagerar. */
export function useSwapSounds(log: GameEvent[], round: number): void {
  useLogSounds(log, round, 'roundStarted', (fresh) => {
    const out: SoundName[] = [];
    // Ett ljud för draget räcker: välj det viktigaste.
    if (fresh.some((e) => (e.type === 'reaction' && e.reaction !== 'skip') || e.type === 'swapsUndone')) out.push('knock');
    else if (fresh.some((e) => e.type === 'swapped')) out.push('swap');
    else if (fresh.some((e) => e.type === 'swappedWithDeck' || e.type === 'dealerRedrew')) out.push('deck');
    // Sedan visningen och ev. utslagning.
    if (fresh.some((e) => e.type === 'showdown')) out.push('reveal');
    if (fresh.some((e) => e.type === 'eliminated')) out.push('out');
    return out;
  });
}

/** Stickspelen: utspel, vunna stick och (i Femkortskille) knacka, avvakta och passa. */
export function useTrickSounds(game: 'femkortskille' | 'krypkille', log: (FemkortEvent | KrypEvent)[], round: number): void {
  useLogSounds(log as AnyEvent[], round, game === 'femkortskille' ? 'dealStarted' : 'roundStarted', (fresh) => {
    const out: SoundName[] = [];
    for (const e of fresh as (FemkortEvent | KrypEvent)[]) {
      if (e.type === 'decision') out.push(e.decision === 'knock' ? 'knock' : 'pass');
      else if (e.type === 'extraCards') out.push('deal');
      else if (e.type === 'played') out.push('play');
      else if (e.type === 'trickWon') out.push('trick');
    }
    // Hinner man inte se dem ändå: spela högst de tre senaste dragen.
    const moves = out.slice(-3);
    if (fresh.some((e) => e.type === 'eliminated')) moves.push('out');
    return moves;
  });
}
