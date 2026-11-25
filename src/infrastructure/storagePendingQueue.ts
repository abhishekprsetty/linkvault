import type { PendingLinkQueue } from "../application/ports";
import type { NewLink } from "../domain/link";

export const PENDING_QUEUE_KEY = "linkvault.pending.v1";

/**
 * Keeps unsaved links in localStorage so they survive the app being closed.
 * If storage is unavailable (private mode, quota), it degrades to memory for this session.
 */
export class StoragePendingQueue implements PendingLinkQueue {
  private memory: NewLink[] = [];

  constructor(private readonly storage: Storage | null) {}

  add(link: NewLink): void {
    const items = this.peekAll();
    if (items.some((item) => item.url === link.url)) return;
    this.replaceAll([...items, link]);
  }

  peekAll(): NewLink[] {
    try {
      const raw = this.storage?.getItem(PENDING_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as NewLink[]).filter(isNewLink) : [...this.memory];
    } catch {
      return [...this.memory];
    }
  }

  replaceAll(links: readonly NewLink[]): void {
    this.memory = [...links];
    try {
      this.storage?.setItem(PENDING_QUEUE_KEY, JSON.stringify(links));
    } catch {
      // Memory copy above still holds the links for this session.
    }
  }
}

function isNewLink(value: unknown): value is NewLink {
  return typeof value === "object" && value !== null && typeof (value as NewLink).url === "string";
}
