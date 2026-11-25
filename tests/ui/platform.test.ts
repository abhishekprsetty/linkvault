import { describe, expect, it } from "vitest";
import { parseSharedContent } from "../../src/domain/sharedContent";
import { detectPlatform, shortcutUrlPrefix } from "../../src/ui/platform";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; SM-S938B) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const MAC = IPAD;

describe("detectPlatform", () => {
  it.each([
    ["iPhone", IPHONE, 5, "ios"],
    ["iPad (reports itself as a Mac, but has touch)", IPAD, 5, "ios"],
    ["Android", ANDROID, 5, "android"],
    ["Mac", MAC, 0, "other"],
  ])("%s", (_name, userAgent, maxTouchPoints, expected) => {
    expect(detectPlatform({ userAgent, maxTouchPoints })).toBe(expected);
  });
});

describe("shortcutUrlPrefix", () => {
  it("points at the share page and ignores a trailing slash", () => {
    expect(shortcutUrlPrefix("https://linkvault.example/")).toBe("https://linkvault.example/share?text=");
  });

  it.each([
    ["a plain URL", "https://www.instagram.com/reel/C9abc/?igsh=x", "https://www.instagram.com/reel/C9abc/"],
    ["Safari's title + URL", "Kafka explained https://youtu.be/abc?si=1", "https://youtu.be/abc"],
  ])("round-trips %s the way a Shortcut sends it", (_name, shared, expectedUrl) => {
    const opened = new URL(shortcutUrlPrefix("https://linkvault.example") + encodeURIComponent(shared));

    expect(parseSharedContent({ text: opened.searchParams.get("text") })?.url).toBe(expectedUrl);
  });
});
