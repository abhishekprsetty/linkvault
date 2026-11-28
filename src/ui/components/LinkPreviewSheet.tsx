import { type FormEvent, useState } from "react";
import { type Link, displayTitle } from "../../domain/link";
import { type Embed, sourceOf } from "../../domain/linkSource";
import { timeAgo } from "../format";
import { Sheet } from "./Sheet";

interface LinkPreviewSheetProps {
  link: Link;
  onEdit(): void;
  /** Saves the user's words as the note and re-runs tagging from them. */
  onDescribe(note: string): Promise<void>;
  onTagClick(tag: string): void;
  onClose(): void;
}

/** Everything saved about a link, with the site's own player or post when it offers an embed. */
export function LinkPreviewSheet({ link, onEdit, onDescribe, onTagClick, onClose }: LinkPreviewSheetProps) {
  const source = sourceOf(link.url);
  const siteName = source?.name ?? link.siteName ?? new URL(link.url).hostname;
  return (
    <Sheet title={siteName} onClose={onClose}>
      <div className="preview">
        {source?.embed && !link.restricted ? <EmbedFrame embed={source.embed} title={displayTitle(link)} /> : <PreviewImage src={link.imageUrl} />}
        {source?.hidesContent && !link.note && <DescribeBox siteName={siteName} restricted={link.restricted} onDescribe={onDescribe} />}
        <h3>{displayTitle(link)}</h3>
        <p className="meta">
          {link.category && <span className="chip category">{link.category}</span>} {siteName} · saved {timeAgo(link.createdAt)}
        </p>
        {link.summary && <p className="summary-full">{link.summary}</p>}
        {link.note && <p className="note">📝 {link.note}</p>}
        {link.description && <p className="description">{link.description}</p>}
        {link.tags.length > 0 && (
          <div className="tag-row">
            {link.tags.map((tag) => (
              <button key={tag} type="button" className="tag" onClick={() => onTagClick(tag)}>
                #{tag}
              </button>
            ))}
          </div>
        )}
        <div className="row">
          <button type="button" className="secondary" onClick={onEdit}>
            Edit
          </button>
          <a className="primary button-link" href={link.url} target="_blank" rel="noreferrer">
            Open on {siteName} ↗
          </a>
        </div>
      </div>
    </Sheet>
  );
}

function EmbedFrame({ embed, title }: { embed: Embed; title: string }) {
  return (
    <div className="embed" style={{ aspectRatio: `1 / ${embed.aspect}` }}>
      <iframe
        src={embed.src}
        title={title}
        loading="lazy"
        allow="encrypted-media; picture-in-picture; fullscreen; clipboard-write"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
      />
    </div>
  );
}

function PreviewImage({ src }: { src: string | null }) {
  if (!src) return null;
  return <img className="preview-image" src={src} alt="" referrerPolicy="no-referrer" />;
}

/**
 * Instagram and LinkedIn give apps no text, so a link saved without a note has nothing to search
 * by. The post is visible just above, so ask what it is about and re-tag from the answer.
 */
interface DescribeBoxProps {
  siteName: string;
  restricted: boolean;
  onDescribe(note: string): Promise<void>;
}

function DescribeBox({ siteName, restricted, onDescribe }: DescribeBoxProps) {
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    setSaving(true);
    await onDescribe(note.trim()).finally(() => setSaving(false));
  }

  return (
    <form className="describe" onSubmit={submit}>
      <label>
        What is this about?
        <span className="hint">
          {restricted
            ? `${siteName} limits who can see this post (for example by age), so it can't be shown or read here. Open it on ${siteName} and add a few words about it.`
            : `${siteName} hides post text from apps. A few words from the post above make it searchable.`}
        </span>
        <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. the caption or the main idea" />
      </label>
      <button type="submit" className="primary" disabled={saving || !note.trim()}>
        {saving ? "Tagging…" : "Save and tag"}
      </button>
    </form>
  );
}
