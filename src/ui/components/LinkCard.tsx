import { useState } from "react";
import { type Link, displayTitle, taggingState } from "../../domain/link";
import { type LinkSource, sourceOf } from "../../domain/linkSource";
import { timeAgo } from "../format";

interface LinkCardProps {
  link: Link;
  onOpen(): void;
  onEdit(): void;
  onTagClick(tag: string): void;
}

export function LinkCard({ link, onOpen, onEdit, onTagClick }: LinkCardProps) {
  const source = sourceOf(link.url);
  return (
    <article className="card">
      <button type="button" className="card-main" onClick={onOpen}>
        <Thumbnail src={link.imageUrl} source={source} />
        <div className="card-body">
          <h3>{displayTitle(link)}</h3>
          {link.summary && <p className="summary">{link.summary}</p>}
          {link.note && <p className="note">📝 {link.note}</p>}
          <p className="meta">
            {source?.name ?? link.siteName ?? new URL(link.url).hostname} · {timeAgo(link.createdAt)}
          </p>
        </div>
      </button>
      <footer className="card-footer">
        <StatusOrCategory link={link} />
        {link.tags.map((tag) => (
          <button key={tag} type="button" className="tag" onClick={() => onTagClick(tag)}>
            #{tag}
          </button>
        ))}
        <button type="button" className="icon-button edit" onClick={onEdit} aria-label="Edit link">
          ✎
        </button>
      </footer>
    </article>
  );
}

function StatusOrCategory({ link }: { link: Link }) {
  if (link.category) return <span className="chip category">{link.category}</span>;
  if (taggingState(link) === "in-progress") return <span className="chip muted">Tagging…</span>;
  return <span className="chip warn">Not tagged</span>;
}

const KIND_LABEL: Record<LinkSource["kind"], string> = { video: "Video", post: "Post", page: "" };

function Thumbnail({ src, source }: { src: string | null; source: LinkSource | null }) {
  const [failed, setFailed] = useState(false);
  const isVideo = source?.kind === "video";
  if (!src || failed) {
    return (
      <div className="thumb placeholder" aria-hidden="true">
        {source ? <span className="thumb-label">{`${source.name} ${KIND_LABEL[source.kind]}`.trim()}</span> : "🔗"}
        {isVideo && <span className="play-badge">▶</span>}
      </div>
    );
  }
  return (
    <div className="thumb-wrap">
      <img className="thumb" src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      {isVideo && <span className="play-badge">▶</span>}
    </div>
  );
}
