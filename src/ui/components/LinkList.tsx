import type { Link } from "../../domain/link";
import type { Library } from "../hooks/useLibrary";
import { LinkCard } from "./LinkCard";

interface LinkListProps {
  library: Library;
  onOpen(link: Link): void;
  onEdit(link: Link): void;
}

export function LinkList({ library, onOpen, onEdit }: LinkListProps) {
  if (library.error) return <p className="empty error">Couldn't load your links: {library.error}</p>;
  if (library.links.length === 0) return library.loading ? <p className="empty">Loading…</p> : <EmptyState library={library} />;
  return (
    <section className="list" aria-busy={library.loading}>
      {library.links.map((link) => (
        <LinkCard key={link.id} link={link} onOpen={() => onOpen(link)} onEdit={() => onEdit(link)} onTagClick={library.setText} />
      ))}
    </section>
  );
}

function EmptyState({ library }: { library: Library }) {
  const filtering = library.text.trim() !== "" || library.category !== null;
  if (filtering) return <p className="empty">Nothing matches. Try fewer words or another category.</p>;
  return (
    <div className="empty">
      <p className="empty-title">Your library is empty</p>
      <p>
        Tap <strong>+</strong> to paste a link. To save straight from Instagram, LinkedIn or YouTube, see{" "}
        <strong>Account → Save from other apps</strong>.
      </p>
    </div>
  );
}
