import { type Link, displayTitle } from "../../domain/link";
import { type Embed, sourceOf } from "../../domain/linkSource";
import { timeAgo } from "../format";
import { Sheet } from "./Sheet";

interface LinkPreviewSheetProps {
  link: Link;
  onEdit(): void;
  onTagClick(tag: string): void;
  onClose(): void;
}

/** Everything saved about a link, with the site's own player or post when it offers an embed. */
export function LinkPreviewSheet({ link, onEdit, onTagClick, onClose }: LinkPreviewSheetProps) {
  const source = sourceOf(link.url);
  const siteName = source?.name ?? link.siteName ?? new URL(link.url).hostname;
  return (
    <Sheet title={siteName} onClose={onClose}>
      <div className="preview">
        {source?.embed ? <EmbedFrame embed={source.embed} title={displayTitle(link)} /> : <PreviewImage src={link.imageUrl} />}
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
