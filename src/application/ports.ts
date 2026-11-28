import type { Link, LinkEdit, NewLink } from "../domain/link";
import type { PendingLink } from "../domain/pendingLink";
import type { SearchCriteria } from "../domain/searchQuery";
import type { Category } from "../domain/taxonomy";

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

/** The signed-in person's own category list. */
export interface CategoryRepository {
  list(): Promise<Category[]>;
  /** Adds a category; returns the stored name (an existing one when only the case differs). */
  add(name: Category): Promise<Category>;
  /** Removes a category and moves its links to the fallback category. */
  remove(name: Category, fallback: Category): Promise<void>;
}

/** Fills in title, summary, category and tags for a saved link. */
export interface LinkEnricher {
  enrich(id: string): Promise<void>;
}

/** Links captured while offline (or signed out), waiting on this device to be saved, each with its owner. */
export interface PendingLinkQueue {
  add(link: PendingLink): void;
  peekAll(): PendingLink[];
  replaceAll(links: readonly PendingLink[]): void;
}
