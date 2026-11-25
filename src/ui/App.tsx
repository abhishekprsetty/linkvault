import { useEffect } from "react";
import type { SharedContent } from "../domain/sharedContent";
import { LibraryScreen } from "./components/LibraryScreen";
import { SignInScreen } from "./components/SignInScreen";
import { useDeps } from "./deps";
import { useSession } from "./hooks/useSession";

export function App({ incomingShare }: { incomingShare: SharedContent | null }) {
  const session = useSession();
  const { queue } = useDeps();

  // Signing in goes through an email link that reopens the app, so a share made while
  // signed out is queued now and saved by the pending sync after sign-in.
  useEffect(() => {
    if (session.status === "signed-out" && incomingShare) queue.add({ ...incomingShare, note: null, ownerId: null });
  }, [session.status, incomingShare, queue]);

  if (session.status === "loading") return <div className="splash" aria-busy="true" />;
  if (session.status === "signed-out") return <SignInScreen keptShare={incomingShare} />;
  const { user } = session.session;
  return <LibraryScreen key={user.id} userId={user.id} email={user.email ?? ""} incomingShare={incomingShare} />;
}
