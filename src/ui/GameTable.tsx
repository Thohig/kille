import type { ComponentChildren } from 'preact';
import type { PlayerView } from '../engine/types';
import type { BaseView, GameId } from '../games';
import type { ActionMsg } from '../net/protocol';
import type { Extras } from './Extras';
import { RulesPanel } from './RulesPanel';
import { Table, type HostControls } from './Table';
import { TrickTable } from './TrickTable';

interface Props {
  game: GameId;
  view: BaseView;
  onAct?: (action: ActionMsg | string) => void;
  host?: HostControls | null;
  extras?: Extras;
  onLeave: () => void;
  onTheme: () => void;
  waitingFor?: (name: string) => string;
  footer?: ComponentChildren;
}

/** Väljer rätt spelbord för spelet. */
export function GameTable({ game, view, ...rest }: Props) {
  const table =
    game === 'enkortskille' || game === 'gnav' ? (
      <Table view={view as PlayerView} {...rest} onAct={rest.onAct as ((a: 'keep' | 'swap') => void) | undefined} />
    ) : (
      <TrickTable game={game} view={view as never} {...rest} />
    );
  return (
    <div class="spel-yta">
      {table}
      <RulesPanel game={game} rules={(view as BaseView & { rules: unknown }).rules} />
    </div>
  );
}
