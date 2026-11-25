import { SHARE_TARGET_PATH } from "../config/manifest";
import { type SharedContent, parseSharedContent } from "../domain/sharedContent";

/**
 * Reads a share that Android delivered to /share?title=&text=&url=, then clears it from the
 * address bar so a reload or back-navigation does not save it twice.
 */
export function consumeIncomingShare(location: Location = window.location): SharedContent | null {
  if (location.pathname !== SHARE_TARGET_PATH) return null;
  const params = new URLSearchParams(location.search);
  window.history.replaceState(null, "", "/");
  return parseSharedContent({ title: params.get("title"), text: params.get("text"), url: params.get("url") });
}
