import type { Personality } from '../../bots/bot';
import { countKinds, isHonor, KINDS, kindIndex, shanten } from './tiles';
import type { Choice, Tile, TileKind, View } from './types';

// Botarna i Mahjong ser bara sin egen vy. Alla tre räknar shanten: hur många brickor handen är
// från att vara klar.
// - Beräknande: slänger brickan som ger lägst shanten och flest användbara brickor kvar. Anropar
//   bara när det sänker shanten. Slänger säkra brickor när en motspelare har många kombinationer.
// - Försiktig: som den beräknande, men slänger hellre brickor som redan har slängts och anropar
//   sällan (bara när handen nästan är klar, eller en pung som ger faan).
// - Slumpartad: som den beräknande, men gör ibland ett slumpmässigt tillåtet drag.

const without = (hand: readonly Tile[], kind: TileKind, n = 1): Tile[] => {
  const out = [...hand];
  for (let i = 0; i < n; i++) {
    const at = out.map((t) => t.kind).lastIndexOf(kind);
    if (at >= 0) out.splice(at, 1);
  }
  return out;
};

/** Hur många av varje sort spelaren kan se: egna brickor, alla kombinationer och slänghögar. */
function visibleCounts(view: View): number[] {
  return countKinds([
    ...view.hand,
    ...view.players.flatMap((p) => [...p.melds.flatMap((m) => m.tiles), ...p.discards]),
  ]);
}

/** Sorter som kan sänka shanten: de som finns på handen och deras grannar i samma färg. */
function nearKinds(hand: readonly Tile[]): number[] {
  const out = new Set<number>();
  for (const t of hand) {
    const i = kindIndex(t.kind);
    out.add(i);
    if (i < 27) for (const d of [-2, -1, 1, 2]) if (Math.floor((i + d) / 9) === Math.floor(i / 9) && i + d >= 0) out.add(i + d);
  }
  return [...out];
}

/** Antal brickor kvar (som botten inte ser) som sänker shanten för handen. */
function usefulTiles(hand: readonly Tile[], melds: number, visible: number[]): number {
  const base = shanten(hand, melds);
  let n = 0;
  for (const i of nearKinds(hand)) {
    const left = 4 - visible[i];
    if (left <= 0) continue;
    if (shanten([...hand.map((t) => t.kind), KINDS[i]], melds) < base) n += left;
  }
  return n;
}

/** Bästa shanten efter ett kast ur handen. */
function bestAfterDiscard(hand: readonly Tile[], melds: number): number {
  let best = Infinity;
  for (const kind of new Set(hand.map((t) => t.kind))) best = Math.min(best, shanten(without(hand, kind), melds));
  return best;
}

export function chooseMahjong(view: View, personality: Personality, random: () => number = Math.random): Choice {
  const legal = view.legalActions;
  if (!legal.length) return { type: 'pass' };
  if (personality === 'slumpartad' && random() < 0.15) return legal[Math.floor(random() * legal.length)];
  const win = legal.find((a) => a.type === 'win');
  if (win) return win;
  const me = view.players.find((p) => p.id === view.you);
  const melds = me?.melds.length ?? 0;
  if (view.step === 'calls') return chooseCall(view, legal, melds, personality);

  // Egen tur: kong om det inte gör handen sämre, annars ett kast.
  const discards = legal.filter((a): a is Extract<Choice, { type: 'discard' }> => a.type === 'discard');
  const current = bestAfterDiscard(view.hand, melds);
  for (const a of legal) {
    if (a.type !== 'kong') continue;
    const concealed = view.hand.filter((t) => t.kind === a.kind).length === 4;
    const after = concealed ? shanten(without(view.hand, a.kind, 4), melds + 1) : shanten(without(view.hand, a.kind), melds);
    if (after <= current) return a;
  }
  return chooseDiscard(view, discards, melds, personality);
}

function chooseDiscard(view: View, discards: Extract<Choice, { type: 'discard' }>[], melds: number, personality: Personality): Choice {
  const visible = visibleCounts(view);
  const opponents = view.players.filter((p) => p.id !== view.you);
  // Motspelare med många synliga kombinationer kan vara nära att vinna.
  const threats = opponents.filter((p) => p.melds.length >= (personality === 'forsiktig' ? 2 : 3));
  const discarded = new Set(view.players.flatMap((p) => p.discards.map((t) => t.kind)));
  const safety = (kind: TileKind): number => {
    if (threats.length && threats.every((p) => p.discards.some((t) => t.kind === kind))) return 3;
    if (discarded.has(kind)) return 2;
    if (isHonor(kind) && visible[kindIndex(kind)] >= 3) return 1;
    return 0;
  };
  const options = discards.map((a) => {
    const after = without(view.hand, a.kind);
    return { a, sh: shanten(after, melds), after };
  });
  const min = Math.min(...options.map((o) => o.sh));
  // Den försiktiga tar gärna en sämre hand för en säker bricka; den beräknande bara när någon hotar.
  const slack = personality === 'forsiktig' ? (threats.length ? 2 : 1) : 0;
  const useSafety = personality === 'forsiktig' || threats.length > 0;
  const scored = options
    .filter((o) => o.sh <= min + slack)
    .map((o) => ({
      ...o,
      safe: useSafety ? safety(o.a.kind) : 0,
      useful: o.sh === min || slack ? usefulTiles(o.after, melds, visible) : 0,
      // Ensamma hedersbrickor och ytterbrickor slängs först när allt annat är lika.
      edge: isHonor(o.a.kind) ? 2 : /[19]$/.test(o.a.kind) ? 1 : 0,
    }));
  scored.sort((x, y) => x.sh - y.sh || y.safe - x.safe || y.useful - x.useful || y.edge - x.edge);
  // Den försiktiga väljer säkerhet före shanten inom marginalen.
  if (personality === 'forsiktig') scored.sort((x, y) => y.safe - x.safe || x.sh - y.sh || y.useful - x.useful || y.edge - x.edge);
  return scored[0]?.a ?? discards[0];
}

function chooseCall(view: View, legal: Choice[], melds: number, personality: Personality): Choice {
  const pass: Choice = { type: 'pass' };
  const tile = view.calls?.tile;
  if (!tile) return pass;
  const before = shanten(view.hand, melds);
  const me = view.players.find((p) => p.id === view.you);
  const valuable = /^d/.test(tile.kind) || tile.kind === `w${me?.seatWind}` || tile.kind === `w${view.roundWind}`;
  let best: { a: Choice; sh: number } | null = null;
  for (const a of legal) {
    let after: number;
    if (a.type === 'pung') after = bestAfterDiscard(without(view.hand, tile.kind, 2), melds + 1);
    else if (a.type === 'kong') after = shanten(without(view.hand, tile.kind, 3), melds + 1);
    else if (a.type === 'chow') {
      const start = kindIndex(a.start);
      const used = [start, start + 1, start + 2].map((i) => KINDS[i]).filter((k) => k !== tile.kind);
      after = bestAfterDiscard(used.reduce((h, k) => without(h, k), [...view.hand]), melds + 1);
    } else continue;
    if (!best || after < best.sh) best = { a, sh: after };
  }
  if (!best) return pass;
  if (best.a.type === 'kong') {
    // En kong ger en extra bricka; den försiktiga tar den bara när handen nästan är klar.
    if (best.sh <= before && (personality !== 'forsiktig' || best.sh <= 1)) return best.a;
    return pass;
  }
  if (best.sh >= before) return pass;
  if (personality === 'forsiktig' && !(best.sh <= 0 || (valuable && best.a.type === 'pung'))) return pass;
  return best.a;
}
