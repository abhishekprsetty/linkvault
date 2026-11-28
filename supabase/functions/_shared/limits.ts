// Tunables for the enrich function. Kept in one place so they are changed deliberately.
export const ENRICH_LIMITS = {
  fetchTimeoutMs: 8_000,
  maxHtmlBytes: 512 * 1024,
  maxFieldChars: 2_000,
  summaryMaxChars: 160,
  llmTimeoutMs: 25_000,
  // Reasoning models (gpt-oss) spend part of this thinking before they answer.
  llmMaxOutputTokens: 2_048,
} as const;

// Browsers' UA gets richer Open Graph data from most sites than a bot UA does.
export const FETCH_USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 LinkVault/0.1";

// Instagram's embed page includes the caption as plain HTML for a plain client, but renders it with
// JavaScript for a browser. Identify honestly as LinkVault so the caption arrives in the HTML.
export const EMBED_USER_AGENT = "LinkVault/0.1 (+https://linkvault-five-ashy.vercel.app)";
