import { ClassificationError } from "./classification.ts";

export interface RetryPolicy {
  readonly attempts: number;
  readonly delayMs: number;
}

// One more try after a short pause clears most rate limits and provider hiccups,
// and keeps the worst case (two timed-out calls) well inside the function's time limit.
export const CLASSIFY_RETRY: RetryPolicy = { attempts: 2, delayMs: 2_000 };

/** Errors worth one more try: the provider was busy, broken or slow, or the network dropped. */
export function isTransient(error: unknown): boolean {
  if (error instanceof ClassificationError) return error.transient;
  const name = (error as { name?: string })?.name;
  return name === "TimeoutError" || name === "AbortError" || error instanceof TypeError;
}

export type Sleep = (ms: number) => Promise<void>;

const realSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Wraps an async function so transient failures are retried; other failures surface at once. */
export function withRetry<A, R>(fn: (arg: A) => Promise<R>, policy: RetryPolicy, sleep: Sleep = realSleep) {
  return async (arg: A): Promise<R> => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await fn(arg);
      } catch (error) {
        if (attempt >= policy.attempts || !isTransient(error)) throw error;
        console.warn("transient failure, retrying", { attempt, error: String(error) });
        await sleep(policy.delayMs);
      }
    }
  };
}
