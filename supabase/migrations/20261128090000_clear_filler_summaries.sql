-- Summaries a model wrote for links whose site hid their content ("Unknown Instagram Reel content.",
-- "Link to an Instagram Reel."). They match every such link and describe none; the app now asks the
-- user for a few words instead. Same rule as isFillerSummary in supabase/functions/_shared/classification.ts.
update public.links
set summary = null
where summary ~* '\m(instagram|linkedin|tiktok|youtube|facebook|post|reel|video|short|clip|link|url)\M'
  and summary ~* '(\m(unknown|unspecified|unclear)\M|not (specified|available|known|provided)|no (further )?(details|information|context|description|caption)|^\s*(an? )?link to\M)';
