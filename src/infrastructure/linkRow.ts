import type { Link, LinkEdit, LinkStatus, NewLink } from "../domain/link";

/** Shape of public.links as Postgres returns it. */
export interface LinkRow {
  id: string;
  url: string;
  shared_text: string | null;
  note: string | null;
  title: string | null;
  description: string | null;
  image_url: string | null;
  site_name: string | null;
  restricted: boolean | null;
  category: string | null;
  tags: string[] | null;
  summary: string | null;
  status: LinkStatus;
  created_at: string;
}

export const LINK_COLUMNS =
  "id, url, shared_text, note, title, description, image_url, site_name, restricted, category, tags, summary, status, created_at";

export function toLink(row: LinkRow): Link {
  return {
    id: row.id,
    url: row.url,
    sharedText: row.shared_text,
    note: row.note,
    title: row.title,
    description: row.description,
    imageUrl: row.image_url,
    siteName: row.site_name,
    restricted: row.restricted ?? false,
    category: row.category?.trim() || null,
    tags: row.tags ?? [],
    summary: row.summary,
    status: row.status,
    createdAt: row.created_at,
  };
}

export function toInsertRow(link: NewLink) {
  return { url: link.url, shared_text: link.sharedText, note: link.note };
}

export function toUpdateRow(edit: LinkEdit) {
  return { note: edit.note, category: edit.category, tags: [...edit.tags] };
}
