import type { Link } from "../domain/link";
import { type Category, FALLBACK_CATEGORY, MAX_CATEGORIES, cleanCategoryName, findCategory } from "../domain/taxonomy";
import type { CategoryRepository, LinkEnricher, LinkRepository } from "./ports";

export type AddCategoryResult =
  | { readonly kind: "added"; readonly name: Category }
  | { readonly kind: "exists"; readonly name: Category }
  | { readonly kind: "invalid" }
  | { readonly kind: "full" };

export async function addCategory(repo: CategoryRepository, current: readonly Category[], raw: string): Promise<AddCategoryResult> {
  const name = cleanCategoryName(raw);
  if (!name) return { kind: "invalid" };
  const existing = findCategory(name, current);
  if (existing) return { kind: "exists", name: existing };
  if (current.length >= MAX_CATEGORIES) return { kind: "full" };
  return { kind: "added", name: await repo.add(name) };
}

/** Other is where links go when nothing fits, so it is never removed. */
export function canRemoveCategory(name: Category): boolean {
  return name.toLowerCase() !== FALLBACK_CATEGORY.toLowerCase();
}

export async function removeCategory(repo: CategoryRepository, name: Category): Promise<void> {
  if (!canRemoveCategory(name)) return;
  await repo.remove(name, FALLBACK_CATEGORY);
}

// Re-sorting is one AI call per link: keep a new category from turning into a burst of calls.
export const RESORT_LIMIT = 20;

/**
 * After a category is added, links still in Other may belong in it. Re-tag them one at a time
 * (the AI now sees the new category) and return how many moved out of Other.
 */
export async function resortOtherLinks(links: LinkRepository, enricher: LinkEnricher): Promise<number> {
  const inOther = await links.search({ text: "", category: FALLBACK_CATEGORY });
  const attempted: Link[] = inOther.slice(0, RESORT_LIMIT);
  for (const link of attempted) await enricher.enrich(link.id).catch(() => undefined);
  const stillOther = new Set((await links.search({ text: "", category: FALLBACK_CATEGORY })).map((l) => l.id));
  return attempted.filter((l) => !stillOther.has(l.id)).length;
}
