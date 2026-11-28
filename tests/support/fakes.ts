import type { InsertResult, LinkEnricher, LinkRepository, PendingLinkQueue } from "../../src/application/ports";
import type { Link, LinkEdit, NewLink } from "../../src/domain/link";
import type { PendingLink } from "../../src/domain/pendingLink";
import type { SearchCriteria } from "../../src/domain/searchQuery";

export function aLink(overrides: Partial<Link> = {}): Link {
  return {
    id: "link-1",
    url: "https://example.com/a",
    sharedText: null,
    note: null,
    title: null,
    description: null,
    imageUrl: null,
    siteName: null,
    category: null,
    tags: [],
    summary: null,
    status: "pending",
    restricted: false,
    createdAt: "2026-11-25T10:00:00Z",
    ...overrides,
  };
}

export const ALICE = "user-alice";
export const BOB = "user-bob";

export function aNewLink(url = "https://example.com/a", ownerId: string | null = ALICE): PendingLink {
  return { url, sharedText: null, note: null, ownerId };
}

type InsertBehaviour = (link: NewLink) => Promise<InsertResult>;

/** In-memory repository; `insertBehaviour` lets a test make a given insert fail or duplicate. */
export class FakeRepository implements LinkRepository {
  readonly inserted: NewLink[] = [];
  lastSearch: SearchCriteria | null = null;
  lastUpdate: { id: string; edit: LinkEdit } | null = null;

  constructor(private readonly insertBehaviour?: InsertBehaviour) {}

  async insert(link: NewLink): Promise<InsertResult> {
    if (this.insertBehaviour) return this.insertBehaviour(link);
    this.inserted.push(link);
    return { kind: "inserted", link: aLink({ id: `id-${this.inserted.length}`, url: link.url }) };
  }

  async search(criteria: SearchCriteria): Promise<Link[]> {
    this.lastSearch = criteria;
    return [];
  }

  async update(id: string, edit: LinkEdit): Promise<Link> {
    this.lastUpdate = { id, edit };
    return aLink({ id, ...edit });
  }

  async remove(): Promise<void> {}
}

export class FakeEnricher implements LinkEnricher {
  readonly enrichedIds: string[] = [];
  constructor(private readonly fails = false) {}

  async enrich(id: string): Promise<void> {
    if (this.fails) throw new Error("enrich failed");
    this.enrichedIds.push(id);
  }
}

export class MemoryQueue implements PendingLinkQueue {
  constructor(private items: PendingLink[] = []) {}
  add(link: PendingLink): void {
    this.items.push(link);
  }
  peekAll(): PendingLink[] {
    return [...this.items];
  }
  replaceAll(links: readonly PendingLink[]): void {
    this.items = [...links];
  }
}
