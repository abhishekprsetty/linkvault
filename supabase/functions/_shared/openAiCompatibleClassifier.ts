import {
  CLASSIFICATION_JSON_SCHEMA,
  CLASSIFIER_SYSTEM_PROMPT,
  type Classification,
  ClassificationError,
  type ClassificationInput,
  JSON_ANSWER_INSTRUCTIONS,
  buildClassificationPrompt,
  parseClassificationJson,
} from "./classification.ts";
import { ENRICH_LIMITS } from "./limits.ts";

/**
 * Any server speaking the OpenAI chat-completions format: Groq, OpenRouter, Ollama, LM Studio…
 * `jsonMode` picks how the answer's shape is enforced:
 *  - "json_schema": the server constrains output to the schema (Groq: openai/gpt-oss-*).
 *  - "json_object": the server only guarantees JSON; the prompt spells out the keys (any model).
 */
export interface OpenAiCompatibleConfig {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly jsonMode: "json_schema" | "json_object";
}

export type HttpFetcher = (url: string, init: RequestInit) => Promise<Response>;

interface ChatCompletion {
  choices?: { message?: { content?: string | null }; finish_reason?: string }[];
}

export async function classifyWithOpenAiCompatible(
  config: OpenAiCompatibleConfig,
  input: ClassificationInput,
  fetcher: HttpFetcher = fetch,
): Promise<Classification> {
  const response = await fetcher(`${config.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify(buildRequestBody(config, input)),
    signal: AbortSignal.timeout(ENRICH_LIMITS.llmTimeoutMs),
  });
  if (!response.ok) throw new ClassificationError(`LLM request failed: HTTP ${response.status} ${await errorText(response)}`);
  const content = ((await response.json()) as ChatCompletion).choices?.[0]?.message?.content;
  if (!content) throw new ClassificationError("The model returned an empty answer");
  return parseClassificationJson(content);
}

export function buildRequestBody(config: OpenAiCompatibleConfig, input: ClassificationInput) {
  const schemaMode = config.jsonMode === "json_schema";
  const system = schemaMode ? CLASSIFIER_SYSTEM_PROMPT : `${CLASSIFIER_SYSTEM_PROMPT} ${JSON_ANSWER_INSTRUCTIONS}`;
  return {
    model: config.model,
    temperature: 0.2,
    max_completion_tokens: ENRICH_LIMITS.llmMaxOutputTokens,
    messages: [
      { role: "system", content: system },
      { role: "user", content: buildClassificationPrompt(input) },
    ],
    response_format: schemaMode
      ? { type: "json_schema", json_schema: { name: "link_classification", strict: true, schema: CLASSIFICATION_JSON_SCHEMA } }
      : { type: "json_object" },
  };
}

async function errorText(response: Response): Promise<string> {
  const text = await response.text().catch(() => "");
  return text.slice(0, 300);
}
