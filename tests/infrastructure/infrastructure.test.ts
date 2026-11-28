import { describe, expect, it } from "vitest";
import { BackendError, OfflineError } from "../../src/domain/errors";
import { toDomainError } from "../../src/infrastructure/errorMapping";
import { type LinkRow, toLink } from "../../src/infrastructure/linkRow";
import { PENDING_QUEUE_KEY, StoragePendingQueue } from "../../src/infrastructure/storagePendingQueue";
import { readConfig } from "../../src/config/env";
import { assertEnriched } from "../../src/infrastructure/supabaseEnricher";
import { toAuthError } from "../../src/infrastructure/supabaseAuth";
import { BOB, aNewLink } from "../support/fakes";

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  failWrites = false;
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new Error("QuotaExceededError");
    this.data.set(key, value);
  }
}

const ROW: LinkRow = {
  id: "1",
  url: "https://a.com",
  shared_text: null,
  note: "n",
  title: "T",
  description: null,
  image_url: null,
  site_name: "a.com",
  restricted: null,
  category: "Tech",
  tags: null,
  summary: null,
  status: "enriched",
  created_at: "2026-11-25T00:00:00Z",
};

describe("toLink", () => {
  it("maps snake_case columns and defaults missing tags", () => {
    expect(toLink(ROW)).toMatchObject({ id: "1", siteName: "a.com", category: "Tech", tags: [], status: "enriched" });
  });

  it("reads the restricted flag, treating a missing one as not restricted", () => {
    expect(toLink(ROW).restricted).toBe(false);
    expect(toLink({ ...ROW, restricted: true }).restricted).toBe(true);
  });

  it("keeps a person's own category and treats a blank one as none", () => {
    expect(toLink({ ...ROW, category: "My Business" }).category).toBe("My Business");
    expect(toLink({ ...ROW, category: "  " }).category).toBeNull();
  });
});

describe("toDomainError", () => {
  it.each([
    ["a fetch failure is offline", { message: "TypeError: Failed to fetch" }, true, OfflineError],
    ["anything while the device is offline", { message: "boom", code: "500" }, false, OfflineError],
    ["a Postgres error is a backend error", { message: "permission denied", code: "42501" }, true, BackendError],
  ])("%s", (_name, error, online, expected) => {
    expect(toDomainError(error, online)).toBeInstanceOf(expected);
  });
});

describe("StoragePendingQueue", () => {
  it("persists links across instances and ignores a duplicate url", () => {
    const storage = new MemoryStorage();
    new StoragePendingQueue(storage).add(aNewLink("https://a.com/"));
    new StoragePendingQueue(storage).add(aNewLink("https://a.com/"));

    expect(new StoragePendingQueue(storage).peekAll()).toEqual([aNewLink("https://a.com/")]);
  });

  it("falls back to memory when storage writes fail", () => {
    const storage = new MemoryStorage();
    storage.failWrites = true;
    const queue = new StoragePendingQueue(storage);

    queue.add(aNewLink());

    expect(queue.peekAll()).toEqual([aNewLink()]);
  });

  it("ignores corrupt stored data", () => {
    const storage = new MemoryStorage();
    storage.setItem(PENDING_QUEUE_KEY, '[{"nope":1}, {"url":"https://ok.com","sharedText":null,"note":null,"ownerId":"user-alice"}]');

    expect(new StoragePendingQueue(storage).peekAll()).toEqual([aNewLink("https://ok.com")]);
  });

  it("treats links queued before owners were recorded as shared while signed out", () => {
    const storage = new MemoryStorage();
    storage.setItem(PENDING_QUEUE_KEY, '[{"url":"https://old.com","sharedText":null,"note":null}]');

    expect(new StoragePendingQueue(storage).peekAll()).toEqual([aNewLink("https://old.com", null)]);
  });

  it("keeps the same URL for two accounts", () => {
    const queue = new StoragePendingQueue(new MemoryStorage());
    queue.add(aNewLink("https://same.com/"));
    queue.add(aNewLink("https://same.com/", BOB));

    expect(queue.peekAll()).toHaveLength(2);
  });

  it("works with no storage at all", () => {
    const queue = new StoragePendingQueue(null);
    queue.add(aNewLink());

    expect(queue.peekAll()).toHaveLength(1);
  });
});

describe("readConfig", () => {
  it("returns null until both values are set", () => {
    expect(readConfig({ VITE_SUPABASE_URL: "https://x.supabase.co" })).toBeNull();
    expect(readConfig({ VITE_SUPABASE_URL: "https://x.supabase.co", VITE_SUPABASE_ANON_KEY: "k" })).toEqual({
      supabaseUrl: "https://x.supabase.co",
      supabaseAnonKey: "k",
    });
  });
});

describe("assertEnriched", () => {
  it("accepts a full enrichment", () => {
    expect(() => assertEnriched("enriched")).not.toThrow();
  });

  it.each(["metadata-only", "not-found", undefined] as const)("rejects %s", (outcome) => {
    expect(() => assertEnriched(outcome)).toThrow(BackendError);
  });

  it("includes the server's reason so the user can see why tagging failed", () => {
    expect(() => assertEnriched("metadata-only", "LLM request failed: HTTP 429 rate limited")).toThrow(/HTTP 429 rate limited/);
  });
});

describe("toAuthError", () => {
  it("explains the email limit and points to password sign-in", () => {
    const error = toAuthError({ message: "email rate limit exceeded", code: "over_email_send_rate_limit" });

    expect(error).toBeInstanceOf(BackendError);
    expect(error.message).toMatch(/Sign in with your password/);
  });

  it.each([
    ["user_already_exists", /already exists. Sign in instead/],
    ["signup_disabled", /not being accepted/],
    ["invalid_credentials", /Wrong email or password/],
  ])("explains %s", (code, message) => {
    expect(toAuthError({ message: "raw", code }).message).toMatch(message);
  });

  it("keeps Supabase's message for codes it does not know", () => {
    expect(toAuthError({ message: "Something new", code: "unknown_code" }).message).toBe("Something new");
  });
});
