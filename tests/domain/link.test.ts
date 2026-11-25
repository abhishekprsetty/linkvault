import { describe, expect, it } from "vitest";
import { TAGGING_STALE_AFTER_MS, taggingState } from "../../src/domain/link";
import { aLink } from "../support/fakes";

describe("taggingState", () => {
  const created = Date.parse("2026-11-25T10:00:00Z");

  it.each([
    ["enriched is tagged", { status: "enriched" as const }, 0, "tagged"],
    ["fresh pending is in progress", { status: "pending" as const }, 5_000, "in-progress"],
    ["stale pending needs a retry", { status: "pending" as const }, TAGGING_STALE_AFTER_MS, "needs-retry"],
    ["failed needs a retry", { status: "failed" as const }, 0, "needs-retry"],
  ])("%s", (_name, overrides, ageMs, expected) => {
    const link = aLink({ ...overrides, createdAt: new Date(created).toISOString() });

    expect(taggingState(link, created + ageMs)).toBe(expected);
  });
});
