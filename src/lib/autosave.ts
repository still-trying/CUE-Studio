import type { DirectionPatch } from "./schemas";

export type SaveStatus = "idle" | "pending" | "saving" | "saved" | "error" | "offline";

type Save = (directionId: string, patch: DirectionPatch) => Promise<void>;

/**
 * Collects edits per direction, saves them after a short pause, and never
 * claims "saved" unless the server confirmed everything. Failed edits are kept
 * so Retry sends them again. Plain TypeScript so it can be tested without React.
 */
export class AutosaveQueue {
  private pending = new Map<string, DirectionPatch>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private chain: Promise<void> = Promise.resolve();
  private status: SaveStatus = "idle";

  constructor(
    private readonly save: Save,
    private readonly onStatus: (s: SaveStatus) => void,
    private readonly isOffline: (err: unknown) => boolean = () => false,
    private readonly delayMs = 700,
  ) {}

  private set(s: SaveStatus) {
    if (this.status === s) return;
    this.status = s;
    this.onStatus(s);
  }

  get hasPending(): boolean {
    return this.pending.size > 0;
  }

  /** Later edits to the same field replace earlier ones. */
  schedule(directionId: string, patch: DirectionPatch): void {
    this.pending.set(directionId, { ...this.pending.get(directionId), ...patch });
    this.set("pending");
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.delayMs);
  }

  /** Drops queued edits for one section, e.g. because it was just regenerated. */
  discard(directionId: string, keys: (keyof DirectionPatch)[]): void {
    const patch = this.pending.get(directionId);
    if (!patch) return;
    for (const k of keys) delete patch[k];
    if (Object.keys(patch).length === 0) this.pending.delete(directionId);
    if (this.pending.size === 0 && this.status === "pending") {
      clearTimeout(this.timer);
      this.set("idle");
    }
  }

  /** Saves everything queued. Resolves when this flush is finished. */
  flush(): Promise<void> {
    clearTimeout(this.timer);
    this.chain = this.chain.then(() => this.run());
    return this.chain;
  }

  private async run(): Promise<void> {
    if (this.pending.size === 0) return;
    const batch = [...this.pending.entries()];
    this.pending.clear();
    this.set("saving");

    const results = await Promise.allSettled(batch.map(([id, patch]) => this.save(id, patch)));
    let failure: unknown;
    results.forEach((r, i) => {
      if (r.status === "fulfilled") return;
      failure = r.reason;
      // Put the failed edit back, underneath anything newer the user typed meanwhile.
      const [id, patch] = batch[i];
      this.pending.set(id, { ...patch, ...this.pending.get(id) });
    });

    if (failure !== undefined) this.set(this.isOffline(failure) ? "offline" : "error");
    else if (this.pending.size > 0) this.set("pending");
    else this.set("saved");
  }

  dispose(): void {
    clearTimeout(this.timer);
  }
}
