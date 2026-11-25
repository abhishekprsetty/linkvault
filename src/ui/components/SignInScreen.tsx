import { type FormEvent, useState } from "react";
import { type SharedContent, parseSharedContent } from "../../domain/sharedContent";
import { useDeps } from "../deps";

type Status =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; email: string }
  | { kind: "error"; message: string };

const SENT_HINT = "Open it on this device. If it opens in another browser, copy the link into the browser where LinkVault is installed.";

export function SignInScreen({ keptShare }: { keptShare: SharedContent | null }) {
  const { auth, queue } = useDeps();
  const [input, setInput] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [linkKept, setLinkKept] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    // People often paste a link here before realising they need to sign in: keep it instead of failing.
    const pastedLink = parseSharedContent({ text: input });
    if (pastedLink) {
      queue.add({ ...pastedLink, note: null });
      setInput("");
      setLinkKept(true);
      return;
    }
    await sendLink(input.trim());
  }

  async function sendLink(email: string) {
    setStatus({ kind: "sending" });
    try {
      await auth.sendMagicLink(email);
      setStatus({ kind: "sent", email });
    } catch (error) {
      setStatus({ kind: "error", message: (error as Error).message });
    }
  }

  return (
    <main className="centered">
      <img src="/icons/icon.svg" alt="" width={72} height={72} />
      <h1>LinkVault</h1>
      <p className="hint">Save links from anywhere. Find them when you need them.</p>
      {(keptShare || linkKept) && (
        <p className="chip warn">Your link is kept and will be saved as soon as you sign in.</p>
      )}
      {status.kind === "sent" ? (
        <p>
          Check <strong>{status.email}</strong> for a sign-in link. {SENT_HINT}
        </p>
      ) : (
        <form className="form" onSubmit={submit} noValidate>
          <label>
            Sign in with your email
            <input type="text" inputMode="email" autoComplete="email" required value={input} onChange={(e) => setInput(e.target.value)} placeholder="you@example.com" />
          </label>
          <button type="submit" className="primary" disabled={status.kind === "sending" || input.trim() === ""}>
            {status.kind === "sending" ? "Sending…" : "Email me a sign-in link"}
          </button>
          {status.kind === "error" && <p className="error">{status.message}</p>}
        </form>
      )}
    </main>
  );
}
