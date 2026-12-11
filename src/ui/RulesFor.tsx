import type { Rules } from '../engine/rules';
import type { GameId } from '../games';
import { RulesEditor } from './RulesEditor';
import { TrickRulesEditor } from './TrickRulesEditor';

interface Props {
  game: GameId;
  rules: unknown;
  onChange?: (rules: Record<string, unknown>) => void;
}

/** Regelinställningar för valt spel. Utan onChange visas de bara. */
export function RulesFor({ game, rules, onChange }: Props) {
  if (game === 'enkortskille' || game === 'gnav') {
    return <RulesEditor rules={rules as Rules} onChange={onChange as never} />;
  }
  return <TrickRulesEditor game={game} rules={rules as Record<string, unknown>} onChange={onChange} />;
}
