import type { Link, LinkEdit } from "../domain/link";
import type { SearchCriteria } from "../domain/searchQuery";
import { normalizeTags } from "../domain/taxonomy";
import type { LinkEnricher, LinkRepository } from "./ports";

export function searchLinks(repository: LinkRepository, criteria: SearchCriteria): Promise<Link[]> {
  return repository.search({ text: criteria.text.trim(), category: criteria.category });
}

export function editLink(repository: LinkRepository, id: string, edit: LinkEdit): Promise<Link> {
  const note = edit.note?.trim() || null;
  return repository.update(id, { ...edit, note, tags: normalizeTags(edit.tags) });
}

export function deleteLink(repository: LinkRepository, id: string): Promise<void> {
  return repository.remove(id);
}

/** Runs AI tagging again for a link whose first attempt failed or never finished. */
export function retagLink(enricher: LinkEnricher, id: string): Promise<void> {
  return enricher.enrich(id);
}
