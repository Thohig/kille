// Lagring per bord som en fil: <mapp>/<KOD>.json.
//
// GameHost sparar vid varje ändring. FileStorage håller värdet i minnet och
// skriver till disk efter högst `delayMs`, sista värdet vinner. Skrivningen går
// till en .tmp-fil som sedan byter namn, så att en krasch aldrig lämnar en halv
// fil. Filerna innehåller spelarnas tokens: mappen får 700, filerna 600.
import fs from 'node:fs';
import path from 'node:path';

const KEY = /^[A-Z0-9]{4,12}$/;

export class FileStorage {
  private values = new Map<string, string>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(
    readonly dir: string,
    private delayMs = 500,
    private onError: (e: unknown) => void = () => {},
  ) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }

  /** Koderna för alla sparade bord. */
  keys(): string[] {
    return fs
      .readdirSync(this.dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.slice(0, -5))
      .filter((k) => KEY.test(k));
  }

  getItem(key: string): string | null {
    if (!KEY.test(key)) return null;
    const v = this.values.get(key);
    if (v !== undefined) return v;
    try {
      return fs.readFileSync(this.file(key), 'utf8');
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string): void {
    if (!KEY.test(key)) return;
    this.values.set(key, value);
    if (!this.timers.has(key)) this.timers.set(key, setTimeout(() => this.write(key), this.delayMs));
  }

  removeItem(key: string): void {
    if (!KEY.test(key)) return;
    clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    this.values.delete(key);
    fs.rmSync(this.file(key), { force: true });
  }

  /** Skriver allt som väntar. Anropas vid avslut. */
  flush(): void {
    for (const key of [...this.timers.keys()]) this.write(key);
  }

  private file(key: string): string {
    return path.join(this.dir, `${key}.json`);
  }

  private write(key: string): void {
    clearTimeout(this.timers.get(key));
    this.timers.delete(key);
    const value = this.values.get(key);
    // Minnet behövs bara tills värdet ligger på disk.
    this.values.delete(key);
    if (value === undefined) return;
    const file = this.file(key);
    const tmp = `${file}.tmp`;
    try {
      fs.writeFileSync(tmp, value, { mode: 0o600 });
      fs.renameSync(tmp, file);
    } catch (e) {
      this.onError(e);
    }
  }
}
