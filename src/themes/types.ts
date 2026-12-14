import type { CardKind } from '../engine/cards';

export type ThemeId = 'original' | 'kurbits' | 'minimal' | 'natt' | 'deco' | 'gravyr-medeltid' | 'gravyr-1700' | 'klassisk' | 'pappersklipp';

export interface ThemeTokens {
  cardBg: string;
  /** Värde uppe till vänster och övrig text. */
  cardText: string;
  /** Figurernas färg. */
  ink: string;
  accent: string;
  border: string;
  outline?: string;
  outlineOffset?: string;
  radius: string;
  fontDisplay: string;
  fontValue: string;
  /** Färg på kortnamnet (standard: cardText). */
  nameColor?: string;
}

export interface Theme {
  id: ThemeId;
  name: string;
  description: string;
  tokens: ThemeTokens;
  /** Google Fonts-familjer (css2-syntax) som temat behöver. */
  fonts: string[];
  /** Mitten av kortet: figur eller siffra. Returnerar HTML/SVG som sträng. */
  renderFace(card: CardKind): string;
  renderBack(): string;
  /** Vad bilden på killelekens klädda kort föreställer i just den här leken (sidan Kortleken). */
  pictures?: Partial<Record<CardKind, string>>;
}

export const NUMBER_KINDS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'] as const;
export type NumberKind = (typeof NUMBER_KINDS)[number];
export type FigureKind = Exclude<CardKind, NumberKind>;

export function isNumberKind(kind: CardKind): kind is NumberKind {
  return (NUMBER_KINDS as readonly string[]).includes(kind);
}
