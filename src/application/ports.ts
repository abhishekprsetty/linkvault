import type { Link, LinkEdit, NewLink } from "../domain/link";
import type { SearchCriteria } from "../domain/searchQuery";

export type InsertResult =
  | { readonly kind: "inserted"; readonly link: Link }
  | { readonly kind: "duplicate"; readonly link: Link };

/** Persistence for the signed-in user's links. Throws OfflineError when the backend is unreachable. */
export interface LinkRepository {
  insert(link: NewLink): Promise<InsertResult>;
  search(criteria: SearchCriteria): Promise<Link[]>;
  update(id: string, edit: LinkEdit): Promise<Link>;
  remove(id: string): Promise<void>;
}

/** Fills in title, summary, category and tags for a saved link. */
export interface LinkEnricher {
  enrich(id: string): Promise<void>;
}

/** Links captured while offline (or signed out), waiting to be saved. */
export interface PendingLinkQueue {
  add(link: NewLink): void;
  peekAll(): NewLink[];
  replaceAll(links: readonly NewLink[]): void;
}
