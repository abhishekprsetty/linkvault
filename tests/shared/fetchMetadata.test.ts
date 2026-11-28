import { readFileSync } from "node:fs";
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

  it("reads an Instagram reel's author and caption from its official embed page", async () => {
    const embed = readFileSync(new URL("../fixtures/instagram-embed-reel.html", import.meta.url), "utf8");
    const requested: string[] = [];
    const agents: string[] = [];
    const fetcher: Fetcher = async (url, init) => {
      requested.push(url);
      agents.push(new Headers(init.headers).get("user-agent") ?? "");
      return htmlResponse(embed);
    };

    const result = await fetchMetadata("https://www.instagram.com/reel/DgIKr7RNUek/?igsh=abc", fetcher);

    expect(requested).toEqual(["https://www.instagram.com/p/DgIKr7RNUek/embed/captioned/"]);
    // A browser user agent gets a JavaScript-rendered page with no caption in the HTML.
    expect(agents[0]).toMatch(/^LinkVault\//);
    expect(result).toEqual({
      title: "Claude Code Workflow pt.1 (Plan Before Writing Code)",
      description: "By @soojintech · Claude Code Workflow pt.1 (Plan Before Writing Code) #claude #vibecoding #claudecode",
      imageUrl: null,
      siteName: "Instagram",
    });
  });

  it("keeps an Instagram post with no caption empty rather than guessing", async () => {
    const fetcher: Fetcher = async () => htmlResponse('<div class="EmbedFrame"><img class="EmbeddedMediaImage"></div>');

    expect(await fetchMetadata("https://instagram.com/p/XYZ/", fetcher)).toEqual({ title: null, description: null, imageUrl: null, siteName: "Instagram" });
  });

  it("marks an Instagram post restricted when the embed shows its broken-link card", async () => {
    const embed = readFileSync(new URL("../fixtures/instagram-embed-restricted.html", import.meta.url), "utf8");

    const result = await fetchMetadata("https://www.instagram.com/reel/DgLT-5NA4b7/?avpt=x", async () => htmlResponse(embed));

    expect(result).toEqual({ title: null, description: null, imageUrl: null, siteName: "Instagram", restricted: true });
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
