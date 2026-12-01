import * as Comlink from "comlink";
import type { ImageWorkerApi } from "./image.worker";

/**
 * Limited worker pool (Comlink RPC). Two workers by default, scaled with
 * hardware concurrency, capped to avoid memory pressure on large batches.
 */

const MAX_WORKERS = 4;

function preferredWorkerCount(): number {
  const cores = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 2 : 2;
  return Math.max(2, Math.min(MAX_WORKERS, Math.floor(cores / 2)));
}

interface PoolEntry {
  worker: Worker;
  api: Comlink.Remote<ImageWorkerApi>;
  busy: boolean;
}

export class WorkerPool {
  private entries: PoolEntry[] = [];
  private queue: Array<{
    resolve: (entry: PoolEntry) => void;
  }> = [];
  private disposed = false;

  constructor(private readonly size = preferredWorkerCount()) {}

  private spawn(): PoolEntry {
    const worker = new Worker(new URL("./image.worker.ts", import.meta.url), {
      type: "module",
      name: "simple-pixelator-worker",
    });
    const api = Comlink.wrap<ImageWorkerApi>(worker);
    const entry: PoolEntry = { worker, api, busy: false };
    this.entries.push(entry);
    return entry;
  }

  private async acquire(): Promise<PoolEntry> {
    if (this.disposed) throw new Error("Worker pool has been disposed.");
    const idle = this.entries.find((entry) => !entry.busy);
    if (idle) {
      idle.busy = true;
      return idle;
    }
    if (this.entries.length < this.size) {
      const entry = this.spawn();
      entry.busy = true;
      return entry;
    }
    return new Promise<PoolEntry>((resolve) => {
      this.queue.push({ resolve });
    });
  }

  private release(entry: PoolEntry): void {
    const next = this.queue.shift();
    if (next) {
      next.resolve(entry); // stays busy, ownership transfers
    } else {
      entry.busy = false;
    }
  }

  /** Run a task on the next available worker. */
  async run<T>(task: (api: Comlink.Remote<ImageWorkerApi>) => Promise<T>): Promise<T> {
    const entry = await this.acquire();
    try {
      return await task(entry.api);
    } finally {
      this.release(entry);
    }
  }

  /** Preload WASM in all workers so the first batch doesn't pay startup cost. */
  async warmup(): Promise<void> {
    while (this.entries.length < this.size) this.spawn();
    await Promise.all(
      this.entries.map((entry) => entry.api.warmup().catch(() => undefined)),
    );
  }

  dispose(): void {
    this.disposed = true;
    for (const entry of this.entries) {
      entry.worker.terminate();
    }
    this.entries = [];
    this.queue = [];
  }
}

let sharedPool: WorkerPool | null = null;

export function getWorkerPool(): WorkerPool {
  if (!sharedPool) {
    sharedPool = new WorkerPool();
  }
  return sharedPool;
}