import { normalizeUrl } from "./url";

/** What Android's share sheet hands the PWA: apps fill these three fields inconsistently. */
export interface SharePayload {
  readonly title?: string | null;
  readonly text?: string | null;
  readonly url?: string | null;
}

export interface SharedContent {
  readonly url: string;
  /** Text that came with the link (a caption or "Check out this post"), kept as context for the AI. */
  readonly sharedText: string | null;
}

const URL_IN_TEXT = /https?:\/\/[^\s<>"']+/i;
const TRAILING_PUNCTUATION = /[).,;:!?\]]+$/;
const DANGLING_PUNCTUATION = /\s+[.,;:!?]+\s*$/;

/** Finds the link in a share, whichever field the sharing app put it in. */
export function parseSharedContent(payload: SharePayload): SharedContent | null {
  const candidates = [payload.url, payload.text, payload.title];
  const rawUrl = candidates.map(findUrl).find((u): u is string => u !== null);
  const url = rawUrl ? normalizeUrl(rawUrl) : null;
  if (!url || !rawUrl) return null;
  return { url, sharedText: leftoverText(payload, rawUrl) };
}

function findUrl(field: string | null | undefined): string | null {
  const match = field?.match(URL_IN_TEXT)?.[0];
  return match ? match.replace(TRAILING_PUNCTUATION, "") : null;
}

function leftoverText(payload: SharePayload, rawUrl: string): string | null {
  const parts = [payload.title, payload.text]
    .map((part) => (part ?? "").replace(rawUrl, "").replace(DANGLING_PUNCTUATION, "").trim())
    .filter((part) => part.length > 0);
  const unique = [...new Set(parts)].join("\n");
  return unique.length > 0 ? unique : null;
}
