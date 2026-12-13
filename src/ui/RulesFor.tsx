import type { Rules } from '../engine/rules';
import { isOneCardGame, type GameId } from '../games';
import { RulesEditor } from './RulesEditor';
import { TrickRulesEditor } from './TrickRulesEditor';

interface Props {
  game: GameId;
  rules: unknown;
  onChange?: (rules: Record<string, unknown>) => void;
}

/** Regelinställningar för valt spel. Utan onChange visas de bara. */
export function RulesFor({ game, rules, onChange }: Props) {
  if (isOneCardGame(game)) {
    return <RulesEditor rules={rules as Rules} onChange={onChange as never} />;
  }
  return <TrickRulesEditor game={game} rules={rules as Record<string, unknown>} onChange={onChange} />;
}
