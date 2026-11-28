-- Each person's own category list. The AI files links into it, and may add a category when none fits.
-- links.category keeps the category's name (as before), so no existing link changes.
create table public.categories (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

create unique index categories_user_name_idx on public.categories (user_id, lower(btrim(name)));

alter table public.categories enable row level security;

create policy "Users manage only their own categories" on public.categories
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- The starting list. Keep in sync with DEFAULT_CATEGORIES in supabase/functions/_shared/taxonomy.ts.
create function public.default_category_names() returns text[]
language sql immutable as $$
  select array['Tech', 'AI & Data', 'Career', 'Business', 'Finance', 'Productivity', 'Design',
               'Health & Fitness', 'Food', 'Travel', 'Learning', 'Entertainment', 'Other']
$$;

create function public.seed_default_categories(owner uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.categories (user_id, name)
  select owner, unnest(public.default_category_names())
  on conflict do nothing;
$$;
revoke execute on function public.seed_default_categories(uuid) from public, anon, authenticated;

-- New accounts get the defaults the moment they sign up.
create function public.on_auth_user_created() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public.seed_default_categories(new.id);
  return new;
end;
$$;

create trigger seed_categories_for_new_user
after insert on auth.users
for each row execute function public.on_auth_user_created();

-- Existing accounts: the defaults, plus any category their links already use.
select public.seed_default_categories(id) from auth.users;

insert into public.categories (user_id, name)
select distinct user_id, btrim(category) from public.links
where category is not null and btrim(category) <> ''
on conflict do nothing;
