import { describe, expect, it } from "vitest";
import { parseSharedContent } from "../../src/domain/sharedContent";

describe("parseSharedContent", () => {
  it.each([
    {
      name: "Instagram puts the link alone in text, with a share id",
      payload: { text: "https://www.instagram.com/reel/C9abc/?igsh=MWx0dGF" },
      expected: { url: "https://www.instagram.com/reel/C9abc/", sharedText: null },
    },
    {
      name: "LinkedIn wraps the link in prose",
      payload: { text: "Check out this post by Jane: https://www.linkedin.com/posts/jane_kafka-activity-1?utm_source=share." },
      expected: { url: "https://www.linkedin.com/posts/jane_kafka-activity-1", sharedText: "Check out this post by Jane:" },
    },
    {
      name: "YouTube fills url and title",
      payload: { title: "System Design in 10 min", url: "https://youtu.be/abc123?si=XYZ" },
      expected: { url: "https://youtu.be/abc123", sharedText: "System Design in 10 min" },
    },
    {
      name: "the url field wins over a link in text",
      payload: { url: "https://a.com/x", text: "see https://b.com/y" },
      expected: { url: "https://a.com/x", sharedText: "see https://b.com/y" },
    },
    {
      name: "the first link in text is used",
      payload: { text: "https://one.com/1 and https://two.com/2" },
      expected: { url: "https://one.com/1", sharedText: "and https://two.com/2" },
    },
    {
      name: "duplicate title and text are kept once",
      payload: { title: "Great read", text: "Great read https://blog.dev/p" },
      expected: { url: "https://blog.dev/p", sharedText: "Great read" },
    },
  ])("$name", ({ payload, expected }) => {
    expect(parseSharedContent(payload)).toEqual(expected);
  });

  it.each([
    { name: "no link at all", payload: { text: "just some words" } },
    { name: "empty share", payload: {} },
    { name: "non-http scheme", payload: { url: "intent://foo" } },
  ])("returns null for $name", ({ payload }) => {
    expect(parseSharedContent(payload)).toBeNull();
  });
});
