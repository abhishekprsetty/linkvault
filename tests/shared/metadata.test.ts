import { describe, expect, it } from "vitest";
import {
  decodeEntities,
  fromOEmbed,
  isYouTubeUrl,
  parseHtmlMetadata,
} from "../../supabase/functions/_shared/metadata.ts";

const PAGE = "https://blog.example.com/posts/kafka";

describe("parseHtmlMetadata", () => {
  it("reads Open Graph tags in either attribute order", () => {
    const html = `<head>
      <meta property="og:title" content="Kafka &amp; Friends">
      <meta content="How partitions work" property="og:description" />
      <meta property='og:image' content='/img/cover.png'>
      <meta property="og:site_name" content="Eng Blog">
    </head>`;
    expect(parseHtmlMetadata(html, PAGE)).toEqual({
      title: "Kafka & Friends",
      description: "How partitions work",
      imageUrl: "https://blog.example.com/img/cover.png",
      siteName: "Eng Blog",
    });
  });

  it("falls back to <title>, meta description and the host", () => {
    const html = `<title>
      Plain   Title </title><meta name="description" content="Short desc">`;
    expect(parseHtmlMetadata(html, "https://www.example.com/x")).toEqual({
      title: "Plain Title",
      description: "Short desc",
      imageUrl: null,
      siteName: "example.com",
    });
  });

  it("returns nulls for a page with no metadata", () => {
    expect(parseHtmlMetadata("<html></html>", PAGE)).toEqual({
      title: null,
      description: null,
      imageUrl: null,
      siteName: "blog.example.com",
    });
  });
});

describe("placeholder descriptions", () => {
  it.each([
    ["YouTube's generic text", "Share your videos with friends, family and the world"],
    ["Instagram's sign-in text", "Create an account or log in to Instagram - Share what you're into"],
  ])("drops %s", (_name, text) => {
    const html = `<meta property="og:title" content="T"><meta property="og:description" content="${text}">`;

    expect(parseHtmlMetadata(html, PAGE).description).toBeNull();
  });

  it("keeps a real description", () => {
    const html = '<meta property="og:description" content="The official video for Never Gonna Give You Up">';

    expect(parseHtmlMetadata(html, PAGE).description).toBe("The official video for Never Gonna Give You Up");
  });
});

describe("decodeEntities", () => {
  it.each([
    ["&quot;hi&quot; &lt;b&gt;", '"hi" <b>'],
    ["it&#39;s &#x1F680;", "it's 🚀"],
    ["&unknown; stays", "&unknown; stays"],
  ])("%j", (input, expected) => {
    expect(decodeEntities(input)).toBe(expected);
  });
});

describe("YouTube", () => {
  it.each([
    ["https://www.youtube.com/watch?v=a", true],
    ["https://youtu.be/a", true],
    ["https://m.youtube.com/shorts/a", true],
    ["https://notyoutube.com/a", false],
    ["garbage", false],
  ])("isYouTubeUrl(%s) is %s", (url, expected) => {
    expect(isYouTubeUrl(url)).toBe(expected);
  });

  it("maps oEmbed fields", () => {
    expect(fromOEmbed({ title: "Talk", author_name: "Chan", thumbnail_url: "https://i.ytimg.com/t.jpg" })).toEqual({
      title: "Talk",
      description: "By Chan",
      imageUrl: "https://i.ytimg.com/t.jpg",
      siteName: "YouTube",
    });
  });
});
