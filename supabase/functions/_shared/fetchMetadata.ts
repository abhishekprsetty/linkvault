import { ENRICH_LIMITS, FETCH_USER_AGENT } from "./limits.ts";
import {
  EMPTY_METADATA,
  type PageMetadata,
  fromOEmbed,
  hostLabel,
  isYouTubeUrl,
  parseHtmlMetadata,
  youTubeOEmbedUrl,
} from "./metadata.ts";

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Best-effort page metadata. Never throws: a site that blocks us (Instagram, LinkedIn)
 * just yields what the URL itself tells us, and the AI works from the shared text and note.
 */
export async function fetchMetadata(url: string, fetcher: Fetcher = fetch): Promise<PageMetadata> {
  try {
    return isYouTubeUrl(url) ? await fetchYouTube(url, fetcher) : await fetchHtml(url, fetcher);
  } catch {
    return { ...EMPTY_METADATA, siteName: hostLabel(url) };
  }
}

async function fetchYouTube(url: string, fetcher: Fetcher): Promise<PageMetadata> {
  const response = await fetchWithTimeout(youTubeOEmbedUrl(url), fetcher);
  if (!response.ok) return fetchHtml(url, fetcher);
  return fromOEmbed(await response.json());
}

async function fetchHtml(url: string, fetcher: Fetcher): Promise<PageMetadata> {
  const response = await fetchWithTimeout(url, fetcher);
  const isHtml = (response.headers.get("content-type") ?? "").includes("html");
  if (!response.ok || !isHtml) return { ...EMPTY_METADATA, siteName: hostLabel(url) };
  return parseHtmlMetadata(await readCapped(response, ENRICH_LIMITS.maxHtmlBytes), response.url || url);
}

function fetchWithTimeout(url: string, fetcher: Fetcher): Promise<Response> {
  return fetcher(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(ENRICH_LIMITS.fetchTimeoutMs),
    headers: { "user-agent": FETCH_USER_AGENT, accept: "text/html,application/json;q=0.9,*/*;q=0.5" },
  });
}

/** Reads at most maxBytes: metadata lives in <head>, and some pages are megabytes long. */
export async function readCapped(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    total += value.byteLength;
  }
  await reader.cancel().catch(() => {});
  return new TextDecoder().decode(concat(chunks).slice(0, maxBytes));
}

function concat(chunks: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
  chunks.reduce((offset, chunk) => (out.set(chunk, offset), offset + chunk.byteLength), 0);
  return out;
}
