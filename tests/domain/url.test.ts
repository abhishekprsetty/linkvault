import { describe, expect, it } from "vitest";
import { normalizeUrl } from "../../src/domain/url";

describe("normalizeUrl", () => {
  it.each([
    ["strips utm and fbclid", "https://site.com/a?utm_source=x&utm_medium=y&fbclid=1", "https://site.com/a"],
    ["keeps meaningful params", "https://www.youtube.com/watch?v=abc&si=track", "https://www.youtube.com/watch?v=abc"],
    ["strips Instagram's knvt share id", "https://www.instagram.com/p/DfhVFQmFEyI/?knvt=MWtscnIzOGJ5Zmt6OQ==", "https://www.instagram.com/p/DfhVFQmFEyI/"],
    ["drops the fragment", "https://site.com/a#comments", "https://site.com/a"],
    ["lowercases the host", "https://Site.COM/Path", "https://site.com/Path"],
    ["trims whitespace", "  https://site.com/a  ", "https://site.com/a"],
  ])("%s", (_name, input, expected) => {
    expect(normalizeUrl(input)).toBe(expected);
  });

  it.each(["not a url", "", "ftp://site.com/file", "javascript:alert(1)"])("rejects %j", (input) => {
    expect(normalizeUrl(input)).toBeNull();
  });
});
