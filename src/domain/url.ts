// Query parameters that only track who shared a link. Removing them makes the same post
// shared twice dedupe to one saved link.
const TRACKING_PARAMS = [/^utm_/, /^igsh$/, /^igshid$/, /^knvt$/, /^si$/, /^fbclid$/, /^gclid$/, /^ref$/, /^ref_src$/, /^rcm$/, /^trk$/, /^feature$/];

export function normalizeUrl(raw: string): string | null {
  const url = parseHttpUrl(raw.trim());
  if (!url) return null;
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) {
    if (TRACKING_PARAMS.some((p) => p.test(key))) url.searchParams.delete(key);
  }
  url.hostname = url.hostname.toLowerCase();
  return url.toString();
}

function parseHttpUrl(raw: string): URL | null {
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}
