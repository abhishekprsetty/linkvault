import { describe, expect, it } from "vitest";
import { buildClassificationPrompt, toClassification } from "../../supabase/functions/_shared/classification.ts";
import { ENRICH_LIMITS } from "../../supabase/functions/_shared/limits.ts";
import { EMPTY_METADATA } from "../../supabase/functions/_shared/metadata.ts";

describe("buildClassificationPrompt", () => {
  it("includes only the fields that have content, each in its own tag", () => {
    const prompt = buildClassificationPrompt({
      url: "https://www.instagram.com/reel/x/",
      metadata: { ...EMPTY_METADATA, siteName: "instagram.com" },
      sharedText: null,
      note: "  great kafka explainer ",
    });

    expect(prompt).toContain("<url>https://www.instagram.com/reel/x/</url>");
    expect(prompt).toContain("<site>instagram.com</site>");
    expect(prompt).toContain("<user_s_note>  great kafka explainer </user_s_note>");
    expect(prompt).not.toContain("page_title");
    expect(prompt).not.toContain("text_shared_with_the_link");
  });

  it("truncates very long fields", () => {
    const prompt = buildClassificationPrompt({
      url: "https://a.com",
      metadata: { ...EMPTY_METADATA, description: "x".repeat(ENRICH_LIMITS.maxFieldChars + 500) },
      sharedText: null,
      note: null,
    });

    const description = prompt.match(/<page_description>(.*)<\/page_description>/)?.[1] ?? "";
    expect(description).toHaveLength(ENRICH_LIMITS.maxFieldChars);
    expect(description.endsWith("…")).toBe(true);
  });
});

describe("toClassification", () => {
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
