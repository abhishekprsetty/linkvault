import { type FormEvent, useState } from "react";
import type { NewLink } from "../../domain/link";
import type { SharedContent } from "../../domain/sharedContent";
import { sourceOf } from "../../domain/linkSource";
import { normalizeUrl } from "../../domain/url";
import { Sheet } from "./Sheet";

interface SaveLinkSheetProps {
  initial: SharedContent | null;
  onSave(link: NewLink): Promise<void>;
  onClose(): void;
}

export function SaveLinkSheet({ initial, onSave, onClose }: SaveLinkSheetProps) {
  const [url, setUrl] = useState(initial?.url ?? "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const normalized = normalizeUrl(url);
  const source = normalized ? sourceOf(normalized) : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!normalized || saving) return;
    setSaving(true);
    await onSave({ url: normalized, sharedText: initial?.sharedText ?? null, note: note.trim() || null }).finally(() =>
      setSaving(false),
    );
  }

  return (
    <Sheet title={initial ? "Save shared link" : "Add a link"} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <label>
          Link
          <input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" required autoFocus={!initial} />
        </label>
        {initial?.sharedText && <p className="shared-text">“{initial.sharedText}”</p>}
        {source?.hidesContent && (
          <p className="chip warn hint-block">
            {source.name} hides post text from apps, so add a few words about it. That is what you will search for later.
          </p>
        )}
        <label>
          Note <span className="hint">{source?.hidesContent ? "(recommended)" : "(optional, helps search later)"}</span>
          <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={source?.hidesContent ? `What is this ${source.name} ${source.kind} about?` : "Why is this worth keeping?"} autoFocus={Boolean(initial)} />
        </label>
        {url && !normalized && <p className="error">That doesn't look like a web link.</p>}
        <button type="submit" className="primary" disabled={!normalized || saving}>
          {saving ? "Saving…" : "Save"}
        </button>
      </form>
    </Sheet>
  );
}
