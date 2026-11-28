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
        <Thumbnail src={link.imageUrl} source={source} restricted={link.restricted} />
        <div className="card-body">
          <h3>{displayTitle(link)}</h3>
          {link.summary && <p className="summary">{link.summary}</p>}
          {needsDescription(link, source) && (
            <p className="needs-description">
              {link.restricted
                ? `${source?.name ?? "This site"} limits who can see this post, so LinkVault can't read it. Tap to add a few words.`
                : "Not described yet. Tap to add a few words, so you can find it later."}
            </p>
          )}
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

/** Sites that hide their content (Instagram, LinkedIn) have nothing to search by until the user adds a note. */
function needsDescription(link: Link, source: LinkSource | null): boolean {
  return Boolean(source?.hidesContent) && !link.note && !link.summary;
}

function StatusOrCategory({ link }: { link: Link }) {
  if (link.category) return <span className="chip category">{link.category}</span>;
  if (taggingState(link) === "in-progress") return <span className="chip muted">Tagging…</span>;
  return <span className="chip warn">Not tagged</span>;
}

const KIND_LABEL: Record<LinkSource["kind"], string> = { video: "Video", post: "Post", page: "" };

const THUMB_SIZE = 76;

function Thumbnail({ src, source, restricted }: { src: string | null; source: LinkSource | null; restricted: boolean }) {
  const [failed, setFailed] = useState(false);
  const isVideo = source?.kind === "video";
  // A restricted post's embed only shows the site's "broken link" card, so show the plain placeholder.
  if ((!src || failed) && source?.embed?.thumbnail && !restricted) return <EmbedThumbnail source={source} />;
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

/**
 * A miniature of the site's own embed, cropped to its photo or video, for sites that give apps no
 * image (Instagram). It is decorative: lazy-loaded, not focusable, and taps go to the card.
 */
function EmbedThumbnail({ source }: { source: LinkSource }) {
  const embed = source.embed!;
  const crop = embed.thumbnail!;
  const scale = THUMB_SIZE / crop.frameWidth;
  return (
    <div className="thumb thumb-embed" aria-hidden="true">
      <iframe
        src={embed.src}
        title=""
        tabIndex={-1}
        loading="lazy"
        scrolling="no"
        style={{
          width: crop.frameWidth,
          height: crop.frameWidth + crop.cropTop,
          transform: `scale(${scale}) translateY(-${crop.cropTop}px)`,
        }}
      />
      {source.kind === "video" && <span className="play-badge">▶</span>}
    </div>
  );
}
