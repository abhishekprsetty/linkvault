// Pure metadata extraction: no network, so it is unit-tested directly.

export interface PageMetadata {
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  siteName: string | null;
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

export function parseHtmlMetadata(html: string, pageUrl: string): PageMetadata {
  const title = metaContent(html, ["og:title", "twitter:title"]) ?? titleTag(html);
  const description = metaContent(html, ["og:description", "twitter:description", "description"]);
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
