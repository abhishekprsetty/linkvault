import { describe, expect, it } from "vitest";
import { ClassificationError, parseClassificationJson } from "../../supabase/functions/_shared/classification.ts";
import { EMPTY_METADATA } from "../../supabase/functions/_shared/metadata.ts";
import {
  type HttpFetcher,
  type OpenAiCompatibleConfig,
  buildRequestBody,
  classifyWithOpenAiCompatible,
} from "../../supabase/functions/_shared/openAiCompatibleClassifier.ts";

const CONFIG: OpenAiCompatibleConfig = {
  baseUrl: "https://api.groq.com/openai/v1/",
  apiKey: "test-key",
  model: "openai/gpt-oss-20b",
  jsonMode: "json_schema",
};
const INPUT = { url: "https://youtu.be/x", metadata: EMPTY_METADATA, sharedText: null, note: "kafka talk" };
const ANSWER = { title: "Kafka Talk", category: "tech", tags: ["Kafka", "#streaming"], summary: "A talk about Kafka." };

function completion(content: string | null, status = 200): Response {
  return Response.json({ choices: [{ message: { content } }] }, { status });
}

describe("classifyWithOpenAiCompatible", () => {
  it("posts to chat/completions with the bearer key and normalizes the answer", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const fetcher: HttpFetcher = async (url, init) => (calls.push({ url, init }), completion(JSON.stringify(ANSWER)));

    const result = await classifyWithOpenAiCompatible(CONFIG, INPUT, fetcher);

    expect(calls[0]?.url).toBe("https://api.groq.com/openai/v1/chat/completions");
    expect((calls[0]?.init.headers as Record<string, string>).authorization).toBe("Bearer test-key");
    expect(result).toEqual({ title: "Kafka Talk", category: "Tech", tags: ["kafka", "streaming"], summary: "A talk about Kafka." });
  });

  it.each([
    ["an HTTP error such as a rate limit", async () => new Response("rate limited", { status: 429 }), /HTTP 429 rate limited/],
    ["an empty answer", async () => completion(null), /empty answer/],
    ["non-JSON text", async () => completion("Sure! Here is the category: Tech"), /valid JSON/],
    ["JSON of the wrong shape", async () => completion('{"category":"Tech"}'), /wrong shape/],
  ] as [string, HttpFetcher, RegExp][])("throws ClassificationError on %s", async (_name, fetcher, message) => {
    const error = await classifyWithOpenAiCompatible(CONFIG, INPUT, fetcher).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ClassificationError);
    expect((error as Error).message).toMatch(message);
  });
});

describe("buildRequestBody", () => {
  it("uses a strict JSON schema in json_schema mode", () => {
    const body = buildRequestBody(CONFIG, INPUT);

    expect(body.model).toBe("openai/gpt-oss-20b");
    expect(body.response_format).toMatchObject({ type: "json_schema", json_schema: { strict: true } });
    expect(body.messages[0]?.content).not.toContain("Answer with a single JSON object");
  });

  it("asks for JSON in the prompt in json_object mode", () => {
    const body = buildRequestBody({ ...CONFIG, model: "llama-3.3-70b-versatile", jsonMode: "json_object" }, INPUT);

    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body.messages[0]?.content).toContain("Answer with a single JSON object");
  });
});

describe("parseClassificationJson", () => {
  it("accepts JSON wrapped in a markdown fence", () => {
    expect(parseClassificationJson("```json\n" + JSON.stringify(ANSWER) + "\n```").category).toBe("Tech");
  });

  it("files an unknown category under Other", () => {
    expect(parseClassificationJson(JSON.stringify({ ...ANSWER, category: "Gardening" })).category).toBe("Other");
  });
});
