-- Some sites send generic text instead of a real description (YouTube's "Share your videos with
-- friends, family and the world"). The enrich function now drops it; this removes copies saved before.
update public.links
set description = nullif(btrim(regexp_replace(description, '\s*·?\s*Share your videos with friends, family and the world\.?', '', 'i')), '')
where description ~* 'Share your videos with friends, family and the world';
