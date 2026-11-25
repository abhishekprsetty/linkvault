import { type PendingLink, belongsTo, pendingKey } from "../domain/pendingLink";
import type { PendingLinkQueue } from "./ports";
import type { SaveLinkDeps } from "./saveLink";
import { saveLink } from "./saveLink";

export interface FlushResult {
  /** Newly added to the library. Links that were already there are removed from the queue but not counted. */
  readonly saved: number;
  readonly rejected: number;
  readonly stillPending: number;
  /** Settles once every saved link has finished enrichment (successfully or not). */
  readonly enrichmentsSettled: Promise<void>;
}

interface Progress {
  processed: number;
  saved: number;
  rejected: number;
  enrichments: Promise<boolean>[];
}

// Inside a flush, an offline save must not re-queue: the link is still in the queue.
const NO_REQUEUE: PendingLinkQueue = { add: () => {}, peekAll: () => [], replaceAll: () => {} };

/**
 * Saves the signed-in account's queued links (and links shared while nobody was signed in), in order.
 * Other accounts' links are never touched: they wait for their owner to sign in on this device.
 * Stops at the first offline failure; a link the backend rejects is dropped and counted.
 */
export async function flushPendingLinks(deps: SaveLinkDeps, ownerId: string): Promise<FlushResult> {
  const mine = deps.queue.peekAll().filter(belongsTo(ownerId));
  const progress: Progress = { processed: 0, saved: 0, rejected: 0, enrichments: [] };
  try {
    await saveInOrder({ ...deps, queue: NO_REQUEUE }, mine, progress);
  } finally {
    const done = new Set(mine.slice(0, progress.processed).map(pendingKey));
    deps.queue.replaceAll(deps.queue.peekAll().filter((link) => !done.has(pendingKey(link))));
  }
  const enrichmentsSettled = Promise.all(progress.enrichments).then(() => undefined);
  return { saved: progress.saved, rejected: progress.rejected, stillPending: mine.length - progress.processed, enrichmentsSettled };
}

export function pendingCountFor(queue: PendingLinkQueue, ownerId: string): number {
  return queue.peekAll().filter(belongsTo(ownerId)).length;
}

async function saveInOrder(deps: SaveLinkDeps, links: readonly PendingLink[], progress: Progress): Promise<void> {
  for (const link of links) {
    const outcome = await saveLink(deps, link).then(
      (result) => {
        if (result.kind === "saved") progress.enrichments.push(result.enrichment);
        if (result.kind === "duplicate") return "duplicate" as const;
        return result.kind === "queued" ? ("offline" as const) : ("saved" as const);
      },
      () => "rejected" as const,
    );
    if (outcome === "offline") return;
    progress.processed += 1;
    if (outcome !== "duplicate") progress[outcome] += 1;
  }
}
