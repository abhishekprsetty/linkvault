import { describe, expect, it } from "vitest";
import { MAX_TAGS, normalizeCategory, normalizeTags, parseTagInput } from "../../supabase/functions/_shared/taxonomy.ts";

describe("normalizeCategory", () => {
  it.each([
    ["exact match", "Tech", "Tech"],
    ["case-insensitive", "ai & data", "AI & Data"],
    ["unknown falls back", "Gardening", "Other"],
    ["null falls back", null, "Other"],
  ])("%s", (_name, input, expected) => {
    expect(normalizeCategory(input)).toBe(expected);
  });
});

describe("normalizeTags", () => {
  it("lowercases, hyphenates, strips # and dedupes", () => {
    expect(normalizeTags(["#Kafka", "system design", "kafka", "  "])).toEqual(["kafka", "system-design"]);
  });

  it("caps the number of tags", () => {
    const many = Array.from({ length: MAX_TAGS + 3 }, (_, i) => `t${i}`);
    expect(normalizeTags(many)).toHaveLength(MAX_TAGS);
  });
});

describe("parseTagInput", () => {
  it("splits on commas and newlines", () => {
    expect(parseTagInput("react, PWA\nshare sheet")).toEqual(["react", "pwa", "share-sheet"]);
  });
});
