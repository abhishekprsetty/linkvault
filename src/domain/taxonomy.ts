// Re-exported so app code depends on the domain layer, while the rules stay shared with the enrich function.
export {
  DEFAULT_CATEGORIES,
  FALLBACK_CATEGORY,
  MAX_CATEGORIES,
  MAX_TAGS,
  chooseCategory,
  cleanCategoryName,
  findCategory,
  normalizeTags,
  parseTagInput,
} from "@shared/taxonomy.ts";
export type { Category, CategoryChoice } from "@shared/taxonomy.ts";
