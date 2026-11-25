import { describe, expect, it } from "vitest";
import { flushPendingLinks } from "../../src/application/flushPendingLinks";
import type { InsertResult } from "../../src/application/ports";
import type { NewLink } from "../../src/domain/link";
import { BackendError, OfflineError } from "../../src/domain/errors";
import { FakeEnricher, FakeRepository, MemoryQueue, aLink, aNewLink } from "../support/fakes";

const A = aNewLink("https://a.com/");
const B = aNewLink("https://b.com/");
const C = aNewLink("https://c.com/");

function repositoryFailingOn(url: string, error: Error): FakeRepository {
  return new FakeRepository(async (link: NewLink): Promise<InsertResult> => {
    if (link.url === url) throw error;
    return { kind: "inserted", link: aLink({ url: link.url }) };
  });
}

describe("flushPendingLinks", () => {
  it("saves everything and empties the queue", async () => {
    const queue = new MemoryQueue([A, B]);
    const deps = { repository: new FakeRepository(), enricher: new FakeEnricher(), queue };

    const result = await flushPendingLinks(deps);

    expect(result).toMatchObject({ saved: 2, rejected: 0, stillPending: 0 });
    expect(queue.peekAll()).toEqual([]);
    await result.enrichmentsSettled;
    expect(deps.enricher.enrichedIds).toEqual(["id-1", "id-2"]);
  });

  it("stops at the first offline failure and keeps the rest in order", async () => {
    const queue = new MemoryQueue([A, B, C]);
    const deps = { repository: repositoryFailingOn(B.url, new OfflineError()), enricher: new FakeEnricher(), queue };

    const result = await flushPendingLinks(deps);

    expect(result).toMatchObject({ saved: 1, rejected: 0, stillPending: 2 });
    expect(queue.peekAll()).toEqual([B, C]);
  });

  it("drops a link the backend rejects and carries on", async () => {
    const queue = new MemoryQueue([A, B, C]);
    const deps = { repository: repositoryFailingOn(B.url, new BackendError("bad")), enricher: new FakeEnricher(), queue };

    const result = await flushPendingLinks(deps);

    expect(result).toMatchObject({ saved: 2, rejected: 1, stillPending: 0 });
    expect(queue.peekAll()).toEqual([]);
  });

  it("keeps links queued while the flush was running", async () => {
    const queue = new MemoryQueue([A]);
    const repository = new FakeRepository(async (link) => {
      queue.add(C);
      return { kind: "inserted", link: aLink({ url: link.url }) };
    });

    await flushPendingLinks({ repository, enricher: new FakeEnricher(), queue });

    expect(queue.peekAll()).toEqual([C]);
  });

  it("does nothing on an empty queue", async () => {
    const deps = { repository: new FakeRepository(), enricher: new FakeEnricher(), queue: new MemoryQueue() };

    expect(await flushPendingLinks(deps)).toMatchObject({ saved: 0, rejected: 0, stillPending: 0 });
  });
});
