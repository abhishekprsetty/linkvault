-- Tagging now reads an Instagram post's caption from its official embed page. Posts saved before
-- that were tagged from nothing and got filler like "Instagram Reel link." with no title.
-- Clear that filler and mark those posts failed, so the app's catch-up re-tags them with captions.
-- Same rules as isFillerTitle / isFillerSummary in supabase/functions/_shared/classification.ts.

update public.links
set summary = null
where summary ~* '\m(instagram|linkedin|tiktok|youtube|facebook|post|reel|video|short|clip|link|url)\M'
  and summary ~* '(\m(unknown|unspecified|unclear)\M|not (specified|available|known|provided)|no (further |additional |other |more )?(details|information|context|description|caption)|^\s*(an? )?link to\M)';

update public.links
set summary = null
where summary ~* '^\s*(an? )?(instagram|linkedin|youtube|tiktok|twitter|x|facebook)?(\s*(post|reel|video|short|clip|link|page|url))*[.!\s]*$';

update public.links
set summary = null
where summary ~* '^\s*(no|without) (further |additional |other |more )?(details|information|context|description|caption)s?( (is |are )?(available|provided|given|found))?[.!\s]*$';

update public.links
set title = null
where title ~* '^\s*(an? )?(instagram|linkedin|youtube|tiktok|twitter|x|facebook)?(\s*(post|reel|video|short|clip|link|page|url))*\s*$';

update public.links
set status = 'failed'
where url ~* '^https?://([a-z0-9-]+\.)?instagram\.com/([\w.]+/)?(p|reel|reels|tv)/[\w-]+'
  and title is null
  and status = 'enriched';
