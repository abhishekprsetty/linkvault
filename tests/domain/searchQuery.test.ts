import { describe, expect, it } from "vitest";
import { toPrefixTsQuery } from "../../src/domain/searchQuery";

describe("toPrefixTsQuery", () => {
  it.each([
    ["single word", "kafka", "kafka:*"],
    ["several words are ANDed", "system design", "system:* & design:*"],
    ["lowercases", "Kubernetes", "kubernetes:*"],
    ["strips tsquery operators", "a & b | !c:*", "a:* & b:* & c:*"],
    ["keeps non-latin letters", "ऋण loans", "ऋण:* & loans:*"],
    ["caps the number of terms", "a b c d e f g h i j", "a:* & b:* & c:* & d:* & e:* & f:* & g:* & h:*"],
  ])("%s", (_name, input, expected) => {
    expect(toPrefixTsQuery(input)).toBe(expected);
  });

  it.each(["", "   ", "&|!()"])("returns null for %j", (input) => {
    expect(toPrefixTsQuery(input)).toBeNull();
  });
});
