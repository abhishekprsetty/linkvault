import type { Category } from "./taxonomy";

export interface SearchCriteria {
  readonly text: string;
  readonly category: Category | null;
}

const MAX_TERMS = 8;

/**
 * Turns free text into a Postgres tsquery with prefix matching ("kube" finds "kubernetes").
 * Only letters and digits survive, so user input can never break the tsquery syntax.
 */
export function toPrefixTsQuery(text: string): string | null {
  const terms = text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((term) => term.length > 0)
    .slice(0, MAX_TERMS);
  return terms.length > 0 ? terms.map((term) => `${term}:*`).join(" & ") : null;
}
