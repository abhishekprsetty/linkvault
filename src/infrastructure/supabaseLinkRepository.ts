import type { SupabaseClient } from "@supabase/supabase-js";
import type { InsertResult, LinkRepository } from "../application/ports";
import type { Link, LinkEdit, NewLink } from "../domain/link";
import { type SearchCriteria, toPrefixTsQuery } from "../domain/searchQuery";
import { UNIQUE_VIOLATION, toDomainError } from "./errorMapping";
import { LINK_COLUMNS, type LinkRow, toInsertRow, toLink, toUpdateRow } from "./linkRow";

const SEARCH_LIMIT = 200;

export class SupabaseLinkRepository implements LinkRepository {
  constructor(private readonly db: SupabaseClient) {}

  async insert(link: NewLink): Promise<InsertResult> {
    const { data, error } = await this.links().insert(toInsertRow(link)).select(LINK_COLUMNS).single<LinkRow>();
    if (error?.code === UNIQUE_VIOLATION) return { kind: "duplicate", link: await this.findByUrl(link.url) };
    if (error) throw toDomainError(error);
    return { kind: "inserted", link: toLink(data) };
  }

  async search(criteria: SearchCriteria): Promise<Link[]> {
    let query = this.links().select(LINK_COLUMNS).order("created_at", { ascending: false }).limit(SEARCH_LIMIT);
    if (criteria.category) query = query.eq("category", criteria.category);
    const tsQuery = toPrefixTsQuery(criteria.text);
    if (tsQuery) query = query.textSearch("search", tsQuery, { config: "english" });
    const { data, error } = await query.returns<LinkRow[]>();
    if (error) throw toDomainError(error);
    return data.map(toLink);
  }

  async update(id: string, edit: LinkEdit): Promise<Link> {
    const { data, error } = await this.links().update(toUpdateRow(edit)).eq("id", id).select(LINK_COLUMNS).single<LinkRow>();
    if (error) throw toDomainError(error);
    return toLink(data);
  }

  async remove(id: string): Promise<void> {
    const { error } = await this.links().delete().eq("id", id);
    if (error) throw toDomainError(error);
  }

  private async findByUrl(url: string): Promise<Link> {
    const { data, error } = await this.links().select(LINK_COLUMNS).eq("url", url).single<LinkRow>();
    if (error) throw toDomainError(error);
    return toLink(data);
  }

  private links() {
    return this.db.from("links");
  }
}
