import { describe, expect, it } from "vitest";
import {
  DEFAULT_LLM_BASE_URL,
  DEFAULT_LLM_MODEL,
  chooseClassifier,
} from "../../supabase/functions/_shared/classifierConfig.ts";

const envOf = (vars: Record<string, string>) => (name: string) => vars[name];

describe("chooseClassifier", () => {
  it("defaults to Groq with gpt-oss and strict JSON schema when only LLM_API_KEY is set", () => {
    expect(chooseClassifier(envOf({ LLM_API_KEY: "k" }))).toEqual({
      kind: "openai-compatible",
      config: { baseUrl: DEFAULT_LLM_BASE_URL, apiKey: "k", model: DEFAULT_LLM_MODEL, jsonMode: "json_schema" },
    });
  });

  it("uses json_object for a model without schema support", () => {
    const choice = chooseClassifier(envOf({ LLM_API_KEY: "k", LLM_MODEL: "llama-3.3-70b-versatile" }));

    expect(choice).toMatchObject({ kind: "openai-compatible", config: { jsonMode: "json_object" } });
  });

  it("lets LLM_JSON_MODE override the default", () => {
    const choice = chooseClassifier(envOf({ LLM_API_KEY: "k", LLM_JSON_MODE: "json_object" }));

    expect(choice).toMatchObject({ config: { model: DEFAULT_LLM_MODEL, jsonMode: "json_object" } });
  });

  it("supports a keyless local server such as Ollama", () => {
    const choice = chooseClassifier(envOf({ LLM_BASE_URL: "http://host:11434/v1", LLM_MODEL: "llama3.2" }));

    expect(choice).toMatchObject({ config: { baseUrl: "http://host:11434/v1", apiKey: "", jsonMode: "json_object" } });
  });

  it("prefers the open-model provider over Claude when both are set", () => {
    expect(chooseClassifier(envOf({ LLM_API_KEY: "k", ANTHROPIC_API_KEY: "a" })).kind).toBe("openai-compatible");
  });

  it("falls back to Claude, then to no AI", () => {
    expect(chooseClassifier(envOf({ ANTHROPIC_API_KEY: "a" }))).toEqual({ kind: "claude", apiKey: "a", model: null });
    expect(chooseClassifier(envOf({ LLM_API_KEY: "   " }))).toEqual({ kind: "none" });
  });
});
