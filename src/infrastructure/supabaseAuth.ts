import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { BackendError } from "../domain/errors";

export interface AuthService {
  currentSession(): Promise<Session | null>;
  onChange(listener: (session: Session | null) => void): () => void;
  /** Signs in with no email sent, so it never counts toward Supabase's email limit. */
  signInWithPassword(email: string, password: string): Promise<void>;
  /** Creates an account and signs it in; no confirmation email is sent (confirmations are off). */
  signUp(email: string, password: string): Promise<void>;
  /** Backup sign-in by emailed link; limited to a few emails per hour on Supabase's free mailer. */
  sendMagicLink(email: string): Promise<void>;
  /** Sets or changes the signed-in user's password. */
  setPassword(password: string): Promise<void>;
  /** Signs out this device only; other devices stay signed in. */
  signOut(): Promise<void>;
}

const FRIENDLY_ERRORS: Record<string, string> = {
  invalid_credentials: "Wrong email or password. If you haven't set a password yet, use the email link once.",
  over_email_send_rate_limit: "Too many sign-in emails this hour. Sign in with your password instead, or try again later.",
  same_password: "That is already your password.",
  signup_disabled: "New accounts are not being accepted right now.",
  user_already_exists: "An account with this email already exists. Sign in instead.",
  email_address_invalid: "That email address doesn't look valid.",
  weak_password: "Choose a longer, less common password.",
};

export class SupabaseAuth implements AuthService {
  constructor(
    private readonly db: SupabaseClient,
    private readonly redirectUrl: string,
  ) {}

  async currentSession(): Promise<Session | null> {
    const { data } = await this.db.auth.getSession();
    return data.session;
  }

  onChange(listener: (session: Session | null) => void): () => void {
    const { data } = this.db.auth.onAuthStateChange((_event, session) => listener(session));
    return () => data.subscription.unsubscribe();
  }

  async signInWithPassword(email: string, password: string): Promise<void> {
    const { error } = await this.db.auth.signInWithPassword({ email, password });
    if (error) throw toAuthError(error);
  }

  async signUp(email: string, password: string): Promise<void> {
    const { data, error } = await this.db.auth.signUp({ email, password, options: { emailRedirectTo: this.redirectUrl } });
    if (error) throw toAuthError(error);
    // With confirmations on, Supabase returns no session and emails a link instead.
    if (!data.session) throw new BackendError("Check your email to confirm your account, then sign in.");
  }

  async sendMagicLink(email: string): Promise<void> {
    const { error } = await this.db.auth.signInWithOtp({ email, options: { emailRedirectTo: this.redirectUrl } });
    if (error) throw toAuthError(error);
  }

  async setPassword(password: string): Promise<void> {
    const { error } = await this.db.auth.updateUser({ password });
    if (error) throw toAuthError(error);
  }

  async signOut(): Promise<void> {
    await this.db.auth.signOut({ scope: "local" });
  }
}

export function toAuthError(error: { message: string; code?: string }): BackendError {
  return new BackendError((error.code && FRIENDLY_ERRORS[error.code]) || error.message, error);
}
