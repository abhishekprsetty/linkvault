import type { Classification, ClassificationInput } from "./classification.ts";
import type { PageMetadata } from "./metadata.ts";

export interface StoredLink {
  readonly id: string;
  readonly url: string;
  readonly sharedText: string | null;
  readonly note: string | null;
}

export interface Enrichment {
  readonly title: string | null;
  readonly description: string | null;
  readonly imageUrl: string | null;
  readonly siteName: string | null;
  readonly category: string;
  readonly tags: string[];
  readonly summary: string | null;
}

/** Row access, scoped to the calling user by row-level security. */
export interface EnrichmentStore {
  load(id: string): Promise<StoredLink | null>;
  saveEnrichment(id: string, enrichment: Enrichment): Promise<void>;
  saveMetadataOnly(id: string, metadata: PageMetadata): Promise<void>;
}

export interface EnrichDeps {
  readonly store: EnrichmentStore;
  readonly fetchMetadata: (url: string) => Promise<PageMetadata>;
  readonly classify: (input: ClassificationInput) => Promise<Classification>;
}

export type EnrichOutcome = "enriched" | "metadata-only" | "not-found";

export interface EnrichResult {
  readonly outcome: EnrichOutcome;
  /** Why AI tagging failed, short and safe to show the user (never contains secrets). */
  readonly reason?: string;
}

const MAX_REASON_CHARS = 200;

/** Turns a tagging failure into something a person can act on. */
export function failureReason(error: unknown): string {
  const name = (error as { name?: string })?.name;
  if (name === "TimeoutError" || name === "AbortError") return "the AI service took too long to answer";
  const message = error instanceof Error ? error.message : String(error);
  return message.slice(0, MAX_REASON_CHARS);
}

/**
 * Fetches metadata and classifies the link. If classification fails the page metadata is still
 * saved and the link is marked failed, so the user can file it by hand.
 */
export async function enrichLink(deps: EnrichDeps, id: string): Promise<EnrichResult> {
  const link = await deps.store.load(id);
  if (!link) return { outcome: "not-found" };
  const metadata = await deps.fetchMetadata(link.url);
  try {
    const classification = await deps.classify({ url: link.url, metadata, sharedText: link.sharedText, note: link.note });
    await deps.store.saveEnrichment(id, toEnrichment(metadata, classification));
    return { outcome: "enriched" };
  } catch (error) {
    const reason = failureReason(error);
    console.error("classification failed", { id, reason });
    await deps.store.saveMetadataOnly(id, metadata);
    return { outcome: "metadata-only", reason };
  }
}

function toEnrichment(metadata: PageMetadata, classification: Classification): Enrichment {
  return {
    ...metadata,
    title: isUsefulTitle(metadata) ? metadata.title : (classification.title ?? metadata.title),
    category: classification.category,
    tags: classification.tags,
    summary: classification.summary,
  };
}

// Instagram, LinkedIn and others give every post a page title like "Instagram". That is not a title.
const GENERIC_TITLES = ["instagram", "linkedin", "youtube", "facebook", "x", "twitter", "threads", "tiktok", "login", "sign in"];

export function isUsefulTitle(metadata: PageMetadata): boolean {
  const title = metadata.title?.trim().toLowerCase();
  if (!title) return false;
  const site = metadata.siteName?.trim().toLowerCase().replace(/\.(com|net|org)$/, "");
  return !GENERIC_TITLES.includes(title) && title !== site;
}
