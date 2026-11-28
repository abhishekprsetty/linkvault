import type { Category } from "./taxonomy";

export type LinkStatus = "pending" | "enriched" | "failed";

export interface Link {
  readonly id: string;
  readonly url: string;
  readonly sharedText: string | null;
  readonly note: string | null;
  readonly title: string | null;
  readonly description: string | null;
  readonly imageUrl: string | null;
  readonly siteName: string | null;
  /** The site refuses to show this post to apps, so only the user can say what it is about. */
  readonly restricted: boolean;
  readonly category: Category | null;
  readonly tags: readonly string[];
  readonly summary: string | null;
  readonly status: LinkStatus;
  readonly createdAt: string;
}

/** What the user captures: a link plus whatever text came with it. */
export interface NewLink {
  readonly url: string;
  readonly sharedText: string | null;
  readonly note: string | null;
}

/** Fields the user may correct after the AI has filled them in. */
export interface LinkEdit {
  readonly note: string | null;
  readonly category: Category;
  readonly tags: readonly string[];
}

export function displayTitle(link: Link): string {
  return link.title ?? link.siteName ?? link.url;
}

// Enrichment normally finishes in seconds; a link still pending after this long will not finish on its own.
export const TAGGING_STALE_AFTER_MS = 2 * 60 * 1000;

export type TaggingState = "tagged" | "in-progress" | "needs-retry";

export function taggingState(link: Link, now: number = Date.now()): TaggingState {
  if (link.status === "enriched") return "tagged";
  const age = now - new Date(link.createdAt).getTime();
  return link.status === "pending" && age < TAGGING_STALE_AFTER_MS ? "in-progress" : "needs-retry";
}
