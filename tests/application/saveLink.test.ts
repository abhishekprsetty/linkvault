import { describe, expect, it } from "vitest";
import { saveLink } from "../../src/application/saveLink";
import { BackendError, OfflineError } from "../../src/domain/errors";
import { FakeEnricher, FakeRepository, MemoryQueue, aLink, aNewLink } from "../support/fakes";

describe("saveLink", () => {
  it("saves and enriches a new link", async () => {
    const deps = { repository: new FakeRepository(), enricher: new FakeEnricher(), queue: new MemoryQueue() };

    const result = await saveLink(deps, aNewLink());

    expect(result.kind).toBe("saved");
    expect(result.kind === "saved" && (await result.enrichment)).toBe(true);
    expect(deps.enricher.enrichedIds).toEqual(["id-1"]);
  });

  it("never sends the owner to the database: the database takes it from the session", async () => {
    const deps = { repository: new FakeRepository(), enricher: new FakeEnricher(), queue: new MemoryQueue() };

    await saveLink(deps, aNewLink());

    expect(deps.repository.inserted[0]).not.toHaveProperty("ownerId");
  });

  it("keeps the link when enrichment fails", async () => {
    const deps = { repository: new FakeRepository(), enricher: new FakeEnricher(true), queue: new MemoryQueue() };

    const result = await saveLink(deps, aNewLink());

    expect(result.kind === "saved" && (await result.enrichment)).toBe(false);
    expect(deps.repository.inserted).toHaveLength(1);
  });

  it("returns the existing link for a duplicate and does not re-enrich", async () => {
    const existing = aLink({ id: "old" });
    const repository = new FakeRepository(async () => ({ kind: "duplicate", link: existing }));
    const deps = { repository, enricher: new FakeEnricher(), queue: new MemoryQueue() };

    const result = await saveLink(deps, aNewLink());

    expect(result).toEqual({ kind: "duplicate", link: existing });
    expect(deps.enricher.enrichedIds).toEqual([]);
  });

  it("queues the link when offline", async () => {
    const repository = new FakeRepository(async () => {
      throw new OfflineError();
    });
    const deps = { repository, enricher: new FakeEnricher(), queue: new MemoryQueue() };

    const result = await saveLink(deps, aNewLink());

    expect(result).toEqual({ kind: "queued" });
    expect(deps.queue.peekAll()).toEqual([aNewLink()]);
    expect(deps.queue.peekAll()[0]?.ownerId).toBe("user-alice");
  });

  it("surfaces backend errors instead of queueing", async () => {
    const repository = new FakeRepository(async () => {
      throw new BackendError("denied");
    });
    const deps = { repository, enricher: new FakeEnricher(), queue: new MemoryQueue() };

    await expect(saveLink(deps, aNewLink())).rejects.toBeInstanceOf(BackendError);
    expect(deps.queue.peekAll()).toEqual([]);
  });
});
