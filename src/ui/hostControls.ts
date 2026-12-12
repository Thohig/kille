import type { Personality } from '../bots/bot';
import type { GameId } from '../games';
import type { GameClient } from '../net/client';
import type { HostCommand, HostSettings } from '../net/protocol';

/**
 * Det värden kan göra i lobbyn och vid bordet. Gränssnittet vet inte var
 * partiet körs: kommandona går som { t: 'cmd' } till värden, oavsett om den
 * finns i den här fliken eller på servern.
 */
export interface HostControls {
  setGame(game: GameId): void;
  addBot(personality?: Personality): void;
  removeSeat(seat: string): void;
  setRules(rules: Record<string, unknown>): void;
  setSettings(settings: Partial<HostSettings>): void;
  start(): void;
  restart(): void;
  backToLobby(): void;
  nextRound(): void;
  /** Snabbbord: rösta om att börja och om antalet botar. */
  vote(vote: { ready?: boolean; bots?: number }): void;
}

/** Kontroller som skickar värdkommandon genom klientens förbindelse. */
export function commandControls(client: GameClient): HostControls {
  const send = (cmd: HostCommand) => client.command(cmd);
  return {
    setGame: (game) => send({ type: 'setGame', game }),
    addBot: (personality) => send({ type: 'addBot', personality }),
    removeSeat: (seat) => send({ type: 'removeSeat', seat }),
    setRules: (rules) => send({ type: 'setRules', rules }),
    setSettings: (settings) => send({ type: 'setSettings', settings }),
    start: () => send({ type: 'start' }),
    restart: () => send({ type: 'restart' }),
    backToLobby: () => send({ type: 'backToLobby' }),
    nextRound: () => send({ type: 'nextRound' }),
    vote: (vote) => send({ type: 'vote', ...vote }),
  };
}
