// Rules for categories and tags, shared by the app and the enrich function.
// Each person has their own category list (table public.categories); this is the list they start with.
// Keep in sync with public.default_category_names() in the migrations.
export const DEFAULT_CATEGORIES = [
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

/** A category name from the person's own list. */
export type Category = string;

/** Always in every list and cannot be removed: where a link goes when nothing else fits. */
export const FALLBACK_CATEGORY: Category = "Other";
/** The AI may add categories on its own up to this many, so the list stays useful as filter chips. */
export const MAX_CATEGORIES = 30;
export const MAX_CATEGORY_LENGTH = 40;
export const MAX_TAGS = 6;
const MAX_TAG_LENGTH = 32;

/** Trims, collapses spaces, drops a leading '#', capitalizes lowercase words, caps length. Empty → null. */
export function cleanCategoryName(raw: string | null | undefined): Category | null {
  const words = (raw ?? "").replace(/^#+/, "").trim().split(/\s+/).filter(Boolean);
  const name = words.map((w) => (w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(" ");
  return name ? name.slice(0, MAX_CATEGORY_LENGTH) : null;
}

/** The existing category with this name, ignoring case and spacing, if there is one. */
export function findCategory(name: string | null | undefined, categories: readonly Category[]): Category | null {
  const key = cleanCategoryName(name)?.toLowerCase();
  return (key && categories.find((c) => c.toLowerCase() === key)) || null;
}

export type CategoryChoice =
  | { readonly kind: "existing"; readonly name: Category }
  | { readonly kind: "new"; readonly name: Category };

/**
 * Where a link goes, given the AI's suggestion: an existing category when one matches; a new one
 * when the suggestion is new and the list has room; otherwise Other.
 */
export function chooseCategory(suggestion: string | null | undefined, categories: readonly Category[]): CategoryChoice {
  const existing = findCategory(suggestion, categories);
  if (existing) return { kind: "existing", name: existing };
  const fresh = cleanCategoryName(suggestion);
  if (fresh && categories.length < MAX_CATEGORIES) return { kind: "new", name: fresh };
  return { kind: "existing", name: findCategory(FALLBACK_CATEGORY, categories) ?? FALLBACK_CATEGORY };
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
