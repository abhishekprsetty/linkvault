import { describe, expect, it } from "vitest";
import { buildClassificationPrompt, isFillerSummary, isFillerTitle, toClassification } from "../../supabase/functions/_shared/classification.ts";
import { ENRICH_LIMITS } from "../../supabase/functions/_shared/limits.ts";
import { EMPTY_METADATA } from "../../supabase/functions/_shared/metadata.ts";

describe("buildClassificationPrompt", () => {
  it("includes only the fields that have content, each in its own tag", () => {
    const prompt = buildClassificationPrompt({
      url: "https://www.instagram.com/reel/x/",
      metadata: { ...EMPTY_METADATA, siteName: "instagram.com" },
      sharedText: null,
      note: "  great kafka explainer ",
      categories: ["Tech", "My Business", "Other"],
    });

    expect(prompt).toContain("<url>https://www.instagram.com/reel/x/</url>");
    expect(prompt).toContain("<site>instagram.com</site>");
    expect(prompt).toContain("<user_s_note>  great kafka explainer </user_s_note>");
    expect(prompt).not.toContain("page_title");
    expect(prompt).not.toContain("text_shared_with_the_link");
    expect(prompt).toContain("<your_categories>Tech | My Business | Other</your_categories>");
  });

  it("truncates very long fields", () => {
    const prompt = buildClassificationPrompt({
      url: "https://a.com",
      metadata: { ...EMPTY_METADATA, description: "x".repeat(ENRICH_LIMITS.maxFieldChars + 500) },
      sharedText: null,
      note: null,
      categories: ["Other"],
    });

    const description = prompt.match(/<page_description>(.*)<\/page_description>/)?.[1] ?? "";
    expect(description).toHaveLength(ENRICH_LIMITS.maxFieldChars);
    expect(description.endsWith("…")).toBe(true);
  });
});

describe("toClassification", () => {
  it("drops filler titles and site/format tags a model uses when content is hidden", () => {
    const result = toClassification({
      title: "Instagram Reel",
      category: "Entertainment",
      tags: ["instagram", "reel", "socialmedia", "marketing"],
      summary: "An Instagram reel.",
    });

    expect(result.title).toBeNull();
    expect(result.tags).toEqual(["marketing"]);
    expect(result.summary).toBeNull();
  });

  it.each([
    ["the summary from your saved reel", "An Instagram Reel posted by an unknown user.", true],
    ["a format-only summary", "This Instagram post has no further details.", true],
    ["just the format", "An Instagram reel.", true],
    ["from your library: unknown content", "Unknown content from Instagram Reel.", true],
    ["from your library: unknown reel content", "Unknown Instagram Reel content.", true],
    ["from your library: link to a reel", "Link to an Instagram Reel.", true],
    ["from your library: content unknown", "Link to an Instagram Reel; content unknown.", true],
    ["from the library screenshot: just site, format and 'link'", "Instagram Reel link.", true],
    ["from the library screenshot: no additional information", "Instagram Reel link with no additional information available.", true],
    ["said by the AI with nothing to go on", "No details available.", true],
    ["a real summary with 'link'", "How to link Supabase auth to a Next.js app.", false],
    ["a real summary", "A list of ten documentaries recommended for marketers.", false],
    ["a real summary that mentions Instagram", "An Instagram reel showing three Claude Code prompting habits.", false],
  ])("summary filler check: %s", (_name, summary, filler) => {
    expect(isFillerSummary(summary)).toBe(filler);
  });

  it.each(["Instagram Reel", "instagram post", "A video", "LinkedIn Post", "Reel", "Instagram", "Instagram Reel link"])("treats %j as a filler title", (title) => {
    expect(isFillerTitle(title)).toBe(true);
  });

  it.each(["10 documentaries every marketer must watch", "Instagram growth tips"])("keeps %j", (title) => {
    expect(isFillerTitle(title)).toBe(false);
  });

  it("normalizes tags, trims, and caps the summary", () => {
    const result = toClassification({
      title: "  ",
      category: "Tech",
      tags: ["#Kafka", "Event Streaming", "kafka"],
      summary: ` ${"s".repeat(ENRICH_LIMITS.summaryMaxChars + 20)} `,
    });

    expect(result.title).toBeNull();
    expect(result.category).toBe("Tech");
    expect(result.tags).toEqual(["kafka", "event-streaming"]);
    expect(result.summary).toHaveLength(ENRICH_LIMITS.summaryMaxChars);
  });
});
