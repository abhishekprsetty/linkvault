import type { OpenAiCompatibleConfig } from "./openAiCompatibleClassifier.ts";

// Groq's free tier, an open-weight model, and schema-constrained JSON output.
export const DEFAULT_LLM_BASE_URL = "https://api.groq.com/openai/v1";
export const DEFAULT_LLM_MODEL = "openai/gpt-oss-20b";

// Models whose provider supports strict `json_schema` output (per Groq's structured-outputs docs).
// Anything else falls back to `json_object`, which every OpenAI-compatible server supports.
const SCHEMA_CAPABLE_MODELS = [/^openai\/gpt-oss-/];

export type ClassifierChoice =
  | { readonly kind: "openai-compatible"; readonly config: OpenAiCompatibleConfig }
  | { readonly kind: "claude"; readonly apiKey: string; readonly model: string | null }
  | { readonly kind: "none" };

export type EnvReader = (name: string) => string | undefined;

/**
 * Picks the tagging provider from function secrets, first match wins:
 *  1. LLM_API_KEY or LLM_BASE_URL  → OpenAI-compatible server (Groq by default)
 *  2. ANTHROPIC_API_KEY            → Claude
 *  3. nothing                      → no AI: links are saved with page metadata and tagged by hand
 */
export function chooseClassifier(env: EnvReader): ClassifierChoice {
  const llmKey = value(env, "LLM_API_KEY");
  const llmBaseUrl = value(env, "LLM_BASE_URL");
  if (llmKey || llmBaseUrl) return { kind: "openai-compatible", config: openAiConfig(env, llmKey, llmBaseUrl) };
  const anthropicKey = value(env, "ANTHROPIC_API_KEY");
  if (anthropicKey) return { kind: "claude", apiKey: anthropicKey, model: value(env, "CLAUDE_MODEL") };
  return { kind: "none" };
}

function openAiConfig(env: EnvReader, apiKey: string | null, baseUrl: string | null): OpenAiCompatibleConfig {
  const model = value(env, "LLM_MODEL") ?? DEFAULT_LLM_MODEL;
  const mode = value(env, "LLM_JSON_MODE");
  const jsonMode = mode === "json_schema" || mode === "json_object" ? mode : defaultJsonMode(model);
  return { baseUrl: baseUrl ?? DEFAULT_LLM_BASE_URL, apiKey: apiKey ?? "", model, jsonMode };
}

function defaultJsonMode(model: string): OpenAiCompatibleConfig["jsonMode"] {
  return SCHEMA_CAPABLE_MODELS.some((pattern) => pattern.test(model)) ? "json_schema" : "json_object";
}

function value(env: EnvReader, name: string): string | null {
  const raw = env(name)?.trim();
  return raw ? raw : null;
}
