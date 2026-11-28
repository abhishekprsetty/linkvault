-- True when the site refuses to show the post to apps (an Instagram account limited by age, or a post
-- with embedding turned off). The app then skips the broken embed and asks the user for a few words.
alter table public.links add column restricted boolean not null default false;

-- Instagram posts that came back from re-tagging with nothing at all are re-tagged once more, so
-- the ones the site restricts get the flag.
update public.links
set status = 'failed'
where url ~* '^https?://([a-z0-9-]+\.)?instagram\.com/([\w.]+/)?(p|reel|reels|tv)/[\w-]+'
  and title is null and summary is null and note is null
  and status = 'enriched';
