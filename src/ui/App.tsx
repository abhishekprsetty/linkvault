import { useEffect, useState } from "react";
import type { SharedContent } from "../domain/sharedContent";
import { LibraryScreen } from "./components/LibraryScreen";
import { SignInScreen } from "./components/SignInScreen";
import { useDeps } from "./deps";
import { useSession } from "./hooks/useSession";

export function App({ incomingShare }: { incomingShare: SharedContent | null }) {
  const session = useSession();
  const { queue } = useDeps();
  // A share is handled exactly once: either shown in the save sheet, or queued for after sign-in.
  const [shareToShow, setShareToShow] = useState(incomingShare);
  const [shareKept, setShareKept] = useState(false);

  // Signed out: keep the share and let the pending sync save it after sign-in (by password, or by
  // an email link that reopens the app). It must then not also open the save sheet.
  useEffect(() => {
    if (session.status !== "signed-out" || !shareToShow) return;
    queue.add({ ...shareToShow, note: null, ownerId: null });
    setShareToShow(null);
    setShareKept(true);
  }, [session.status, shareToShow, queue]);

  if (session.status === "loading") return <div className="splash" aria-busy="true" />;
  if (session.status === "signed-out") return <SignInScreen linkKept={shareKept} />;
  const { user } = session.session;
  return <LibraryScreen key={user.id} userId={user.id} email={user.email ?? ""} incomingShare={shareToShow} />;
}
