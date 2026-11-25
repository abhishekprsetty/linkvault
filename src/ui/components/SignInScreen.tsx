import { type FormEvent, useState } from "react";
import { looksLikeEmail } from "../../domain/credentials";
import { type SharedContent, parseSharedContent } from "../../domain/sharedContent";
import { useDeps } from "../deps";

type Mode = "password" | "email-link";

type Status =
  | { kind: "idle" }
  | { kind: "working" }
  | { kind: "link-sent"; email: string }
  | { kind: "error"; message: string };

const LINK_SENT_HINT = "Open it on this device. If it opens in another browser, copy the link into the browser where LinkVault is installed.";

export function SignInScreen({ keptShare }: { keptShare: SharedContent | null }) {
  const { auth, queue } = useDeps();
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [linkKept, setLinkKept] = useState(false);

  // People often paste a link here before realising they need to sign in: keep it instead of failing.
  function keepPastedLink(): boolean {
    const pastedLink = parseSharedContent({ text: email });
    if (!pastedLink) return false;
    queue.add({ ...pastedLink, note: null });
    setEmail("");
    setLinkKept(true);
    return true;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (keepPastedLink()) return;
    if (!looksLikeEmail(email)) return setStatus({ kind: "error", message: "Enter your email address." });
    setStatus({ kind: "working" });
    try {
      if (mode === "password") await auth.signInWithPassword(email.trim(), password);
      else await auth.sendMagicLink(email.trim());
      setStatus(mode === "password" ? { kind: "idle" } : { kind: "link-sent", email: email.trim() });
    } catch (error) {
      setStatus({ kind: "error", message: (error as Error).message });
    }
  }

  function switchMode() {
    setMode(mode === "password" ? "email-link" : "password");
    setStatus({ kind: "idle" });
  }

  return (
    <main className="centered">
      <img src="/icons/icon.svg" alt="" width={72} height={72} />
      <h1>LinkVault</h1>
      <p className="hint">Save links from anywhere. Find them when you need them.</p>
      {(keptShare || linkKept) && <p className="chip warn">Your link is kept and will be saved as soon as you sign in.</p>}
      {status.kind === "link-sent" ? (
        <p>
          Check <strong>{status.email}</strong> for a sign-in link. {LINK_SENT_HINT}
        </p>
      ) : (
        <form className="form" onSubmit={submit} noValidate>
          <label>
            Email
            <input type="text" inputMode="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
          </label>
          {mode === "password" && (
            <label>
              Password
              <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
          )}
          <button type="submit" className="primary" disabled={status.kind === "working" || email.trim() === ""}>
            {submitLabel(mode, status.kind === "working")}
          </button>
          {status.kind === "error" && <p className="error">{status.message}</p>}
          <button type="button" className="link-button" onClick={switchMode}>
            {mode === "password" ? "No password yet? Email me a sign-in link" : "Sign in with a password instead"}
          </button>
        </form>
      )}
    </main>
  );
}

function submitLabel(mode: Mode, working: boolean): string {
  if (working) return mode === "password" ? "Signing in…" : "Sending…";
  return mode === "password" ? "Sign in" : "Email me a sign-in link";
}
