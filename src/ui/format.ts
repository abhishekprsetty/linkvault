import type { SaveLinkResult } from "../application/saveLink";

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

export function timeAgo(iso: string, now: number = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const unit = UNITS.find(([, size]) => Math.abs(seconds) >= size);
  return unit ? relative.format(Math.round(seconds / unit[1]), unit[0]) : "just now";
}

export function saveMessage(result: SaveLinkResult): string {
  switch (result.kind) {
    case "saved":
      return "Saved. Tagging it now…";
    case "duplicate":
      return "Already in your library";
    case "queued":
      return "You're offline. Saved on this phone; it will sync later";
  }
}
