import { type FormEvent, useState } from "react";
import { type Link, type LinkEdit, displayTitle, taggingState } from "../../domain/link";
import { CATEGORIES, type Category, FALLBACK_CATEGORY, parseTagInput } from "../../domain/taxonomy";
import { Sheet } from "./Sheet";

interface EditLinkSheetProps {
  link: Link;
  onSave(edit: LinkEdit): Promise<void>;
  onDelete(): Promise<void>;
  onRetag(): Promise<void>;
  onClose(): void;
}

export function EditLinkSheet({ link, onSave, onDelete, onRetag, onClose }: EditLinkSheetProps) {
  const [category, setCategory] = useState<Category>(link.category ?? FALLBACK_CATEGORY);
  const [tags, setTags] = useState(link.tags.join(", "));
  const [note, setNote] = useState(link.note ?? "");
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    await action().finally(() => setBusy(false));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    void run(() => onSave({ category, tags: parseTagInput(tags), note }));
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
        {taggingState(link) === "needs-retry" && (
          <button type="button" className="secondary" onClick={() => void run(onRetag)} disabled={busy}>
            {busy ? "Working…" : "✨ Tag with AI again"}
          </button>
        )}
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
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
