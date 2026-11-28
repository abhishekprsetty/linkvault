import { describe, expect, it } from "vitest";
import { addCategory, canRemoveCategory, removeCategory, resortOtherLinks } from "../../src/application/manageCategories";
import type { CategoryRepository, LinkEnricher } from "../../src/application/ports";
import type { Link } from "../../src/domain/link";
import type { SearchCriteria } from "../../src/domain/searchQuery";
import { DEFAULT_CATEGORIES, MAX_CATEGORIES } from "../../src/domain/taxonomy";
import { FakeRepository, aLink } from "../support/fakes";

class FakeCategories implements CategoryRepository {
  added: string[] = [];
  removed: [string, string][] = [];
  async list() {
    return [];
  }
  async add(name: string) {
    this.added.push(name);
    return name;
  }
  async remove(name: string, fallback: string) {
    this.removed.push([name, fallback]);
  }
}

const MINE = [...DEFAULT_CATEGORIES];

describe("addCategory", () => {
  it("cleans and adds a new name", async () => {
    const repo = new FakeCategories();

    expect(await addCategory(repo, MINE, "  my   business ")).toEqual({ kind: "added", name: "My Business" });
    expect(repo.added).toEqual(["My Business"]);
  });

  it.each([
    ["an existing name in another case", "food", { kind: "exists", name: "Food" }],
    ["a blank name", "   ", { kind: "invalid" }],
  ])("does not add %s", async (_name, input, expected) => {
    const repo = new FakeCategories();

    expect(await addCategory(repo, MINE, input)).toEqual(expected);
    expect(repo.added).toEqual([]);
  });

  it("refuses when the list is full", async () => {
    const full = Array.from({ length: MAX_CATEGORIES }, (_, i) => `C${i}`);

    expect(await addCategory(new FakeCategories(), full, "Street Food")).toEqual({ kind: "full" });
  });
});

describe("removeCategory", () => {
  it("moves links to Other and never removes Other itself", async () => {
    const repo = new FakeCategories();

    await removeCategory(repo, "Food");
    await removeCategory(repo, "Other");

    expect(repo.removed).toEqual([["Food", "Other"]]);
    expect(canRemoveCategory("other")).toBe(false);
  });
});

describe("resortOtherLinks", () => {
  it("re-tags links in Other and counts those that moved out", async () => {
    const inOther = [aLink({ id: "a", category: "Other" }), aLink({ id: "b", category: "Other" })];
    let resorted = false;
    const links = new (class extends FakeRepository {
      override async search(criteria: SearchCriteria): Promise<Link[]> {
        expect(criteria).toEqual({ text: "", category: "Other" });
        return resorted ? [inOther[1]!] : inOther;
      }
    })();
    const enriched: string[] = [];
    const enricher: LinkEnricher = {
      enrich: async (id) => {
        enriched.push(id);
        resorted = true;
      },
    };

    expect(await resortOtherLinks(links, enricher)).toBe(1);
    expect(enriched).toEqual(["a", "b"]);
  });
});
