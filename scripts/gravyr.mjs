// Läser gravyrmotiven i design/gravyr/ och skriver src/themes/gravyr/art-*.ts.
// - tar bort <metadata> (C2PA), <defs> och yttre <svg>
// - byter de per fil unika mönster-id:na (t.ex. gm-husar-h1) mot gemensamma (grv-h1),
//   som definieras en gång i ett dolt <svg> (se src/themes/gravyr/defs.ts)
// Kör: node scripts/gravyr.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const sets = [
  { dir: 'medeltiden', out: 'art-medeltid.ts' },
  { dir: 'sjuttonhundratal', out: 'art-1700.ts' },
];

function clean(svg) {
  return svg
    .replace(/<metadata>[\s\S]*?<\/metadata>/g, '')
    .replace(/<defs>[\s\S]*?<\/defs>/g, '')
    .replace(/^[\s\S]*?<svg[^>]*>/, '')
    .replace(/<\/svg>\s*$/, '')
    .replace(/url\(#g[m7]-[a-z-]+-(h1|h2|h3|wh)\)/g, 'url(#grv-$1)')
    .replace(/\s*\n\s*/g, '')
    .trim();
}

for (const { dir, out } of sets) {
  const folder = join(root, 'design/gravyr', dir);
  const entries = readdirSync(folder)
    .filter((f) => f.endsWith('.svg'))
    .sort()
    .map((f) => {
      const key = basename(f, '.svg').replace(/^pip-.*/, 'pip').replace('bakgrund-hoga', 'bgHoga').replace('bakgrund-laga', 'bgLaga');
      const body = clean(readFileSync(join(folder, f), 'utf8'));
      if (/url\(#g[m7]-/.test(body)) throw new Error(`Okänt mönster kvar i ${f}`);
      return `  ${key}: ${JSON.stringify(body)},`;
    });
  const src = `// Genererad av scripts/gravyr.mjs från design/gravyr/${dir}/. Ändra inte för hand.
// Innehållet i varje SVG (viewBox 0 0 120 120; pip 0 0 64 64) utan yttre <svg> och <defs>.
export const ART = {
${entries.join('\n')}
} as const;
`;
  writeFileSync(join(root, 'src/themes/gravyr', out), src);
  console.log(out, entries.length, 'motiv');
}
