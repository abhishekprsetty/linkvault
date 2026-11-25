// Single source of truth for categories and tag rules, shared by the app and the enrich function.
// Edit this list to change the categories the AI can pick and the app can filter by.
export const CATEGORIES = [
  "Tech",
  "AI & Data",
  "Career",
  "Business",
  "Finance",
  "Productivity",
  "Design",
  "Health & Fitness",
  "Food",
  "Travel",
  "Learning",
  "Entertainment",
  "Other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const FALLBACK_CATEGORY: Category = "Other";
export const MAX_TAGS = 6;
const MAX_TAG_LENGTH = 32;

export function isCategory(value: string): value is Category {
  return (CATEGORIES as readonly string[]).includes(value);
}

export function normalizeCategory(value: string | null | undefined): Category {
  const trimmed = (value ?? "").trim();
  const match = CATEGORIES.find((c) => c.toLowerCase() === trimmed.toLowerCase());
  return match ?? FALLBACK_CATEGORY;
}

/** Lowercase, hyphenate spaces, drop '#', dedupe, cap count and length. */
export function normalizeTags(tags: readonly string[]): string[] {
  const cleaned = tags
    .map((t) => t.trim().replace(/^#+/, "").toLowerCase().replace(/\s+/g, "-"))
    .map((t) => t.slice(0, MAX_TAG_LENGTH))
    .filter((t) => t.length > 0);
  return [...new Set(cleaned)].slice(0, MAX_TAGS);
}

/** Parses a comma- or space-separated tag string typed by the user. */
export function parseTagInput(input: string): string[] {
  return normalizeTags(input.split(/[,\n]/));
}
