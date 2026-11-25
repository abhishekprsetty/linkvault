-- One row per saved link, private to the user who saved it.
create table public.links (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  url         text not null check (url ~ '^https?://'),
  shared_text text,
  note        text,
  title       text,
  description text,
  image_url   text,
  site_name   text,
  category    text,
  tags        text[] not null default '{}',
  summary     text,
  status      text not null default 'pending' check (status in ('pending', 'enriched', 'failed')),
  search      tsvector,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, url)
);

create index links_user_created_idx on public.links (user_id, created_at desc);
create index links_search_idx on public.links using gin (search);

-- Title, tags and category weigh most in search; the AI summary and the user's note next;
-- page description and the text shared with the link last.
create function public.links_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.search :=
    setweight(to_tsvector('english', coalesce(new.title, '') || ' ' || array_to_string(new.tags, ' ') || ' ' || coalesce(new.category, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.summary, '') || ' ' || coalesce(new.note, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.description, '') || ' ' || coalesce(new.shared_text, '') || ' ' || coalesce(new.site_name, '')), 'C');
  new.updated_at := now();
  return new;
end;
$$;

create trigger links_before_write
before insert or update on public.links
for each row execute function public.links_before_write();

alter table public.links enable row level security;

create policy "Users manage only their own links" on public.links
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
