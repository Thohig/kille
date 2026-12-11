import { useEffect, useRef } from 'preact/hooks';
import type { GameEvent } from '../engine/types';
import { play } from './sound';

/** Händelserna i innevarande runda (efter senaste roundStarted). */
function roundEvents(log: GameEvent[]): GameEvent[] {
  let i = log.length - 1;
  while (i >= 0 && log[i].type !== 'roundStarted') i--;
  return log.slice(i + 1);
}

/** Spelar ljud för nya byten i loggen. Inget ljud för det som redan hänt när bordet visas. */
export function useSwapSounds(log: GameEvent[], round: number): void {
  const seen = useRef<{ round: number; count: number } | null>(null);
  useEffect(() => {
    const events = roundEvents(log);
    const prev = seen.current;
    seen.current = { round, count: events.length };
    if (!prev) return;
    const fresh = prev.round === round ? events.slice(prev.count) : events;
    // Ett ljud per uppdatering räcker: välj det viktigaste.
    if (fresh.some((e) => (e.type === 'reaction' && e.reaction !== 'skip') || e.type === 'swapsUndone')) play('knock');
    else if (fresh.some((e) => e.type === 'swapped')) play('swap');
    else if (fresh.some((e) => e.type === 'swappedWithDeck' || e.type === 'dealerRedrew')) play('deck');
  }, [log, round]);
}
