import { SHARE_TARGET_PATH } from "../config/manifest";

export type Platform = "ios" | "android" | "other";

interface DeviceHints {
  readonly userAgent: string;
  readonly maxTouchPoints: number;
}

/** iPadOS reports a Mac user agent, so a "Mac" with a touch screen is an iPad. */
export function detectPlatform({ userAgent, maxTouchPoints }: DeviceHints): Platform {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return "ios";
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return "ios";
  if (/Android/i.test(userAgent)) return "android";
  return "other";
}

export function currentPlatform(): Platform {
  return detectPlatform({ userAgent: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints ?? 0 });
}

/**
 * The address an iOS Shortcut opens, with the shared item URL-encoded after it. The share page
 * finds the link inside `text`, whichever app shared it and whatever text came with it.
 */
export function shortcutUrlPrefix(origin: string): string {
  return `${origin.replace(/\/+$/, "")}${SHARE_TARGET_PATH}?text=`;
}
