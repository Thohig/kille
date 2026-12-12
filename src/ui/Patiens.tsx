import { Harpan } from './Harpan';
import { Pyramiden } from './Pyramiden';
import { Spindel } from './Spindel';

// Patienserna laddas tillsammans, för sig, när någon av dem öppnas.

export type Variant = 'harpan' | 'spindelharpan' | 'pyramiden';

export function Patiens({ variant }: { variant: Variant }) {
  if (variant === 'spindelharpan') return <Spindel />;
  if (variant === 'pyramiden') return <Pyramiden />;
  return <Harpan />;
}
