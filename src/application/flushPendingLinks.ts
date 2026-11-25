import type { NewLink } from "../domain/link";
import type { PendingLinkQueue } from "./ports";
import type { SaveLinkDeps } from "./saveLink";
import { saveLink } from "./saveLink";

export interface FlushResult {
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

// Inside a flush, an offline save must not re-queue: the link is still at the head of the queue.
const NO_REQUEUE: PendingLinkQueue = { add: () => {}, peekAll: () => [], replaceAll: () => {} };

/**
 * Saves queued links in order and stops at the first offline failure, leaving the rest queued.
 * A link the backend rejects is dropped and counted, so one bad link cannot block the queue.
 * Links queued while the flush runs are kept.
 */
export async function flushPendingLinks(deps: SaveLinkDeps): Promise<FlushResult> {
  const snapshot = deps.queue.peekAll();
  const progress: Progress = { processed: 0, saved: 0, rejected: 0, enrichments: [] };
  try {
    await saveInOrder({ ...deps, queue: NO_REQUEUE }, snapshot, progress);
  } finally {
    deps.queue.replaceAll(deps.queue.peekAll().slice(progress.processed));
  }
  const stillPending = snapshot.length - progress.processed;
  const enrichmentsSettled = Promise.all(progress.enrichments).then(() => undefined);
  return { saved: progress.saved, rejected: progress.rejected, stillPending, enrichmentsSettled };
}

async function saveInOrder(deps: SaveLinkDeps, links: readonly NewLink[], progress: Progress): Promise<void> {
  for (const link of links) {
    const outcome = await saveLink(deps, link).then(
      (result) => {
        if (result.kind === "saved") progress.enrichments.push(result.enrichment);
        return result.kind === "queued" ? "offline" : "saved";
      },
      () => "rejected" as const,
    );
    if (outcome === "offline") return;
    progress.processed += 1;
    progress[outcome] += 1;
  }
}
