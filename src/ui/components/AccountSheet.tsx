import { type FormEvent, useState } from "react";
import { MIN_PASSWORD_LENGTH, type PasswordProblem, passwordProblem } from "../../domain/credentials";
import type { Category } from "../../domain/taxonomy";
import { useDeps } from "../deps";
import { currentPlatform } from "../platform";
import { CategoriesSection } from "./CategoriesSection";
import { SaveFromAppsGuide } from "./SaveFromAppsGuide";
import { Sheet } from "./Sheet";

interface AccountSheetProps {
  email: string;
  categories: readonly Category[];
  onAddCategory(raw: string): Promise<void>;
  onRemoveCategory(name: Category): Promise<void>;
  onPasswordSet(): void;
  onClose(): void;
}

const PROBLEM_TEXT: Record<PasswordProblem, string> = {
  "too-short": `Use at least ${MIN_PASSWORD_LENGTH} characters.`,
  mismatch: "The two passwords don't match.",
};

/** Account details: categories, set a password (so sign-in needs no email) and sign out of this device. */
export function AccountSheet({ email, categories, onAddCategory, onRemoveCategory, onPasswordSet, onClose }: AccountSheetProps) {
  const { auth } = useDeps();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = passwordProblem(password, confirmation);
    if (problem) return setError(PROBLEM_TEXT[problem]);
    setSaving(true);
    try {
      await auth.setPassword(password);
      onPasswordSet();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet title="Account" onClose={onClose}>
      <CategoriesSection categories={categories} onAdd={onAddCategory} onRemove={onRemoveCategory} />
      <form className="form" onSubmit={submit} noValidate>
        <p className="hint">
          Signed in as <strong>{email}</strong>. Set a password to sign in on other devices without waiting for an email.
        </p>
        <input type="text" autoComplete="username" value={email} readOnly hidden />
        <label>
          New password
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label>
          Confirm password
          <input type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="primary" disabled={saving}>
          {saving ? "Saving…" : "Set password"}
        </button>
      </form>
      <SaveFromAppsGuide platform={currentPlatform()} origin={window.location.origin} />
      <button type="button" className="danger full" onClick={() => auth.signOut()}>
        Sign out of this device
      </button>
    </Sheet>
  );
}
