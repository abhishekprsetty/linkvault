// Pure metadata extraction: no network, so it is unit-tested directly.

export interface PageMetadata {
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  siteName: string | null;
  /** The site refuses to show this post to apps (an age-limited account, or embedding turned off). */
  restricted?: boolean;
}

export const EMPTY_METADATA: PageMetadata = {
  title: null,
  description: null,
  imageUrl: null,
  siteName: null,
};

const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "music.youtube.com"];

export function isYouTubeUrl(url: string): boolean {
  try {
    return YOUTUBE_HOSTS.includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

export function youTubeOEmbedUrl(url: string): string {
  return `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`;
}

const INSTAGRAM_POST = /^\/(?:[\w.]+\/)?(?:p|reel|reels|tv)\/([\w-]+)/;

/** The post's shortcode when this is an Instagram post, reel or video. */
export function instagramShortcode(url: string): string | null {
  try {
    const { hostname, pathname } = new URL(url);
    if (hostname !== "instagram.com" && !hostname.endsWith(".instagram.com")) return null;
    return pathname.match(INSTAGRAM_POST)?.[1] ?? null;
  } catch {
    return null;
  }
}

/**
 * Instagram's official embed page, the one websites show posts with. Unlike the post page, it
 * carries the author and caption, which is what makes a saved reel findable.
 */
export function instagramEmbedUrl(shortcode: string): string {
  return `https://www.instagram.com/p/${shortcode}/embed/captioned/`;
}

const TITLE_MAX_CHARS = 120;

/**
 * Author and caption from the embed page; empty when the post has no caption. Instagram shows its
 * "broken link" card instead when the account limits who can see it or embedding is off.
 */
export function parseInstagramEmbed(html: string): PageMetadata {
  if (/class="EmbedBrokenMedia"/.test(html)) return { ...EMPTY_METADATA, siteName: "Instagram", restricted: true };
  const block = html.match(/<div class="Caption">([\s\S]*?)(?:<div class="CaptionComments"|<\/div>)/i)?.[1];
  const author = block?.match(/class="CaptionUsername"[^>]*>([^<]+)</i)?.[1]?.trim() ?? null;
  const caption = block ? captionText(block.replace(/<a class="CaptionUsername"[\s\S]*?<\/a>/i, "")) : null;
  const firstLine = caption?.split("\n").map((l) => l.trim()).find(Boolean) ?? null;
  return {
    title: firstLine ? firstLine.slice(0, TITLE_MAX_CHARS) : null,
    description: [author ? `By @${author}` : null, caption?.replace(/\s*\n\s*/g, " ")].filter(Boolean).join(" · ") || null,
    imageUrl: null,
    siteName: "Instagram",
  };
}

function captionText(fragment: string): string | null {
  const text = decodeEntities(fragment.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""));
  const lines = text.split("\n").map((l) => l.replace(/[ \t]+/g, " ").trim()).filter(Boolean);
  return lines.length > 0 ? lines.join("\n") : null;
}

interface OEmbedResponse {
  title?: string;
  author_name?: string;
  thumbnail_url?: string;
  provider_name?: string;
}

export function fromOEmbed(data: OEmbedResponse): PageMetadata {
  return {
    title: data.title ?? null,
    description: data.author_name ? `By ${data.author_name}` : null,
    imageUrl: data.thumbnail_url ?? null,
    siteName: data.provider_name ?? "YouTube",
  };
}

// Text sites send in place of real content (to bots, signed-out visitors or consent pages).
// Storing it would make every link from that site match the same searches.
const PLACEHOLDER_TEXT = [
  "share your videos with friends, family and the world",
  "enjoy the videos and music you love, upload original content, and share it all with friends, family, and the world on youtube.",
  "create an account or log in to instagram",
  "500 million+ members | manage your professional identity",
];

export function isPlaceholder(text: string | null): boolean {
  const normalized = text?.trim().toLowerCase();
  return !normalized || PLACEHOLDER_TEXT.some((p) => normalized.startsWith(p));
}

export function parseHtmlMetadata(html: string, pageUrl: string): PageMetadata {
  const title = metaContent(html, ["og:title", "twitter:title"]) ?? titleTag(html);
  const rawDescription = metaContent(html, ["og:description", "twitter:description", "description"]);
  const description = isPlaceholder(rawDescription) ? null : rawDescription;
  const image = metaContent(html, ["og:image", "og:image:url", "twitter:image"]);
  return {
    title,
    description,
    imageUrl: image ? absoluteUrl(image, pageUrl) : null,
    siteName: metaContent(html, ["og:site_name"]) ?? hostLabel(pageUrl),
  };
}

function metaContent(html: string, keys: readonly string[]): string | null {
  for (const key of keys) {
    const value = findMetaTag(html, key);
    if (value) return value;
  }
  return null;
}

function findMetaTag(html: string, key: string): string | null {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const keyPattern = new RegExp(`(?:property|name)\\s*=\\s*["']${escapeRegExp(key)}["']`, "i");
  const tag = tags.find((t) => keyPattern.test(t));
  const content = tag?.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  return clean(content?.[1] ?? content?.[2]);
}

function titleTag(html: string): string | null {
  return clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]);
}

function clean(value: string | undefined): string | null {
  const text = decodeEntities(value ?? "").replace(/\s+/g, " ").trim();
  return text.length > 0 ? text : null;
}

const NAMED_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] !== "#") return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
    const isHex = code[1]?.toLowerCase() === "x";
    const point = parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10);
    return Number.isFinite(point) ? String.fromCodePoint(point) : whole;
  });
}

function absoluteUrl(value: string, base: string): string | null {
  try {
    return new URL(value, base).toString();
  } catch {
    return null;
  }
}

export function hostLabel(url: string): string | null {
  try {
    return new URL(url).hostname.replace(/^(www|m)\./, "");
  } catch {
    return null;
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
