import type { NewLink } from "./link";

/**
 * A link waiting on this device to be saved. `ownerId` is the account that saved it; only that
 * account may save it. It is null for a link shared while nobody was signed in, which goes to
 * whoever signs in next here (the person who shared it and was told it would be saved on sign-in).
 */
export interface PendingLink extends NewLink {
  readonly ownerId: string | null;
}

export function belongsTo(ownerId: string): (link: PendingLink) => boolean {
  return (link) => link.ownerId === ownerId || link.ownerId === null;
}

/** Identity within the queue: the same URL may wait for two different accounts. */
export function pendingKey(link: PendingLink): string {
  return `${link.ownerId ?? ""}|${link.url}`;
}

export function withoutOwner(link: PendingLink): NewLink {
  return { url: link.url, sharedText: link.sharedText, note: link.note };
}
