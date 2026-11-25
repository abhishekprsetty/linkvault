/**
 * What LinkVault knows about where a link comes from: a display name, whether the site hides its
 * content from apps (so the user's note is what makes it findable), and the site's official embed.
 * Embeds load in the viewer's browser, the way any website shows an Instagram post or YouTube video.
 */
export interface LinkSource {
  readonly name: string;
  readonly kind: "video" | "post" | "page";
  /** True when the site serves no caption or text to apps; ask the user for a note. */
  readonly hidesContent: boolean;
  readonly embed: Embed | null;
}

export interface Embed {
  readonly src: string;
  /** Height divided by width, for sizing the frame before it loads. */
  readonly aspect: number;
  /**
   * For sites that give apps no image (Instagram): how to show the embed itself as a list thumbnail,
   * by rendering it at `frameWidth` and cropping off the `cropTop` pixels of header above the media.
   */
  readonly thumbnail?: { readonly frameWidth: number; readonly cropTop: number };
}

interface SourceRule {
  readonly hosts: readonly string[];
  readonly name: string;
  readonly hidesContent: boolean;
  readonly match: (url: URL) => Omit<LinkSource, "name" | "hidesContent"> | null;
}

const VIDEO_ASPECT = 9 / 16;
const INSTAGRAM_ASPECT = 1.45;
// Instagram's embed puts a ~54px account header above a square photo or video.
const INSTAGRAM_THUMBNAIL = { frameWidth: 320, cropTop: 54 } as const;
const TIKTOK_ASPECT = 1.78;

const RULES: readonly SourceRule[] = [
  {
    hosts: ["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"],
    name: "YouTube",
    hidesContent: false,
    match: (url) => {
      const id = youTubeId(url);
      return id ? { kind: "video", embed: { src: `https://www.youtube-nocookie.com/embed/${id}`, aspect: VIDEO_ASPECT } } : null;
    },
  },
  {
    hosts: ["instagram.com"],
    name: "Instagram",
    hidesContent: true,
    match: (url) => {
      const [, type, code] = url.pathname.match(/^\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]+)/) ?? [];
      if (!type || !code) return null;
      const kind = type === "p" ? "post" : "video";
      const path = type === "p" ? "p" : "reel";
      const src = `https://www.instagram.com/${path}/${code}/embed/captioned/`;
      return { kind, embed: { src, aspect: INSTAGRAM_ASPECT, thumbnail: INSTAGRAM_THUMBNAIL } };
    },
  },
  {
    hosts: ["tiktok.com"],
    name: "TikTok",
    hidesContent: false,
    match: (url) => {
      const id = url.pathname.match(/\/video\/(\d+)/)?.[1];
      return id ? { kind: "video", embed: { src: `https://www.tiktok.com/embed/v2/${id}`, aspect: TIKTOK_ASPECT } } : null;
    },
  },
  {
    hosts: ["linkedin.com"],
    name: "LinkedIn",
    hidesContent: true,
    match: () => ({ kind: "post", embed: null }),
  },
];

export function sourceOf(rawUrl: string): LinkSource | null {
  const url = safeUrl(rawUrl);
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, "");
  const rule = RULES.find((r) => r.hosts.includes(host));
  const matched = rule?.match(url);
  return rule ? { name: rule.name, hidesContent: rule.hidesContent, ...(matched ?? { kind: "page", embed: null }) } : null;
}

function youTubeId(url: URL): string | null {
  if (url.hostname === "youtu.be") return url.pathname.slice(1).split("/")[0] || null;
  const fromQuery = url.searchParams.get("v");
  if (fromQuery) return fromQuery;
  return url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? null;
}

function safeUrl(raw: string): URL | null {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}
