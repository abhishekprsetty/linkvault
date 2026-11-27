-- Instagram links saved before the app stripped share parameters (knvt, igsh) still carry them.
-- An Instagram post URL needs no query, so drop it, unless the same person already has the clean URL.
update public.links as l
set url = regexp_replace(l.url, '\?.*$', '')
where l.url ~ '^https://www\.instagram\.com/(p|reel|reels|tv)/[^/?]+/?\?'
  and not exists (
    select 1 from public.links as d
    where d.user_id = l.user_id and d.url = regexp_replace(l.url, '\?.*$', '')
  );
