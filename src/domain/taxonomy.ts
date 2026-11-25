// Re-exported so app code depends on the domain layer, while the rules stay shared with the enrich function.
export {
  CATEGORIES,
  FALLBACK_CATEGORY,
  MAX_TAGS,
  isCategory,
  normalizeCategory,
  normalizeTags,
  parseTagInput,
} from "@shared/taxonomy.ts";
export type { Category } from "@shared/taxonomy.ts";
