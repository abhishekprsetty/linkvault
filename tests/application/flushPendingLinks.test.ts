import { describe, expect, it } from "vitest";
import { flushPendingLinks, pendingCountFor } from "../../src/application/flushPendingLinks";
import type { InsertResult } from "../../src/application/ports";
import type { NewLink } from "../../src/domain/link";
import { BackendError, OfflineError } from "../../src/domain/errors";
import { ALICE, BOB, FakeEnricher, FakeRepository, MemoryQueue, aLink, aNewLink } from "../support/fakes";

const A = aNewLink("https://a.com/");
const B = aNewLink("https://b.com/");
const C = aNewLink("https://c.com/");

function repositoryFailingOn(url: string, error: Error): FakeRepository {
  return new FakeRepository(async (link: NewLink): Promise<InsertResult> => {
    if (link.url === url) throw error;
    return { kind: "inserted", link: aLink({ url: link.url }) };
  });
}

function depsWith(queue: MemoryQueue, repository = new FakeRepository()) {
  return { repository, enricher: new FakeEnricher(), queue };
}

describe("flushPendingLinks", () => {
  it("saves everything the owner queued and empties the queue", async () => {
    const deps = depsWith(new MemoryQueue([A, B]));

    const result = await flushPendingLinks(deps, ALICE);

    expect(result).toMatchObject({ saved: 2, rejected: 0, stillPending: 0 });
    expect(deps.queue.peekAll()).toEqual([]);
    await result.enrichmentsSettled;
    expect(deps.enricher.enrichedIds).toEqual(["id-1", "id-2"]);
  });

  it("stops at the first offline failure and keeps the rest in order", async () => {
    const deps = depsWith(new MemoryQueue([A, B, C]), repositoryFailingOn(B.url, new OfflineError()));

    const result = await flushPendingLinks(deps, ALICE);

    expect(result).toMatchObject({ saved: 1, rejected: 0, stillPending: 2 });
    expect(deps.queue.peekAll()).toEqual([B, C]);
  });

  it("drops a link the backend rejects and carries on", async () => {
    const deps = depsWith(new MemoryQueue([A, B, C]), repositoryFailingOn(B.url, new BackendError("bad")));

    const result = await flushPendingLinks(deps, ALICE);

    expect(result).toMatchObject({ saved: 2, rejected: 1, stillPending: 0 });
    expect(deps.queue.peekAll()).toEqual([]);
  });

  it("keeps links queued while the flush was running", async () => {
    const queue = new MemoryQueue([A]);
    const repository = new FakeRepository(async (link) => {
      queue.add(C);
      return { kind: "inserted", link: aLink({ url: link.url }) };
    });

    await flushPendingLinks(depsWith(queue, repository), ALICE);

    expect(queue.peekAll()).toEqual([C]);
  });

  it("removes a link that is already in the library without counting it as newly saved", async () => {
    const repository = new FakeRepository(async () => ({ kind: "duplicate", link: aLink() }));
    const deps = depsWith(new MemoryQueue([A]), repository);

    const result = await flushPendingLinks(deps, ALICE);

    expect(result).toMatchObject({ saved: 0, rejected: 0, stillPending: 0 });
    expect(deps.queue.peekAll()).toEqual([]);
  });

  it("does nothing on an empty queue", async () => {
    expect(await flushPendingLinks(depsWith(new MemoryQueue()), ALICE)).toMatchObject({ saved: 0, rejected: 0, stillPending: 0 });
  });
});

describe("flushPendingLinks with several accounts on one device", () => {
  const bobsLink = aNewLink("https://bob.com/", BOB);
  const sharedSignedOut = aNewLink("https://shared.com/", null);

  it("never saves another account's links into the signed-in account", async () => {
    const deps = depsWith(new MemoryQueue([A, bobsLink]));

    await flushPendingLinks(deps, ALICE);

    expect(deps.repository.inserted.map((l) => l.url)).toEqual([A.url]);
    expect(deps.queue.peekAll()).toEqual([bobsLink]);
  });

  it("saves the other account's links when that account signs in", async () => {
    const deps = depsWith(new MemoryQueue([A, bobsLink]));

    await flushPendingLinks(deps, BOB);

    expect(deps.repository.inserted.map((l) => l.url)).toEqual([bobsLink.url]);
    expect(deps.queue.peekAll()).toEqual([A]);
  });

  it("gives a link shared while signed out to whoever signs in next", async () => {
    const deps = depsWith(new MemoryQueue([sharedSignedOut]));

    await flushPendingLinks(deps, BOB);

    expect(deps.repository.inserted.map((l) => l.url)).toEqual([sharedSignedOut.url]);
    expect(deps.queue.peekAll()).toEqual([]);
  });

  it("keeps the same URL queued for two accounts separately", async () => {
    const alicesCopy = aNewLink("https://same.com/", ALICE);
    const bobsCopy = aNewLink("https://same.com/", BOB);
    const deps = depsWith(new MemoryQueue([alicesCopy, bobsCopy]));

    await flushPendingLinks(deps, ALICE);

    expect(deps.queue.peekAll()).toEqual([bobsCopy]);
  });

  it("counts only the signed-in account's waiting links", () => {
    const queue = new MemoryQueue([A, bobsLink, sharedSignedOut]);

    expect(pendingCountFor(queue, ALICE)).toBe(2);
    expect(pendingCountFor(queue, BOB)).toBe(2);
  });
});
