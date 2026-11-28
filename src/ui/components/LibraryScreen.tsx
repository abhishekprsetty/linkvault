import { useEffect, useState } from "react";
import { resortOtherLinks } from "../../application/manageCategories";
import { deleteLink, editLink, retagLink } from "../../application/manageLinks";
import { saveLink } from "../../application/saveLink";
import type { Link, LinkEdit, NewLink } from "../../domain/link";
import type { SharedContent } from "../../domain/sharedContent";
import { type Category, FALLBACK_CATEGORY } from "../../domain/taxonomy";
import { useDeps } from "../deps";
import { saveMessage } from "../format";
import { useLibrary } from "../hooks/useLibrary";
import { useCatchUpTagging } from "../hooks/useCatchUpTagging";
import { useCategories } from "../hooks/useCategories";
import { usePendingSync } from "../hooks/usePendingSync";
import { useToast } from "../hooks/useToast";
import { AccountSheet } from "./AccountSheet";
import { CategoryChips } from "./CategoryChips";
import { EditLinkSheet } from "./EditLinkSheet";
import { LinkList } from "./LinkList";
import { LinkPreviewSheet } from "./LinkPreviewSheet";
import { SaveLinkSheet } from "./SaveLinkSheet";

type Sheet =
  | { kind: "none" }
  | { kind: "save"; initial: SharedContent | null }
  | { kind: "edit"; link: Link }
  | { kind: "preview"; link: Link }
  | { kind: "account" };

interface LibraryScreenProps {
  userId: string;
  email: string;
  incomingShare: SharedContent | null;
}

export function LibraryScreen({ userId, email, incomingShare }: LibraryScreenProps) {
  const deps = useDeps();
  const library = useLibrary();
  const categories = useCategories();
  // The AI may have added a category while tagging, so refresh the list whenever the links change.
  useEffect(categories.reload, [library.links, categories.reload]);
  useCatchUpTagging(library.links, library.loading, library.reload);
  const toast = useToast();
  const sync = usePendingSync(userId, { onSynced: (message) => (toast.show(message), library.reload()), onEnriched: library.reload });
  const [sheet, setSheet] = useState<Sheet>(incomingShare ? { kind: "save", initial: incomingShare } : { kind: "none" });
  const close = () => setSheet({ kind: "none" });

  // Failures keep the sheet open so nothing typed is lost, and say why in a toast.
  const reportErrors = (action: string, work: () => Promise<void>) => () =>
    work().catch((error: Error) => toast.show(`Couldn't ${action}: ${error.message}`));

  async function handleSave(link: NewLink) {
    const result = await saveLink(deps, { ...link, ownerId: userId });
    toast.show(saveMessage(result));
    close();
    sync.refresh();
    library.reload();
    if (result.kind === "saved") void result.enrichment.then(library.reload);
  }

  async function handleEdit(id: string, edit: LinkEdit) {
    const added = await categories.add(edit.category);
    const category = added.kind === "added" || added.kind === "exists" ? added.name : FALLBACK_CATEGORY;
    await editLink(deps.repository, id, { ...edit, category });
    close();
    library.reload();
  }

  async function handleDescribe(link: Link, note: string) {
    await editLink(deps.repository, link.id, { note, category: link.category ?? FALLBACK_CATEGORY, tags: link.tags });
    await retagLink(deps.enricher, link.id);
    close();
    toast.show("Described and tagged");
    library.reload();
  }

  async function handleRetag(id: string) {
    await retagLink(deps.enricher, id);
    close();
    toast.show("Tagged");
    library.reload();
  }

  async function handleAddCategory(raw: string) {
    const result = await categories.add(raw);
    if (result.kind === "invalid") return toast.show("Type a category name");
    if (result.kind === "full") return toast.show("You have the most categories allowed. Remove one first");
    if (result.kind === "exists") return toast.show(`"${result.name}" is already a category`);
    toast.show(`Added "${result.name}". Checking links in Other…`);
    const moved = await resortOtherLinks(deps.repository, deps.enricher);
    if (moved > 0) toast.show(`Moved ${moved} link${moved === 1 ? "" : "s"} out of Other`);
    library.reload();
  }

  async function handleRemoveCategory(name: Category) {
    await categories.remove(name);
    if (library.category === name) library.setCategory(null);
    toast.show(`Removed "${name}"`);
    library.reload();
  }

  async function handleDelete(id: string) {
    await deleteLink(deps.repository, id);
    close();
    toast.show("Deleted");
    library.reload();
  }

  return (
    <main className="library">
      <header className="topbar">
        <h1>LinkVault</h1>
        {sync.pending > 0 && <span className="chip warn">{sync.pending} waiting to sync</span>}
        <button type="button" className="link-button" onClick={() => setSheet({ kind: "account" })} title={email}>
          Account
        </button>
      </header>
      <input
        className="search"
        type="search"
        value={library.text}
        onChange={(e) => library.setText(e.target.value)}
        placeholder="Search title, tags, notes…"
        aria-label="Search links"
      />
      <CategoryChips categories={categories.names} selected={library.category} onSelect={library.setCategory} />
      <LinkList library={library} onOpen={(link) => setSheet({ kind: "preview", link })} onEdit={(link) => setSheet({ kind: "edit", link })} />
      <button type="button" className="fab" onClick={() => setSheet({ kind: "save", initial: null })} aria-label="Add a link">
        +
      </button>
      {sheet.kind === "save" && <SaveLinkSheet initial={sheet.initial} onSave={(link) => reportErrors("save", () => handleSave(link))()} onClose={close} />}
      {sheet.kind === "edit" && (
        <EditLinkSheet
          link={sheet.link}
          categories={categories.names}
          onSave={(edit) => reportErrors("save changes", () => handleEdit(sheet.link.id, edit))()}
          onDelete={reportErrors("delete", () => handleDelete(sheet.link.id))}
          onRetag={reportErrors("tag this link", () => handleRetag(sheet.link.id))}
          onClose={close}
        />
      )}
      {sheet.kind === "preview" && (
        <LinkPreviewSheet
          link={sheet.link}
          onEdit={() => setSheet({ kind: "edit", link: sheet.link })}
          onDescribe={(note) => reportErrors("tag this link", () => handleDescribe(sheet.link, note))()}
          onTagClick={(tag) => (close(), library.setText(tag))}
          onClose={close}
        />
      )}
      {sheet.kind === "account" && (
        <AccountSheet
          email={email}
          categories={categories.names}
          onAddCategory={(raw) => reportErrors("add the category", () => handleAddCategory(raw))()}
          onRemoveCategory={(name) => reportErrors("remove the category", () => handleRemoveCategory(name))()}
          onPasswordSet={() => (close(), toast.show("Password set. Sign in with it on your other devices"))}
          onClose={close}
        />
      )}
      {toast.message && <div className="toast" role="status">{toast.message}</div>}
    </main>
  );
}
