// Engelska texter, en fil per del av koden. Nyckeln är den svenska texten som den står i koden.
import { deck } from './deck';
import { games } from './games';
import { lobby } from './lobby';
import { net } from './net';
import { newgames } from './newgames';
import { patience } from './patience';
import { rules } from './rules';
import { start } from './start';
import { table } from './table';

/** Meddelanden från servern, värden och spelmotorerna. Bara de matchas som mönster i translateMessage. */
export const messages: Record<string, string> = { ...net, ...games };

export const en: Record<string, string> = {
  ...start,
  ...lobby,
  ...net,
  ...table,
  ...rules,
  ...games,
  ...deck,
  ...patience,
  ...newgames,
};
