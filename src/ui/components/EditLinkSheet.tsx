import { type FormEvent, useState } from "react";
import { type Link, type LinkEdit, displayTitle, taggingState } from "../../domain/link";
import { type Category, FALLBACK_CATEGORY, parseTagInput } from "../../domain/taxonomy";
import { Sheet } from "./Sheet";

// A select value no category can have, so choosing it means "type a new one".
const NEW_CATEGORY = "\u0000new";

interface EditLinkSheetProps {
  link: Link;
  categories: readonly Category[];
  onSave(edit: LinkEdit): Promise<void>;
  onDelete(): Promise<void>;
  onRetag(): Promise<void>;
  onClose(): void;
}

export function EditLinkSheet({ link, categories, onSave, onDelete, onRetag, onClose }: EditLinkSheetProps) {
  const [category, setCategory] = useState<Category>(link.category ?? FALLBACK_CATEGORY);
  const [newCategory, setNewCategory] = useState<string | null>(null);
  const options = categories.includes(category) ? categories : [...categories, category];
  const [tags, setTags] = useState(link.tags.join(", "));
  const [note, setNote] = useState(link.note ?? "");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    await action().finally(() => setBusy(false));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void run(() => onSave({ category: newCategory?.trim() || category, tags: parseTagInput(tags), note }));
  }

  function pickCategory(value: string) {
    if (value === NEW_CATEGORY) return setNewCategory("");
    setNewCategory(null);
    setCategory(value);
  }

  function confirmDelete() {
    if (window.confirm("Delete this link from your library?")) void run(onDelete);
  }

  return (
    <Sheet title="Edit link" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <a className="edit-link-title" href={link.url} target="_blank" rel="noreferrer">
          {displayTitle(link)} ↗
        </a>
        {link.summary && <p className="hint">{link.summary}</p>}
        {taggingState(link) === "needs-retry" && <p className="hint">The AI couldn't tag this one yet.</p>}
        <button type="button" className="secondary" onClick={() => void run(onRetag)} disabled={busy}>
          {busy ? "Working…" : "✨ Try again with AI"}
        </button>
        <label>
          Category
          <select value={newCategory === null ? category : NEW_CATEGORY} onChange={(e) => pickCategory(e.target.value)}>
            {options.map((c) => (
              <option key={c}>{c}</option>
            ))}
            <option value={NEW_CATEGORY}>＋ New category…</option>
          </select>
        </label>
        {newCategory !== null && (
          <label>
            New category name
            <input value={newCategory} onChange={(e) => setNewCategory(e.target.value)} placeholder="e.g. My Business" autoFocus />
          </label>
        )}
        <label>
          Tags <span className="hint">(comma separated)</span>
          <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="kafka, system-design" />
        </label>
        <label>
          Note
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className="row">
          <button type="button" className="danger" onClick={confirmDelete} disabled={busy}>
            Delete
          </button>
          <button type="submit" className="primary" disabled={busy}>
            Save changes
          </button>
        </div>
      </form>
    </Sheet>
  );
}
