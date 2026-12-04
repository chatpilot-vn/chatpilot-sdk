export interface EventStore {
  seen(id: string): boolean;
  remember(id: string): void;
}

export class MemoryEventStore implements EventStore {
  private readonly ids = new Set<string>();

  seen(id: string): boolean {
    return this.ids.has(id);
  }

  remember(id: string): void {
    this.ids.add(id);
  }
}
