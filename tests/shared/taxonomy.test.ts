import { describe, expect, it } from "vitest";
import {
  DEFAULT_CATEGORIES,
  MAX_CATEGORIES,
  MAX_TAGS,
  chooseCategory,
  cleanCategoryName,
  findCategory,
  normalizeTags,
  parseTagInput,
} from "../../supabase/functions/_shared/taxonomy.ts";

const MINE = [...DEFAULT_CATEGORIES, "My Business"];

describe("cleanCategoryName", () => {
  it.each([
    ["trims and collapses spaces", "  street   food ", "Street Food"],
    ["keeps the user's capitals", "AI agents", "AI Agents"],
    ["drops a hashtag", "#fitness", "Fitness"],
    ["empty", "   ", null],
    ["missing", null, null],
  ])("%s", (_name, input, expected) => {
    expect(cleanCategoryName(input)).toBe(expected);
  });
});

describe("findCategory", () => {
  it("matches ignoring case and spacing", () => {
    expect(findCategory("my  business", MINE)).toBe("My Business");
    expect(findCategory("ai & data", MINE)).toBe("AI & Data");
    expect(findCategory("Gardening", MINE)).toBeNull();
  });
});

describe("chooseCategory", () => {
  it("uses the person's existing category when the AI's suggestion matches it", () => {
    expect(chooseCategory("my business", MINE)).toEqual({ kind: "existing", name: "My Business" });
  });

  it("creates a new category when nothing fits and the list has room", () => {
    expect(chooseCategory("street food", MINE)).toEqual({ kind: "new", name: "Street Food" });
  });

  it("falls back to Other when the list is full", () => {
    const full = [...MINE, ...Array.from({ length: MAX_CATEGORIES }, (_, i) => `Cat ${i}`)];

    expect(chooseCategory("Street Food", full)).toEqual({ kind: "existing", name: "Other" });
  });

  it("falls back to Other when the AI gives no category", () => {
    expect(chooseCategory("", MINE)).toEqual({ kind: "existing", name: "Other" });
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
