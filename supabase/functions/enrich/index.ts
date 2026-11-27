// Edge function: POST { id } with the user's JWT. Fills in metadata, category, tags and summary.
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@supabase/supabase-js";
import { type Classification, ClassificationError, type ClassificationInput } from "../_shared/classification.ts";
import { chooseClassifier } from "../_shared/classifierConfig.ts";
import { DEFAULT_CLAUDE_MODEL, classifyWithClaude } from "../_shared/claudeClassifier.ts";
import { enrichLink } from "../_shared/enrichLink.ts";
import { fetchMetadata } from "../_shared/fetchMetadata.ts";
import { classifyWithOpenAiCompatible } from "../_shared/openAiCompatibleClassifier.ts";
import { CLASSIFY_RETRY, withRetry } from "../_shared/retry.ts";
import { SupabaseEnrichmentStore } from "../_shared/supabaseEnrichmentStore.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Classify = (input: ClassificationInput) => Promise<Classification>;

const classify: Classify = buildClassifier();

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "Use POST" }, 405);
  const id = await readId(req);
  if (!id) return json({ error: "Body must be { id: string }" }, 400);
  try {
    const result = await enrichLink(depsFor(req), id);
    return json(result, result.outcome === "not-found" ? 404 : 200);
  } catch (error) {
    console.error("enrich failed", { id, error: String(error) });
    return json({ error: "Enrichment failed" }, 500);
  }
});

function buildClassifier(): Classify {
  const choice = chooseClassifier((name) => Deno.env.get(name));
  console.log("tagging provider", choice.kind === "openai-compatible" ? choice.config.model : choice.kind);
  switch (choice.kind) {
    case "openai-compatible":
      // Free tiers (Groq) briefly rate-limit or stall; the Claude SDK below already retries by itself.
      return withRetry((input: ClassificationInput) => classifyWithOpenAiCompatible(choice.config, input), CLASSIFY_RETRY);
    case "claude": {
      const client = new Anthropic({ apiKey: choice.apiKey });
      return (input) => classifyWithClaude(client, choice.model ?? DEFAULT_CLAUDE_MODEL, input);
    }
    case "none":
      return () => Promise.reject(new ClassificationError("No AI provider configured (set LLM_API_KEY)"));
  }
}

function depsFor(req: Request) {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  return { store: new SupabaseEnrichmentStore(db), fetchMetadata: (url: string) => fetchMetadata(url), classify };
}

async function readId(req: Request): Promise<string | null> {
  const body = await req.json().catch(() => null);
  return typeof body?.id === "string" && body.id.length > 0 ? body.id : null;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } });
}
