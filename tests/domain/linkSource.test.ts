import { describe, expect, it } from "vitest";
import { sourceOf } from "../../src/domain/linkSource";

describe("sourceOf", () => {
  it.each([
    ["YouTube watch", "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "YouTube", "video", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"],
    ["YouTube short link", "https://youtu.be/dQw4w9WgXcQ", "YouTube", "video", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"],
    ["YouTube Shorts", "https://youtube.com/shorts/abc_123", "YouTube", "video", "https://www.youtube-nocookie.com/embed/abc_123"],
    ["Instagram post", "https://www.instagram.com/p/DfhVFQmFEyI/", "Instagram", "post", "https://www.instagram.com/p/DfhVFQmFEyI/embed/captioned/"],
    ["Instagram reel", "https://www.instagram.com/reel/C9xyz123/", "Instagram", "video", "https://www.instagram.com/reel/C9xyz123/embed/captioned/"],
    ["Instagram reel under an account", "https://www.instagram.com/some.user/reel/C9xyz123/", "Instagram", "video", "https://www.instagram.com/reel/C9xyz123/embed/captioned/"],
    ["TikTok video", "https://www.tiktok.com/@scout/video/6718335390845095173", "TikTok", "video", "https://www.tiktok.com/embed/v2/6718335390845095173"],
  ])("%s", (_name, url, name, kind, embedSrc) => {
    expect(sourceOf(url)).toMatchObject({ name, kind, embed: { src: embedSrc } });
  });

  it("gives Instagram embeds a thumbnail crop, since Instagram gives apps no image", () => {
    expect(sourceOf("https://www.instagram.com/reel/C9xyz123/")?.embed?.thumbnail).toEqual({ frameWidth: 320, cropTop: 54 });
    expect(sourceOf("https://youtu.be/dQw4w9WgXcQ")?.embed?.thumbnail).toBeUndefined();
  });

  it.each([
    ["an Instagram profile", "https://www.instagram.com/instagram/", "Instagram", true],
    ["a LinkedIn post", "https://www.linkedin.com/posts/someone_activity-1", "LinkedIn", true],
    ["a YouTube channel", "https://www.youtube.com/@veritasium", "YouTube", false],
  ])("has no embed for %s, and says whether the site hides content", (_name, url, name, hidesContent) => {
    expect(sourceOf(url)).toEqual({ name, kind: url.includes("linkedin") ? "post" : "page", hidesContent, embed: null });
  });

  it.each(["https://github.com/openstf/stf", "not a url"])("returns null for %s", (url) => {
    expect(sourceOf(url)).toBeNull();
  });
});
