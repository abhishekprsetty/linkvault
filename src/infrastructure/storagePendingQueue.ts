import type { PendingLinkQueue } from "../application/ports";
import { type PendingLink, pendingKey } from "../domain/pendingLink";

export const PENDING_QUEUE_KEY = "linkvault.pending.v1";

/**
 * Keeps unsaved links in localStorage so they survive the app being closed.
 * If storage is unavailable (private mode, quota), it degrades to memory for this session.
 */
export class StoragePendingQueue implements PendingLinkQueue {
  private memory: PendingLink[] = [];

  constructor(private readonly storage: Storage | null) {}

  add(link: PendingLink): void {
    const items = this.peekAll();
    if (items.some((item) => pendingKey(item) === pendingKey(link))) return;
    this.replaceAll([...items, link]);
  }

  peekAll(): PendingLink[] {
    try {
      const raw = this.storage?.getItem(PENDING_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as unknown[]).filter(isStoredLink).map(withOwnerField) : [...this.memory];
    } catch {
      return [...this.memory];
    }
  }

  replaceAll(links: readonly PendingLink[]): void {
    this.memory = [...links];
    try {
      this.storage?.setItem(PENDING_QUEUE_KEY, JSON.stringify(links));
    } catch {
      // Memory copy above still holds the links for this session.
    }
  }
}

type StoredLink = Omit<PendingLink, "ownerId"> & { ownerId?: string | null };

function isStoredLink(value: unknown): value is StoredLink {
  return typeof value === "object" && value !== null && typeof (value as StoredLink).url === "string";
}

// Links queued before owners were recorded have no ownerId: treat them as shared while signed out.
function withOwnerField(link: StoredLink): PendingLink {
  return { url: link.url, sharedText: link.sharedText ?? null, note: link.note ?? null, ownerId: link.ownerId ?? null };
}
