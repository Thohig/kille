export class Emitter<T> {
  private handlers = new Set<(value: T) => void>();
  on(cb: (value: T) => void): () => void {
    this.handlers.add(cb);
    return () => this.handlers.delete(cb);
  }
  emit(value: T): void {
    for (const h of [...this.handlers]) h(value);
  }
  clear(): void {
    this.handlers.clear();
  }
}
