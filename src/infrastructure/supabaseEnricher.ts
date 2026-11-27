import type { SupabaseClient } from "@supabase/supabase-js";
import type { LinkEnricher } from "../application/ports";
import { BackendError } from "../domain/errors";

export const ENRICH_FUNCTION = "enrich";

/** Must match the outcomes the enrich function returns (supabase/functions/_shared/enrichLink.ts). */
type EnrichOutcome = "enriched" | "metadata-only" | "not-found";

const OUTCOME_ERRORS: Record<Exclude<EnrichOutcome, "enriched">, string> = {
  "metadata-only": "the page was read but AI tagging failed. Tag it by hand or try again later",
  "not-found": "the link no longer exists",
};

/** Calls the enrich edge function (supabase-js attaches the user's JWT). Resolves only on full enrichment. */
export class SupabaseEnricher implements LinkEnricher {
  constructor(private readonly db: SupabaseClient) {}

  async enrich(id: string): Promise<void> {
    const { data, error } = await this.db.functions.invoke<{ outcome: EnrichOutcome; reason?: string }>(ENRICH_FUNCTION, { body: { id } });
    if (error) throw new BackendError(`Enrichment failed: ${error.message}`, error);
    assertEnriched(data?.outcome, data?.reason);
  }
}

export function assertEnriched(outcome: EnrichOutcome | undefined, reason?: string): void {
  if (outcome === "enriched") return;
  const message = outcome ? OUTCOME_ERRORS[outcome] : "unexpected response from the enrich function";
  throw new BackendError(reason ? `${message} (${reason})` : message);
}
