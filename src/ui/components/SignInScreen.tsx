import { type FormEvent, useState } from "react";
import { MIN_PASSWORD_LENGTH, type PasswordProblem, looksLikeEmail, passwordProblem } from "../../domain/credentials";
import { type SharedContent, parseSharedContent } from "../../domain/sharedContent";
import type { AuthService } from "../../infrastructure/supabaseAuth";
import { useDeps } from "../deps";

type Mode = "sign-in" | "sign-up" | "email-link";

type Status =
  | { kind: "idle" }
  | { kind: "working" }
  | { kind: "link-sent"; email: string }
  | { kind: "error"; message: string };

interface ModeCopy {
  readonly submit: string;
  readonly working: string;
  readonly passwordAutocomplete: "current-password" | "new-password" | null;
}

const MODES: Record<Mode, ModeCopy> = {
  "sign-in": { submit: "Sign in", working: "Signing in…", passwordAutocomplete: "current-password" },
  "sign-up": { submit: "Create account", working: "Creating…", passwordAutocomplete: "new-password" },
  "email-link": { submit: "Email me a sign-in link", working: "Sending…", passwordAutocomplete: null },
};

const PROBLEM_TEXT: Record<PasswordProblem, string> = {
  "too-short": `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
  mismatch: "The two passwords don't match.",
};

const LINK_SENT_HINT = "Open it on this device. If it opens in another browser, copy the link into the browser where LinkVault is installed.";

interface Credentials {
  readonly email: string;
  readonly password: string;
  readonly confirmation: string;
}

/** Returns a message when the form can't be sent as it is. */
function formProblem(mode: Mode, form: Credentials): string | null {
  if (!looksLikeEmail(form.email)) return "Enter your email address.";
  if (mode === "sign-in" && form.password === "") return "Enter your password.";
  if (mode !== "sign-up") return null;
  const problem = passwordProblem(form.password, form.confirmation);
  return problem ? PROBLEM_TEXT[problem] : null;
}

function runMode(auth: AuthService, mode: Mode, form: Credentials): Promise<void> {
  const email = form.email.trim();
  if (mode === "sign-in") return auth.signInWithPassword(email, form.password);
  if (mode === "sign-up") return auth.signUp(email, form.password);
  return auth.sendMagicLink(email);
}

export function SignInScreen({ keptShare }: { keptShare: SharedContent | null }) {
  const { auth, queue } = useDeps();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [form, setForm] = useState<Credentials>({ email: "", password: "", confirmation: "" });
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [linkKept, setLinkKept] = useState(false);
  const copy = MODES[mode];
  const update = (field: keyof Credentials) => (value: string) => setForm((f) => ({ ...f, [field]: value }));

  // People often paste a link here before realising they need to sign in: keep it instead of failing.
  function keepPastedLink(): boolean {
    const pastedLink = parseSharedContent({ text: form.email });
    if (!pastedLink) return false;
    queue.add({ ...pastedLink, note: null, ownerId: null });
    update("email")("");
    setLinkKept(true);
    return true;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (keepPastedLink()) return;
    const problem = formProblem(mode, form);
    if (problem) return setStatus({ kind: "error", message: problem });
    setStatus({ kind: "working" });
    try {
      await runMode(auth, mode, form);
      setStatus(mode === "email-link" ? { kind: "link-sent", email: form.email.trim() } : { kind: "idle" });
    } catch (error) {
      setStatus({ kind: "error", message: (error as Error).message });
    }
  }

  function switchTo(next: Mode) {
    setMode(next);
    setStatus({ kind: "idle" });
  }

  if (status.kind === "link-sent") {
    return (
      <SignInFrame keptLink={Boolean(keptShare) || linkKept}>
        <p>
          Check <strong>{status.email}</strong> for a sign-in link. {LINK_SENT_HINT}
        </p>
      </SignInFrame>
    );
  }

  return (
    <SignInFrame keptLink={Boolean(keptShare) || linkKept}>
      <ModeTabs mode={mode} onSwitch={switchTo} />
      <form className="form" onSubmit={submit} noValidate>
        <TextField label="Email" type="text" autoComplete="username" value={form.email} onChange={update("email")} />
        {copy.passwordAutocomplete && (
          <TextField label="Password" type="password" autoComplete={copy.passwordAutocomplete} value={form.password} onChange={update("password")} />
        )}
        {mode === "sign-up" && (
          <TextField label="Confirm password" type="password" autoComplete="new-password" value={form.confirmation} onChange={update("confirmation")} />
        )}
        <button type="submit" className="primary" disabled={status.kind === "working"}>
          {status.kind === "working" ? copy.working : copy.submit}
        </button>
        {status.kind === "error" && <p className="error">{status.message}</p>}
        <button type="button" className="link-button" onClick={() => switchTo(mode === "email-link" ? "sign-in" : "email-link")}>
          {mode === "email-link" ? "Use a password instead" : "Forgot your password? Email me a sign-in link"}
        </button>
      </form>
    </SignInFrame>
  );
}

function SignInFrame({ keptLink, children }: { keptLink: boolean; children: React.ReactNode }) {
  return (
    <main className="centered">
      <img src="/icons/icon.svg" alt="" width={72} height={72} />
      <h1>LinkVault</h1>
      <p className="hint">Save links from anywhere. Find them when you need them.</p>
      {keptLink && <p className="chip warn">Your link is kept and will be saved as soon as you sign in.</p>}
      {children}
    </main>
  );
}

function ModeTabs({ mode, onSwitch }: { mode: Mode; onSwitch(mode: Mode): void }) {
  const tabs: [Mode, string][] = [
    ["sign-in", "Sign in"],
    ["sign-up", "Create account"],
  ];
  return (
    <nav className="tabs" aria-label="Sign in or create an account">
      {tabs.map(([value, label]) => (
        <button key={value} type="button" className={mode === value ? "tab selected" : "tab"} aria-pressed={mode === value} onClick={() => onSwitch(value)}>
          {label}
        </button>
      ))}
    </nav>
  );
}

interface TextFieldProps {
  label: string;
  type: "text" | "password";
  autoComplete: string;
  value: string;
  onChange(value: string): void;
}

function TextField({ label, type, autoComplete, value, onChange }: TextFieldProps) {
  return (
    <label>
      {label}
      <input type={type} inputMode={type === "text" ? "email" : undefined} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
