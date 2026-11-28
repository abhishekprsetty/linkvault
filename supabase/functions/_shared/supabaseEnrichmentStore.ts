import type { SupabaseClient } from "@supabase/supabase-js";
import type { Enrichment, EnrichmentStore, StoredLink } from "./enrichLink.ts";
import type { PageMetadata } from "./metadata.ts";

/** Uses the caller's own JWT, so row-level security limits it to the caller's links. */
export class SupabaseEnrichmentStore implements EnrichmentStore {
  constructor(private readonly db: SupabaseClient) {}

  async load(id: string): Promise<StoredLink | null> {
    const { data, error } = await this.db.from("links").select("id, url, shared_text, note").eq("id", id).maybeSingle();
    if (error) throw new Error(`load failed: ${error.message}`);
    return data ? { id: data.id, url: data.url, sharedText: data.shared_text, note: data.note } : null;
  }

  async saveEnrichment(id: string, e: Enrichment): Promise<void> {
    await this.write(id, {
      ...metadataColumns(e),
      category: e.category,
      tags: e.tags,
      summary: e.summary,
      status: "enriched",
    });
  }

  async saveMetadataOnly(id: string, metadata: PageMetadata): Promise<void> {
    await this.write(id, { ...metadataColumns(metadata), status: "failed" });
  }

  async loadCategories(): Promise<string[]> {
    const { data, error } = await this.db.from("categories").select("name").order("created_at");
    if (error) throw new Error(`categories load failed: ${error.message}`);
    return (data ?? []).map((row) => row.name as string);
  }

  async addCategory(name: string): Promise<void> {
    // A unique index on (user, lower(name)) makes a concurrent duplicate a no-op rather than a second row.
    const { error } = await this.db.from("categories").insert({ name });
    if (error && error.code !== "23505") throw new Error(`category add failed: ${error.message}`);
  }

  private async write(id: string, columns: Record<string, unknown>): Promise<void> {
    const { error } = await this.db.from("links").update(columns).eq("id", id);
    if (error) throw new Error(`update failed: ${error.message}`);
  }
}

function metadataColumns(m: PageMetadata): Record<string, string | boolean | null> {
  return { title: m.title, description: m.description, image_url: m.imageUrl, site_name: m.siteName, restricted: m.restricted ?? false };
}
