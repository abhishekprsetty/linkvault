import { EMBED_USER_AGENT, ENRICH_LIMITS, FETCH_USER_AGENT } from "./limits.ts";
import {
  EMPTY_METADATA,
  type PageMetadata,
  fromOEmbed,
  hostLabel,
  instagramEmbedUrl,
  instagramShortcode,
  isYouTubeUrl,
  parseHtmlMetadata,
  parseInstagramEmbed,
  youTubeOEmbedUrl,
} from "./metadata.ts";

export type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

/**
 * Best-effort page metadata. Never throws: a site that blocks us (Instagram, LinkedIn)
 * just yields what the URL itself tells us, and the AI works from the shared text and note.
 */
export async function fetchMetadata(url: string, fetcher: Fetcher = fetch): Promise<PageMetadata> {
  try {
    if (isYouTubeUrl(url)) return await fetchYouTube(url, fetcher);
    const shortcode = instagramShortcode(url);
    return shortcode ? await fetchInstagram(shortcode, fetcher) : await fetchHtml(url, fetcher);
  } catch {
    return { ...EMPTY_METADATA, siteName: hostLabel(url) };
  }
}

/**
 * YouTube's official oEmbed gives a reliable title, channel and thumbnail; the watch page adds the
 * video description, which is what makes a video findable by its topic.
 */
async function fetchYouTube(url: string, fetcher: Fetcher): Promise<PageMetadata> {
  const [oEmbed, page] = await Promise.all([fetchOEmbed(url, fetcher), fetchHtml(url, fetcher).catch(() => EMPTY_METADATA)]);
  if (!oEmbed) return page;
  return { ...oEmbed, description: joinDescriptions(oEmbed.description, page.description) };
}

/** Instagram's post page shows apps only a log-in wall; its official embed page has the caption. */
async function fetchInstagram(shortcode: string, fetcher: Fetcher): Promise<PageMetadata> {
  const response = await fetchWithTimeout(instagramEmbedUrl(shortcode), fetcher, EMBED_USER_AGENT);
  if (!response.ok) return { ...EMPTY_METADATA, siteName: "Instagram" };
  return parseInstagramEmbed(await readCapped(response, ENRICH_LIMITS.maxHtmlBytes));
}

async function fetchOEmbed(url: string, fetcher: Fetcher): Promise<PageMetadata | null> {
  const response = await fetchWithTimeout(youTubeOEmbedUrl(url), fetcher).catch(() => null);
  return response?.ok ? fromOEmbed(await response.json()) : null;
}

function joinDescriptions(byLine: string | null, pageDescription: string | null): string | null {
  return [byLine, pageDescription].filter(Boolean).join(" · ") || null;
}

async function fetchHtml(url: string, fetcher: Fetcher): Promise<PageMetadata> {
  const response = await fetchWithTimeout(url, fetcher);
  const isHtml = (response.headers.get("content-type") ?? "").includes("html");
  if (!response.ok || !isHtml) return { ...EMPTY_METADATA, siteName: hostLabel(url) };
  return parseHtmlMetadata(await readCapped(response, ENRICH_LIMITS.maxHtmlBytes), response.url || url);
}

function fetchWithTimeout(url: string, fetcher: Fetcher, userAgent = FETCH_USER_AGENT): Promise<Response> {
  return fetcher(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(ENRICH_LIMITS.fetchTimeoutMs),
    headers: { "user-agent": userAgent, accept: "text/html,application/json;q=0.9,*/*;q=0.5" },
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
