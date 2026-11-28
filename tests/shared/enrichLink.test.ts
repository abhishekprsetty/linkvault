import { describe, expect, it } from "vitest";
import type { Classification } from "../../supabase/functions/_shared/classification.ts";
import {
  failureReason,
  type EnrichDeps,
  type Enrichment,
  type EnrichmentStore,
  type StoredLink,
  enrichLink,
} from "../../supabase/functions/_shared/enrichLink.ts";
import { EMPTY_METADATA, type PageMetadata } from "../../supabase/functions/_shared/metadata.ts";

const LINK: StoredLink = { id: "1", url: "https://youtu.be/abc", sharedText: "Kafka in 5 min", note: "for interview prep" };
const METADATA: PageMetadata = { title: "Kafka Explained", description: "By Chan", imageUrl: "https://i/t.jpg", siteName: "YouTube" };
const CLASSIFICATION: Classification = { title: "AI title", category: "Tech", tags: ["kafka"], summary: "Explains Kafka." };

class FakeStore implements EnrichmentStore {
  saved: Enrichment | null = null;
  metadataOnly: PageMetadata | null = null;
  readonly added: string[] = [];
  constructor(
    private readonly link: StoredLink | null = LINK,
    private readonly categories: string[] = ["Tech", "My Business", "Other"],
  ) {}
  async load() {
    return this.link;
  }
  async saveEnrichment(_id: string, e: Enrichment) {
    this.saved = e;
  }
  async saveMetadataOnly(_id: string, m: PageMetadata) {
    this.metadataOnly = m;
  }
  async loadCategories() {
    return [...this.categories];
  }
  async addCategory(name: string) {
    this.added.push(name);
  }
}

function deps(overrides: Partial<EnrichDeps> = {}): EnrichDeps & { store: FakeStore } {
  return {
    store: new FakeStore(),
    fetchMetadata: async () => METADATA,
    classify: async () => CLASSIFICATION,
    ...overrides,
  } as EnrichDeps & { store: FakeStore };
}

describe("enrichLink", () => {
  it("saves metadata plus classification, preferring the page's own title", async () => {
    const d = deps();

    expect(await enrichLink(d, "1")).toEqual({ outcome: "enriched" });
    expect(d.store.saved).toEqual({ ...METADATA, category: "Tech", tags: ["kafka"], summary: "Explains Kafka." });
  });

  it("records that the site restricts the post, so the app can ask the user instead", async () => {
    const d = deps({ fetchMetadata: async () => ({ ...EMPTY_METADATA, siteName: "Instagram", restricted: true }) });

    await enrichLink(d, "1");

    expect(d.store.saved?.restricted).toBe(true);
  });

  it("uses the AI title when the page has none", async () => {
    const d = deps({ fetchMetadata: async () => EMPTY_METADATA });

    await enrichLink(d, "1");

    expect(d.store.saved?.title).toBe("AI title");
  });

  it.each([
    ["Instagram", "instagram.com"],
    ["LinkedIn", "linkedin.com"],
    ["Eng Blog", "Eng Blog"],
  ])("replaces a generic page title %j with the AI title", async (title, siteName) => {
    const d = deps({ fetchMetadata: async () => ({ ...EMPTY_METADATA, title, siteName }) });

    await enrichLink(d, "1");

    expect(d.store.saved?.title).toBe("AI title");
  });

  it("passes shared text and the note to the classifier", async () => {
    let seen: unknown = null;
    const d = deps({ classify: async (input) => ((seen = input), CLASSIFICATION) });

    await enrichLink(d, "1");

    expect(seen).toEqual({
      url: LINK.url,
      metadata: METADATA,
      sharedText: LINK.sharedText,
      note: LINK.note,
      categories: ["Tech", "My Business", "Other"],
    });
  });

  it("keeps the metadata when classification fails", async () => {
    const d = deps({ classify: async () => Promise.reject(new Error("refused")) });

    expect(await enrichLink(d, "1")).toEqual({ outcome: "metadata-only", reason: "refused" });
    expect(d.store.metadataOnly).toEqual(METADATA);
    expect(d.store.saved).toBeNull();
  });

  it("reports a link it cannot see (missing, or another user's)", async () => {
    expect(await enrichLink(deps({ store: new FakeStore(null) }), "1")).toEqual({ outcome: "not-found" });
  });
});

describe("enrichLink categories", () => {
  it("files the link under the person's existing category, matching case", async () => {
    const d = deps({ classify: async () => ({ ...CLASSIFICATION, category: "my business" }) });

    await enrichLink(d, "1");

    expect(d.store.saved?.category).toBe("My Business");
    expect(d.store.added).toEqual([]);
  });

  it("creates the category the AI proposes when none of theirs fits", async () => {
    const d = deps({ classify: async () => ({ ...CLASSIFICATION, category: "street food" }) });

    await enrichLink(d, "1");

    expect(d.store.added).toEqual(["Street Food"]);
    expect(d.store.saved?.category).toBe("Street Food");
  });

  it("uses the default list for an account that has no categories yet", async () => {
    let offered: readonly string[] = [];
    const d = deps({
      store: new FakeStore(LINK, []),
      classify: async (input) => ((offered = input.categories), CLASSIFICATION),
    });

    await enrichLink(d, "1");

    expect(offered).toContain("Health & Fitness");
    expect(d.store.saved?.category).toBe("Tech");
  });
});

describe("failureReason", () => {
  it.each([
    ["a timeout", Object.assign(new Error("signal timed out"), { name: "TimeoutError" }), "the AI service took too long to answer"],
    ["an HTTP error", new Error("LLM request failed: HTTP 429 rate limited"), "LLM request failed: HTTP 429 rate limited"],
    ["a very long message", new Error("x".repeat(500)), "x".repeat(200)],
  ])("explains %s", (_name, error, expected) => {
    expect(failureReason(error)).toBe(expected);
  });
});
