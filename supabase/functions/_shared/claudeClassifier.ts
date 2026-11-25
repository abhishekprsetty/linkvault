import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import {
  type Classification,
  type ClassificationInput,
  ClassificationError,
  ClassificationSchema,
  CLASSIFIER_SYSTEM_PROMPT,
  buildClassificationPrompt,
  toClassification,
} from "./classification.ts";

export const DEFAULT_CLAUDE_MODEL = "claude-opus-5-5";

/**
 * Asks Claude for a title, category, tags and summary. Low effort is enough for filing a link.
 * Server-side fallbacks let another model answer if a safety classifier declines the request.
 */
export async function classifyWithClaude(
  client: Anthropic,
  model: string,
  input: ClassificationInput,
): Promise<Classification> {
  const response = await client.beta.messages.parse({
    model,
    max_tokens: 4096,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: CLASSIFIER_SYSTEM_PROMPT,
    messages: [{ role: "user", content: buildClassificationPrompt(input) }],
    output_config: { effort: "low", format: betaZodOutputFormat(ClassificationSchema) },
  });
  if (response.stop_reason === "refusal") throw new ClassificationError("Claude declined to classify this link");
  if (!response.parsed_output) throw new ClassificationError(`No classification returned (${response.stop_reason})`);
  return toClassification(response.parsed_output);
}
