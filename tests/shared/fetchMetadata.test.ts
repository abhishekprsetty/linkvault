import { describe, expect, it } from "vitest";
import { type Fetcher, fetchMetadata, readCapped } from "../../supabase/functions/_shared/fetchMetadata.ts";

function htmlResponse(html: string, status = 200): Response {
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

describe("fetchMetadata", () => {
  it("parses an HTML page", async () => {
    const fetcher: Fetcher = async () => htmlResponse('<meta property="og:title" content="Hello">');

    const result = await fetchMetadata("https://blog.dev/p", fetcher);

    expect(result.title).toBe("Hello");
  });

  it("combines YouTube oEmbed (title, channel) with the page's description", async () => {
    const fetcher: Fetcher = async (url) =>
      url.includes("/oembed")
        ? Response.json({ title: "Talk", author_name: "Chan", thumbnail_url: "https://i.ytimg.com/t.jpg" })
        : htmlResponse('<meta property="og:description" content="Kafka partitions explained step by step">');

    const result = await fetchMetadata("https://youtu.be/abc", fetcher);

    expect(result).toEqual({
      title: "Talk",
      description: "By Chan · Kafka partitions explained step by step",
      imageUrl: "https://i.ytimg.com/t.jpg",
      siteName: "YouTube",
    });
  });

  it("falls back to the YouTube page when oEmbed fails", async () => {
    const fetcher: Fetcher = async (url) =>
      url.includes("/oembed") ? new Response("", { status: 401 }) : htmlResponse('<meta property="og:title" content="From page">');

    expect((await fetchMetadata("https://youtu.be/abc", fetcher)).title).toBe("From page");
  });

  it.each([
    ["a blocked page", async () => htmlResponse("login wall", 403)],
    ["a non-HTML response", async () => new Response("%PDF", { headers: { "content-type": "application/pdf" } })],
    ["a network failure", async () => Promise.reject(new TypeError("fetch failed"))],
  ] as [string, Fetcher][])("falls back to the host name for %s", async (_name, fetcher) => {
    const result = await fetchMetadata("https://www.linkedin.com/posts/x", fetcher);

    expect(result).toEqual({ title: null, description: null, imageUrl: null, siteName: "linkedin.com" });
  });
});

describe("readCapped", () => {
  it("stops reading after the byte limit", async () => {
    const result = await readCapped(new Response("a".repeat(10_000)), 100);

    expect(result).toHaveLength(100);
  });
});
