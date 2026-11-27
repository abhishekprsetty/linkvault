import { type Link, taggingState } from "../domain/link";
import type { LinkEnricher } from "./ports";

export interface CatchUpPolicy {
  /** Only links saved this recently: older failures are left for the user to retry by hand. */
  readonly maxAgeMs: number;
  /** Per app visit, so a long provider outage cannot turn into a burst of calls. */
  readonly maxPerRun: number;
}

export const CATCH_UP_POLICY: CatchUpPolicy = { maxAgeMs: 3 * 24 * 60 * 60 * 1000, maxPerRun: 3 };

/** Recent links whose tagging failed or never finished, not yet retried this visit. */
export function linksToCatchUp(links: readonly Link[], tried: ReadonlySet<string>, now: number, policy = CATCH_UP_POLICY): Link[] {
  return links
    .filter((link) => taggingState(link, now) === "needs-retry")
    .filter((link) => now - new Date(link.createdAt).getTime() < policy.maxAgeMs)
    .filter((link) => !tried.has(link.id))
    .slice(0, policy.maxPerRun);
}

/**
 * Re-tags links one at a time and returns how many succeeded. Each link is marked as tried before
 * its call, so a failure is not retried again in the same visit. Failures are expected and quiet.
 */
export async function catchUpTagging(enricher: LinkEnricher, links: readonly Link[], tried: Set<string>): Promise<number> {
  let tagged = 0;
  for (const link of links) {
    tried.add(link.id);
    tagged += await enricher.enrich(link.id).then(
      () => 1,
      () => 0,
    );
  }
  return tagged;
}
