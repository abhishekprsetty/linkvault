import type { Link, NewLink } from "../domain/link";
import { OfflineError } from "../domain/errors";
import type { LinkEnricher, LinkRepository, PendingLinkQueue } from "./ports";

export interface SaveLinkDeps {
  readonly repository: LinkRepository;
  readonly enricher: LinkEnricher;
  readonly queue: PendingLinkQueue;
}

export type SaveLinkResult =
  | { readonly kind: "saved"; readonly link: Link; readonly enrichment: Promise<boolean> }
  | { readonly kind: "duplicate"; readonly link: Link }
  | { readonly kind: "queued" };

/**
 * Saves a link and starts enrichment without waiting for it, so the user is not held up by the AI.
 * `enrichment` resolves to false (never rejects) when it fails: the link is kept either way.
 * Offline saves are queued rather than lost.
 */
export async function saveLink(deps: SaveLinkDeps, link: NewLink): Promise<SaveLinkResult> {
  try {
    const result = await deps.repository.insert(link);
    if (result.kind === "duplicate") return result;
    return { kind: "saved", link: result.link, enrichment: tryEnrich(deps.enricher, result.link.id) };
  } catch (error) {
    if (!(error instanceof OfflineError)) throw error;
    deps.queue.add(link);
    return { kind: "queued" };
  }
}

async function tryEnrich(enricher: LinkEnricher, id: string): Promise<boolean> {
  try {
    await enricher.enrich(id);
    return true;
  } catch {
    return false;
  }
}
