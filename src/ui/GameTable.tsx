import type { ComponentChildren } from 'preact';
import type { PlayerView } from '../engine/types';
import { isOneCardGame, type BaseView, type GameId } from '../games';
import type { ActionMsg } from '../net/protocol';
import type { Extras } from './Extras';
import { RulesPanel } from './RulesPanel';
import { Table, type HostControls } from './Table';
import { TrickTable } from './TrickTable';
import { ChicagoTable } from './ChicagoTable';
import { VandattaTable } from './VandattaTable';
import { MahjongTable } from './MahjongTable';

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
  const act = rest.onAct as ((a: ActionMsg) => void) | undefined;
  const table =
    isOneCardGame(game) ? (
      <Table view={view as PlayerView} {...rest} onAct={rest.onAct as ((a: 'keep' | 'swap') => void) | undefined} />
    ) : game === 'vandatta' ? (
      <VandattaTable view={view as never} {...rest} onAct={act} />
    ) : game === 'mahjong' ? (
      <MahjongTable view={view as never} {...rest} onAct={act} />
    ) : game === 'chicago' ? (
      <ChicagoTable view={view as never} {...rest} onAct={act} />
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
