import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { BackendError } from "../domain/errors";

export interface AuthService {
  currentSession(): Promise<Session | null>;
  onChange(listener: (session: Session | null) => void): () => void;
  sendMagicLink(email: string): Promise<void>;
  signOut(): Promise<void>;
}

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

  async sendMagicLink(email: string): Promise<void> {
    const { error } = await this.db.auth.signInWithOtp({ email, options: { emailRedirectTo: this.redirectUrl } });
    if (error) throw new BackendError(error.message, error);
  }

  async signOut(): Promise<void> {
    await this.db.auth.signOut();
  }
}
