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

  it("uses YouTube oEmbed for YouTube links", async () => {
    const requested: string[] = [];
    const fetcher: Fetcher = async (url) => {
      requested.push(url);
      return Response.json({ title: "Talk", author_name: "Chan" });
    };

    const result = await fetchMetadata("https://youtu.be/abc", fetcher);

    expect(requested[0]).toContain("youtube.com/oembed");
    expect(result).toMatchObject({ title: "Talk", siteName: "YouTube" });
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
