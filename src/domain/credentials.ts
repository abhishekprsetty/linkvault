// Supabase accepts 6+ characters; we ask for more because this password guards everything you saved.
export const MIN_PASSWORD_LENGTH = 8;

export type PasswordProblem = "too-short" | "mismatch";

/** Returns what is wrong with a new password, or null when it can be used. */
export function passwordProblem(password: string, confirmation: string): PasswordProblem | null {
  if (password.length < MIN_PASSWORD_LENGTH) return "too-short";
  if (password !== confirmation) return "mismatch";
  return null;
}

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function looksLikeEmail(text: string): boolean {
  return EMAIL_SHAPE.test(text.trim());
}
