import { useState } from "react";
import { type Link, displayTitle, taggingState } from "../../domain/link";
import { timeAgo } from "../format";

interface LinkCardProps {
  link: Link;
  onEdit(): void;
  onTagClick(tag: string): void;
}

export function LinkCard({ link, onEdit, onTagClick }: LinkCardProps) {
  return (
    <article className="card">
      <a className="card-main" href={link.url} target="_blank" rel="noreferrer">
        <Thumbnail src={link.imageUrl} />
        <div className="card-body">
          <h3>{displayTitle(link)}</h3>
          {link.summary && <p className="summary">{link.summary}</p>}
          {link.note && <p className="note">📝 {link.note}</p>}
          <p className="meta">
            {link.siteName ?? new URL(link.url).hostname} · {timeAgo(link.createdAt)}
          </p>
        </div>
      </a>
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

function Thumbnail({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <div className="thumb placeholder" aria-hidden="true">🔗</div>;
  return <img className="thumb" src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}
