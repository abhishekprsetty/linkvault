import { describe, expect, it } from "vitest";
import { CATCH_UP_POLICY, catchUpTagging, linksToCatchUp } from "../../src/application/catchUpTagging";
import type { LinkEnricher } from "../../src/application/ports";
import { aLink } from "../support/fakes";

const NOW = Date.parse("2026-11-27T12:00:00Z");
const minutesAgo = (m: number) => new Date(NOW - m * 60_000).toISOString();
const daysAgo = (d: number) => minutesAgo(d * 24 * 60);

describe("linksToCatchUp", () => {
  it("picks recent failed or stuck links, skipping tagged, fresh and old ones", () => {
    const links = [
      aLink({ id: "failed", status: "failed", createdAt: minutesAgo(30) }),
      aLink({ id: "stuck", status: "pending", createdAt: minutesAgo(10) }),
      aLink({ id: "tagging-now", status: "pending", createdAt: minutesAgo(1) }),
      aLink({ id: "tagged", status: "enriched", createdAt: minutesAgo(30) }),
      aLink({ id: "too-old", status: "failed", createdAt: daysAgo(4) }),
    ];

    expect(linksToCatchUp(links, new Set(), NOW).map((l) => l.id)).toEqual(["failed", "stuck"]);
  });

  it("re-tags old Instagram posts too, since retries now pick up their captions", () => {
    const links = [
      aLink({ id: "old-reel", url: "https://www.instagram.com/reel/DgIKr7RNUek/", status: "failed", createdAt: daysAgo(20) }),
      aLink({ id: "old-page", url: "https://blog.dev/post", status: "failed", createdAt: daysAgo(20) }),
    ];

    expect(linksToCatchUp(links, new Set(), NOW).map((l) => l.id)).toEqual(["old-reel"]);
  });

  it("skips links already tried this visit", () => {
    const links = [aLink({ id: "a", status: "failed", createdAt: minutesAgo(30) })];

    expect(linksToCatchUp(links, new Set(["a"]), NOW)).toEqual([]);
  });

  it("caps how many it picks per visit", () => {
    const links = Array.from({ length: 10 }, (_, i) => aLink({ id: `l${i}`, status: "failed", createdAt: minutesAgo(30) }));

    expect(linksToCatchUp(links, new Set(), NOW)).toHaveLength(CATCH_UP_POLICY.maxPerRun);
  });
});

describe("catchUpTagging", () => {
  it("re-tags one at a time, counts successes and remembers every attempt", async () => {
    const calls: string[] = [];
    const enricher: LinkEnricher = {
      enrich: async (id) => {
        calls.push(id);
        if (id === "b") throw new Error("still busy");
      },
    };
    const tried = new Set<string>();

    const tagged = await catchUpTagging(enricher, [aLink({ id: "a" }), aLink({ id: "b" }), aLink({ id: "c" })], tried);

    expect(calls).toEqual(["a", "b", "c"]);
    expect(tagged).toBe(2);
    expect([...tried]).toEqual(["a", "b", "c"]);
  });
});
