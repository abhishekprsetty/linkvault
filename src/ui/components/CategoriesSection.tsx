import { type FormEvent, useState } from "react";
import { canRemoveCategory } from "../../application/manageCategories";
import type { Category } from "../../domain/taxonomy";

interface CategoriesSectionProps {
  categories: readonly Category[];
  onAdd(raw: string): Promise<void>;
  onRemove(name: Category): Promise<void>;
}

/** Add or remove categories. The AI also adds new ones by itself when a link fits none of them. */
export function CategoriesSection({ categories, onAdd, onRemove }: CategoriesSectionProps) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    await work().finally(() => setBusy(false));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim()) void run(() => onAdd(name)).then(() => setName(""));
  }

  function confirmRemove(category: Category) {
    if (window.confirm(`Remove "${category}"? Its links move to Other.`)) void run(() => onRemove(category));
  }

  return (
    <section className="categories-section" aria-label="Categories">
      <h3>Categories</h3>
      <p className="hint">New links are sorted into these automatically. When nothing fits, the AI adds a category for you.</p>
      <ul className="category-list">
        {categories.map((category) => (
          <li key={category} className="chip">
            {category}
            {canRemoveCategory(category) && (
              <button type="button" className="chip-remove" aria-label={`Remove ${category}`} onClick={() => confirmRemove(category)} disabled={busy}>
                ×
              </button>
            )}
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={submit}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category, e.g. My Business" aria-label="New category name" />
        <button type="submit" className="secondary" disabled={busy || !name.trim()}>
          Add
        </button>
      </form>
    </section>
  );
}
