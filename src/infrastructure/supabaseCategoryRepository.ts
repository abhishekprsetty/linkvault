import type { SupabaseClient } from "@supabase/supabase-js";
import type { CategoryRepository } from "../application/ports";
import { type Category, findCategory } from "../domain/taxonomy";
import { UNIQUE_VIOLATION, toDomainError } from "./errorMapping";

/** Row-level security scopes every call to the signed-in person's own categories. */
export class SupabaseCategoryRepository implements CategoryRepository {
  constructor(private readonly db: SupabaseClient) {}

  async list(): Promise<Category[]> {
    const { data, error } = await this.db.from("categories").select("name").order("created_at");
    if (error) throw toDomainError(error);
    return (data ?? []).map((row) => row.name as string);
  }

  async add(name: Category): Promise<Category> {
    const { error } = await this.db.from("categories").insert({ name });
    if (!error) return name;
    if (error.code !== UNIQUE_VIOLATION) throw toDomainError(error);
    return findCategory(name, await this.list()) ?? name;
  }

  async remove(name: Category, fallback: Category): Promise<void> {
    const moved = await this.db.from("links").update({ category: fallback }).eq("category", name);
    if (moved.error) throw toDomainError(moved.error);
    const { error } = await this.db.from("categories").delete().eq("name", name);
    if (error) throw toDomainError(error);
  }
}
