import { describe, expect, it } from "vitest";
import { editLink, searchLinks } from "../../src/application/manageLinks";
import { FakeRepository } from "../support/fakes";

describe("editLink", () => {
  it("normalizes tags and turns a blank note into null", async () => {
    const repository = new FakeRepository();

    await editLink(repository, "x", { note: "   ", category: "Tech", tags: ["#React", "react", "Web Dev"] });

    expect(repository.lastUpdate).toEqual({ id: "x", edit: { note: null, category: "Tech", tags: ["react", "web-dev"] } });
  });
});

describe("searchLinks", () => {
  it("trims the search text", async () => {
    const repository = new FakeRepository();

    await searchLinks(repository, { text: "  kafka ", category: null });

    expect(repository.lastSearch).toEqual({ text: "kafka", category: null });
  });
});
