import type { Session } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { useDeps } from "../deps";

export type SessionState = { status: "loading" } | { status: "signed-out" } | { status: "signed-in"; session: Session };

function toState(session: Session | null): SessionState {
  return session ? { status: "signed-in", session } : { status: "signed-out" };
}

export function useSession(): SessionState {
  const { auth } = useDeps();
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    auth.currentSession().then((session) => active && setState(toState(session)));
    const unsubscribe = auth.onChange((session) => setState(toState(session)));
    return () => {
      active = false;
      unsubscribe();
    };
  }, [auth]);

  return state;
}
