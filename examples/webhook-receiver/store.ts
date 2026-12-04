export interface EventStore {
  seen(id: string): boolean;
  remember(id: string): void;
}

/** Process-local dedupe. Replace with Redis when more than one instance receives webhooks. */
export class MemoryEventStore implements EventStore {
  private readonly expiresAt = new Map<string, number>();

  constructor(private readonly ttlMs = 24 * 60 * 60 * 1000) {}

  seen(id: string): boolean {
    const expiry = this.expiresAt.get(id);
    if (expiry === undefined) return false;
    if (expiry <= Date.now()) {
      this.expiresAt.delete(id);
      return false;
    }
    return true;
  }

  remember(id: string): void {
    this.expiresAt.set(id, Date.now() + this.ttlMs);
  }
}
