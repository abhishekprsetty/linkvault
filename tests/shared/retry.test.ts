import { describe, expect, it } from "vitest";
import { ClassificationError, isTransientStatus } from "../../supabase/functions/_shared/classification.ts";
import { isTransient, withRetry } from "../../supabase/functions/_shared/retry.ts";

const POLICY = { attempts: 2, delayMs: 2_000 };
const noSleep = async () => {};

function failingThen<R>(errors: unknown[], result: R) {
  let calls = 0;
  const fn = async () => {
    calls += 1;
    const error = errors.shift();
    if (error) throw error;
    return result;
  };
  return { fn, calls: () => calls };
}

describe("withRetry", () => {
  it("retries once after a transient failure and returns the second answer", async () => {
    const sleeps: number[] = [];
    const { fn, calls } = failingThen([new ClassificationError("HTTP 429", { transient: true })], "tagged");

    const result = await withRetry(fn, POLICY, async (ms) => void sleeps.push(ms))(undefined);

    expect(result).toBe("tagged");
    expect(calls()).toBe(2);
    expect(sleeps).toEqual([2_000]);
  });

  it("gives up after the last attempt", async () => {
    const busy = () => new ClassificationError("HTTP 503", { transient: true });
    const { fn, calls } = failingThen([busy(), busy(), busy()], "never");

    await expect(withRetry(fn, POLICY, noSleep)(undefined)).rejects.toThrow("HTTP 503");
    expect(calls()).toBe(2);
  });

  it("does not retry a failure that would fail again", async () => {
    const { fn, calls } = failingThen([new ClassificationError("The model's JSON has the wrong shape")], "never");

    await expect(withRetry(fn, POLICY, noSleep)(undefined)).rejects.toThrow("wrong shape");
    expect(calls()).toBe(1);
  });
});

describe("isTransient", () => {
  it.each([
    ["a rate limit", new ClassificationError("HTTP 429", { transient: true }), true],
    ["a timeout", Object.assign(new Error("timed out"), { name: "TimeoutError" }), true],
    ["a dropped connection", new TypeError("fetch failed"), true],
    ["a bad answer", new ClassificationError("empty answer"), false],
    ["a bug", new RangeError("oops"), false],
  ])("%s → %s", (_name, error, expected) => {
    expect(isTransient(error)).toBe(expected);
  });
});

describe("isTransientStatus", () => {
  it.each([[429, true], [500, true], [503, true], [408, true], [400, false], [401, false], [404, false]])("HTTP %i → %s", (status, expected) => {
    expect(isTransientStatus(status)).toBe(expected);
  });
});
